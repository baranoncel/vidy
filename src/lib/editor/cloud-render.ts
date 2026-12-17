import "server-only";
import { getAccessToken, parseServiceAccountKey, type ServiceAccountKey } from "../gcp/service-account";

/**
 * Cloud renders run as executions of one Cloud Run job. All of it stays off
 * until the job's settings and the callback secret are in the environment.
 *
 *   GCP_RENDER_SA_KEY        service account key JSON (raw or base64), role Cloud Run Developer on the job
 *   GCP_RENDER_JOB           job name (default vidy-render)
 *   GCP_RENDER_REGION        region (default europe-west1)
 *   GCP_RENDER_PROJECT       project id (default: the key's project)
 *   RENDER_CALLBACK_SECRET   shared with the job; signs its progress reports
 */
export interface CloudRenderConfig {
  key: ServiceAccountKey;
  project: string;
  region: string;
  job: string;
  callbackSecret: string;
}

export function cloudRenderConfig(env: Readonly<Record<string, string | undefined>> = process.env): CloudRenderConfig | null {
  const raw = env.GCP_RENDER_SA_KEY;
  const callbackSecret = env.RENDER_CALLBACK_SECRET;
  if (!raw || !callbackSecret || callbackSecret.length < 32) return null;
  let key: ServiceAccountKey;
  try {
    key = parseServiceAccountKey(raw);
  } catch {
    return null;
  }
  return {
    key,
    project: env.GCP_RENDER_PROJECT || key.project_id,
    region: env.GCP_RENDER_REGION || "europe-west1",
    job: env.GCP_RENDER_JOB || "vidy-render",
    callbackSecret,
  };
}

/** The Admin API request that starts one execution of the job for one render. */
export function runJobRequest(config: Pick<CloudRenderConfig, "project" | "region" | "job">, renderId: string, inputKey: string) {
  const name = `projects/${encodeURIComponent(config.project)}/locations/${encodeURIComponent(config.region)}/jobs/${encodeURIComponent(config.job)}`;
  return {
    url: `https://run.googleapis.com/v2/${name}:run`,
    body: {
      overrides: {
        taskCount: 1,
        containerOverrides: [
          {
            env: [
              { name: "RENDER_ID", value: renderId },
              { name: "RENDER_INPUT_KEY", value: inputKey },
            ],
          },
        ],
      },
    },
  };
}

/** Starts the job; resolves with the long-running operation's name. */
export async function startRenderJob(config: CloudRenderConfig, renderId: string, inputKey: string): Promise<string> {
  const token = await getAccessToken(config.key);
  const { url, body } = runJobRequest(config, renderId, inputKey);
  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { name?: string; error?: { message?: string } };
  if (!res.ok) throw new Error(`Cloud Run did not start the render (${res.status}): ${json.error?.message ?? "no details"}`);
  return json.name ?? "";
}
