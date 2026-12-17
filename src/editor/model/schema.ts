import { z } from "zod";
import { projectIssues } from "./validate";

export const FPS_OPTIONS = [24, 25, 30, 50, 60] as const;
export const TRACK_KINDS = ["video", "audio", "text", "caption", "overlay"] as const;
export const ASSET_KINDS = ["video", "audio", "image"] as const;
export const TRANSITION_KINDS = ["fade", "slide", "wipe", "zoom"] as const;
export const TEXT_ANIMATIONS = ["none", "fade", "pop", "slide-up", "typewriter"] as const;
export const CAPTION_PRESETS = ["clean", "bold-pop", "karaoke", "boxed"] as const;
export const MAX_CANVAS_SIDE = 7680;

const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|(rgb|rgba|hsl|hsla)\([0-9.,%\s/-]+\)|[a-zA-Z]{3,32})$/;
// Only schemes a browser and the renderer can fetch; blocks javascript: and friends.
const SRC_RE = /^(https?:\/\/|blob:|data:(image|video|audio)\/|\/)/i;
const FONT_RE = /^[^;{}<>]{1,200}$/;

const Id = z.string().min(1).max(128);
const Ms = z.number().int().nonnegative();
const DurationMs = z.number().int().positive();
const Fraction = z.number().min(0).max(1);

export const ColorSchema = z
  .string()
  .regex(COLOR_RE, "Expected a CSS color such as #ff0000, rgba(0,0,0,0.5) or a named color");
const FontFamily = z.string().regex(FONT_RE, "Invalid font family");

/** Mirrors `Caption` from @remotion/captions. Times may be fractional ms. */
export const CaptionSchema = z
  .object({
    text: z.string().max(500),
    startMs: z.number().nonnegative(),
    endMs: z.number().nonnegative(),
    timestampMs: z.number().nonnegative().nullable(),
    confidence: z.number().nullable(),
    pageBreakAfter: z.boolean().optional(),
  })
  .refine((c) => c.endMs >= c.startMs, { message: "endMs must be >= startMs", path: ["endMs"] });

export const CropSchema = z
  .strictObject({ top: Fraction, right: Fraction, bottom: Fraction, left: Fraction })
  .refine((c) => c.left + c.right < 1 && c.top + c.bottom < 1, {
    message: "Crop must leave a visible area (left + right < 1 and top + bottom < 1)",
  });

export const TransformSchema = z.strictObject({
  x: z.number().min(-10).max(10),
  y: z.number().min(-10).max(10),
  scale: z.number().positive().max(20),
  rotation: z.number().min(-3600).max(3600),
  crop: CropSchema,
});

export const FiltersSchema = z.strictObject({
  brightness: z.number().min(0).max(5),
  contrast: z.number().min(0).max(5),
  saturation: z.number().min(0).max(5),
  blur: z.number().min(0).max(200),
  hue: z.number().min(-360).max(360),
});

export const ChromaKeySchema = z.strictObject({
  color: ColorSchema,
  similarity: Fraction,
  smoothness: Fraction,
});

export const TransitionInSchema = z.strictObject({
  kind: z.enum(TRANSITION_KINDS),
  durationMs: DurationMs.max(10_000),
});

const itemBase = { id: Id, start: Ms, duration: DurationMs };

export const MediaItemSchema = z.strictObject({
  type: z.literal("media"),
  ...itemBase,
  assetId: Id,
  trimStart: Ms,
  speed: z.number().min(0.25).max(4),
  volume: z.number().min(0).max(2),
  fadeInMs: Ms,
  fadeOutMs: Ms,
  muted: z.boolean(),
  transform: TransformSchema,
  opacity: Fraction,
  filters: FiltersSchema,
  chromaKey: ChromaKeySchema.optional(),
  transitionIn: TransitionInSchema.optional(),
  fit: z.enum(["cover", "contain", "fill"]),
});

export const ShadowSchema = z.strictObject({
  color: ColorSchema,
  blur: z.number().min(0).max(200),
  offsetX: z.number().min(-500).max(500),
  offsetY: z.number().min(-500).max(500),
});

export const TextStyleSchema = z.strictObject({
  fontFamily: FontFamily,
  fontSize: z.number().positive().max(1000),
  fontWeight: z.number().int().min(100).max(900),
  color: ColorSchema,
  backgroundColor: ColorSchema.optional(),
  align: z.enum(["left", "center", "right"]),
  lineHeight: z.number().min(0.5).max(5),
  letterSpacing: z.number().min(-50).max(200),
  strokeColor: ColorSchema.optional(),
  strokeWidth: z.number().min(0).max(50).optional(),
  shadow: ShadowSchema.optional(),
});

const TextAnimation = z.enum(TEXT_ANIMATIONS);

export const TextItemSchema = z.strictObject({
  type: z.literal("text"),
  ...itemBase,
  text: z.string().max(5000),
  style: TextStyleSchema,
  transform: TransformSchema,
  opacity: Fraction,
  animationIn: TextAnimation.optional(),
  animationOut: TextAnimation.optional(),
});

export const CaptionItemSchema = z.strictObject({
  type: z.literal("caption"),
  ...itemBase,
  /** Timeline-absolute ms (relative to project time 0), not item-relative. */
  words: z.array(CaptionSchema).max(500),
});

export const ShapeItemSchema = z.strictObject({
  type: z.literal("shape"),
  ...itemBase,
  shape: z.enum(["rect", "ellipse"]),
  /** Box size as fractions of canvas width / height. */
  width: z.number().positive().max(10),
  height: z.number().positive().max(10),
  fill: ColorSchema,
  stroke: z.strictObject({ color: ColorSchema, width: z.number().min(0).max(200) }).optional(),
  radius: z.number().min(0).max(10_000),
  transform: TransformSchema,
  opacity: Fraction,
});

export const ItemSchema = z.discriminatedUnion("type", [
  MediaItemSchema,
  TextItemSchema,
  CaptionItemSchema,
  ShapeItemSchema,
]);

export const CaptionStyleSchema = z.strictObject({
  preset: z.enum(CAPTION_PRESETS),
  fontFamily: FontFamily,
  fontSize: z.number().positive().max(1000),
  color: ColorSchema,
  highlightColor: ColorSchema,
  backgroundColor: ColorSchema.optional(),
  position: z.enum(["bottom", "middle", "top"]),
  maxWordsPerLine: z.number().int().min(1).max(20),
});

export const TrackSchema = z.strictObject({
  id: Id,
  kind: z.enum(TRACK_KINDS),
  name: z.string().max(100),
  muted: z.boolean(),
  hidden: z.boolean(),
  locked: z.boolean(),
  items: z.array(ItemSchema).max(5000),
  captionStyle: CaptionStyleSchema.optional(),
});

const TranscriptSchema = z.strictObject({
  language: z.string().min(1).max(32),
  words: z.array(CaptionSchema).max(200_000),
});

const assetShape = {
  id: Id,
  kind: z.enum(ASSET_KINDS),
  name: z.string().max(300),
  src: z.string().max(4_000_000).regex(SRC_RE, "src must be an http(s), blob:, data: or root-relative URL"),
  durationMs: DurationMs.optional(),
  width: z.number().int().positive().max(16_384).optional(),
  height: z.number().int().positive().max(16_384).optional(),
  hasAudio: z.boolean().optional(),
  /** A transcription job still running for this asset, so a reload can pick it up again. */
  transcriptJobId: z.string().min(1).max(64).optional(),
  /** An AI generation (voiceover, music, B-roll) still running; src is a placeholder until it finishes. */
  generationJobId: z.string().min(1).max(64).optional(),
  /** Caption this asset's speech with this preset once it is generated and transcribed. */
  autoCaptions: z.enum(CAPTION_PRESETS).optional(),
  /** Loudness every 10 ms, one byte per frame, base64 (src/lib/editor/envelope.ts); speech cuts land in its quiet spots. */
  envelope: z.string().max(800_000).regex(/^[A-Za-z0-9+/]*={0,2}$/, "envelope must be base64").optional(),
};

const requireDuration = (a: { kind: string; durationMs?: number }) =>
  a.kind === "image" || a.durationMs !== undefined;
const durationRule = { message: "durationMs is required for video and audio assets", path: ["durationMs"] };

export const AssetSchema = z
  .strictObject({ ...assetShape, transcript: TranscriptSchema.optional() })
  .refine(requireDuration, durationRule);

// Commands re-validate after every edit; skipping transcript words keeps that cheap.
const AssetLightSchema = z
  .strictObject({ ...assetShape, transcript: z.unknown().optional() })
  .refine(requireDuration, durationRule);

const DurationModeSchema = z.union([z.literal("auto"), z.strictObject({ fixedMs: DurationMs })]);

const Side = z
  .number()
  .int()
  .min(16)
  .max(MAX_CANVAS_SIDE)
  .refine((n) => n % 2 === 0, "Canvas sides must be even (H.264 requirement)");

function buildProjectSchema(asset: typeof AssetSchema) {
  return z
    .strictObject({
      schemaVersion: z.literal(1),
      id: Id,
      name: z.string().max(200),
      width: Side,
      height: Side,
      fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(50), z.literal(60)]),
      backgroundColor: ColorSchema,
      durationMode: DurationModeSchema,
      assets: z.record(Id, asset),
      tracks: z.array(TrackSchema).max(200),
    })
    .superRefine((project, ctx) => {
      for (const issue of projectIssues(project)) {
        ctx.addIssue({ code: "custom", message: issue.message, path: issue.path });
      }
    });
}

export const ProjectSchema = buildProjectSchema(AssetSchema);
// Typed as the full schema; only the transcript check differs at runtime.
export const ProjectLightSchema = buildProjectSchema(AssetLightSchema as unknown as typeof AssetSchema);

export type Fps = (typeof FPS_OPTIONS)[number];
export type Project = z.infer<typeof ProjectSchema>;
export type Asset = z.infer<typeof AssetSchema>;
export type Track = z.infer<typeof TrackSchema>;
export type Item = z.infer<typeof ItemSchema>;
export type MediaItem = z.infer<typeof MediaItemSchema>;
export type TextItem = z.infer<typeof TextItemSchema>;
export type CaptionItem = z.infer<typeof CaptionItemSchema>;
export type ShapeItem = z.infer<typeof ShapeItemSchema>;
export type Transform = z.infer<typeof TransformSchema>;
export type Filters = z.infer<typeof FiltersSchema>;
export type TextStyle = z.infer<typeof TextStyleSchema>;
export type CaptionStyle = z.infer<typeof CaptionStyleSchema>;
export type CaptionWord = z.infer<typeof CaptionSchema>;
export type TrackKind = (typeof TRACK_KINDS)[number];
export type AssetKind = (typeof ASSET_KINDS)[number];

export class ProjectValidationError extends Error {
  readonly issues: readonly string[];
  constructor(issues: readonly string[]) {
    const shown = issues.slice(0, 8).join("; ");
    const more = issues.length > 8 ? ` (and ${issues.length - 8} more)` : "";
    super(`Invalid project: ${shown}${more}`);
    this.name = "ProjectValidationError";
    this.issues = issues;
  }
}

export function formatPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((acc, key) => {
    if (typeof key === "number") return `${acc}[${key}]`;
    const name = String(key);
    return acc ? `${acc}.${name}` : name;
  }, "");
}

export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const where = formatPath(issue.path);
    return where ? `${where}: ${issue.message}` : issue.message;
  });
}

/** Validates unknown input (object or JSON string) and returns a Project, or throws ProjectValidationError. */
export function parseProject(json: unknown): Project {
  let input = json;
  if (typeof json === "string") {
    try {
      input = JSON.parse(json);
    } catch (err) {
      throw new ProjectValidationError([`not valid JSON (${(err as Error).message})`]);
    }
  }
  const result = ProjectSchema.safeParse(input);
  if (!result.success) throw new ProjectValidationError(formatIssues(result.error));
  return result.data as Project;
}

export { ASPECT_PRESETS, createEmptyProject } from "./factory";
