"use client";

import { useEffect, useState } from "react";
import type { ModelOption } from "@/components/ui/claude-style-ai-input";

export type FeatureModelOption = ModelOption & {
  /** fal slug — same as `id`, kept for clarity. */
  slug: string;
  /** Coins for the standard reference unit (e.g. 1 image, 5s of video). */
  coinsPerStandardUnit: number;
  /** Free-form features tags (e.g. "text-to-video", "image-to-video"). */
  features?: string[];
  category: string;
};

/**
 * Fetch the live FalModel catalog filtered by category, mapped to the
 * ModelOption shape ClaudeChatInput expects. Each option also carries the
 * raw fal metadata so pages can render coin estimates and capability tags
 * without re-querying the API.
 */
export function useFeatureModelOptions(
  categories: string | string[],
  opts: { limit?: number; selectedSlug?: string } = {},
): { options: FeatureModelOption[]; loading: boolean; defaultId: string | null } {
  const [options, setOptions] = useState<FeatureModelOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cats = Array.isArray(categories) ? categories : [categories];
    if (cats.length === 0) {
      setOptions([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    Promise.all(
      cats.map((c) =>
        fetch(`/api/fal/models?category=${encodeURIComponent(c)}`)
          .then((r) => r.json())
          .then(
            (d: {
              models?: Array<{
                slug: string;
                category: string;
                displayName: string;
                description: string | null;
                badge: string | null;
                coinsPerStandardUnit: number;
                features?: string[];
              }>;
            }) => d.models ?? [],
          )
          .catch(() => []),
      ),
    )
      .then((arrs) => {
        if (cancelled) return;
        const merged = arrs.flat();
        const seen = new Set<string>();
        const uniq = merged.filter((m) => (seen.has(m.slug) ? false : (seen.add(m.slug), true)));
        // Cheapest first — better UX for free-tier users.
        uniq.sort((a, b) => (a.coinsPerStandardUnit ?? 0) - (b.coinsPerStandardUnit ?? 0));
        const limited = opts.limit ? uniq.slice(0, opts.limit) : uniq;
        const mapped: FeatureModelOption[] = limited.map((m) => ({
          id: m.slug,
          slug: m.slug,
          name: m.displayName,
          description: m.description ?? `${m.coinsPerStandardUnit.toLocaleString()} coins`,
          badge: m.badge || undefined,
          coinsPerStandardUnit: m.coinsPerStandardUnit,
          features: m.features ?? [],
          category: m.category,
        }));
        setOptions(mapped);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [JSON.stringify(categories), opts.limit]);

  const defaultId = opts.selectedSlug && options.some((o) => o.id === opts.selectedSlug) ? opts.selectedSlug : options[0]?.id ?? null;
  return { options, loading, defaultId };
}
