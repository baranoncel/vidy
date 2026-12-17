import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { cloudRenderConfig, runJobRequest } = await import("./cloud-render");

const KEY = JSON.stringify({ type: "service_account", project_id: "vidyai", private_key: "-----BEGIN PRIVATE KEY-----\nx\n-----END PRIVATE KEY-----\n", client_email: "render@vidyai.iam.gserviceaccount.com" });
const SECRET = "s".repeat(40);

describe("cloud render config", () => {
  it("is off until the key and a long enough secret are set", () => {
    expect(cloudRenderConfig({})).toBeNull();
    expect(cloudRenderConfig({ GCP_RENDER_SA_KEY: KEY })).toBeNull();
    expect(cloudRenderConfig({ GCP_RENDER_SA_KEY: KEY, RENDER_CALLBACK_SECRET: "short" })).toBeNull();
    expect(cloudRenderConfig({ GCP_RENDER_SA_KEY: "{bad", RENDER_CALLBACK_SECRET: SECRET })).toBeNull();
  });

  it("defaults the project, region and job", () => {
    expect(cloudRenderConfig({ GCP_RENDER_SA_KEY: KEY, RENDER_CALLBACK_SECRET: SECRET })).toMatchObject({ project: "vidyai", region: "europe-west1", job: "vidy-render" });
  });
});

describe("Cloud Run run-job request", () => {
  it("starts one task with the render's id and input in its env", () => {
    const { url, body } = runJobRequest({ project: "vidyai", region: "europe-west1", job: "vidy-render" }, "r1", "users/u/renders/r1/input.json");
    expect(url).toBe("https://run.googleapis.com/v2/projects/vidyai/locations/europe-west1/jobs/vidy-render:run");
    expect(body).toEqual({
      overrides: {
        taskCount: 1,
        containerOverrides: [{ env: [{ name: "RENDER_ID", value: "r1" }, { name: "RENDER_INPUT_KEY", value: "users/u/renders/r1/input.json" }] }],
      },
    });
  });
});
