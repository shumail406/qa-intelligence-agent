import { getProvider } from '../provider';
import { scenariosResponse } from '../schemas';

export async function generateScenarios(requirement: {
  refCode: string;
  title: string;
  description: string;
  category: string;
}) {
  const provider = await getProvider();
  const prompt = `You are a senior QA lead. Produce comprehensive test scenarios (not test cases yet) for the requirement below.

Requirement ${requirement.refCode} [${requirement.category}]:
Title: ${requirement.title}
Description: ${requirement.description}

Include:
- Positive happy-path scenarios.
- Negative scenarios (invalid input, errors).
- Boundary / edge scenarios.
- If relevant to the category: security, performance.

Each scenario must have:
- title: concise, <= 100 chars.
- description: 1–3 sentences describing what is exercised.
- type: positive | negative | edge | boundary | security | performance
- priority: critical | high | medium | low

Respond ONLY with JSON:
{ "scenarios": [ { "title":"...", "description":"...", "type":"positive", "priority":"high" } ] }`;
  return provider.generateStructured(prompt, scenariosResponse, { temperature: 0.2, maxTokens: 2048 });
}
