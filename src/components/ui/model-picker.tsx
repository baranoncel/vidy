"use client";

import { cn } from "@/lib/utils";
import type { FeatureModelOption } from "@/lib/hooks/useFeatureModelOptions";

type Props = {
  options: FeatureModelOption[];
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  title?: string;
  /** Cap the dropdown height; default keeps it scrollable when the catalog is large. */
  maxHeightClass?: string;
  className?: string;
  /** Optional unit label rendered next to the coin count, e.g. "/ 5s". */
  coinUnitSuffix?: string;
};

/**
 * Side-panel list of fal models for a feature page. Renders the live catalog
 * fetched by `useFeatureModelOptions` — no hardcoded model lists.
 */
export function ModelPicker({
  options,
  loading,
  selectedId,
  onSelect,
  title = "AI Model",
  maxHeightClass = "max-h-[480px]",
  className,
  coinUnitSuffix,
}: Props) {
  return (
    <div className={cn("bg-white border rounded-lg p-4", className)}>
      <h3 className="font-semibold text-gray-900 mb-3">{title}</h3>
      <div className={cn("space-y-2 overflow-y-auto pr-1", maxHeightClass)}>
        {loading ? (
          <div className="text-xs text-gray-500 py-2">Loading models…</div>
        ) : options.length === 0 ? (
          <div className="text-xs text-gray-500 py-2">No models available.</div>
        ) : (
          options.map((m) => (
            <button
              type="button"
              key={m.id}
              onClick={() => onSelect(m.id)}
              className={cn(
                "w-full text-left p-3 rounded-lg border transition-all",
                selectedId === m.id
                  ? "border-gray-900 bg-gray-50"
                  : "border-gray-200 hover:border-gray-300",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-sm truncate">{m.name}</span>
                    {m.badge && (
                      <span className="px-1.5 py-0.5 text-[10px] bg-blue-100 text-blue-600 rounded">
                        {m.badge}
                      </span>
                    )}
                  </div>
                  {m.description && (
                    <p className="text-xs text-gray-600 line-clamp-2 mt-0.5">{m.description}</p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-medium whitespace-nowrap">
                    {m.coinsPerStandardUnit.toLocaleString()} coins{coinUnitSuffix ? ` ${coinUnitSuffix}` : ""}
                  </div>
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
