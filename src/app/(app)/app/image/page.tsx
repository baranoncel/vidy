import type { Metadata } from "next";
import { GeneratorStudio } from "@/app-shell/tools/GeneratorStudio";
import type { QueryParams } from "@/lib/tools/prefill";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI image generator", robots: { index: false, follow: false } };

export default async function ImageStudio({ searchParams }: { searchParams: Promise<QueryParams> }) {
  return (
    <GeneratorStudio
      kind="image"
      title="AI image generator"
      lead="Write a prompt for a new image, or add your photos, characters and products to change them or put them in a new scene. The price shows before you generate."
      searchParams={await searchParams}
    />
  );
}
