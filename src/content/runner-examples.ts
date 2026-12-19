import { ALL_MEDIA, showcaseFor, showcaseItem, showcaseMedia, showcaseStill, type Settings, type ShowcaseItem } from "./showcase";
import { audioExamplesFor, type AudioExample } from "./audio-examples";
import { getTemplate } from "./templates";

/** A finished run shown in a tool's empty result panel; plain data so it can cross to the client. */
export interface RunnerExample {
  id: string;
  kind: "video" | "image" | "audio";
  title: string;
  prompt: string;
  model: string;
  settings: Settings;
  /** The video file, or the full image. */
  src: string;
  /** A still: the poster of a video, the thumbnail of an image. */
  still: string;
  width: number;
  height: number;
  /** Still of the file the run started from, for edits and image to video. */
  before?: string;
  /** The template that opens this run, when there is one. */
  templateSlug?: string;
  /** The video has an audible soundtrack. */
  sound?: boolean;
  /** Length of an audio example, in seconds. */
  seconds?: number;
}

const EXAMPLE_LIMIT = 6;

/** A showcase run as plain example data. */
export function toExample(item: ShowcaseItem): RunnerExample {
  const media = showcaseMedia(item);
  const slug = item.id.startsWith("t-") ? item.id.slice(2) : null;
  return {
    id: item.id,
    kind: item.kind,
    title: item.title,
    prompt: item.prompt,
    model: item.model,
    settings: item.settings,
    src: media.video ?? media.image!,
    still: showcaseStill(item),
    width: item.width,
    height: item.height,
    before: item.fromCopy?.still ?? (item.from ? showcaseStill(showcaseItem(item.from)) : undefined),
    templateSlug: slug && getTemplate(slug) ? slug : undefined,
    sound: item.kind === "video" && item.sound === true,
  };
}

/** A real audio run as plain example data: no picture, so no still or size. */
function audioExample(a: AudioExample): RunnerExample {
  return { id: a.id, kind: "audio", title: a.title, prompt: a.prompt, model: a.model, settings: a.settings, src: a.src, still: "", width: 0, height: 0, seconds: a.seconds };
}

/** Real runs of a fal tool: its hand-picked examples first, then template previews made with it. */
export function runnerExamples(toolId: string, limit = EXAMPLE_LIMIT): RunnerExample[] {
  const audio = audioExamplesFor(toolId);
  if (audio.length) return audio.slice(0, limit).map(audioExample);
  const own = showcaseFor(toolId);
  const fromTemplates = ALL_MEDIA.filter((x) => x.id.startsWith("t-") && x.toolId === toolId && !own.includes(x));
  return [...own, ...fromTemplates].slice(0, limit).map(toExample);
}
