"use client";

import { useCallback } from "react";
import { applyEditorStyle, EDITOR_STYLES, getEditorStyle, styleMedia } from "@/editor/styles";
import { LoopVideo } from "@/site/media/LoopVideo";
import { cn } from "@/lib/utils";
import { useEditor } from "./store";

/** Applies a style in the browser (no AI turn, no computational credits) and notes it in the chat. */
export function useApplyStyle() {
  const edit = useEditor((s) => s.edit);
  const addMessage = useEditor((s) => s.addMessage);
  return useCallback(
    (styleId: string) => {
      const style = getEditorStyle(styleId);
      if (!style) return;
      let steps: string[] = [];
      const ok = edit(`Style: ${style.name}`, (p) => {
        const r = applyEditorStyle(p, style);
        steps = r.steps;
        return r.project;
      });
      addMessage({ id: crypto.randomUUID(), role: "user", text: `Use the ${style.name} style.` });
      addMessage({
        id: crypto.randomUUID(),
        role: "assistant",
        text: ok && steps.length ? `Applied ${style.name}. Ask for any change on top of it.` : `${style.name} needs a video first.`,
        steps: steps.map((summary) => ({ tool: "apply_style", summary, ok: true })),
        error: !ok || !steps.length,
      });
    },
    [edit, addMessage],
  );
}

export function StylesPanel() {
  const apply = useApplyStyle();
  const hasMedia = useEditor((s) => Object.keys(s.history.present.assets).length > 0);
  return (
    <div className="grid content-start gap-3 overflow-y-auto p-4">
      <p className="text-[13px] text-ink-3">One click restyles the whole video: shape, captions, hook, zooms and look. It uses no computational credits and can be undone.</p>
      <ul className="grid grid-cols-2 gap-3">
        {EDITOR_STYLES.map((s) => {
          const media = styleMedia(s);
          return (
            <li key={s.id}>
              <button type="button" disabled={!hasMedia} onClick={() => apply(s.id)} className="group grid w-full gap-1.5 text-left disabled:opacity-50">
                <span className="relative block aspect-[4/5] overflow-hidden rounded-panel bg-surface-2 ring-1 ring-line transition-[box-shadow] group-hover:ring-signal">
                  <LoopVideo
                    src={media.video}
                    poster={media.poster}
                    width={media.width}
                    height={media.height}
                    label={`${s.name} style applied to a talking video`}
                    className={cn("size-full", s.aspect === "9:16" ? "object-cover" : "object-contain")}
                  />
                </span>
                <span className="text-[13px] font-semibold">{s.name}</span>
                <span className="text-[11.5px] text-ink-3">{s.platform}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
