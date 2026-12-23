// Server rules that refuse fake AI crawlers: a request whose user agent
// claims a crawler (GPTBot, ClaudeBot...) from an IP outside that company's
// published ranges. Real crawlers, people and every crawler whose company
// publishes no IP list are left alone, so nothing legitimate is blocked.
// This doesn't block AI crawlers: robots.txt decides which ones may read.
import { CRAWLERS, IP_LISTS } from "./crawlers.mjs";

export const FIREWALL_FORMATS = ["nginx", "apache", "cloudflare"];

const esc = s => s.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
const varName = id => id.replace(/[^a-z0-9]/gi, "_");

/** Crawlers we can check: those with an IP list file or ranges printed on their docs page. */
function checkable(ranges) {
  return CRAWLERS.map(c => ({
    c,
    key: c.ipList || `printed_${varName(c.id)}`,
    cidrs: c.ipList ? ranges[c.ipList] || [] : c.ipRanges || [],
  })).filter(x => x.cidrs.length);
}

function header(comment, ranges, generated) {
  const loaded = Object.keys(ranges).filter(k => ranges[k]?.length);
  const missing = Object.keys(IP_LISTS).filter(k => !ranges[k]?.length);
  return [
    `${comment} Fake AI crawler filter, generated ${generated} by ai-crawlers (https://github.com/aiorank/ai-crawlers).`,
    `${comment} Refuses requests that claim to be an AI crawler from an IP outside that company's published ranges.`,
    `${comment} Real crawlers and crawlers without a published IP list are not touched. Regenerate weekly: the ranges change.`,
    `${comment} IP lists used: ${loaded.join(", ") || "none"}.`,
    ...(missing.length ? [`${comment} Not loaded (their crawlers pass unchecked): ${missing.join(", ")}.`] : []),
  ];
}

/**
 * format: "nginx" | "apache" | "cloudflare"; ranges: { [ipListId]: cidr[] }
 * (from fetchRanges). → config text.
 */
export function firewallConfig(format, ranges, { generated = new Date().toISOString().slice(0, 10) } = {}) {
  const rows = checkable(ranges || {});
  if (format === "nginx") {
    const lists = [...new Map(rows.map(r => [r.key, r.cidrs])).entries()];
    return [
      ...header("#", ranges, generated),
      "# Put this file in the http { } block (e.g. include /etc/nginx/conf.d/ai-crawlers.conf),",
      "# then add to each server { } block:   if ($ai_crawler_fake) { return 403; }",
      "",
      "map $http_user_agent $ai_crawler_claim {",
      "    default \"\";",
      ...rows.map(r => `    "~*(^|[^a-z0-9-])${esc(r.c.token)}($|[^a-z0-9-])" ${r.key};`),
      "}",
      "",
      ...lists.flatMap(([key, cidrs]) => [
        `geo $ai_ip_${varName(key)} {`,
        "    default 0;",
        ...cidrs.map(x => `    ${x} 1;`),
        "}",
        "",
      ]),
      "map $ai_crawler_claim $ai_crawler_real {",
      "    default 1;",
      ...lists.map(([key]) => `    ${key} $ai_ip_${varName(key)};`),
      "}",
      "",
      "map $ai_crawler_real $ai_crawler_fake {",
      "    default 0;",
      "    0 1;",
      "}",
      "",
    ].join("\n");
  }
  if (format === "apache") {
    return [
      ...header("#", ranges, generated),
      "# Apache 2.4. Put it in your virtual host (or .htaccess with AllowOverride AuthConfig).",
      "",
      ...rows.flatMap(r => [
        `# ${r.c.token} (${r.c.vendor})`,
        `<If "%{HTTP_USER_AGENT} =~ /(^|[^a-z0-9-])${esc(r.c.token)}($|[^a-z0-9-])/i && !(${r.cidrs.map(x => `-R '${x}'`).join(" || ")})">`,
        "    Require all denied",
        "</If>",
        "",
      ]),
    ].join("\n");
  }
  if (format === "cloudflare") {
    return [
      ...header("#", ranges, generated),
      "# Cloudflare: Security > WAF > Custom rules > Create rule > Edit expression, paste the expression below,",
      "# and choose the action Block. It uses Cloudflare's own verified-bot check (cf.client.bot) rather than",
      "# IP lists, because a rule expression can't hold thousands of IP ranges. Cloudflare verifies the large AI",
      "# crawlers; check yours is on its list (Cloudflare Radar > Bots) before you block it this way.",
      "",
      `(${rows.map(r => `lower(http.user_agent) contains "${r.c.token.toLowerCase()}"`).join(" or ")}) and not cf.client.bot`,
      "",
    ].join("\n");
  }
  throw new Error(`Unknown format "${format}". Use one of: ${FIREWALL_FORMATS.join(", ")}`);
}
