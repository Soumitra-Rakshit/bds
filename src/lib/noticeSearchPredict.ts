import { NoticeItem } from "@/content/siteContent";
import { NOTICES_VOCABULARY } from "@/lib/noticeAIBrain";

function levenshtein(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
  }
  return prev[b.length];
}

export interface SearchPrediction {
  /** Full replacement query (everything typed before + the predicted word/phrase) */
  query: string;
  /** Text shown in the list */
  label: string;
  kind: "complete" | "phrase" | "correction";
}

/**
 * Builds search predictions from the real notice content (titles + summaries)
 * plus the curated domain vocabulary: prefix completions, whole-title phrase
 * matches, and typo corrections.
 */
export function getSearchPredictions(
  query: string,
  notices: NoticeItem[],
  limit = 6
): SearchPrediction[] {
  const raw = query.replace(/\s+$/, "");
  if (!raw) return [];
  const lower = raw.toLowerCase();
  const parts = raw.split(/\s+/);
  const lastToken = parts[parts.length - 1].toLowerCase();
  const head = parts.slice(0, -1).join(" ");
  const build = (w: string) => (head ? `${head} ${w}` : w);

  // Word frequency from real content
  const freq = new Map<string, number>();
  const bump = (text: string, weight: number) => {
    (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'-]{2,}/gu) || []).forEach((w) =>
      freq.set(w, (freq.get(w) || 0) + weight)
    );
  };
  notices.forEach((n) => {
    bump(n.title || "", 3);
    bump((n as { summary?: string }).summary || "", 1);
  });
  NOTICES_VOCABULARY.forEach((w) => freq.set(w.toLowerCase(), (freq.get(w.toLowerCase()) || 0) + 2));

  const out: SearchPrediction[] = [];
  const seen = new Set<string>();
  const push = (p: SearchPrediction) => {
    const k = p.query.toLowerCase();
    if (seen.has(k) || k === lower) return;
    seen.add(k);
    out.push(p);
  };

  // 1) Title phrase matches (whole-title predictions)
  if (lower.length >= 2) {
    notices
      .filter((n) => (n.title || "").toLowerCase().includes(lower))
      .slice(0, 2)
      .forEach((n) => push({ query: n.title, label: n.title, kind: "phrase" }));
  }

  // 2) Prefix completions of the last word
  if (lastToken.length >= 1) {
    [...freq.entries()]
      .filter(([w]) => w.startsWith(lastToken) && w !== lastToken)
      .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)
      .slice(0, limit)
      .forEach(([w]) => push({ query: build(w), label: build(w), kind: "complete" }));
  }

  // 3) Typo corrections (only when nothing completes the word)
  if (lastToken.length >= 4 && !out.some((p) => p.kind === "complete")) {
    [...freq.entries()]
      .map(([w, f]) => ({ w, f, d: levenshtein(lastToken, w, 2) }))
      .filter((x) => x.d <= (lastToken.length > 5 ? 2 : 1))
      .sort((a, b) => a.d - b.d || b.f - a.f)
      .slice(0, 3)
      .forEach((x) => push({ query: build(x.w), label: build(x.w), kind: "correction" }));
  }

  return out.slice(0, limit);
}
