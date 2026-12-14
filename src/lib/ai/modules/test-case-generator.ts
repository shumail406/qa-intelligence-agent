import { getProvider } from '../provider';
import { testCasesResponse } from '../schemas';

export async function generateTestCases(args: {
  requirement: { refCode: string; title: string; description: string; category: string };
  scenarios?: Array<{ title: string; description: string; type: string }>;
  refPrefix?: string;
}) {
  const provider = await getProvider();
  const scenarioBlock = args.scenarios?.length
    ? `\n\nScenarios to cover:\n${args.scenarios
        .map((s, i) => `${i + 1}. [${s.type}] ${s.title} — ${s.description}`)
        .join('\n')}`
    : '';
  const prefix = args.refPrefix ?? 'TC';
  const prompt = `You are a senior QA engineer. Write detailed, executable test cases for this requirement.

Requirement ${args.requirement.refCode} [${args.requirement.category}]:
Title: ${args.requirement.title}
Description: ${args.requirement.description}${scenarioBlock}

Each test case must have:
- refCode: short id like ${prefix}-001, ${prefix}-002, …
- title: imperative, concise.
- objective: one sentence stating what is verified.
- preconditions: state assumed before the test (or "None.").
- steps: ordered array of imperative actions ("Open …", "Enter …", "Click …").
- expected: the expected result.
- priority: critical | high | medium | low
- type: functional | regression | smoke | integration | e2e | api | ui | performance | security

Cover happy path, error handling, boundaries, and integration points. Do not merge several checks into one test case.

Respond ONLY with JSON:
{ "testCases": [ { "refCode":"${prefix}-001", "title":"...", "objective":"...", "preconditions":"...", "steps":["..."], "expected":"...", "priority":"high", "type":"functional" } ] }`;
  return provider.generateStructured(prompt, testCasesResponse, { temperature: 0.2, maxTokens: 4096 });
}
