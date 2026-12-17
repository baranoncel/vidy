import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FAL_TOOLS, UNTESTED_TOOL_MODELS, defaultValues, getToolModel, type Measured, type ToolModel, type Values } from "./fal-tools";

type JsonSchema = {
  type?: string;
  enum?: unknown[];
  anyOf?: JsonSchema[];
  allOf?: JsonSchema[];
  $ref?: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
  const?: unknown;
  items?: JsonSchema;
  properties?: Record<string, JsonSchema>;
  required?: string[];
};
type Contract = {
  input: { properties: Record<string, JsonSchema>; required: string[] };
  schemas: Record<string, JsonSchema>;
};

const schemaFile = (slug: string) => path.join(__dirname, "fal-schemas", `${slug.replaceAll("/", "__")}.json`);
const loadContract = (slug: string): Contract => JSON.parse(readFileSync(schemaFile(slug), "utf8"));

function check(value: unknown, schema: JsonSchema, contract: Contract, at: string): string[] {
  if (schema.$ref) return check(value, contract.schemas[schema.$ref.split("/").pop()!] ?? {}, contract, at);
  if (schema.anyOf) {
    const branches = schema.anyOf.map((sc) => check(value, sc, contract, at));
    return branches.some((e) => e.length === 0) ? [] : [`${at}: matches no anyOf branch (${branches.flat().join("; ")})`];
  }
  if (schema.allOf) return schema.allOf.flatMap((sc) => check(value, sc, contract, at));
  const errors: string[] = [];
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${at}: ${JSON.stringify(value)} not in ${JSON.stringify(schema.enum)}`);
  if (schema.const !== undefined && value !== schema.const) errors.push(`${at}: ${JSON.stringify(value)} is not ${JSON.stringify(schema.const)}`);
  switch (schema.type) {
    case "string":
      if (typeof value !== "string") errors.push(`${at}: expected string, got ${typeof value}`);
      else {
        if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${at}: shorter than ${schema.minLength}`);
        if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${at}: longer than ${schema.maxLength}`);
      }
      break;
    case "integer":
      if (!Number.isInteger(value)) errors.push(`${at}: expected integer, got ${JSON.stringify(value)}`);
      break;
    case "number":
      if (typeof value !== "number") errors.push(`${at}: expected number, got ${typeof value}`);
      break;
    case "boolean":
      if (typeof value !== "boolean") errors.push(`${at}: expected boolean`);
      break;
    case "null":
      if (value !== null) errors.push(`${at}: expected null`);
      break;
    case "array":
      if (!Array.isArray(value)) errors.push(`${at}: expected array`);
      else {
        if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${at}: fewer than ${schema.minItems} items`);
        if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${at}: more than ${schema.maxItems} items`);
        if (schema.items) value.forEach((item, i) => errors.push(...check(item, schema.items!, contract, `${at}[${i}]`)));
      }
      break;
    case "object":
      if (!value || typeof value !== "object" || Array.isArray(value)) errors.push(`${at}: expected object`);
      else if (schema.properties) {
        for (const [k, v] of Object.entries(value)) {
          const prop = schema.properties[k];
          if (!prop) errors.push(`${at}.${k}: unknown property`);
          else errors.push(...check(v, prop, contract, `${at}.${k}`));
        }
        for (const k of schema.required ?? []) if (!(k in value)) errors.push(`${at}: missing required "${k}"`);
      }
      break;
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${at}: ${value} < minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${at}: ${value} > maximum ${schema.maximum}`);
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) errors.push(`${at}: ${value} <= exclusive minimum ${schema.exclusiveMinimum}`);
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) errors.push(`${at}: ${value} >= exclusive maximum ${schema.exclusiveMaximum}`);
  }
  return errors;
}

function validate(model: ToolModel, values: Values, measured: Measured): string[] {
  const contract = loadContract(model.slug);
  const input = model.build(values, measured);
  const errors: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    const prop = contract.input.properties[key];
    if (!prop) errors.push(`unknown parameter "${key}"`);
    else errors.push(...check(value, prop, contract, key));
  }
  for (const key of contract.input.required) if (!(key in input)) errors.push(`missing required "${key}"`);
  return errors;
}

/** Fill every field: defaults plus sample prompt text and media URLs. */
function sampleValues(model: ToolModel): { values: Values; measured: Measured } {
  const values: Values = defaultValues(model);
  const measured: Measured = { mediaSeconds: {}, mediaKinds: {} };
  for (const f of model.fields) {
    if (f.kind === "prompt") values[f.name] = "A test prompt";
    if (f.kind === "media") {
      const kind = f.accept[0];
      const url = `https://media.example.com/sample.${kind === "image" ? "png" : kind === "video" ? "mp4" : "mp3"}`;
      values[f.name] = f.multiple ? [url] : url;
      measured.mediaSeconds[f.name] = 12;
      measured.mediaKinds[f.name] = kind;
    }
  }
  return { values, measured };
}

const allModels = [
  ...Object.values(FAL_TOOLS).flatMap((tool) => tool.models.map((model) => ({ tool, model }))),
  // Not offered until each has a real run, but checked the same way so they are ready.
  ...UNTESTED_TOOL_MODELS.map(({ toolId, model }) => ({ tool: { id: `${toolId} (untested)` }, model })),
];

describe.each(allModels)("$tool.id / $model.slug", ({ model }) => {
  it("has a stored fal schema", () => {
    expect(existsSync(schemaFile(model.slug)), `run the fal schema fetch for ${model.slug}`).toBe(true);
  });

  it("builds a valid fal input from defaults", () => {
    const { values, measured } = sampleValues(model);
    expect(validate(model, values, measured)).toEqual([]);
  });

  it("builds a valid fal input for every select option and number bound", () => {
    const { values, measured } = sampleValues(model);
    for (const f of model.fields) {
      const variants: Values[] = [];
      if (f.kind === "select") for (const o of f.options) variants.push({ ...values, [f.name]: o.value });
      if (f.kind === "number") variants.push({ ...values, [f.name]: f.min }, { ...values, [f.name]: f.max });
      if (f.kind === "toggle") variants.push({ ...values, [f.name]: !f.default });
      if (f.kind === "prompt" && !f.required) variants.push({ ...values, [f.name]: "" });
      // The longest prompt and the most files the form allows must still fit the schema.
      if (f.kind === "prompt") variants.push({ ...values, [f.name]: "x".repeat(f.maxLength) });
      if (f.kind === "media" && f.multiple) {
        const kind = f.accept[0];
        variants.push({ ...values, [f.name]: Array.from({ length: f.multiple }, (_, i) => `https://media.example.com/${i}.${kind === "image" ? "png" : "mp4"}`) });
      }
      for (const v of variants) expect(validate(model, v, measured), `${f.name}=${JSON.stringify(v[f.name]).slice(0, 80)}`).toEqual([]);
    }
  });

  it("estimates billable units", () => {
    const { values, measured } = sampleValues(model);
    const est = model.estimate(values, measured);
    for (const v of Object.values(est)) expect(Number.isFinite(v) && (v as number) > 0).toBe(true);
  });
});

describe("clean-audio", () => {
  it("sends video files as video_url and audio files as audio_url", () => {
    const model = FAL_TOOLS["clean-audio"].models[0];
    expect(model.build({ source: "https://x/a.mp4" }, { mediaSeconds: {}, mediaKinds: { source: "video" } })).toEqual({ video_url: "https://x/a.mp4" });
    expect(model.build({ source: "https://x/a.mp3" }, { mediaSeconds: {}, mediaKinds: { source: "audio" } })).toEqual({ audio_url: "https://x/a.mp3" });
  });
});

describe("the contract validator itself", () => {
  const kling = getToolModel(FAL_TOOLS["image-to-video"], "kling/v4/image-to-video");
  const seedance = getToolModel(FAL_TOOLS["image-to-video"], "bytedance/seedance-2.5/image-to-video");
  const measured: Measured = { mediaSeconds: {}, mediaKinds: {} };
  const withBuild = (build: ToolModel["build"]): ToolModel => ({ ...kling, build });

  it("rejects the old code's image_url for Kling image-to-video", () => {
    expect(validate(withBuild(() => ({ image_url: "https://x/a.png" })), {}, measured)).toEqual(
      expect.arrayContaining(['unknown parameter "image_url"', 'missing required "start_image_url"']),
    );
  });

  it("rejects a numeric duration where fal wants an enum string", () => {
    const errors = validate({ ...seedance, build: () => ({ image_url: "https://x/a.png", duration: 5 }) }, {}, measured);
    expect(errors.join()).toMatch(/duration/);
  });

  it("rejects a prompt longer than the schema allows", () => {
    const grok = getToolModel(FAL_TOOLS["text-to-video"], "xai/grok-imagine-video/v1.5/text-to-video");
    expect(validate(grok, { prompt: "x".repeat(4097) }, measured).join()).toMatch(/prompt: longer than 4096/);
  });

  it("rejects more files than the schema allows", () => {
    const grokRef = getToolModel(FAL_TOOLS["reference-to-video"], "xai/grok-imagine-video/v1.5/reference-to-video");
    const errors = validate(grokRef, { prompt: "x", images: Array.from({ length: 8 }, (_, i) => `https://x/${i}.png`) }, measured);
    expect(errors.join()).toMatch(/reference_image_urls: more than 7 items/);
  });

  it("rejects unknown properties inside objects", () => {
    const pix = getToolModel(FAL_TOOLS["reference-to-video"], "pixverse/v7/reference-to-video");
    const errors = validate({ ...pix, build: () => ({ prompt: "x", image_references: [{ url: "https://x/a.png" }] }) }, {}, measured);
    expect(errors.join()).toMatch(/image_references\[0\]\.url: unknown property/);
  });

  it("rejects out-of-range numbers", () => {
    const tts = FAL_TOOLS["text-to-speech"].models[0];
    const errors = validate({ ...tts, build: () => ({ text: "hi", speed: 3 }) }, {}, measured);
    expect(errors.join()).toMatch(/speed: 3 > maximum 1.2/);
  });
});
