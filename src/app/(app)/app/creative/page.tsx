import type { Metadata } from "next";
import { CreativeStudio } from "@/app-shell/creative/CreativeStudio";
import { PLAN_COINS } from "@/lib/creative/planner";
import { falToolRawPrices } from "@/lib/tool-prices";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Creative agent", robots: { index: false, follow: false } };

export default async function CreativePage() {
  const [image, edit, video] = await Promise.all([falToolRawPrices("ai-image-generator"), falToolRawPrices("ai-image-editor"), falToolRawPrices("image-to-video")]);
  return <CreativeStudio prices={{ image, edit, video }} planCoins={PLAN_COINS} />;
}
