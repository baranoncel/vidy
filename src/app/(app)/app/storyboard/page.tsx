import type { Metadata } from "next";
import { StoryboardStudio } from "@/app-shell/storyboard/StoryboardStudio";
import { PLAN_COINS } from "@/lib/creative/planner";
import { falToolRawPrices } from "@/lib/tool-prices";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI storyboard", robots: { index: false, follow: false } };

export default async function StoryboardPage() {
  const [drawPrices, animatePrices] = await Promise.all([falToolRawPrices("ai-storyboard"), falToolRawPrices("image-to-video")]);
  return <StoryboardStudio drawPrices={drawPrices} animatePrices={animatePrices} planCoins={PLAN_COINS} />;
}
