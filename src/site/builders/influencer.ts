/**
 * The AI influencer builder: a character's look as choices, turned into one
 * prompt for the image generator. Pure, so the page, tests and the example
 * run share the exact same text.
 */
import { option as o, pickOption, type BuilderChoice, type BuilderGroup } from "./types";

export type InfluencerChoice = BuilderChoice;

/** Nano Banana Pro: strong faces, readable detail and consistent edits later. */
export const INFLUENCER_MODEL = "fal-ai/nano-banana-pro";

export const INFLUENCER_GROUPS: BuilderGroup[] = [
  {
    id: "type",
    label: "Character",
    options: [
      o("photo", "Photoreal person", "photorealistic"),
      o("3d", "3D animated", "3D animated family-film style"),
      o("anime", "Anime", "hand-painted anime style"),
      o("mascot", "Animal mascot", "stylized 3D"),
    ],
  },
  {
    id: "gender",
    label: "Presents as",
    options: [o("woman", "Woman", "woman"), o("man", "Man", "man"), o("androgynous", "Androgynous", "androgynous person")],
  },
  {
    id: "age",
    label: "Age",
    options: [o("20s", "20s", "in their mid 20s"), o("30s", "30s", "in their 30s"), o("40s", "40s", "in their 40s"), o("60s", "60s", "in their 60s")],
  },
  {
    id: "skin",
    label: "Skin tone",
    options: [
      o("medium", "Medium", "medium skin tone"),
      o("fair", "Fair", "fair skin"),
      o("olive", "Olive", "olive skin"),
      o("tan", "Tan", "tan skin"),
      o("brown", "Brown", "brown skin"),
      o("deep", "Deep", "deep brown skin"),
    ],
  },
  {
    id: "hair",
    label: "Hair",
    options: [
      o("waves", "Long waves", "long soft brown waves"),
      o("bob", "Sleek bob", "a sleek black bob"),
      o("curls", "Curls", "voluminous natural curls"),
      o("braids", "Braids", "long box braids"),
      o("buzz", "Buzz cut", "a bleached buzz cut"),
      o("pixie", "Silver pixie", "a silver pixie cut"),
    ],
  },
  {
    id: "style",
    label: "Style",
    options: [
      o("street", "Streetwear", "oversized streetwear: a boxy hoodie, cargo pants and chunky sneakers"),
      o("luxury", "Quiet luxury", "quiet-luxury tailoring in camel and cream"),
      o("sport", "Sporty", "a matching athletic set and running shoes"),
      o("tech", "Tech minimal", "a black turtleneck and minimal silver jewelry"),
      o("y2k", "Y2K glam", "Y2K glam: a metallic top, tinted sunglasses and glossy lips"),
      o("cottage", "Cottagecore", "a floral linen dress and a woven straw bag"),
      o("business", "Business", "a sharp navy suit"),
    ],
  },
  {
    id: "detail",
    label: "Detail",
    options: [
      o("none", "None", ""),
      o("freckles", "Freckles", "with freckles"),
      o("glasses", "Glasses", "with round tortoiseshell glasses"),
      o("tattoos", "Tattoos", "with fine-line tattoos on the forearms"),
      o("beard", "Beard", "with a neatly trimmed beard"),
    ],
  },
  {
    id: "setting",
    label: "Setting",
    options: [
      o("studio", "Studio", "against a seamless warm gray studio backdrop with soft key light"),
      o("street", "City street", "on a city street at golden hour with soft background blur"),
      o("cafe", "Cafe", "in a sunlit cafe with plants and soft window light"),
      o("beach", "Beach", "on a beach at sunset with warm rim light"),
      o("gym", "Gym", "in a bright modern gym"),
      o("home", "Cozy home", "in a cozy living room with warm lamps"),
    ],
  },
  {
    id: "shot",
    label: "Shot",
    options: [
      o("half", "Half body", "half-body shot, looking at the camera with a relaxed smile"),
      o("portrait", "Portrait", "close portrait, looking at the camera with a confident expression"),
      o("full", "Full body", "full-body shot, standing with a natural pose"),
      o("selfie", "Selfie", "phone selfie at arm's length, candid and natural"),
    ],
  },
];

const pick = (choice: InfluencerChoice, id: string) => pickOption(INFLUENCER_GROUPS, choice, id);

/** The prompt for a set of choices; unknown values fall back to each group's first option. */
export function influencerPrompt(choice: InfluencerChoice): string {
  const t = (id: string) => pick(choice, id).text;
  const type = pick(choice, "type").value;
  const subject =
    type === "mascot"
      ? `a charismatic anthropomorphic capybara mascot with expressive eyes, dressed in ${t("style")}`
      : `${/^[aeiou]/i.test(t("gender")) ? "an" : "a"} ${t("gender")} ${t("age")} with ${t("skin")} and ${t("hair")}${t("detail") ? `, ${t("detail")}` : ""}, wearing ${t("style")}`;
  const finish = type === "photo" ? "natural skin texture, sharp focus, 85mm lens, editorial social media photo" : "clean lighting, detailed, appealing character design";
  return `${t("type")} portrait of an original social media influencer character: ${subject}, ${t("setting")}, ${t("shot")}, ${finish}, no text, no logos`.replace(/\s+/g, " ");
}
