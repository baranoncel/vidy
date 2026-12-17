import type { Metadata } from "next";
import { CheckoutDone } from "./CheckoutDone";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

export default async function CheckoutDonePage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <CheckoutDone success={status === "success"} />;
}
