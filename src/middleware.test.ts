import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

const req = (path: string, cookie?: string) => new NextRequest(`https://www.vidy.ai${path}`, { headers: cookie ? { cookie } : {} });
const location = (res: Response) => res.headers.get("location");

describe("middleware", () => {
  it("lets a signed-in user into the app over HTTPS, where the cookie has the __Secure- prefix", () => {
    expect(location(middleware(req("/app/tools", "__Secure-vidy.session_token=abc")))).toBeNull();
  });

  it("accepts the plain cookie name used over http in development", () => {
    expect(location(middleware(req("/app/tools", "vidy.session_token=abc")))).toBeNull();
  });

  it("sends signed-out visitors to sign in and back to the same page", () => {
    expect(location(middleware(req("/app/billing")))).toBe("https://www.vidy.ai/login?next=%2Fapp%2Fbilling");
  });

  it("sends a signed-out visitor with a prompt to sign up, keeping the query", () => {
    expect(location(middleware(req("/app/tools/text-to-video?prompt=a+cat")))).toBe(
      "https://www.vidy.ai/register?next=%2Fapp%2Ftools%2Ftext-to-video%3Fprompt%3Da%2Bcat",
    );
  });

  it("moves a signed-in user off the sign-in page without a redirect loop", () => {
    expect(location(middleware(req("/login", "__Secure-vidy.session_token=abc")))).toBe("https://www.vidy.ai/");
  });

  it("ignores other sites' cookies", () => {
    expect(location(middleware(req("/app", "better-auth.session_token=abc")))).toBe("https://www.vidy.ai/login?next=%2Fapp");
  });
});
