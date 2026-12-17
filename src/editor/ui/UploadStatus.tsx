import { AudioLines, Check, CloudUpload, Film, Scissors } from "lucide-react";
import { getEditorStyle } from "@/editor/styles";
import { getEditorTemplate } from "@/editor/templates";
import { cn } from "@/lib/utils";
import { Progress, Spinner } from "@/ui/feedback";
import type { QueuedStart } from "./store";
import type { ClipStatus } from "./useAddClip";

/** What the file is doing right now, in words a person reads at a glance. */
export function stageText(s: ClipStatus): string {
  if (s.stage === "uploading") return `Uploading ${Math.round(s.progress * 100)}%`;
  if (s.stage === "generating") return "Generating with AI";
  if (s.stage === "transcribing") return "Transcribing the speech";
  return "Ready";
}

/** The words the chat shows for a request from the start screen, before it is sent. */
export function queuedLabel(q: QueuedStart): string {
  const template = q.templateId ? getEditorTemplate(q.templateId) : undefined;
  if (template) return `${template.name}: ${q.text.trim() || (template.input === "footage" ? "my video" : template.example)}`;
  const style = q.styleId ? getEditorStyle(q.styleId) : undefined;
  if (!q.text.trim() && style) return `Apply the ${style.name} style`;
  return q.text.trim();
}

const STEPS = [
  { key: "uploading", label: "Upload", icon: CloudUpload },
  { key: "transcribing", label: "Transcribe", icon: AudioLines },
  { key: "editing", label: "AI edit", icon: Scissors },
] as const;

/**
 * Fills the preview while the first file uploads, in place of the drop zone:
 * which file, which step, how far along, and what happens next.
 */
export function UploadStage({ items, queued }: { items: ClipStatus[]; queued: boolean }) {
  const lead = items[0];
  const stepIndex = lead.stage === "uploading" ? 0 : lead.stage === "transcribing" ? 1 : 2;
  return (
    <div role="status" aria-live="polite" className="grid h-full w-full place-items-center rounded-feature border border-line bg-surface/60 p-6">
      <div className="grid w-full max-w-md gap-6">
        <div className="flex items-center gap-4">
          <span className="relative grid size-14 shrink-0 place-items-center rounded-[16px] bg-signal text-signal-ink">
            <Film className="size-6" aria-hidden="true" />
            <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-ink text-ink-inverse ring-2 ring-surface">
              <Spinner className="size-3" label="" />
            </span>
          </span>
          <div className="grid min-w-0 gap-0.5">
            <p className="truncate text-[17px] font-semibold tracking-tight">{lead.name}</p>
            <p className="text-sm text-ink-2">
              {stageText(lead)}
              {items.length > 1 ? ` · ${items.length - 1} more file${items.length > 2 ? "s" : ""}` : ""}
            </p>
          </div>
        </div>

        <Progress value={lead.stage === "uploading" ? lead.progress : null} label={stageText(lead)} className="h-2 [&>div]:bg-signal" />

        <ol className="grid grid-cols-3 gap-2">
          {STEPS.map((step, i) => {
            const done = i < stepIndex;
            const now = i === stepIndex;
            return (
              <li
                key={step.key}
                className={cn(
                  "grid justify-items-start gap-2 rounded-[12px] border p-3 text-[12.5px] font-medium transition-colors",
                  now ? "border-signal/60 bg-signal/10 text-ink" : done ? "border-line bg-surface-2 text-ink-2" : "border-line text-ink-3",
                )}
              >
                <span className={cn("grid size-6 place-items-center rounded-full", done ? "bg-signal text-signal-ink" : now ? "bg-ink text-ink-inverse" : "bg-surface-3 text-ink-3")}>
                  {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : <step.icon className="size-3.5" aria-hidden="true" />}
                </span>
                {step.label}
              </li>
            );
          })}
        </ol>

        <p className="text-[13px] leading-relaxed text-ink-3">
          {queued
            ? "Your request is in the chat. The AI editor starts on it as soon as the speech is transcribed, so you can leave this tab open and wait."
            : "The video lands on the timeline when it is uploaded. Speech is transcribed so the AI editor can cut by what is said."}
        </p>
      </div>
    </div>
  );
}
