/**
 * AI answer ingest.
 *
 * Consumes the JSON export from RankLens AI visibility (prompt, engine, brand
 * mentions, citations) and reduces it to one fact per prompt: how many engine
 * answers failed to mention the brand, and which competitor was named instead.
 *
 * Tolerant by design: the export is a product of another app, so anything
 * missing is skipped rather than throwing.
 */

export interface AiAnswerFact {
  prompt: string;
  /** Engines where the brand was absent. */
  absentEngines: string[];
  /** Engines checked for this prompt. */
  engines: number;
  competitor: string | null;
  /** Answers (prompt x engine) checked. */
  answers: number;
  citations: number;
  capturedAt: string;
}

interface ExportBrand {
  name?: string;
  mentioned?: boolean;
}

interface ExportAnswer {
  observation?: {
    prompt?: string;
    engine?: string;
    brands?: ExportBrand[];
    collectedAt?: string;
  };
  sources?: Array<{ url?: string }>;
}

interface ExportFile {
  exportedAt?: string;
  answers?: ExportAnswer[];
}

const same = (a: string, b: string): boolean => {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (!left || !right) return false;
  return left === right || left.includes(right) || right.includes(left);
};

export function parseAiExport(raw: string, ourBrand: string): AiAnswerFact[] {
  let file: ExportFile;
  try {
    file = JSON.parse(raw) as ExportFile;
  } catch {
    return [];
  }
  if (!Array.isArray(file.answers)) return [];

  const byPrompt = new Map<
    string,
    { absentEngines: Set<string>; engines: number; competitors: Map<string, number>; answers: number; citations: number; capturedAt: string }
  >();

  for (const answer of file.answers) {
    const observation = answer.observation;
    const prompt = observation?.prompt?.trim();
    if (!prompt) continue;

    const entry =
      byPrompt.get(prompt) ??
      { absentEngines: new Set<string>(), engines: 0, competitors: new Map<string, number>(), answers: 0, citations: 0, capturedAt: file.exportedAt ?? '' };

    entry.engines += 1;
    entry.answers += 1;
    entry.citations += Array.isArray(answer.sources) ? answer.sources.length : 0;
    if (!entry.capturedAt && observation?.collectedAt) entry.capturedAt = observation.collectedAt;

    const brands = Array.isArray(observation?.brands) ? observation?.brands : [];
    const weAreThere = brands.some((brand) => brand.mentioned && brand.name && same(brand.name, ourBrand));
    if (!weAreThere) {
      entry.absentEngines.add(observation?.engine ?? 'unknown');
    }

    for (const brand of brands) {
      if (!brand.mentioned || !brand.name) continue;
      if (same(brand.name, ourBrand)) continue;
      entry.competitors.set(brand.name, (entry.competitors.get(brand.name) ?? 0) + 1);
    }

    byPrompt.set(prompt, entry);
  }

  const facts: AiAnswerFact[] = [];
  for (const [prompt, entry] of byPrompt) {
    if (entry.absentEngines.size === 0) continue;
    const competitor = [...entry.competitors.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    facts.push({
      prompt,
      absentEngines: [...entry.absentEngines].sort(),
      engines: entry.engines,
      competitor,
      answers: entry.answers,
      citations: entry.citations,
      capturedAt: entry.capturedAt,
    });
  }

  return facts.sort((a, b) => b.answers - a.answers);
}
