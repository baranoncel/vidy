import type { Metadata } from "next";
import { GeneratorStudio } from "@/app-shell/tools/GeneratorStudio";
import type { QueryParams } from "@/lib/tools/prefill";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI video generator", robots: { index: false, follow: false } };

const METHODS = [
  { toolId: "text-to-video", label: "Text", hint: "From a prompt" },
  { toolId: "image-to-video", label: "Image", hint: "Your image is the first frame" },
  { toolId: "frames-to-video", label: "First and last frame", hint: "Animate between two images" },
  { toolId: "reference-to-video", label: "References", hint: "Keep a character or product" },
];

export default async function VideoStudio({ searchParams }: { searchParams: Promise<QueryParams> }) {
  return (
    <GeneratorStudio
      path="/app/video"
      title="AI video generator"
      lead="Choose how to start, pick a model and see the price in computational credits before you generate."
      methods={METHODS}
      searchParams={await searchParams}
    />
  );
}
