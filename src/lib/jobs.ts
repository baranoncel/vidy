import "server-only";
import { prisma } from "./db";
import { debitCoinsOrThrow, refundCoins, reconcileCoins } from "./coins";
import { estimateCoins, estimateFalUsd, type EstimateParams, type FalUnit, falUsdToCoins } from "./pricing";
import { buildWebhookUrl, extractOutputUrl, getFalResult, getFalStatus, submitFalJob } from "./fal";
import { downloadToBuffer, inferExtFromContentType, jobOutputKey, publicUrlFor, putToR2 } from "./r2";
import { FEATURE_MODELS, type FeatureKey, isValidFeature } from "./feature-models";
import { log } from "./logger";
import { getFalTool } from "./tools/fal-tools";

export type SubmitJobInput = {
  userId: string;
  feature: FeatureKey;
  modelSlug?: string;
  input: Record<string, unknown>;
  agentRunId?: string;
  agentStepId?: string;
};

export type SubmitJobResult = {
  jobId: string;
  estCoins: number;
  modelSlug: string;
  status: "queued" | "running";
};

export async function submitJob(payload: SubmitJobInput): Promise<SubmitJobResult> {
  if (!isValidFeature(payload.feature)) throw new Error(`Unknown feature: ${payload.feature}`);
  const cfg = FEATURE_MODELS[payload.feature];
  // Validate the fal input first: throws on missing fields.
  const falInput = cfg.buildFalInput(payload.input);
  return submitPreparedJob({
    userId: payload.userId,
    feature: payload.feature,
    modelSlug: payload.modelSlug || cfg.defaultModel,
    input: payload.input,
    falInput,
    estimate: cfg.estimateHint(payload.input),
    agentRunId: payload.agentRunId,
    agentStepId: payload.agentStepId,
  });
}

export type PreparedJob = {
  userId: string;
  /** "tool:<id>" for v2 tools, or a legacy FeatureKey. */
  feature: string;
  modelSlug: string;
  /** What the user submitted, stored for display and re-runs. */
  input: Record<string, unknown>;
  /** The exact payload sent to fal. */
  falInput: Record<string, unknown>;
  estimate: EstimateParams;
  agentRunId?: string;
  agentStepId?: string;
};

/** Price, debit, create and submit one fal job. Refunds if submission fails. */
export async function submitPreparedJob(payload: PreparedJob): Promise<SubmitJobResult> {
  const slug = payload.modelSlug;
  const model = await prisma.falModel.findUnique({ where: { slug } });
  if (!model) throw new Error(`Model not found: ${slug}`);
  if (!model.enabled) throw new Error(`Model disabled: ${slug}`);

  const estUsd = estimateFalUsd(model.unit as FalUnit, model.unitPriceUsd, payload.estimate);
  const estCoins = falUsdToCoins(estUsd);

  const job = await prisma.job.create({
    data: {
      userId: payload.userId,
      feature: payload.feature,
      modelSlug: slug,
      status: "queued",
      inputJson: payload.input as object,
      estCoins,
      estFalUsd: estUsd,
      agentRunId: payload.agentRunId,
      agentStepId: payload.agentStepId,
    },
  });

  try {
    await debitCoinsOrThrow(payload.userId, estCoins, {
      jobId: job.id,
      agentRunId: payload.agentRunId,
      modelSlug: slug,
      falCostUsd: estUsd,
    });
  } catch (err) {
    await prisma.job.update({
      where: { id: job.id },
      data: { status: "failed", errorMessage: String(err), completedAt: new Date() },
    });
    throw err;
  }

  try {
    const { requestId } = await submitFalJob({
      modelSlug: slug,
      input: payload.falInput,
      webhookUrl: buildWebhookUrl(job.id),
    });
    const updated = await prisma.job.update({
      where: { id: job.id },
      data: { status: "running", falRequestId: requestId, startedAt: new Date() },
    });
    log.info("job submitted", { jobId: job.id, slug, requestId, estCoins });
    return { jobId: updated.id, estCoins, modelSlug: slug, status: "running" };
  } catch (err) {
    await refundCoins(payload.userId, estCoins, { jobId: job.id, modelSlug: slug, notes: "submit failed" });
    await prisma.job.update({
      where: { id: job.id },
      data: { status: "failed", errorMessage: String(err), completedAt: new Date() },
    });
    throw err;
  }
}

/**
 * Mark a job complete using a fal queue result payload. Stores output to R2,
 * reconciles coins if fal reported actual usage, and emits a stream event.
 */
export async function completeJobFromFal(jobId: string, payload: unknown) {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new Error(`Job ${jobId} not found`);
  // A failed job was already refunded: a late fal result must not refund it again.
  if (job.status === "completed" || job.status === "failed") return job;

  if (jobOutputsJson(job.feature)) return completeJsonJob(job, payload);

  const sourceUrl = extractOutputUrl(payload, toolMediaOutput(job.feature));
  if (!sourceUrl) {
    const flipped = await prisma.job.updateMany({
      where: { id: jobId, status: { in: ["queued", "running"] } },
      data: { status: "failed", errorMessage: "fal returned no output url", completedAt: new Date(), outputJson: payload as object },
    });
    if (flipped.count !== 1) return null;
    await refundCoins(job.userId, job.estCoins, { jobId, modelSlug: job.modelSlug, notes: "no output url" });
    return null;
  }

  let storedUrl: string;
  try {
    const { buffer, contentType } = await downloadToBuffer(sourceUrl);
    const ext = inferExtFromContentType(contentType);
    const key = jobOutputKey(job.userId, job.id, ext);
    await putToR2(key, buffer, contentType);
    storedUrl = publicUrlFor(key);
  } catch (err) {
    log.warn("R2 store failed; using fal CDN url directly", { jobId, err: String(err) });
    storedUrl = sourceUrl;
  }

  // Reconcile if fal echoed an actual cost we can read.
  let finalCoins = job.estCoins;
  let finalUsd = job.estFalUsd ?? null;
  const echoedUsd = readFalCost(payload);
  if (echoedUsd && echoedUsd > 0) {
    finalUsd = echoedUsd;
    finalCoins = falUsdToCoins(echoedUsd);
  }

  // Conditional flip: the webhook, the sweeper and the status polls can all
  // complete the same job at once. Only the caller that closes it reconciles.
  const flipped = await prisma.job.updateMany({
    where: { id: jobId, status: { in: ["queued", "running"] } },
    data: {
      status: "completed",
      outputUrl: storedUrl,
      outputJson: payload as object,
      finalCoins,
      finalFalUsd: finalUsd,
      completedAt: new Date(),
    },
  });
  if (flipped.count !== 1) return prisma.job.findUnique({ where: { id: jobId } });
  if (finalCoins !== job.estCoins) {
    await reconcileCoins(job.userId, job.estCoins, finalCoins, { jobId, modelSlug: job.modelSlug, falCostUsd: finalUsd ?? undefined });
  }
  log.info("job completed", { jobId, slug: job.modelSlug, finalCoins });
  return prisma.job.findUnique({ where: { id: jobId } });
}

/** The kind of file a v2 tool shows, so a payload with both a video and an audio file yields the right one. */
function toolMediaOutput(feature: string): "video" | "audio" | "image" | undefined {
  if (!feature.startsWith("tool:")) return undefined;
  const output = getFalTool(feature.slice("tool:".length))?.output;
  return output === "video" || output === "audio" || output === "image" ? output : undefined;
}

/** v2 tools whose result is data (a transcript), not a media file. */
function jobOutputsJson(feature: string): boolean {
  if (!feature.startsWith("tool:")) return false;
  return getFalTool(feature.slice("tool:".length))?.output === "transcript";
}

async function completeJsonJob(job: { id: string; userId: string; estCoins: number; modelSlug: string; estFalUsd: number | null }, payload: unknown) {
  const p = payload as { text?: unknown; words?: unknown } | null;
  if (!p || typeof p.text !== "string" || !Array.isArray(p.words)) {
    const flipped = await prisma.job.updateMany({
      where: { id: job.id, status: { in: ["queued", "running"] } },
      data: { status: "failed", errorMessage: "fal returned no transcript", completedAt: new Date(), outputJson: (payload ?? {}) as object },
    });
    if (flipped.count !== 1) return null;
    await refundCoins(job.userId, job.estCoins, { jobId: job.id, modelSlug: job.modelSlug, notes: "no transcript" });
    return null;
  }
  const flipped = await prisma.job.updateMany({
    where: { id: job.id, status: { in: ["queued", "running"] } },
    data: { status: "completed", outputJson: p as object, finalCoins: job.estCoins, finalFalUsd: job.estFalUsd, completedAt: new Date() },
  });
  if (flipped.count === 1) log.info("job completed", { jobId: job.id, slug: job.modelSlug, finalCoins: job.estCoins });
  return prisma.job.findUnique({ where: { id: job.id } });
}

export async function failJob(jobId: string, message: string) {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) return;
  // Conditional update: the webhook, the stream poll and GET can all fail the
  // same job at once. Only the caller that flips it from open to failed refunds.
  const flipped = await prisma.job.updateMany({
    where: { id: jobId, status: { in: ["queued", "running"] } },
    data: { status: "failed", errorMessage: message.slice(0, 1000), completedAt: new Date() },
  });
  if (flipped.count !== 1) return;
  await refundCoins(job.userId, job.estCoins, { jobId, modelSlug: job.modelSlug, notes: message.slice(0, 200) });
}

function readFalCost(payload: unknown): number | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  if (typeof p.cost === "number") return p.cost;
  if (p.metrics && typeof p.metrics === "object" && typeof (p.metrics as Record<string, unknown>).cost === "number") {
    return (p.metrics as Record<string, number>).cost;
  }
  return null;
}

/**
 * Polling fallback: query fal queue status if our webhook never fires.
 * Called by the SSE stream loop and by /api/jobs/[id] GET on cold reads.
 */
export async function refreshJobStatus(jobId: string) {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job || !job.falRequestId) return job;
  if (job.status === "completed" || job.status === "failed") return job;

  try {
    const status = await getFalStatus(job.modelSlug, job.falRequestId);
    const s = (status as { status?: string }).status;
    if (s === "COMPLETED") {
      const result = await getFalResult(job.modelSlug, job.falRequestId);
      return await completeJobFromFal(jobId, result);
    }
    if (s === "FAILED" || s === "CANCELLED") {
      await failJob(jobId, `fal status ${s}`);
      return prisma.job.findUnique({ where: { id: jobId } });
    }
  } catch (err) {
    // fal reports the request as completed but its result is a 4xx (bad input,
    // unsupported file): it will never succeed, so fail and refund now.
    const rejected = falRejection(err);
    if (rejected) {
      log.warn("fal rejected job input", { jobId, slug: job.modelSlug, status: rejected.status, detail: rejected.detail });
      await failJob(jobId, `fal rejected the input (${rejected.status}): ${rejected.detail}`);
      return prisma.job.findUnique({ where: { id: jobId } });
    }
    log.warn("refreshJobStatus error", { jobId, err: String(err) });
  }
  return job;
}

/** A client error (4xx) from fal's queue result, with its message, or null for anything worth retrying. */
export function falRejection(err: unknown): { status: number; detail: string } | null {
  if (!err || typeof err !== "object") return null;
  const status = (err as { status?: unknown }).status;
  if (typeof status !== "number" || status < 400 || status >= 500 || status === 408 || status === 429) return null;
  const body = (err as { body?: unknown }).body;
  const detail = (body as { detail?: unknown } | undefined)?.detail;
  const first = Array.isArray(detail) ? (detail[0] as { msg?: unknown } | undefined)?.msg : detail;
  return { status, detail: typeof first === "string" ? first.slice(0, 300) : "request rejected" };
}

export const _internal = { extractOutputUrl, estimateCoins };
