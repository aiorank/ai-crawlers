// Is a request that claims to be an AI crawler really from that vendor?
// Anyone can send "GPTBot" in a user agent; only the vendor's published IP
// ranges can confirm it.
import { CRAWLERS, IP_LISTS } from "./crawlers.mjs";

function parseIPv4(s) {
  const p = s.split(".");
  if (p.length !== 4) return null;
  let n = 0n;
  for (const x of p) {
    if (!/^\d{1,3}$/.test(x) || Number(x) > 255) return null;
    n = (n << 8n) + BigInt(x);
  }
  return n;
}

function parseIPv6(s) {
  let str = s.toLowerCase();
  const v4 = str.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/); // ::ffff:1.2.3.4
  if (v4) {
    const n = parseIPv4(v4[2]);
    if (n == null) return null;
    str = `${v4[1]}${(n >> 16n).toString(16)}:${(n & 0xffffn).toString(16)}`;
  }
  const halves = str.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  let n = 0n;
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    n = (n << 16n) + BigInt(parseInt(g, 16));
  }
  return n;
}

/** "1.2.3.4" / "2001:db8::1" → { v: 4 | 6, n: BigInt } or null. IPv4-mapped IPv6 comes back as IPv4. */
export function parseIp(ip) {
  const s = String(ip || "").trim().replace(/^\[|\]$/g, "");
  if (!s) return null;
  if (s.includes(":")) {
    const n = parseIPv6(s);
    if (n == null) return null;
    if (n >> 32n === 0xffffn) return { v: 4, n: n & 0xffffffffn };
    return { v: 6, n };
  }
  const n = parseIPv4(s);
  return n == null ? null : { v: 4, n };
}

export function parseCidr(cidr) {
  const [addr, bitsStr] = String(cidr || "").split("/");
  const ip = parseIp(addr);
  if (!ip) return null;
  const width = ip.v === 4 ? 32 : 128;
  const bits = bitsStr == null ? width : Number(bitsStr);
  if (!Number.isInteger(bits) || bits < 0 || bits > width) return null;
  const shift = BigInt(width - bits);
  return { v: ip.v, net: (ip.n >> shift) << shift, shift };
}

export function ipInCidr(ip, cidr) {
  const a = typeof ip === "object" && ip ? ip : parseIp(ip);
  const c = typeof cidr === "object" && cidr ? cidr : parseCidr(cidr);
  return !!a && !!c && a.v === c.v && (a.n >> c.shift) << c.shift === c.net;
}

/** A vendor's JSON file → its CIDR strings. */
export function prefixesFromJson(json) {
  const list = Array.isArray(json?.prefixes) ? json.prefixes : [];
  return list.map(p => p?.ipv4Prefix || p?.ipv6Prefix).filter(x => typeof x === "string" && parseCidr(x));
}

/** Download one vendor list (key of IP_LISTS) → CIDR strings. Throws on failure. */
export async function fetchRanges(listId, { fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  const url = IP_LISTS[listId];
  if (!url) throw new Error(`Unknown IP list: ${listId}`);
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
  const cidrs = prefixesFromJson(await res.json());
  if (!cidrs.length) throw new Error(`${url} listed no IP ranges`);
  return cidrs;
}

/**
 * crawler: an entry of CRAWLERS (or its id); cidrs: that vendor's ranges
 * (optional for crawlers whose docs print their ranges: ipRanges).
 * → "verified" (inside the vendor's ranges), "failed" (the vendor publishes
 *   ranges and the IP isn't in them: most likely a fake), or "unverifiable"
 *   (the vendor publishes no list, or none was given).
 */
export function verifyIp(crawler, ip, cidrs) {
  const c = typeof crawler === "string" ? CRAWLERS.find(x => x.id === crawler.toLowerCase()) : crawler;
  if (!cidrs?.length && c?.ipRanges?.length) cidrs = c.ipRanges; // ranges printed on the vendor's page
  if (!(c?.ipList || c?.ipRanges?.length) || !cidrs?.length) return "unverifiable";
  const a = parseIp(ip);
  if (!a) return "failed";
  return cidrs.some(cidr => ipInCidr(a, cidr)) ? "verified" : "failed";
}
