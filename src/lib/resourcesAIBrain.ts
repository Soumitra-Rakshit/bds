import { ResourceItem } from "@/content/siteContent";

export interface ResourceSearchResult {
  resource: ResourceItem;
  score: number;
  matchType: "exact" | "title" | "semantic" | "fuzzy";
}

export interface ResourceAIHint {
  text: string;
  targetQuery: string;
  categoryReason: string;
}

// AI Semantic Intent Graph for Handbook & Resources
export const RESOURCE_SEMANTIC_MAP: Record<string, string[]> = {
  handbook: [
    "motion archive",
    "preparation handbook",
    "rulebook",
    "guidelines",
    "ap guidelines",
    "compendium",
  ],
  rulebook: [
    "debate guidelines",
    "asian parliamentary",
    "ap 3v3",
    "poi",
    "speaker roles",
    "handbook",
  ],
  rules: [
    "debate guidelines",
    "asian parliamentary",
    "rulebook",
    "poi",
    "reply speech",
    "speaker roles",
  ],
  guidelines: [
    "debate guidelines",
    "adjudication directives",
    "asian parliamentary",
    "scoring rubric",
  ],
  constitution: [
    "bylaws",
    "charter",
    "governance",
    "voting rules",
    "district wings",
    "member rights",
  ],
  bylaws: [
    "constitution",
    "charter",
    "legal charter",
    "mandates",
    "voting",
  ],
  charter: [
    "constitution",
    "bylaws",
    "institutional charter",
    "mandates",
  ],
  scoring: [
    "scoring rubric",
    "speaker score scale",
    "matter manner method",
    "adjudication directives",
    "feedback",
  ],
  rubric: [
    "scoring rubric",
    "speaker score scale",
    "68-82",
    "matter manner method",
    "adjudication directives",
  ],
  adjudication: [
    "scoring rubric",
    "adjudicator guidelines",
    "speaker score scale",
    "feedback protocols",
    "judging",
  ],
  judging: [
    "adjudication",
    "scoring rubric",
    "speaker score scale",
    "adjudicator guidelines",
  ],
  motions: [
    "motion archive",
    "preparation handbook",
    "compendium",
    "economics",
    "geopolitics",
    "philosophy",
  ],
  motion: [
    "motion archive",
    "preparation handbook",
    "compendium",
    "info slides",
  ],
  poi: [
    "points of information",
    "ap 3v3",
    "speaker roles",
    "asian parliamentary",
    "debate guidelines",
  ],
  ap: [
    "asian parliamentary",
    "debate guidelines",
    "3v3",
    "speaker roles",
    "rulebook",
  ],
  bp: [
    "british parliamentary",
    "motions",
    "handbook",
  ],
  scale: [
    "speaker score scale",
    "scoring rubric",
    "68-82",
    "adjudication directives",
  ],
  voting: [
    "constitution",
    "bylaws",
    "charter",
    "election",
    "member rights",
  ],
};

// Curated vocabulary for predictive word completion
export const RESOURCE_VOCABULARY = [
  "handbook",
  "rulebook",
  "guidelines",
  "constitution",
  "bylaws",
  "charter",
  "asian parliamentary",
  "adjudication",
  "directives",
  "scoring rubric",
  "speaker score",
  "speaker roles",
  "points of information",
  "matter manner method",
  "educational",
  "motions archive",
  "preparation handbook",
  "compendium",
  "voting rules",
  "district wings",
  "member rights",
  "feedback protocols",
  "economics",
  "geopolitics",
  "philosophy",
];

export const DEFAULT_RESOURCE_HINTS: ResourceAIHint[] = [
  {
    text: "Asian Parliamentary (AP 3v3) Rulebook",
    targetQuery: "Asian Parliamentary",
    categoryReason: "Debate Guidelines",
  },
  {
    text: "Speaker Scoring Rubric & 68–82 Scale",
    targetQuery: "Scoring Rubric",
    categoryReason: "Adjudication Directives",
  },
  {
    text: "BDS Constitution & Institutional Bylaws",
    targetQuery: "Constitution",
    categoryReason: "Charter & Bylaws",
  },
  {
    text: "400+ Categorized Motions Preparation Handbook",
    targetQuery: "Motion Handbook",
    categoryReason: "Educational Resources",
  },
  {
    text: "Speaker Roles & POI Directives",
    targetQuery: "POI Speaker Roles",
    categoryReason: "Format Standards",
  },
];

/**
 * Predicts full word or phrase for ghost text auto-completion
 */
export function predictResourceWord(query: string): string {
  if (!query || query.trim().length < 2) return "";
  const cleaned = query.toLowerCase().trim();

  for (const word of RESOURCE_VOCABULARY) {
    if (word.startsWith(cleaned) && word !== cleaned) {
      return word;
    }
  }

  const words = cleaned.split(/\s+/);
  if (words.length > 1) {
    const last = words[words.length - 1];
    if (last.length >= 2) {
      for (const word of RESOURCE_VOCABULARY) {
        if (word.startsWith(last) && word !== last) {
          const prefix = words.slice(0, words.length - 1).join(" ");
          return `${prefix} ${word}`;
        }
      }
    }
  }

  return "";
}

/**
 * Generates dynamic AI Hints for Resources
 */
export function getResourceAIHints(query: string): ResourceAIHint[] {
  if (!query || query.trim().length === 0) {
    return DEFAULT_RESOURCE_HINTS;
  }

  const cleaned = query.toLowerCase().trim();
  const matchedHints: ResourceAIHint[] = [];

  for (const [key, relatedWords] of Object.entries(RESOURCE_SEMANTIC_MAP)) {
    if (key.includes(cleaned) || cleaned.includes(key)) {
      matchedHints.push({
        text: `Explore ${key.toUpperCase()} & related rules`,
        targetQuery: key,
        categoryReason: `Related to: ${relatedWords.slice(0, 3).join(", ")}`,
      });
    } else {
      for (const rel of relatedWords) {
        if (rel.includes(cleaned)) {
          matchedHints.push({
            text: `Handbook regarding ${key}`,
            targetQuery: key,
            categoryReason: `Semantic intent: ${rel}`,
          });
          break;
        }
      }
    }
  }

  for (const vocab of RESOURCE_VOCABULARY) {
    if (vocab.includes(cleaned) && !matchedHints.some((h) => h.targetQuery.toLowerCase() === vocab)) {
      matchedHints.push({
        text: `Resources matching "${vocab}"`,
        targetQuery: vocab,
        categoryReason: "Handbook keyword",
      });
    }
  }

  return matchedHints.slice(0, 5);
}

/**
 * Scored Semantic AI Search Engine for Debating Resources & Rulebooks
 */
export function searchResourcesWithAI(
  resources: ResourceItem[],
  query: string,
  selectedCategory: string = "ALL"
): ResourceSearchResult[] {
  const filteredByCategory = (resources || []).filter((r) => {
    if (selectedCategory === "ALL") return true;
    return r.category === selectedCategory;
  });

  if (!query || query.trim().length === 0) {
    return filteredByCategory.map((resource) => ({
      resource,
      score: 1,
      matchType: "exact",
    }));
  }

  const q = query.toLowerCase().trim();
  const qTokens = q.split(/\s+/).filter((t) => t.length > 0);

  // Retrieve semantic expansions for search tokens
  const semanticExpansions = new Set<string>();
  for (const token of qTokens) {
    if (RESOURCE_SEMANTIC_MAP[token]) {
      RESOURCE_SEMANTIC_MAP[token].forEach((syn) => semanticExpansions.add(syn.toLowerCase()));
    }
    for (const [key, related] of Object.entries(RESOURCE_SEMANTIC_MAP)) {
      if (key.includes(token)) {
        related.forEach((syn) => semanticExpansions.add(syn.toLowerCase()));
        semanticExpansions.add(key.toLowerCase());
      }
    }
  }

  const results: ResourceSearchResult[] = [];

  for (const resource of filteredByCategory) {
    const titleLower = (resource.title || "").toLowerCase();
    const descLower = (resource.description || "").toLowerCase();
    const catLower = (resource.category || "").toLowerCase();
    const fileLower = (resource.fileName || "").toLowerCase();

    let score = 0;
    let matchType: ResourceSearchResult["matchType"] = "fuzzy";

    // 1. Exact phrase match in Title or File Name
    if (titleLower.includes(q) || fileLower.includes(q)) {
      score += 100;
      matchType = "exact";
    }

    // 2. Exact phrase in Description or Category
    if (descLower.includes(q) || catLower.includes(q)) {
      score += 50;
      if (matchType !== "exact") matchType = "title";
    }

    // 3. Token-by-token matching
    for (const token of qTokens) {
      if (titleLower.includes(token)) {
        score += 35;
      } else if (descLower.includes(token)) {
        score += 15;
      } else if (catLower.includes(token)) {
        score += 20;
      } else if (fileLower.includes(token)) {
        score += 25;
      }
    }

    // 4. Semantic AI expansion matching
    let semanticMatches = 0;
    for (const syn of semanticExpansions) {
      if (titleLower.includes(syn) || descLower.includes(syn)) {
        score += 30;
        semanticMatches++;
      }
    }

    if (semanticMatches > 0 && score > 0 && matchType !== "exact") {
      matchType = "semantic";
    }

    if (score > 0) {
      results.push({
        resource,
        score,
        matchType,
      });
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results;
}
