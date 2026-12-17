/**
 * The AI ad builder: a product video ad as choices, turned into one prompt
 * for image to video. The user's own product photo is the first frame, so
 * the prompt refers to "the product in the image" and asks to keep it exact.
 */
import { option as o, pickOption, type BuilderChoice, type BuilderGroup } from "./types";

/** Seedance 2.5: natural motion from one image, with generated sound. */
export const AD_MODEL = "bytedance/seedance-2.5/image-to-video";

export const AD_GROUPS: BuilderGroup[] = [
  {
    id: "product",
    label: "Product",
    options: [
      o("skincare", "Skincare", "skincare bottle"),
      o("sneaker", "Sneaker", "sneaker"),
      o("headphones", "Headphones", "pair of headphones"),
      o("perfume", "Perfume", "perfume bottle"),
      o("drink", "Drink", "drink can"),
      o("watch", "Watch", "wristwatch"),
      o("snack", "Snack", "snack package"),
      o("gadget", "Gadget", "gadget"),
    ],
  },
  {
    id: "style",
    label: "Ad style",
    options: [
      o("ugc", "UGC review", "A friendly person picks up the {p} and shows it to a phone camera with an excited smile, handheld selfie-style footage"),
      o("unboxing", "Unboxing", "Hands open a clean box, lift out the {p} and turn it toward the camera"),
      o("luxury", "Luxury reveal", "A slow cinematic reveal: the {p} emerges from soft shadow as a rim light glides across it"),
      o("dynamic", "Dynamic", "The {p} spins through the air in slow motion with bursts of color powder around it"),
      o("turntable", "Turntable", "The {p} rotates slowly on a turntable while the camera orbits around it"),
      o("lifestyle", "Lifestyle", "A person enjoys the {p} naturally in an everyday moment"),
    ],
  },
  {
    id: "hook",
    label: "Opening hook",
    options: [
      o("macro", "Macro detail", "Open on an extreme close-up of the product's details, then pull back"),
      o("zoom", "Punch-in zoom", "Start with a fast punch-in zoom toward the product"),
      o("grab", "Hand grab", "A hand reaches into frame and grabs the product in the first second"),
      o("drop", "Drop in", "The product drops into frame and lands with a soft bounce"),
      o("sweep", "Light sweep", "A bright light sweep reveals the product"),
    ],
  },
  {
    id: "setting",
    label: "Setting",
    options: [
      o("studio", "Clean studio", "in a bright seamless studio with soft shadows"),
      o("bathroom", "Bathroom", "on a sunlit marble bathroom counter with plants"),
      o("kitchen", "Kitchen", "in a warm modern kitchen"),
      o("street", "City street", "on a city street at golden hour"),
      o("gym", "Gym", "in a bright modern gym"),
      o("beach", "Beach", "on a sunny beach"),
      o("dark", "Dark luxury", "on a dark set with glossy black surfaces and warm accent light"),
    ],
  },
  {
    id: "sound",
    label: "Sound",
    options: [
      o("music", "Upbeat music", "Upbeat modern music"),
      o("natural", "Natural sound", "Natural sounds only, no music"),
      o("asmr", "ASMR", "Soft ASMR sounds: taps, clicks and rustling, no music"),
    ],
  },
  {
    id: "length",
    label: "Length",
    options: [o("5", "5 seconds", ""), o("10", "10 seconds", "")],
  },
];

const pick = (choice: BuilderChoice, id: string) => pickOption(AD_GROUPS, choice, id);

/** The prompt for a set of choices; unknown values fall back to each group's first option. */
export function adPrompt(choice: BuilderChoice): string {
  const product = pick(choice, "product").text;
  const action = pick(choice, "style").text.replaceAll("{p}", product);
  return [
    `Product video ad for the ${product} in the image.`,
    `${pick(choice, "hook").text}.`,
    `${action}, ${pick(choice, "setting").text}.`,
    `${pick(choice, "sound").text}.`,
    "Keep the product's exact shape, colors, label and logo unchanged. Sharp focus on the product, commercial lighting, smooth camera, no added text.",
  ].join(" ");
}

/** The video length the choices ask for, in seconds, as the form expects it. */
export const adDuration = (choice: BuilderChoice): string => pick(choice, "length").value;
