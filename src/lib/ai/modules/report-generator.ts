import { getProvider } from '../provider';
import { projectReport, type ProjectReport } from '../schemas';

export async function generateProjectReport(args: {
  projectName: string;
  totals: {
    requirements: number;
    testCases: number;
    scenarios: number;
    documents: number;
  };
  coverageScore: number;
  riskScore: number;
  topRisks: Array<{ category: string; severity: string; description: string }>;
  coverageGaps: Array<{ requirementRef?: string; missingArea: string; severity: string }>;
}): Promise<ProjectReport> {
  const provider = await getProvider();
  const prompt = `You are preparing an executive QA report for the project "${args.projectName}".

Totals:
- documents: ${args.totals.documents}
- requirements: ${args.totals.requirements}
- scenarios: ${args.totals.scenarios}
- test cases: ${args.totals.testCases}

Coverage score: ${args.coverageScore}
Risk score: ${args.riskScore}

Top risks:
${args.topRisks
  .slice(0, 10)
  .map((r, i) => `${i + 1}. [${r.severity}] ${r.category}: ${r.description}`)
  .join('\n') || '- (none)'}

Open coverage gaps:
${args.coverageGaps
  .slice(0, 10)
  .map((g, i) => `${i + 1}. [${g.severity}] ${g.requirementRef ?? '?'}: ${g.missingArea}`)
  .join('\n') || '- (none)'}

Write an executive summary (2–4 sentences), key metrics (echo the numbers), list up to 10 topRisks (short strings), and up to 10 recommendations (concrete next actions).

Respond ONLY with JSON:
{ "executiveSummary":"...", "keyMetrics":{"totalRequirements":0,"totalTestCases":0,"coverageScore":0,"riskScore":0}, "topRisks":["..."], "recommendations":["..."] }`;
  return provider.generateStructured(prompt, projectReport, { temperature: 0.3, maxTokens: 1536 });
}
