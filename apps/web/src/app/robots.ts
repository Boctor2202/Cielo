import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * Search engines and AI assistants (ChatGPT, Claude, Perplexity, Gemini, Copilot, Apple, Meta, Mistral…) may read
 * every public page. They are named one by one, on top of "*", so no assistant has to guess it is welcome.
 * The logbook itself (/app) and the API stay out.
 */
const AI_AGENTS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Googlebot", "Bingbot", "Applebot", "Applebot-Extended",
  "meta-externalagent", "Amazonbot", "DuckAssistBot", "MistralAI-User", "CCBot", "cohere-ai",
];
const PRIVATE = ["/api/", "/en/app", "/fr/app", "/es/app", "/de/app"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: PRIVATE }, { userAgent: AI_AGENTS, allow: "/", disallow: PRIVATE }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
