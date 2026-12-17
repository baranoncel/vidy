import type { ToolPage } from "@/content/tools";
import { generatorPath } from "@/lib/tools/generator";

/** Where a tool page's main button takes the user inside the app. */
export function appHrefFor(tool: ToolPage): string {
  if (tool.runner.kind === "fal") {
    const merged = generatorPath(tool.runner.toolId);
    if (merged) return merged;
  }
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
    case "studio":
      return tool.runner.path;
  }
}
