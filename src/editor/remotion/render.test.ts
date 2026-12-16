import { Thumbnail } from "@remotion/player";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { fixture } from "../model/__fixtures__/fixtures";
import { addItem, updateItem, updateTrack } from "../model/commands";
import { newShapeItem } from "../model/factory";
import type { Project } from "../model/schema";
import { VidyComposition } from "./Composition";
import { calculateVidyMetadata, VIDY_COMPOSITION_ID } from "./Root";

function renderAt(project: Project, ms: number, watermark = false): string {
  return renderToStaticMarkup(
    createElement(Thumbnail, {
      // Thumbnail's generic props cannot be inferred through createElement.
      component: VidyComposition as unknown as ComponentType<Record<string, unknown>>,
      compositionWidth: project.width,
      compositionHeight: project.height,
      fps: project.fps,
      durationInFrames: 300,
      frameToDisplay: Math.round((ms * project.fps) / 1000),
      inputProps: { project, watermark },
    }),
  );
}

describe("VidyComposition (server-rendered preview)", () => {
  it("draws tracks bottom to top with text, captions and media", () => {
    const html = renderAt(fixture(), 1000);
    expect(html).toContain("talk.mp4");
    expect(html).toContain(">Title</div>");
    expect(html).toContain(">hi</span> <span");
    expect(html.indexOf("talk.mp4")).toBeLessThan(html.indexOf("Title"));
    expect(html).toContain("music.mp3");
  });

  it("only shows items active at the frame", () => {
    const html = renderAt(fixture(), 4500);
    expect(html).not.toContain("Title");
    expect(html).not.toContain(">hi<");
  });

  it("adds the watermark only when asked", () => {
    expect(renderAt(fixture(), 0, true)).toContain("Made with Vidy");
    expect(renderAt(fixture(), 0)).not.toContain("Made with Vidy");
  });

  it("skips hidden tracks", () => {
    const p = updateTrack(fixture(), { trackId: "t1", patch: { hidden: true } });
    expect(renderAt(p, 1500)).not.toContain("Title");
  });

  it("highlights the current word in karaoke captions", () => {
    const p = updateTrack(fixture(), { trackId: "cc1", patch: { captionStyle: { preset: "karaoke", highlightColor: "#00ff00" } } });
    const html = renderAt(p, 700);
    expect(html).toMatch(/color:#00ff00">there</);
    expect(html).not.toMatch(/color:#00ff00">hi</);
  });

  it("applies transform, filters and typewriter reveal", () => {
    let p = updateItem(fixture(), {
      itemId: "c1",
      patch: { transform: { x: 0.5, y: 0, scale: 1, rotation: 0, crop: { top: 0.1, right: 0, bottom: 0, left: 0 } }, filters: { brightness: 1.5, contrast: 1, saturation: 1, blur: 0, hue: 0 } },
    });
    p = updateItem(p, { itemId: "x1", patch: { animationIn: "typewriter" } });
    const html = renderAt(p, 1100);
    expect(html).toContain("translate(480px, 0px)");
    expect(html).toContain("clip-path:inset(10% 0% 0% 0%)");
    expect(html).toContain("filter:brightness(1.5)");
    expect(html).toMatch(/>Ti?<\/div>/);
  });

  it("renders shapes", () => {
    const p = addItem(fixture(), { item: { ...newShapeItem({ duration: 1000, shape: "ellipse", fill: "#ff0000" }), id: "s1" } }, () => "ov");
    expect(renderAt(p, 100)).toMatch(/background-color:#ff0000;border-radius:50%/);
  });
});

describe("calculateVidyMetadata", () => {
  it("derives size, fps and length from the project", async () => {
    const project = fixture();
    const meta = await calculateVidyMetadata({
      props: { project },
      defaultProps: { project },
      abortSignal: new AbortController().signal,
      compositionId: VIDY_COMPOSITION_ID,
      isRendering: true,
    });
    expect(meta).toMatchObject({ durationInFrames: 240, width: 1920, height: 1080, fps: 30 });
  });

  it("rejects an invalid project with a readable error", () => {
    const project = { ...fixture(), fps: 7 } as unknown as Project;
    expect(() =>
      calculateVidyMetadata({
        props: { project },
        defaultProps: { project },
        abortSignal: new AbortController().signal,
        compositionId: VIDY_COMPOSITION_ID,
        isRendering: true,
      }),
    ).toThrow(/Invalid project: fps/);
  });
});
