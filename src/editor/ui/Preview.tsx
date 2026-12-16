"use client";

import { Player, type CallbackListener } from "@remotion/player";
import { useEffect } from "react";
import { framesToMs, msToFrames, projectDurationMs } from "@/editor/model";
import { VidyComposition } from "@/editor/remotion/Composition";
import { playerRef } from "./player-ref";
import { useEditor, useProject } from "./store";

/** The live preview. Plays the same composition the export renders. */
export function Preview() {
  const project = useProject();
  const setCurrentMs = useEditor((s) => s.setCurrentMs);
  const durationInFrames = Math.max(1, msToFrames(projectDurationMs(project), project.fps));

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onFrame: CallbackListener<"frameupdate"> = (e) => setCurrentMs(framesToMs(e.detail.frame, project.fps));
    const onSeek: CallbackListener<"seeked"> = (e) => setCurrentMs(framesToMs(e.detail.frame, project.fps));
    player.addEventListener("frameupdate", onFrame);
    player.addEventListener("seeked", onSeek);
    return () => {
      player.removeEventListener("frameupdate", onFrame);
      player.removeEventListener("seeked", onSeek);
    };
  }, [project.fps, setCurrentMs]);

  return (
    <div className="grid h-full min-h-0 place-items-center">
      <div
        className="relative max-h-full w-full overflow-hidden rounded-panel bg-black shadow-3"
        style={{ aspectRatio: `${project.width} / ${project.height}`, maxWidth: `calc((100dvh - 26rem) * ${project.width / project.height})` }}
      >
        <Player
          ref={playerRef}
          component={VidyComposition}
          inputProps={{ project }}
          durationInFrames={durationInFrames}
          compositionWidth={project.width}
          compositionHeight={project.height}
          fps={project.fps}
          style={{ width: "100%", height: "100%" }}
          controls
          clickToPlay
          doubleClickToFullscreen
          acknowledgeRemotionLicense
        />
      </div>
    </div>
  );
}
