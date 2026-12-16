import { describe, expect, it } from "vitest";
import legacySitemap from "./__fixtures__/legacy-sitemap.json";
import { LEGACY_REDIRECTS } from "./legacy-redirects";
import { allPublicPages } from "./public-pages";

/** The subset of path-to-regexp these rules use: plain paths, :name, :name*, :name(regex). */
function compile(source: string): RegExp {
  const body = source.replace(/:\w+(\((?:[^()]|\([^()]*\))*\))?(\*)?/g, (_m, pattern?: string, star?: string) => (pattern ? pattern : star ? "(?:.*)?" : "[^/]+"));
  return new RegExp(`^${body}$`);
}

function destinationOf(path: string): string | null {
  return LEGACY_REDIRECTS.find((r) => compile(r.source).test(path))?.destination ?? null;
}

const APP_PAGES = ["/app/tools", "/app/billing", "/app/library"];

describe("legacy redirects", () => {
  const live = new Set([...allPublicPages().map((p) => p.path), ...APP_PAGES]);

  it.each((legacySitemap as string[]).map((path) => [path]))("%s lands on a page that exists", (path) => {
    if (live.has(path)) return; // still served as is, e.g. / and /pricing
    const destination = destinationOf(path);
    expect(destination, path).not.toBeNull();
    expect(live.has(destination!), `${path} -> ${destination}`).toBe(true);
  });

  it("routes model pages by what the model did", () => {
    expect(destinationOf("/studio/models/kling-video/v3/pro/image-to-video")).toBe("/tools/image-to-video");
    expect(destinationOf("/studio/models/veo3.1/fast")).toBe("/tools/text-to-video");
    expect(destinationOf("/studio/models/flux-pro/kontext")).toBe("/tools/ai-image-editor");
    expect(destinationOf("/studio/models/nano-banana")).toBe("/tools/ai-image-generator");
    expect(destinationOf("/studio/models/bria/background/remove")).toBe("/tools/background-remover");
    expect(destinationOf("/studio/models/elevenlabs/speech-to-text")).toBe("/tools/transcribe");
    expect(destinationOf("/studio/models/elevenlabs/tts/multilingual-v2")).toBe("/tools");
    expect(destinationOf("/studio/models/kling-video/lipsync/text-to-video")).toBe("/tools");
    expect(destinationOf("/studio/models/ideogram/upscale")).toBe("/tools");
    expect(destinationOf("/studio/models/wan-trainer")).toBe("/tools");
    expect(destinationOf("/studio/models/minimax/image-01/subject-reference")).toBe("/tools/ai-image-generator");
    expect(destinationOf("/studio/models/hidream-e1-full")).toBe("/tools/ai-image-editor");
  });

  it("never redirects a page that is live now", () => {
    for (const path of live) expect(destinationOf(path), path).toBeNull();
  });
});
