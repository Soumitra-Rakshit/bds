import fs from "fs";
import path from "path";

/**
 * Server-side persistence for public site content (notices, events, resources...).
 * One JSON file shared by every Node process; writes are atomic (tmp + rename).
 */
const FILE = path.join(process.cwd(), "data", "cms-content.json");

export const PUBLIC_KEYS = [
  "brand",
  "contact",
  "socials",
  "tournaments",
  "circuitTournaments",
  "notices",
  "leadership",
  "resources",
  "formFields",
] as const;

export interface CmsSnapshot {
  version: number;
  data: Record<string, unknown> | null;
  submissions: Record<string, unknown>[];
}

let cache: { mtimeMs: number; snap: CmsSnapshot } | null = null;

export function readStore(): CmsSnapshot {
  try {
    const stat = fs.statSync(FILE);
    if (cache && cache.mtimeMs === stat.mtimeMs) return cache.snap;
    const parsed = JSON.parse(fs.readFileSync(FILE, "utf8"));
    const snap: CmsSnapshot = {
      version: Number(parsed.version) || 0,
      data: parsed.data && typeof parsed.data === "object" ? parsed.data : null,
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    };
    cache = { mtimeMs: stat.mtimeMs, snap };
    return snap;
  } catch {
    return { version: 0, data: null, submissions: [] };
  }
}

export function writeStore(snap: CmsSnapshot): void {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(snap));
  fs.renameSync(tmp, FILE);
  cache = null;
}
