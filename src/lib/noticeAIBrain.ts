import { NoticeItem } from "@/content/siteContent";

export interface AISearchResult {
  notice: NoticeItem;
  score: number;
  matchType: "exact" | "title" | "semantic" | "fuzzy";
  matchedSnippet?: string;
  matchedField?: "title" | "summary" | "semantic";
}

export interface AIHint {
  text: string;
  targetQuery: string;
  categoryReason: string;
}

// AI Semantic Intent Graph: Maps concepts and natural language search intents
export const SEMANTIC_KNOWLEDGE_MAP: Record<string, string[]> = {
  election: ["nomination", "council", "gazette", "tenure", "voting", "representative", "commission"],
  voting: ["election", "gazette", "nomination", "council", "representation"],
  vote: ["election", "gazette", "nomination", "council", "representation"],
  adjudication: ["judge", "judging", "board", "panel", "certified", "accreditation", "umpire", "motions"],
  judge: ["adjudication", "panel", "judging", "board", "subsidized", "certified"],
  judges: ["adjudication", "panel", "judging", "board", "certified"],
  judging: ["adjudication", "panel", "board", "certified"],
  registration: ["pre-registration", "quota", "slots", "delegation", "invitationals", "apply", "pool"],
  register: ["pre-registration", "quota", "slots", "delegation", "invitationals"],
  tournament: ["invitationals", "championship", "parliamentary", "motions", "slots", "circuit"],
  tournaments: ["invitationals", "championship", "parliamentary", "motions", "slots"],
  invitationals: ["pre-registration", "delegation", "quota", "slots", "school", "college", "open"],
  club: ["affiliation", "institutional", "society", "roster", "renewal", "membership"],
  clubs: ["affiliation", "institutional", "society", "roster", "renewal"],
  affiliation: ["club", "institutional", "society", "roster", "renewal", "accreditation"],
  school: ["inter-school", "college", "delegation", "youth", "affiliation", "quota"],
  college: ["inter-college", "school", "delegation", "quota", "affiliation"],
  rules: ["code of conduct", "guidelines", "bylaws", "directive", "motion archive", "compendium"],
  guidelines: ["code of conduct", "rules", "bylaws", "compendium"],
  bylaws: ["constitution", "rules", "governance", "directive"],
  slogan: ["উন্মুক্ত", "mission", "motto", "directive", "open for all", "সবার জন্য"],
  motto: ["slogan", "উন্মুক্ত", "mission", "directive"],
  উন্মুক্ত: ["slogan", "mission", "directive", "open for all"],
  বিতর্ক: ["debate", "slogan", "mission", "open for all"],
  motions: ["asian parliamentary", "british parliamentary", "compendium", "info slides", "archive"],
  motion: ["asian parliamentary", "british parliamentary", "compendium", "info slides", "archive"],
  ap: ["asian parliamentary", "motions", "compendium"],
  bp: ["british parliamentary", "motions", "compendium"],
  quota: ["slots", "delegation", "invitationals", "pre-registration"],
  slots: ["quota", "delegation", "invitationals", "pre-registration"],
  deadline: ["dates", "timeline", "circular", "schedule"],
  timeline: ["dates", "deadline", "circular", "schedule"],
};

// Curated vocabulary for predictive auto-completion
export const NOTICES_VOCABULARY = [
  "circular",
  "circulars",
  "invitationals",
  "pre-registration",
  "adjudication",
  "adjudicators",
  "affiliation",
  "accreditation",
  "amendment",
  "asian parliamentary",
  "bylaws",
  "british parliamentary",
  "certification",
  "code of conduct",
  "compendium",
  "constitution",
  "council",
  "delegation",
  "directive",
  "election",
  "executive",
  "gazette",
  "guidelines",
  "institutional",
  "independent",
  "judging",
  "motions",
  "nomination",
  "official",
  "parliamentary",
  "quota",
  "regulations",
  "renewal",
  "resolution",
  "roster",
  "slogan",
  "slots",
  "tournament",
  "tournaments",
  "tenures",
  "উন্মুক্ত",
  "বিতর্ক",
];

// Top trending hints for initial focused state
export const DEFAULT_AI_HINTS: AIHint[] = [
  {
    text: "BDS Invitationals 2026 Pre-Registration",
    targetQuery: "Invitationals",
    categoryReason: "Pre-Registration Active",
  },
  {
    text: "National Adjudication Board Applications",
    targetQuery: "Adjudication",
    categoryReason: "Judging Panels",
  },
  {
    text: "Institutional Club Affiliation & Accreditation",
    targetQuery: "Affiliation",
    categoryReason: "Annual Roster Renewal",
  },
  {
    text: "AP & BP Motion Archive Compendium",
    targetQuery: "Motion Compendium",
    categoryReason: "Debater Resources",
  },
  {
    text: "Election Commission Gazette & Tenures",
    targetQuery: "Election Gazette",
    categoryReason: "Governance Timelines",
  },
  {
    text: "Official Slogan & National Mission Directive",
    targetQuery: "Slogan",
    categoryReason: "Directive",
  },
];

/**
 * Predicts the full word or phrase for ghost text completion
 */
export function predictWord(query: string): string {
  if (!query || query.trim().length < 2) return "";
  const cleaned = query.toLowerCase().trim();

  // 1. Direct prefix match from vocabulary
  for (const word of NOTICES_VOCABULARY) {
    if (word.startsWith(cleaned) && word !== cleaned) {
      return word;
    }
  }

  // 2. Check if user is typing multiple words, predict the last word
  const words = cleaned.split(/\s+/);
  if (words.length > 1) {
    const lastWord = words[words.length - 1];
    if (lastWord.length >= 2) {
      for (const word of NOTICES_VOCABULARY) {
        if (word.startsWith(lastWord) && word !== lastWord) {
          const prefix = words.slice(0, words.length - 1).join(" ");
          return `${prefix} ${word}`;
        }
      }
    }
  }

  return "";
}

/**
 * Generates dynamic AI Hints based on current user query
 */
export function getAIHints(query: string): AIHint[] {
  if (!query || query.trim().length === 0) {
    return DEFAULT_AI_HINTS;
  }

  const cleaned = query.toLowerCase().trim();
  const matchedHints: AIHint[] = [];

  // Match against semantic knowledge keys
  for (const [key, relatedWords] of Object.entries(SEMANTIC_KNOWLEDGE_MAP)) {
    if (key.includes(cleaned) || cleaned.includes(key)) {
      matchedHints.push({
        text: `Search for ${key.toUpperCase()} notices & related topics`,
        targetQuery: key,
        categoryReason: `Related to: ${relatedWords.slice(0, 3).join(", ")}`,
      });
    } else {
      for (const rel of relatedWords) {
        if (rel.includes(cleaned)) {
          matchedHints.push({
            text: `Explore circulars concerning ${key}`,
            targetQuery: key,
            categoryReason: `Semantic intent: ${rel}`,
          });
          break;
        }
      }
    }
  }

  // Vocabulary prefix suggestions
  for (const vocab of NOTICES_VOCABULARY) {
    if (vocab.includes(cleaned) && !matchedHints.some((h) => h.targetQuery.toLowerCase() === vocab)) {
      matchedHints.push({
        text: `Notices matching "${vocab}"`,
        targetQuery: vocab,
        categoryReason: "Keyword autocomplete",
      });
    }
  }

  return matchedHints.slice(0, 5);
}

/**
 * Scored AI Search Engine for Notices with Semantic Understanding
 */
export function searchNoticesWithAI(notices: NoticeItem[], query: string): AISearchResult[] {
  if (!query || query.trim().length === 0) {
    return notices.map((notice) => ({
      notice,
      score: 1,
      matchType: "exact",
    }));
  }

  const q = query.toLowerCase().trim();
  const qTokens = q.split(/\s+/).filter((t) => t.length > 0);

  // Retrieve semantic expansions for query tokens
  const semanticExpansions = new Set<string>();
  for (const token of qTokens) {
    if (SEMANTIC_KNOWLEDGE_MAP[token]) {
      SEMANTIC_KNOWLEDGE_MAP[token].forEach((syn) => semanticExpansions.add(syn.toLowerCase()));
    }
    // Also check if token is a substring of any semantic key
    for (const [key, related] of Object.entries(SEMANTIC_KNOWLEDGE_MAP)) {
      if (key.includes(token)) {
        related.forEach((syn) => semanticExpansions.add(syn.toLowerCase()));
        semanticExpansions.add(key.toLowerCase());
      }
    }
  }

  const results: AISearchResult[] = [];

  for (const notice of notices) {
    const titleLower = notice.title.toLowerCase();
    const summaryLower = (notice.summary || "").toLowerCase();
    const dateLower = (notice.date || "").toLowerCase();

    let score = 0;
    let matchType: AISearchResult["matchType"] = "fuzzy";
    let matchedField: AISearchResult["matchedField"] = "title";

    // 1. Exact Full Phrase in Title (Highest Score)
    if (titleLower.includes(q)) {
      score += 100;
      matchType = "exact";
      matchedField = "title";
    }

    // 2. Exact Full Phrase in Summary
    if (summaryLower.includes(q)) {
      score += 50;
      if (matchType !== "exact") {
        matchType = "title";
        matchedField = "summary";
      }
    }

    // 3. Date Matching
    if (dateLower.includes(q)) {
      score += 40;
    }

    // 4. Token-by-token matching
    let tokenMatches = 0;
    for (const token of qTokens) {
      if (titleLower.includes(token)) {
        score += 30;
        tokenMatches++;
      } else if (summaryLower.includes(token)) {
        score += 15;
        tokenMatches++;
      }
    }

    // 5. Semantic AI expansion matching
    let semanticMatches = 0;
    for (const syn of semanticExpansions) {
      if (titleLower.includes(syn)) {
        score += 25;
        semanticMatches++;
      } else if (summaryLower.includes(syn)) {
        score += 12;
        semanticMatches++;
      }
    }

    if (semanticMatches > 0 && score > 0 && matchType !== "exact") {
      matchType = "semantic";
      matchedField = "semantic";
    }

    // Include notice if score is greater than 0
    if (score > 0) {
      results.push({
        notice,
        score,
        matchType,
        matchedField,
      });
    }
  }

  // Sort descending by relevance score
  results.sort((a, b) => b.score - a.score);
  return results;
}
