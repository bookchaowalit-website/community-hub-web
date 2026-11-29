import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { DEFAULT_SITE_URL, SITE_URL } from "@/lib/site";

// Drops the AI training opt-out rule (the first rule, ai-training-opt-out) so the assertions
// below keep checking the site's own robots rules; the opt-out itself is tested at the end.
function stripAiOptOut<T extends { rules?: unknown }>(result: T): T {
  const rules = (Array.isArray(result.rules) ? result.rules : [result.rules]).slice(1);
  return { ...result, rules: rules.length === 1 ? rules[0] : rules } as T;
}


describe("site origin", () => {
  it("defaults to the live custom domain, not the old vercel.app host", () => {
    expect(DEFAULT_SITE_URL).toBe("https://community.bookchaowalit.com");
    expect(SITE_URL).toBe(DEFAULT_SITE_URL);
  });

  it("robots.txt hides the API and points at the sitemap on the same origin", () => {
    expect(stripAiOptOut(robots())).toEqual({ rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${SITE_URL}/sitemap.xml` });
  });

  it("sitemap.xml lists the home page (/more-projects is a redirect now)", () => {
    expect(sitemap().map((entry) => entry.url)).toEqual([SITE_URL]);
  });
});

describe("AI training opt-out (ai-training-opt-out)", () => {
  it("puts the training-crawler rule first and leaves search engines and AI assistants out of it", async () => {
    const { default: robotsRoute } = await import("@/app/robots");
    const result = robotsRoute();
    const first = (result.rules as { userAgent?: string | string[]; disallow?: string | string[] }[])[0];
    expect(first.disallow).toBe("/");
    expect(first.userAgent).toEqual(expect.arrayContaining(["GPTBot", "CCBot", "Google-Extended", "Applebot-Extended"]));
    for (const bot of ["Googlebot", "Bingbot", "Applebot", "ChatGPT-User", "OAI-SearchBot", "Claude-User"]) {
      expect(first.userAgent).not.toContain(bot);
    }
  });
});
