import type { ToolPage } from "@/content/tools";

/** Where a tool page's main button takes the user inside the app. */
export function appHrefFor(tool: ToolPage): string {
  switch (tool.runner.kind) {
    case "fal":
      return `/app/tools/${tool.slug}`;
    case "agent-edit":
      return "/app/new?mode=edit";
    case "agent-generate":
      return "/app/create";
    case "editor":
      return `/app/new?intent=${encodeURIComponent(tool.runner.intent)}`;
    case "browser":
      return `/app/convert/${tool.slug}`;
    case "record":
      return `/app/record/${tool.runner.mode}`;
  }
}
