import { AbsoluteFill, Sequence } from "remotion";
import type { Item, Project, Track } from "../model/schema";
import { itemEnd, msToFrames } from "../model/time";
import { CaptionLayer } from "./CaptionLayer";
import type { Size } from "./layout";
import { MediaLayer } from "./MediaLayer";
import { ShapeLayer, TextLayer, Watermark } from "./VisualLayers";

export type VidyCompositionProps = {
  project: Project;
  watermark?: boolean;
};

interface ItemViewProps {
  project: Project;
  track: Track;
  item: Item;
  canvas: Size;
}

function ItemView({ project, track, item, canvas }: ItemViewProps) {
  const fps = project.fps;
  switch (item.type) {
    case "media": {
      const asset = project.assets[item.assetId];
      return asset ? <MediaLayer item={item} asset={asset} track={track} fps={fps} canvas={canvas} /> : null;
    }
    case "text":
      return <TextLayer item={item} fps={fps} canvas={canvas} />;
    case "shape":
      return <ShapeLayer item={item} canvas={canvas} />;
    case "caption":
      return null;
  }
}

function TrackView({ project, track, canvas }: { project: Project; track: Track; canvas: Size }) {
  if (track.kind === "caption") return <CaptionLayer track={track} fps={project.fps} canvas={canvas} />;
  // Two seconds ahead: a clip cut from deep inside a long file has time to seek before it plays.
  const premountFor = project.fps * 2;
  return (
    <AbsoluteFill>
      {track.items.map((item) => {
        // Frame bounds come from start and end separately so adjacent items never gap or overlap by a frame.
        const from = msToFrames(item.start, project.fps);
        const durationInFrames = Math.max(1, msToFrames(itemEnd(item), project.fps) - from);
        return (
          <Sequence key={item.id} from={from} durationInFrames={durationInFrames} premountFor={premountFor} name={item.id}>
            <ItemView project={project} track={track} item={item} canvas={canvas} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}

/**
 * Renders a project: tracks[0] at the bottom, later tracks on top. Hidden
 * tracks are skipped entirely (no picture and no sound). Expects the hosting
 * Player or Composition to use the project's fps, width and height.
 */
export function VidyComposition({ project, watermark = false }: VidyCompositionProps) {
  const canvas: Size = { width: project.width, height: project.height };
  return (
    <AbsoluteFill style={{ backgroundColor: project.backgroundColor, overflow: "hidden" }}>
      {project.tracks.map((track) =>
        track.hidden ? null : <TrackView key={track.id} project={project} track={track} canvas={canvas} />,
      )}
      {watermark ? <Watermark canvas={canvas} /> : null}
    </AbsoluteFill>
  );
}
