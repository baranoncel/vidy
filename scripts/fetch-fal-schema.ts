/**
 * Store a fal endpoint's input/output contract in src/lib/tools/fal-schemas,
 * where fal-tools.test.ts checks every tool model's request against it.
 *
 *   pnpm tsx scripts/fetch-fal-schema.ts <endpoint-id> [<endpoint-id> ...]
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

type Schema = { properties?: Record<string, unknown>; required?: string[] };
type OpenApi = {
  paths: Record<string, { post?: { requestBody?: { content: Record<string, { schema: { $ref: string } }> } }; get?: { responses: Record<string, { content?: Record<string, { schema: { $ref: string } }> }> } }>;
  components: { schemas: Record<string, Schema> };
};

const refName = (ref: string) => ref.split("/").pop()!;

async function fetchContract(endpoint: string) {
  const res = await fetch(`https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=${encodeURIComponent(endpoint)}`);
  if (!res.ok) throw new Error(`${endpoint}: OpenAPI request failed with ${res.status}`);
  const api = (await res.json()) as OpenApi;
  const inputRef = api.paths[`/${endpoint}`]?.post?.requestBody?.content["application/json"]?.schema.$ref;
  const outputRef = api.paths[`/${endpoint}/requests/{request_id}`]?.get?.responses["200"]?.content?.["application/json"]?.schema.$ref;
  if (!inputRef || !outputRef) throw new Error(`${endpoint}: input or output schema not found`);
  const pick = (s: Schema) => ({ properties: s.properties ?? {}, required: s.required ?? [] });
  const used = new Set(["QueueStatus", refName(inputRef), refName(outputRef)]);
  const schemas = Object.fromEntries(Object.entries(api.components.schemas).filter(([name]) => !used.has(name)));
  return { endpoint, input: pick(api.components.schemas[refName(inputRef)]), output: pick(api.components.schemas[refName(outputRef)]), schemas };
}

async function main() {
  const endpoints = process.argv.slice(2);
  if (!endpoints.length) throw new Error("Pass at least one endpoint id");
  for (const endpoint of endpoints) {
    const contract = await fetchContract(endpoint);
    const file = path.join("src/lib/tools/fal-schemas", `${endpoint.replaceAll("/", "__")}.json`);
    writeFileSync(file, `${JSON.stringify(contract, null, 2)}\n`);
    process.stdout.write(`wrote ${file}\n`);
  }
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
