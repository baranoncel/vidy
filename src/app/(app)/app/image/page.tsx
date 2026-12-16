import type { Metadata } from "next";
import { GeneratorStudio } from "@/app-shell/tools/GeneratorStudio";
import type { QueryParams } from "@/lib/tools/prefill";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI image generator", robots: { index: false, follow: false } };

const METHODS = [
  { toolId: "ai-image-generator", label: "Create", hint: "A new image from a prompt" },
  { toolId: "ai-image-editor", label: "Edit", hint: "Change an image with words" },
];

export default async function ImageStudio({ searchParams }: { searchParams: Promise<QueryParams> }) {
  return (
    <GeneratorStudio
      path="/app/image"
      title="AI image generator"
      lead="Create a new image or change one you have, with the newest image models. The price is shown before you generate."
      methods={METHODS}
      searchParams={await searchParams}
    />
  );
}
