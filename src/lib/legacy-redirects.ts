/**
 * Permanent redirects from the first vidy site (live until 2026-12) to the
 * closest page that exists now, so indexed URLs and bookmarks keep working.
 * Order matters: Next.js uses the first matching rule. Model pages are routed
 * by what the model did; anything unknown falls through to /tools.
 * src/lib/legacy-redirects.test.ts checks every URL of the old sitemap.
 */

export interface LegacyRedirect {
  source: string;
  destination: string;
}

/** A /studio/models/<slug> rule: the slug matches the given non-capturing regex. */
const model = (pattern: string, destination: string): LegacyRedirect => ({ source: `/studio/models/:slug(${pattern})`, destination });

const PAGES: Record<string, string> = {
  "/generate": "/tools/text-to-video",
  "/video": "/tools/text-to-video",
  "/agent": "/tools/text-to-video",
  "/ugc-video": "/templates/ugc-selfie-review",
  "/image": "/tools/ai-image-generator",
  "/edit": "/tools/ai-image-editor",
  "/style": "/tools/ai-image-editor",
  "/captions": "/tools/transcribe",
  "/ai-video-tools": "/tools",
  "/demo": "/",
  "/analytics": "/app/tools",
  "/profile": "/app/billing",
  "/settings": "/app/billing",
  "/studio": "/tools",
  "/studio/models": "/tools",
  "/studio/image": "/tools/ai-image-generator",
  "/studio/character": "/tools/ai-image-generator",
  "/studio/video": "/tools/text-to-video",
  "/studio/cinema": "/tools/text-to-video",
  "/studio/edit": "/tools/ai-image-editor",
  "/studio/canvas": "/tools/ai-image-editor",
  "/studio/captions": "/tools/transcribe",
  "/studio/explore": "/templates",
  "/studio/marketing": "/templates",
};

/** Old tool pages with no live counterpart yet. */
const TO_TOOLS = ["/lipsync", "/upscale", "/enhance", "/tts", "/audio", "/dubbing", "/clips", "/stories", "/3d", "/effects", "/realtime", "/train"];

export const LEGACY_REDIRECTS: LegacyRedirect[] = [
  ...Object.entries(PAGES).map(([source, destination]) => ({ source, destination })),
  ...TO_TOOLS.map((source) => ({ source, destination: "/tools" })),
  model(".*(?:lipsync|upscale|train).*", "/tools"),
  model(".*(?:image-to-video|i2v|img2vid|flf2v|start-end|reference-to-video|template-to-video|video-01-subject-reference|pikascenes).*", "/tools/image-to-video"),
  model(".*(?:background/remove|ben/v2/image).*", "/tools/background-remover"),
  model(".*(?:speech-to-text|whisper).*", "/tools/transcribe"),
  model(".*(?:edit|kontext|remix|replace-background|reframe|cartoonify|ghiblify|hidream-e1|eraser|instant-character|photomaker|omnigen|tryon|vton|try-on).*", "/tools/ai-image-editor"),
  model(
    ".*(?:text-to-video|veo|kling-video/v|seedance|wan|pika|pixverse|luma|hunyuan-video|minimax/video|vidu|ltx|cogvideo|magi|skyreels|stable-video|transpixar|framepack|happy-horse|ovi/).*",
    "/tools/text-to-video",
  ),
  model(
    ".*(?:flux|nano-banana|seedream|ideogram|imagen|hidream|sana|aura-flow|lumina|minimax/image|stable-diffusion|stable-cascade|sdxl|qwen-image|f-lite|uno).*",
    "/tools/ai-image-generator",
  ),
  { source: "/studio/models/:slug*", destination: "/tools" },
  { source: "/studio/:section", destination: "/tools" },
];
