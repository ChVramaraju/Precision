# Conflict and Gap Detection

## Gap dimensions
Actor, action, object, scope, workflow, permissions, data, content owner, platform, integration, timing, budget, constraints, security, accessibility and acceptance criteria.

## Vague language
Flag terms such as “modern”, “simple”, “fast”, “user-friendly”, “ASAP” or “secure” only when context indicates a measurable decision is missing. Show the phrase and explain what needs clarification.

## Potential conflict workflow
1. Retrieve potentially related statements.
2. Compare their actors, objects, scope, conditions and time.
3. Produce a candidate conflict with both exact source statements.
4. Explain why they may be incompatible and what context is missing.
5. Ask a human reviewer to confirm, dismiss or resolve.
6. Record decision and affected blueprint entities.

## Retrieval limitations
Embeddings and pgvector can find semantically related statements. They do not establish logical contradiction. NLI model scores are experimental signals only. Human review remains authoritative.

## Question generation
Questions should be concise, non-leading, prioritized by implementation impact and linked to a specific gap. Do not ask a question already answered by the source or accepted decision.
