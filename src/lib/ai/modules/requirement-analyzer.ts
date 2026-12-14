import { getProvider } from '../provider';
import { extractedRequirementsResponse, type ExtractedRequirement } from '../schemas';

export async function analyzeRequirements(docText: string): Promise<{
  requirements: ExtractedRequirement[];
  summary?: string;
}> {
  const provider = await getProvider();
  const trimmed = docText.slice(0, 16_000);
  const prompt = `You are a senior QA analyst. Extract every distinct, testable software requirement from the document below.

Rules:
- Produce a flat list of atomic requirements (one behavior per item). Do NOT merge unrelated behaviors.
- Assign a short refCode like REQ-001, REQ-002, …
- Pick category from: functional, non-functional, business, security, performance, usability, compatibility, integration.
- Pick priority from: critical, high, medium, low.
- "source" is a short quote or section reference from the document, when identifiable.
- Prefer concrete, verifiable wording in title/description. Omit duplicates.

Document:
"""
${trimmed}
"""

Respond ONLY with JSON matching:
{
  "requirements": [
    { "refCode": "REQ-001", "title": "...", "description": "...", "category": "functional", "priority": "high", "source": "..." }
  ],
  "summary": "..."
}`;
  return provider.generateStructured(prompt, extractedRequirementsResponse, {
    temperature: 0.1,
    maxTokens: 4096,
  });
}
