// Ready-to-paste robots.txt blocks, built from the crawler list so they never
// fall out of date. They only cover AI crawlers: keep your existing rules for
// Googlebot, Bingbot and "*" as they are.
import { CRAWLERS, ROBOTS_ONLY_TOKENS, CHECKED } from "./crawlers.mjs";

export const TEMPLATES = {
  "allow-all-ai": {
    title: "Allow every AI crawler",
    when: "You want AI assistants to read, cite and learn from your site.",
    allow: () => [...CRAWLERS, ...ROBOTS_ONLY_TOKENS].map(c => c.token),
    disallow: () => [],
  },
  "search-not-training": {
    title: "Let AI search and assistants in, keep model training out",
    when: "You want to be cited in AI answers but not used to train models.",
    allow: () => CRAWLERS.filter(c => c.category !== "training").map(c => c.token),
    disallow: () => [...CRAWLERS.filter(c => c.category === "training"), ...ROBOTS_ONLY_TOKENS].map(c => c.token),
  },
  "block-all-ai": {
    title: "Block every AI crawler",
    when: "You don't want AI tools to use your site at all. AI assistants then can't cite your pages.",
    allow: () => [],
    disallow: () => [...CRAWLERS, ...ROBOTS_ONLY_TOKENS].map(c => c.token),
  },
};

// The matching Content Signal (contentsignals.org) for each template.
const SIGNALS = {
  "allow-all-ai": "search=yes, ai-input=yes, ai-train=yes",
  "search-not-training": "search=yes, ai-input=yes, ai-train=no",
  "block-all-ai": "search=yes, ai-input=no, ai-train=no",
};

/** Template id → robots.txt text. */
export function robotsTemplate(id) {
  const t = TEMPLATES[id];
  if (!t) throw new Error(`Unknown template: ${id}. Choose one of: ${Object.keys(TEMPLATES).join(", ")}`);
  const block = (tokens, rule) => tokens.map(tok => `User-agent: ${tok}`).join("\n") + `\n${rule}\n`;
  const parts = [
    `# ${t.title}`,
    `# ${t.when}`,
    `# AI crawler list checked ${CHECKED}: https://github.com/aiorank/ai-crawlers`,
    "#",
    "# Optional: say the same to every other bot with a Content Signal (contentsignals.org).",
    "# Add this line inside your existing \"User-agent: *\" group:",
    `#   Content-Signal: ${SIGNALS[id]}`,
    "",
  ];
  const allow = t.allow(), disallow = t.disallow();
  if (allow.length) parts.push(block(allow, "Allow: /"));
  if (disallow.length) parts.push(block(disallow, "Disallow: /"));
  return parts.join("\n").replace(/\n+$/, "\n");
}
