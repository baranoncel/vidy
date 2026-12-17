import type { ToolPage } from "@/content/tools";

/** Where a tool page's main button takes the user inside the app. */
export function appHrefFor(tool: ToolPage): string {
  if (tool.methods?.length && tool.runner.kind === "fal") return "/app/video";
  switch (tool.runner.kind) {
    case "fal":
      return `/app/tools/${tool.slug}`;
    case "agent-edit":
      return "/app/editor/new";
    case "agent-generate":
      return "/app/create";
    case "editor":
      return `/app/new?intent=${encodeURIComponent(tool.runner.intent)}`;
    case "builder":
      return `/tools/${tool.slug}`;
    case "browser":
      return `/app/convert/${tool.slug}`;
    case "record":
      return `/app/record/${tool.runner.mode}`;
  }
}
