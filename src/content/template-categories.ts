/**
 * Template categories, in gallery order. Each one has its own page at
 * /templates/category/<id>, so the copy here is written for search as well as
 * for people browsing.
 */
export type TemplateCategoryId =
  | "viral-effects"
  | "ugc-ads"
  | "product-ads"
  | "transformations"
  | "fashion-editorial"
  | "studio-portraits"
  | "music-video"
  | "dance"
  | "short-drama"
  | "cinematic"
  | "action"
  | "anime"
  | "3d-animation"
  | "fantasy"
  | "horror"
  | "pets"
  | "faceless-pov"
  | "asmr"
  | "stop-motion"
  | "camera-moves"
  | "sports"
  | "food"
  | "travel"
  | "real-estate"
  | "retro"
  | "art-styles"
  | "posters"
  | "graphic-design"
  | "infographics"
  | "characters-storyboards"
  | "photoreal";

export interface TemplateCategory {
  id: TemplateCategoryId;
  /** Chip and heading text. */
  name: string;
  /** Page title before " | Vidy"; 56 characters at most. */
  title: string;
  /** One or two sentences under the heading. */
  intro: string;
  /** Meta description, 110 to 160 characters. */
  description: string;
}

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  {
    id: "viral-effects",
    name: "Viral effects",
    title: "Viral AI video effects from one photo",
    intro: "One photo in, a shareable effect out: inflate, melt, squish, float away and more. Each preview started from the photo shown with it.",
    description: "Viral AI video effect templates: upload one photo and make it inflate, melt, squish or float away. Real results with the exact prompt and model.",
  },
  {
    id: "ugc-ads",
    name: "UGC ads",
    title: "UGC ad templates: AI creator videos",
    intro: "Creator-style vertical ads with a spoken line: unboxings, reviews, routines and problem-solution hooks for Reels, TikTok and Shorts.",
    description: "UGC ad templates for AI video: unboxings, honest reviews, routines and hooks in 9:16 with speech. Open one, change the product and generate.",
  },
  {
    id: "product-ads",
    name: "Product ads",
    title: "AI product ad and commercial templates",
    intro: "Studio packshots, splashes, reveals and turntables for any product, as video or still. Swap in your product and keep the light.",
    description: "AI product ad templates: splashes, reveals, turntables and studio packshots as video or image. See each real result, its prompt and the model.",
  },
  {
    id: "transformations",
    name: "Transformations",
    title: "AI transformation and before-after templates",
    intro: "Before and after, day to night, sketch to photo, season changes and morphs, from one photo or a first and last frame.",
    description: "AI transformation templates: before and after, day to night, sketch to photo and morphs from your own photo. Real previews with exact prompts.",
  },
  {
    id: "fashion-editorial",
    name: "Fashion editorial",
    title: "AI fashion editorial and lookbook templates",
    intro: "Runway walks, lookbooks, collage fit checks and magazine covers, made as video or as stills.",
    description: "AI fashion templates: runway walks, lookbooks, editorial stills and fit checks as video or image. Each shows the real result, prompt and model.",
  },
  {
    id: "studio-portraits",
    name: "Studio portraits",
    title: "AI portrait and headshot templates",
    intro: "Headshots, beauty light, black and white, gels and film looks, generated or made from your own photo.",
    description: "AI portrait templates: headshots, studio light, black and white and film looks, generated or from your photo. Real results with the full prompt.",
  },
  {
    id: "music-video",
    name: "Music video",
    title: "AI music video templates",
    intro: "Performance shots, neon tunnels, night drives and stage lights for songs, lyric clips and visualizers.",
    description: "AI music video templates: performance shots, neon light, night drives and stage scenes. See the real clip, the prompt and the model behind it.",
  },
  {
    id: "dance",
    name: "Dance",
    title: "AI dance video templates",
    intro: "Street dance, ballroom, robot moves and dance trends, from a written scene or from your own photo.",
    description: "AI dance video templates: street dance, ballroom, robot moves and trends from a prompt or your photo. Real results with the exact settings.",
  },
  {
    id: "short-drama",
    name: "Short drama",
    title: "AI short drama templates with dialogue",
    intro: "Vertical micro-drama beats with spoken lines: reveals, confessions, betrayals and cliffhangers.",
    description: "AI short drama templates: vertical micro-drama scenes with spoken dialogue, reveals and cliffhangers. See each real clip and its full prompt.",
  },
  {
    id: "cinematic",
    name: "Cinematic",
    title: "Cinematic AI video and film look templates",
    intro: "Film looks and shots: noir, sci-fi corridors, one-take tracking shots, anamorphic nights and film stills.",
    description: "Cinematic AI templates: noir, sci-fi, tracking shots, anamorphic night scenes and film stills. Real results with the prompt, model and settings.",
  },
  {
    id: "action",
    name: "Action",
    title: "AI action scene templates",
    intro: "Chases, parkour, jumps, dogfights and escapes, written as one clean shot.",
    description: "AI action video templates: car chases, parkour, stunts, dogfights and escapes written as one shot. See the real clip, the prompt and the model.",
  },
  {
    id: "anime",
    name: "Anime",
    title: "AI anime video and image templates",
    intro: "Hand-painted countryside, mecha launches, magical transformations and photo to anime.",
    description: "AI anime templates: hand-painted scenes, mecha, transformations and photo to anime as video or image. Real results with the exact prompt.",
  },
  {
    id: "3d-animation",
    name: "3D animation",
    title: "3D animated film style AI templates",
    intro: "The soft, warm look of a 3D animated family film: little robots, talking objects and your photo as a 3D character.",
    description: "3D animation AI templates in a family-film style: characters, talking objects and your photo as a 3D figure. See each real result and prompt.",
  },
  {
    id: "fantasy",
    name: "Fantasy and sci-fi",
    title: "AI fantasy and sci-fi templates",
    intro: "Floating islands, portals, dragons, alien markets and space stations, as video or image.",
    description: "AI fantasy and sci-fi templates: floating islands, portals, dragons and space scenes as video or image. Real results with the full prompt.",
  },
  {
    id: "horror",
    name: "Horror",
    title: "AI horror and Halloween video templates",
    intro: "Haunted hallways, flickering lights, fog and jump scares, kept spooky rather than gory.",
    description: "AI horror and Halloween templates: haunted hallways, fog, ghosts and jump scares without gore. See each real clip, its prompt and the model.",
  },
  {
    id: "pets",
    name: "Pets",
    title: "AI pet video templates",
    intro: "Surfing dogs, office cats, talking pets and royal pet portraits, from a prompt or your pet's photo.",
    description: "AI pet video templates: surfing dogs, talking cats, pet portraits and your pet's photo brought to life. Real results with the exact prompt.",
  },
  {
    id: "faceless-pov",
    name: "Faceless POV",
    title: "Faceless POV video templates for AI",
    intro: "Hands-only and point-of-view shots for faceless channels: coffee, desks, markets, drives and routines.",
    description: "Faceless POV templates for AI video: hands-only and point-of-view shots of coffee, desks, drives and routines. See each real clip and prompt.",
  },
  {
    id: "asmr",
    name: "ASMR",
    title: "AI ASMR and oddly satisfying templates",
    intro: "Slicing, crunching, pouring and pressing, with the sound generated with the picture.",
    description: "AI ASMR templates: slicing, crunching, pouring and oddly satisfying close-ups with generated sound. Real results with the prompt and model.",
  },
  {
    id: "stop-motion",
    name: "Stop motion",
    title: "AI stop motion and claymation templates",
    intro: "Clay, felt, paper and cardboard worlds with the stepped motion of handmade animation.",
    description: "AI stop motion templates: claymation, felt, paper craft and cardboard worlds with handmade motion. See the real clip and the exact prompt.",
  },
  {
    id: "camera-moves",
    name: "Camera moves",
    title: "AI camera move templates for any photo",
    intro: "Dolly zoom, crane up, orbit, whip pan and parallax applied to a still photo.",
    description: "AI camera move templates: dolly zoom, crane, orbit, whip pan and parallax applied to your photo. Real results with the prompt and model used.",
  },
  {
    id: "sports",
    name: "Sports",
    title: "AI sports video templates",
    intro: "Dunks, goals, surf barrels, ski jumps and pit stops in slow motion or full speed.",
    description: "AI sports video templates: dunks, goals, surfing, skating and slow motion moments. See each real clip with its full prompt, model and settings.",
  },
  {
    id: "food",
    name: "Food",
    title: "AI food video and photo templates",
    intro: "Cheese pulls, pours, plating and macro B-roll for menus, ads and recipe videos.",
    description: "AI food templates: cheese pulls, pours, plating and macro B-roll as video or photo. Real results with the exact prompt, model and settings.",
  },
  {
    id: "travel",
    name: "Travel and nature",
    title: "AI travel and nature video templates",
    intro: "Drone reveals, timelapses, northern lights, waterfalls and road trips.",
    description: "AI travel and nature templates: drone reveals, timelapses, waterfalls and road trips as video. See each real clip with its prompt and model.",
  },
  {
    id: "real-estate",
    name: "Real estate",
    title: "AI real estate video and staging templates",
    intro: "Walkthroughs, dusk exteriors, drone pull-backs and virtual staging of empty rooms.",
    description: "AI real estate templates: walkthroughs, dusk exteriors, drone shots and virtual staging of empty rooms. Real results with the exact prompt.",
  },
  {
    id: "retro",
    name: "Retro",
    title: "Retro, VHS and film look AI templates",
    intro: "VHS home video, 16 mm film, Y2K digicam, polaroid and old broadcast looks.",
    description: "Retro AI templates: VHS, 16 mm film, Y2K digicam, polaroid and old TV looks as video or image. See each real result and the prompt behind it.",
  },
  {
    id: "art-styles",
    name: "Art styles",
    title: "AI art style templates: photo to art",
    intro: "Watercolor, oil, woodblock, pop art, pixel art and more, generated or made from your photo.",
    description: "AI art style templates: turn a photo into watercolor, oil, woodblock, pop art or pixel art, or generate one. Real results with the full prompt.",
  },
  {
    id: "posters",
    name: "Posters",
    title: "AI poster templates with real text",
    intro: "Movie, concert, travel and event posters with short headlines the model spells out.",
    description: "AI poster templates: movie, concert, travel and event posters with readable headlines. See each real result with its prompt and the model.",
  },
  {
    id: "graphic-design",
    name: "Graphic design",
    title: "AI graphic design templates",
    intro: "Logo concepts, icons, stickers, packaging, thumbnails and merch graphics.",
    description: "AI graphic design templates: logo concepts, icons, stickers, packaging and thumbnails. Real results with the exact prompt, model and settings.",
  },
  {
    id: "infographics",
    name: "Infographics",
    title: "AI infographic templates",
    intro: "Recipe cards, timelines, comparisons and how-it-works diagrams with short labels.",
    description: "AI infographic templates: recipe cards, timelines, comparisons and how-it-works diagrams with short labels. See each real result and prompt.",
  },
  {
    id: "characters-storyboards",
    name: "Characters and storyboards",
    title: "AI character sheet and storyboard templates",
    intro: "Turnarounds, expression sheets, storyboards and comic strips that keep one character consistent.",
    description: "AI character and storyboard templates: turnarounds, expression sheets, storyboards and comic strips. Real results with the prompt and model.",
  },
  {
    id: "photoreal",
    name: "Photorealistic",
    title: "Photorealistic AI image templates",
    intro: "Street, macro, aerial, wildlife and interior photos that read as real photography.",
    description: "Photorealistic AI image templates: street, macro, aerial, wildlife and interior photos. See each real result with the prompt, model and settings.",
  },
];

const BY_ID = new Map(TEMPLATE_CATEGORIES.map((c) => [c.id, c]));

export function getTemplateCategory(id: string): TemplateCategory | null {
  return BY_ID.get(id as TemplateCategoryId) ?? null;
}
