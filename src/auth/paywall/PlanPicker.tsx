"use client";

import { ArrowRight, Check } from "lucide-react";
import type { PlanOffer } from "@/lib/plan-offers";
import { formatPrice } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { Spinner } from "@/ui/feedback";

const coins = (n: number) => n.toLocaleString("en-US");

interface PlanPickerProps {
  plans: PlanOffer[];
  selected: string;
  onSelect: (sku: string) => void;
  onBuy: (sku: string) => void;
  busy: boolean;
  /** Credits still missing for the refused action, when known. */
  shortBy: number | null;
}

/** The paid plans as one choice, the picked one opened up, and a single bold button to buy it. */
export function PlanPicker({ plans, selected, onSelect, onBuy, busy, shortBy }: PlanPickerProps) {
  const current = plans.find((p) => p.sku === selected) ?? plans[0];
  const tooSmall = (p: PlanOffer) => shortBy !== null && p.monthlyCoins < shortBy;
  return (
    <div className="grid gap-4">
      <div role="radiogroup" aria-label="Plan" className="grid gap-2.5">
        {plans.map((p) => {
          const on = p.sku === current.sku;
          return (
            <button
              key={p.sku}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={tooSmall(p)}
              onClick={() => onSelect(p.sku!)}
              className={cn(
                "relative grid gap-3 rounded-[18px] border p-4 text-left transition-[border-color,background-color,box-shadow] disabled:cursor-not-allowed disabled:opacity-45",
                on ? "border-signal bg-signal/[0.07] shadow-[0_0_0_3px_color-mix(in_oklab,var(--signal)_18%,transparent)]" : "border-line bg-surface hover:border-line-strong",
              )}
            >
              {p.featured ? (
                <span className="absolute -top-2.5 right-4 rounded-full bg-signal px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-signal-ink">Recommended</span>
              ) : null}
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", on ? "border-signal bg-signal" : "border-line-strong")}>
                  {on ? <span className="size-2 rounded-full bg-signal-ink" /> : null}
                </span>
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[16px] font-semibold">{p.name}</span>
                    {p.discountPercent ? <span className="rounded-full bg-signal px-2 py-0.5 text-[11px] font-black uppercase tracking-[0.02em] text-signal-ink">{p.discountPercent}% off</span> : null}
                  </span>
                  <span className="tabular text-[12.5px] text-ink-3">{coins(p.monthlyCoins)} computational credits a month</span>
                </span>
                <span className="grid justify-items-end leading-none">
                  {p.regularPriceUsdCents ? (
                    <s className="tabular text-[13px] font-semibold text-ink-3">{formatPrice(p.regularPriceUsdCents)}</s>
                  ) : null}
                  <span className="tabular text-[26px] font-bold tracking-[-0.04em]">{formatPrice(p.priceUsdCents)}</span>
                  <span className="text-[11px] text-ink-3">per month</span>
                </span>
              </span>
              {on && p.makes.length ? (
                <span className="grid gap-2 border-t border-line pt-3">
                  <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-3">Each month, enough for about</span>
                  <span className="grid grid-cols-3 gap-2">
                    {p.makes.map((m) => (
                      <span key={m.label} className="grid gap-0.5 rounded-[12px] bg-paper/60 px-2.5 py-2">
                        <span className="tabular text-[19px] font-bold tracking-[-0.03em]">{coins(m.count)}</span>
                        <span className="text-[11px] leading-tight text-ink-3">{m.label}</span>
                      </span>
                    ))}
                  </span>
                  <span className="text-[11px] text-ink-3">Each count on its own, at today&apos;s prices.</span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-0 z-10 -mx-6 bg-gradient-to-t from-surface via-surface to-transparent px-6 pb-1 pt-4 sm:-mx-7 sm:px-7 lg:static lg:mx-0 lg:bg-none lg:p-0">
      <button
        type="button"
        onClick={() => onBuy(current.sku!)}
        disabled={busy || tooSmall(current)}
        className="shine flex h-14 w-full items-center justify-center gap-2 rounded-[16px] bg-signal text-[16px] font-bold text-signal-ink shadow-[0_12px_32px_-10px_color-mix(in_oklab,var(--signal)_80%,transparent)] transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60"
      >
        {busy ? <Spinner /> : null}
        Get {current.name} for {formatPrice(current.priceUsdCents)} a month{current.discountPercent ? `, ${current.discountPercent}% off` : ""}
        <ArrowRight className="size-5" aria-hidden="true" />
      </button>
      </div>
      <p className="-mt-1 text-center text-[12px] text-ink-3">
        {current.regularPriceUsdCents ? <>Launch price, regular {formatPrice(current.regularPriceUsdCents)}. Prices go up after launch. </> : null}Cancel any time.
      </p>
      <CompareTable plans={plans} />
    </div>
  );
}

function CompareTable({ plans }: { plans: PlanOffer[] }) {
  const rows = [
    { label: "Computational credits a month", cell: (p: PlanOffer) => `${Math.floor(p.monthlyCoins / 1000)}k computational credits` },
    ...plans[0].perks.map((_, i) => ({ label: "", cell: (p: PlanOffer) => p.perks[i] })),
  ];
  return (
    <details className="group rounded-[14px] border border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[13px] font-medium text-ink-2 hover:text-ink">
        Compare plans
        <span aria-hidden="true" className="text-ink-3 transition-transform group-open:rotate-45">+</span>
      </summary>
      <table className="w-full border-t border-line text-[12.5px]">
        <thead>
          <tr>
            {plans.map((p) => (
              <th key={p.id} scope="col" className="px-3 py-2 text-left font-semibold">
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line">
              {plans.map((p) => (
                <td key={p.id} className="px-3 py-2 align-top text-ink-2">
                  <span className="flex gap-1.5">
                    {i > 0 ? <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" /> : null}
                    {r.cell(p)}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
