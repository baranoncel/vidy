"use client";

import { Play } from "lucide-react";
import { useState } from "react";
import { Button } from "@/ui/button";
import { Field, Textarea } from "@/ui/field";
import { Dialog, DialogContent } from "@/ui/overlays";
import { formatCoins } from "../creative/price";
import { RunSettings, runChoiceCoins, runModel, switchRunModel, type RunChoice } from "../tools/RunSettings";
import type { ModelPriceRow } from "../tools/ToolRunner";

export const ANIMATE_TOOL = "image-to-video";
const DEFAULT_MODEL = "kling/v4/flash/image-to-video";
const PROMPT_MAX = 1500;

interface AnimateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  index: number;
  frameUrl: string;
  aspect: string;
  /** The motion the shot list wrote for this frame. */
  motion: string;
  prices: ModelPriceRow[];
  onAnimate: (choice: RunChoice) => void;
}

/** Turns one frame into a clip: the motion prompt, any image-to-video model and all of its settings, priced live. */
export function AnimateDialog({ open, onOpenChange, index, frameUrl, aspect, motion, prices, onAnimate }: AnimateDialogProps) {
  const [prompt, setPrompt] = useState(motion);
  const [choice, setChoice] = useState<RunChoice>(() => switchRunModel(ANIMATE_TOOL, DEFAULT_MODEL, {}));
  const coins = runChoiceCoins(ANIMATE_TOOL, choice, prices);
  const ready = prompt.trim().length > 0 && coins !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Animate frame ${index + 1}`} description="Describe what moves and how the camera moves. The frame is the first shot of the clip." className="max-w-3xl">
        <div className="grid gap-5 md:grid-cols-[minmax(0,15rem)_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element -- local object URL of the cut frame */}
          <img src={frameUrl} alt={`Frame ${index + 1}`} className="w-full rounded-panel object-cover ring-1 ring-line" style={{ aspectRatio: aspect.replace(":", " / ") }} />
          <div className="grid content-start gap-5">
            <Field label="Motion prompt" htmlFor={`motion-${index}`} hint={`${prompt.length.toLocaleString("en-US")} / ${PROMPT_MAX.toLocaleString("en-US")}`}>
              <Textarea id={`motion-${index}`} rows={4} maxLength={PROMPT_MAX} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="She turns the key and pushes the door open; slow push in" />
            </Field>
            <RunSettings toolId={ANIMATE_TOOL} prices={prices} choice={choice} onChange={setChoice} hide={["aspect"]} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
          <p className="mr-auto text-[13px] text-ink-3">Failed clips are refunded.</p>
          <Button
            variant="signal"
            size="lg"
            disabled={!ready}
            onClick={() => {
              // A model with its own shape setting gets the storyboard's shape when it offers it.
              const shape = runModel(ANIMATE_TOOL, choice.model)?.fields.find((f) => f.name === "aspect");
              const fits = shape?.kind === "select" && shape.options.some((o) => o.value === aspect);
              onAnimate({ model: choice.model, values: { ...choice.values, ...(fits ? { aspect } : {}), prompt: prompt.trim() } });
              onOpenChange(false);
            }}
          >
            <Play /> Animate
            {coins !== null ? <span className="tabular opacity-70">{formatCoins(coins)}</span> : null}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
