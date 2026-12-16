import { LIVE_TOOLS, TOOL_CATEGORIES } from "@/content/tools";

export interface NavLink {
  href: string;
  label: string;
  description?: string;
}

/** Header and footer links come from the live tool catalog, so no link points at an unpublished page. */
export function toolNavGroups(): { id: string; name: string; links: NavLink[] }[] {
  return TOOL_CATEGORIES.map((c) => ({
    id: c.id,
    name: c.name,
    links: LIVE_TOOLS.filter((t) => t.category === c.id).map((t) => ({ href: `/tools/${t.slug}`, label: t.name, description: t.tagline })),
  })).filter((g) => g.links.length > 0);
}

export function agentLinks(): NavLink[] {
  return LIVE_TOOLS.filter((t) => t.category === "agents").map((t) => ({ href: `/tools/${t.slug}`, label: t.name, description: t.tagline }));
}
