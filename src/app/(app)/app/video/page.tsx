import type { Metadata } from "next";
import { GeneratorStudio } from "@/app-shell/tools/GeneratorStudio";
import type { QueryParams } from "@/lib/tools/prefill";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI video generator", robots: { index: false, follow: false } };

export default async function VideoStudio({ searchParams }: { searchParams: Promise<QueryParams> }) {
  return (
    <GeneratorStudio
      kind="video"
      title="AI video generator"
      lead="Write a prompt, and add a start frame, an end frame or your own characters and products when the model takes them. The price shows before you generate."
      searchParams={await searchParams}
    />
  );
}
