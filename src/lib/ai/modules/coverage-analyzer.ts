import { getProvider } from '../provider';
import { coverageReport, type CoverageReport } from '../schemas';

export async function analyzeCoverage(args: {
  requirements: Array<{ id: string; refCode: string; title: string; description: string }>;
  testCases: Array<{
    id: string;
    refCode: string;
    title: string;
    objective: string;
    requirementRef?: string;
  }>;
}): Promise<CoverageReport> {
  const provider = await getProvider();
  const prompt = `You are a QA coverage analyst. Decide which requirements are covered by existing test cases, and which aren't.

Requirements:
${args.requirements
  .map((r) => `- id=${r.id} ref=${r.refCode} :: ${r.title} — ${r.description}`)
  .join('\n')}

Test cases:
${args.testCases
  .map((t) => `- ref=${t.refCode} :: ${t.title} — ${t.objective}${t.requirementRef ? ` [linked to ${t.requirementRef}]` : ''}`)
  .join('\n')}

Rules:
- A requirement is "covered" only if at least one test case meaningfully exercises its behavior, not merely mentions it.
- "coveredRequirementIds" must be a subset of the requirement ids above.
- For each uncovered requirement, list a gap item with severity (critical|high|medium|low) and 1–5 recommendedTests (short titles).
- overallScore = percent of requirements effectively covered (0–100).

Respond ONLY with JSON:
{ "coveredRequirementIds":["..."], "gaps":[ { "requirementId":"...", "requirementRef":"REQ-001", "missingArea":"...", "severity":"high", "recommendedTests":["..."] } ], "overallScore": 72, "summary":"..." }`;
  return provider.generateStructured(prompt, coverageReport, { temperature: 0.1, maxTokens: 3072 });
}
