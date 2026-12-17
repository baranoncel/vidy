"use client";

import { Player, type CallbackListener } from "@remotion/player";
import { useEffect, useState } from "react";
import { Spinner } from "@/ui/feedback";
import { framesToMs, msToFrames, projectDurationMs } from "@/editor/model";
import { VidyComposition } from "@/editor/remotion/Composition";
import { playerRef } from "./player-ref";
import { useEditor, useProject } from "./store";

/** The live preview. Plays the same composition the export renders. */
export function Preview() {
  const project = useProject();
  const setCurrentMs = useEditor((s) => s.setCurrentMs);
  const durationInFrames = Math.max(1, msToFrames(projectDurationMs(project), project.fps));
  const [buffering, setBuffering] = useState(false);

  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onFrame: CallbackListener<"frameupdate"> = (e) => setCurrentMs(framesToMs(e.detail.frame, project.fps));
    const onSeek: CallbackListener<"seeked"> = (e) => setCurrentMs(framesToMs(e.detail.frame, project.fps));
    const onWaiting = () => setBuffering(true);
    const onResume = () => setBuffering(false);
    player.addEventListener("frameupdate", onFrame);
    player.addEventListener("seeked", onSeek);
    player.addEventListener("waiting", onWaiting);
    player.addEventListener("resume", onResume);
    player.addEventListener("pause", onResume);
    return () => {
      player.removeEventListener("waiting", onWaiting);
      player.removeEventListener("resume", onResume);
      player.removeEventListener("pause", onResume);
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
          bufferStateDelayInMilliseconds={250}
          acknowledgeRemotionLicense
        />
        {buffering ? (
          <span role="status" className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 text-[12.5px] text-white backdrop-blur">
            <Spinner /> Loading the next clip
          </span>
        ) : null}
      </div>
    </div>
  );
}
