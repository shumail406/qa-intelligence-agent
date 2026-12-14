import { getProvider } from '../provider';
import { clarityReport, type ClarityReport } from '../schemas';

export async function validateClarity(requirement: {
  refCode: string;
  title: string;
  description: string;
}): Promise<ClarityReport> {
  const provider = await getProvider();
  const prompt = `You are reviewing a single software requirement for clarity, testability, atomicity, measurability, and completeness.

Requirement ${requirement.refCode}:
Title: ${requirement.title}
Description: ${requirement.description}

Score 0–100 (100 = perfectly clear and testable). List issues you find:
- severity: info | warning | critical
- kind: short label (e.g. "ambiguous", "missing-acceptance-criteria", "not-measurable")
- detail: what is wrong
- suggestion: optional specific fix

Respond ONLY with JSON:
{ "score": 85, "issues": [ { "severity":"warning", "kind":"...", "detail":"...", "suggestion":"..." } ], "summary":"..." }`;
  return provider.generateStructured(prompt, clarityReport, { temperature: 0.1, maxTokens: 1024 });
}
