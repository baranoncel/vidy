import { describe, expect, it, vi } from "vitest";
import { addAsset, addItem, createEmptyProject, newMediaItem } from "@/editor/model";

vi.mock("server-only", () => ({}));
const create = vi.fn();
vi.mock("@/lib/openai", () => ({ requireOpenAI: () => ({ responses: { create } }) }));

const { EDITOR_MODEL, EditorTurnError, failedTurnCharge, runEditorAgent, usageUsd } = await import("./agent");

function project() {
  let p = createEmptyProject({ id: "p", name: "Talk" });
  p = addAsset(p, { asset: { id: "vid", kind: "video", name: "talk.mp4", src: "https://cdn.example.com/talk.mp4", durationMs: 10_000, width: 1920, height: 1080, hasAudio: true } });
  return addItem(p, { item: newMediaItem({ assetId: "vid", duration: 10_000, id: "clip" }) });
}

const coins = (usd: number) => Math.ceil(usd * 2500);

describe("a failed editor turn (L3)", () => {
  it("reports the usage of the rounds that ran when a later round fails", async () => {
    create.mockReset();
    create
      .mockResolvedValueOnce({
        usage: { input_tokens: 20_000, output_tokens: 800, input_tokens_details: { cached_tokens: 0 } },
        output: [{ type: "function_call", name: "no_such_tool", arguments: "{}", call_id: "c1" }],
        output_text: "",
      })
      .mockRejectedValueOnce(new Error("OpenAI 500"));
    const err = await runEditorAgent({ project: project(), history: [], message: "tighten it", budgetUsd: 2, userId: "u1" }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(EditorTurnError);
    const usd = usageUsd(EDITOR_MODEL, { inputTokens: 20_000, cachedTokens: 0, outputTokens: 800 });
    expect((err as InstanceType<typeof EditorTurnError>).usd).toBeCloseTo(usd);
    expect(failedTurnCharge(5000, err, coins)).toBe(coins(usd));
  });

  it("charges nothing when the first round fails", async () => {
    create.mockReset();
    create.mockRejectedValueOnce(new Error("OpenAI 500"));
    const err = await runEditorAgent({ project: project(), history: [], message: "tighten it", budgetUsd: 2, userId: "u1" }).catch((e: unknown) => e);
    expect(failedTurnCharge(5000, err, coins)).toBe(0);
  });

  it("never keeps more than the hold, and nothing for other errors", () => {
    expect(failedTurnCharge(100, new EditorTurnError(new Error("x"), { inputTokens: 1, cachedTokens: 0, outputTokens: 1 }, 10), coins)).toBe(100);
    expect(failedTurnCharge(100, new Error("x"), coins)).toBe(0);
  });
});
