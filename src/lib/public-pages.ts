import { modelDescription, modelPages as modelCatalog, modelTitle } from "@/content/models";
import { TEMPLATE_CATEGORIES } from "@/content/template-categories";
import { TEMPLATES, templateTitle, templatesInCategory } from "@/content/templates";
import { LIVE_TOOLS } from "@/content/tools";
import { LAUNCH_DISCOUNT_PERCENT, PLAN_ORDER, PLANS, formatPrice } from "./plans";

export interface PublicPage {
  path: string;
  title: string;
  description: string;
  priority: number;
  changeFrequency: "weekly" | "monthly" | "yearly";
}

/**
 * "Start free with 500 computational credits. Launch prices, 40% off the regular $15, $49 and $165: Starter $9, ..."
 * Read from PLANS so the prices in search results always match the pricing page.
 */
function pricingDescription(): string {
  const paid = PLAN_ORDER.map((id) => PLANS[id]).filter((p) => p.regularPriceUsdCents);
  const and = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items.join(""));
  const regular = and(paid.map((p) => formatPrice(p.regularPriceUsdCents!)));
  const launch = paid.map((p) => `${p.name} ${formatPrice(p.priceUsdCents)}`).join(", ");
  return `Start free with 500 computational credits. Launch prices, ${LAUNCH_DISCOUNT_PERCENT}% off the regular ${regular}: ${launch} a month.`;
}

/**
 * Every indexable page. The sitemap, llms.txt and the SEO crawl all read
 * this list, so a page cannot be in one and missing from another.
 */
export const STATIC_PAGES: PublicPage[] = [
  {
    path: "/",
    title: "Vidy: AI Video Generator with Kling 4.0, Seedance 2.5 and More",
    description: "Make AI videos and images from a prompt with Kling 4.0, Seedance 2.5, MiniMax H3, Grok Imagine and FLUX 3.1. See the price before you generate.",
    priority: 1,
    changeFrequency: "weekly",
  },
  {
    path: "/pricing",
    title: "Pricing",
    description: pricingDescription(),
    priority: 0.8,
    changeFrequency: "monthly",
  },
  {
    path: "/tools",
    title: "AI Video Tools",
    description: "Every Vidy tool in one place: AI text to video, image to video, image generation and editing, background removal and transcription.",
    priority: 0.9,
    changeFrequency: "weekly",
  },
  {
    path: "/models",
    title: "AI Video and Image Models: Kling, Veo, Seedance and More",
    description: "Every AI video and image model in Vidy, with the inputs each one takes, its top quality and clip length, and real results made with it.",
    priority: 0.9,
    changeFrequency: "weekly",
  },
  {
    path: "/app/editor/new",
    title: "AI Video Agent: Edit and Make Videos by Chatting",
    description: "Drop a video or describe one and say the edit. Vidy's AI video agent cuts, captions, reframes and adds stock footage, voiceover and music on a real timeline.",
    priority: 0.9,
    changeFrequency: "weekly",
  },
  {
    path: "/templates",
    title: "AI Video and Image Templates",
    description: "AI video and image templates with the exact prompt, model and settings behind each real result. Open one in Vidy and make it your own.",
    priority: 0.85,
    changeFrequency: "weekly",
  },
  { path: "/terms", title: "Terms of Service", description: "The terms that apply when you use Vidy, including accounts, computational credits, subscriptions, acceptable use and content ownership.", priority: 0.2, changeFrequency: "yearly" },
  { path: "/privacy", title: "Privacy Policy", description: "What data Vidy collects, why, how long it is kept, which processors handle it and how to exercise your privacy rights.", priority: 0.2, changeFrequency: "yearly" },
  { path: "/refund", title: "Refund Policy", description: "When Vidy refunds subscriptions and computational credit purchases, how automatic refunds for failed AI runs work and how to request one.", priority: 0.2, changeFrequency: "yearly" },
];

export function toolPages(): PublicPage[] {
  return LIVE_TOOLS.map((t) => ({
    path: `/tools/${t.slug}`,
    title: t.title,
    description: t.description,
    priority: t.category === "agents" ? 0.95 : 0.85,
    changeFrequency: "weekly",
  }));
}

export function templatePages(): PublicPage[] {
  return TEMPLATES.map((t) => ({
    path: `/templates/${t.slug}`,
    title: templateTitle(t),
    description: t.description,
    priority: 0.7,
    changeFrequency: "monthly",
  }));
}

/** One page per template category that has templates. */
export function categoryPages(): PublicPage[] {
  return TEMPLATE_CATEGORIES.filter((c) => templatesInCategory(c.id).length).map((c) => ({
    path: `/templates/category/${c.id}`,
    title: c.title,
    description: c.description,
    priority: 0.8,
    changeFrequency: "weekly",
  }));
}

/** One page per model family. */
export function modelPages(): PublicPage[] {
  return modelCatalog().map((m) => ({
    path: `/models/${m.slug}`,
    title: modelTitle(m),
    description: modelDescription(m),
    priority: 0.85,
    changeFrequency: "weekly",
  }));
}

export function allPublicPages(): PublicPage[] {
  return [...STATIC_PAGES, ...toolPages(), ...modelPages(), ...categoryPages(), ...templatePages()];
}
