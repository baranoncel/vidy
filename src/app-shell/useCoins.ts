"use client";

import useSWR from "swr";

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
};

export function useCoinBalance() {
  const { data, error, mutate, isLoading } = useSWR<{ balance: number }>("/api/coins/balance", fetcher, { refreshInterval: 30_000 });
  return { balance: data?.balance ?? null, error, isLoading, refresh: mutate };
}

export { fetcher };
