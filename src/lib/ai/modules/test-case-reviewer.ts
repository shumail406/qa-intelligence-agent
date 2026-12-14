import { getProvider } from '../provider';
import { reviewResult, type ReviewResult } from '../schemas';

export async function reviewTestCase(testCase: {
  refCode: string;
  title: string;
  objective: string;
  preconditions: string;
  steps: string[];
  expected: string;
  priority: string;
  type: string;
}): Promise<ReviewResult> {
  const provider = await getProvider();
  const prompt = `You are a senior QA reviewer. Evaluate the test case below for quality.

Test case ${testCase.refCode}:
Title: ${testCase.title}
Objective: ${testCase.objective}
Preconditions: ${testCase.preconditions}
Steps:
${testCase.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}
Expected: ${testCase.expected}
Priority: ${testCase.priority}
Type: ${testCase.type}

Evaluate clarity, atomicity, determinism, expected-result completeness, step precision, and coverage of edge cases.
Score 0–100. List issues (info / warning / critical).

Respond ONLY with JSON:
{ "score": 80, "issues":[ { "severity":"warning","kind":"...","detail":"..." } ] }`;
  return provider.generateStructured(prompt, reviewResult, { temperature: 0.2, maxTokens: 2048 });
}
