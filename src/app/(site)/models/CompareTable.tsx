import Link from "next/link";
import type { ModelPage } from "@/content/models";

export interface CompareRow {
  model: ModelPage;
  /** Same figure as the model page's "From" price; null when the model has no price yet. */
  fromCoins: number | null;
}

interface CompareTableProps {
  caption: string;
  kind: ModelPage["kind"];
  rows: CompareRow[];
  /** False when prices could not be read: the price column is left out rather than shown empty. */
  priced: boolean;
}

const dash = <span className="text-ink-3">Not listed</span>;

/** One row per model, every value read from the model registry and the live price table. */
export function CompareTable({ caption, kind, rows, priced }: CompareTableProps) {
  const video = kind === "video";
  return (
    <div className="overflow-x-auto rounded-panel border border-line bg-surface shadow-1">
      <table className="w-full min-w-[46rem] border-collapse text-left text-[14px]">
        <caption className="border-b border-line px-5 py-3.5 text-left text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-[12.5px] text-ink-3">
            <th scope="col" className="sticky left-0 bg-surface px-5 py-3 font-medium">
              Model
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Made by
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Inputs
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Top quality
            </th>
            {video ? (
              <>
                <th scope="col" className="px-4 py-3 font-medium">
                  Longest clip
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Sound
                </th>
              </>
            ) : null}
            {priced ? (
              <th scope="col" className="px-5 py-3 text-right font-medium">
                From, in computational credits
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(({ model: m, fromCoins }) => (
            <tr key={m.slug} className="transition-colors hover:bg-surface-2/60">
              <th scope="row" className="sticky left-0 bg-surface px-5 py-3 font-semibold">
                <Link href={`/models/${m.slug}`} className="underline-offset-4 hover:underline focus-visible:underline">
                  {m.label}
                </Link>
              </th>
              <td className="px-4 py-3 text-ink-2">{m.maker}</td>
              <td className="px-4 py-3 text-ink-2">{m.inputs.join(", ")}</td>
              <td className="px-4 py-3">{m.maxResolution ?? dash}</td>
              {video ? (
                <>
                  <td className="px-4 py-3">{m.maxSeconds ? `${m.maxSeconds} s` : dash}</td>
                  <td className="px-4 py-3">{m.sound ? "Yes" : dash}</td>
                </>
              ) : null}
              {priced ? <td className="tabular px-5 py-3 text-right font-semibold">{fromCoins === null ? dash : fromCoins.toLocaleString("en-US")}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
