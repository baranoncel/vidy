"use client";

import { Check } from "lucide-react";
import { LAUNCH_DISCOUNT_PERCENT } from "@/lib/plans";
import { LoopVideo } from "@/site/media/LoopVideo";
import type { PaywallReason } from "./useCheckout";

const CDN = "https://cdn.vidy.ai/showcase";

/** Real runs from the showcase: each was generated in Vidy with the model it names. */
const TILES = [
  { id: "kling-avatar-maya", label: "A portrait that talks, made with Kling Avatar", width: 720, height: 1264, className: "row-span-2" },
  { id: "kling4-neon-street", label: "A neon street in the rain, made with Kling 4.0", width: 1280, height: 720, className: "" },
  { id: "kling4-perfume-push-in", label: "A product shot with a camera push-in, made with Kling 4.0", width: 940, height: 940, className: "" },
] as const;

const HEADLINES: Record<PaywallReason, { title: string; text: string }> = {
  credits: { title: "Keep creating", text: "Pick a plan and this carries on by itself once you pay. Nothing on the page is lost." },
  upgrade: { title: `${LAUNCH_DISCOUNT_PERCENT}% off every plan`, text: "Launch prices on every plan: computational credits every month, no watermark, exports up to 4K. Prices go up after launch." },
  watermark: { title: "Export without the watermark", text: "Every paid plan exports clean video, without the Vidy mark." },
  resolution: { title: "Export in 1080p and 4K", text: "Starter exports 1080p. Creator and Studio export up to 4K." },
  length: { title: "Export longer videos", text: "Paid plans export videos from 30 minutes up to 4 hours long." },
};

const PROMISES = ["Every AI model and tool", "Price shown before every run", "Failed runs refunded", "Cancel any time"];

/** The left side of the paywall: real results and the promise, in the brand's boldest voice. */
export function PaywallVisual({ reason }: { reason: PaywallReason }) {
  const head = HEADLINES[reason];
  return (
    <div className="surface-editor relative hidden overflow-hidden bg-paper text-ink lg:grid lg:grid-rows-[1fr_auto]">
      <div className="grid grid-cols-2 grid-rows-2 gap-1.5 p-1.5" aria-hidden="false">
        {TILES.map((t) => (
          <div key={t.id} className={`relative overflow-hidden rounded-[14px] ${t.className}`}>
            <LoopVideo
              src={`${CDN}/${t.id}/preview.mp4`}
              poster={`${CDN}/${t.id}/poster.jpg`}
              width={t.width}
              height={t.height}
              label={t.label}
              eager
              className="size-full"
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/70 to-transparent" />
      <div className="relative -mt-40 grid gap-4 p-7 pt-0">
        <p className="w-fit -rotate-2 rounded-[10px] bg-signal px-3 py-1.5 text-[15px] font-black uppercase leading-none tracking-[-0.01em] text-signal-ink shadow-[0_10px_30px_-8px_color-mix(in_oklab,var(--signal)_80%,transparent)]">
          {reason === "upgrade" ? "Launch prices" : `Launch prices: ${LAUNCH_DISCOUNT_PERCENT}% off`}
        </p>
        <h2 className="display text-balance text-[2.35rem] leading-[0.95]">{head.title}</h2>
        <p className="max-w-[34ch] text-[14px] leading-relaxed text-white/75">{head.text}</p>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12.5px] text-white/85">
          {PROMISES.map((p) => (
            <li key={p} className="flex items-center gap-1.5">
              <Check className="size-3.5 shrink-0 text-signal" aria-hidden="true" /> {p}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function paywallHeadline(reason: PaywallReason) {
  return HEADLINES[reason];
}
