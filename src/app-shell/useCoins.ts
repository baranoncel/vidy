"use client";

import useSWR from "swr";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
};

/** The signed-in user's balance; pass `enabled: false` for a visitor, so nothing is fetched. */
export function useCoinBalance(enabled = true) {
  const { data, error, mutate, isLoading } = useSWR<{ balance: number }>(enabled ? "/api/coins/balance" : null, fetcher, { refreshInterval: 30_000 });
  return { balance: data?.balance ?? null, error, isLoading, refresh: mutate };
}

export { fetcher };
