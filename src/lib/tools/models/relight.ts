/**
 * Photo relighting models (checked 2026-12-17). Every option list is copied
 * from the endpoint's schema in ../fal-schemas. Bria FIBO Edit Relight costs
 * $0.04 per image (fal's per_image row) and visibly relit the test portrait.
 * Left out after a real run on 2026-12-17: IC-Light v2 (fal answers 410, the
 * endpoint is retired) and Image Apps Relighting (the rim-light output was
 * almost identical to the input). Neither model takes a brightness or colour
 * temperature number: light colour comes from the light type.
 */
import type { ToolModel } from "../fal-tools";
import { media, s, select } from "../field-helpers";

const photo = media("image", "Photo", ["image"]);
const words = (v: string) => {
  const text = v.replaceAll("_", " ").replaceAll("-", " ");
  return text[0].toUpperCase() + text.slice(1);
};

const BRIA_DIRECTIONS = ["front", "side", "bottom", "top-down"] as const;
const BRIA_LIGHT_TYPES = [
  "soft overcast daylight lighting",
  "midday",
  "blue hour light",
  "low-angle sunlight",
  "sunrise light",
  "spotlight on subject",
  "overcast light",
  "cloud-filtered lighting",
  "fog-diffused lighting",
  "side lighting",
  "moonlight lighting",
  "starlight nighttime",
  "soft bokeh lighting",
  "harsh studio lighting",
] as const;


export const RELIGHT_MODELS: ToolModel[] = [
  {
    slug: "bria/fibo-edit/relight",
    label: "Bria FIBO Relight",
    note: "Pick where the light comes from and its type. Keeps the photo as it is.",
    fields: [
      photo,
      select("direction", "Light from", BRIA_DIRECTIONS, "side", words),
      select("light", "Light type", BRIA_LIGHT_TYPES, "low-angle sunlight", words),
    ],
    build: (v) => ({ image_url: s(v.image), light_direction: s(v.direction, "side"), light_type: s(v.light, "low-angle sunlight") }),
    estimate: () => ({ numImages: 1 }),
  },
];
