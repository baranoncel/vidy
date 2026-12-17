import { FAL_TOOLS, getToolModel } from "@/lib/tools/fal-tools";

/** The kinds of media a tool model takes as input: a field named "video" takes video, audio fields are not shown media, other media fields take images. */
export function acceptedInputKinds(toolId: string, model: string): Set<"image" | "video"> {
  const fields = getToolModel(FAL_TOOLS[toolId], model).fields;
  const kinds = new Set<"image" | "video">();
  for (const f of fields) {
    if (f.kind !== "media" || f.name === "audio") continue;
    kinds.add(f.name === "video" ? "video" : "image");
  }
  return kinds;
}
