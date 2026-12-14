import { getProvider } from '../provider';
import { riskReport, type RiskReport } from '../schemas';

export async function analyzeRisk(requirement: {
  refCode: string;
  title: string;
  description: string;
  category: string;
  priority: string;
}): Promise<RiskReport> {
  const provider = await getProvider();
  const prompt = `You are a QA risk analyst. Identify the risks associated with this requirement.

Requirement ${requirement.refCode} [${requirement.category}, priority=${requirement.priority}]:
Title: ${requirement.title}
Description: ${requirement.description}

List up to 10 concrete risks. For each:
- category: e.g. "data-integrity", "security", "performance", "usability", "integration", "regulatory", "operational"
- severity: critical | high | medium | low
- likelihood: rare | unlikely | possible | likely | almost-certain
- description: one short paragraph
- mitigation: concrete steps the QA team can take

overallRiskScore: 0 (negligible) to 100 (unacceptable).

Respond ONLY with JSON:
{ "risks":[ { "category":"security", "severity":"high", "likelihood":"possible", "description":"...", "mitigation":"..." } ], "overallRiskScore": 45, "summary":"..." }`;
  return provider.generateStructured(prompt, riskReport, { temperature: 0.2, maxTokens: 2048 });
}
