# Indexing and Vector Search

## Status
Guidance and candidate design. Vector search is optional and must be justified by evaluation; it is not a substitute for exact evidence.

## Relational indexing
Start with indexes supporting observed query patterns: project listing by workspace and update time; project-owned records by project ID and creation time; evidence lookup by source document and offsets; membership lookup by user and workspace; audit history by workspace or project and event time.

Use B-tree indexes for equality, range and ordered access. Consider partial indexes for stable, selective predicates. Add composite indexes in the order supported by real filters and sorting. Avoid indexing every column.

## Query discipline
Inspect query plans with representative data. Track slow queries and index usage. Measure write amplification and storage cost. Use pagination with stable ordering and avoid unbounded project-wide reads.

## Vector search
Potential use cases include finding semantically related passages or retrieving supporting context. Embedding similarity is a retrieval signal only: it does not prove that two requirements are equivalent or contradictory.

Before enabling pgvector:
1. Define a concrete retrieval task and baseline.
2. Select an embedding model based on language coverage, latency, size and licensing.
3. Version the model and preprocessing pipeline with every vector.
4. Evaluate recall at k, precision at k, latency and failure behavior on representative examples.
5. Keep exact source text and evidence IDs alongside embeddings.
6. Compare approximate indexes with exact search at expected data volumes.
7. Provide a deterministic fallback when vector retrieval is unavailable.

## Candidate schema
A separate embedding record may include ID, source chunk ID, model ID, model version, dimensions, embedding and creation timestamp. Validate vector dimensions and ensure the referenced chunk belongs to the same project scope.

## Index choices
Use exact search initially where scale permits. Consider HNSW or IVFFlat only after measuring dataset size, recall and latency. Index parameters must be benchmarked; do not select defaults without evaluation.

## Privacy and lifecycle
Vectors can encode sensitive source information. Apply the same access control, retention, deletion and tenant isolation rules as source text. Deleting source content must also remove or invalidate derived vectors according to the retention policy.

## See also
- [AI_PIPELINE](../ai/AI_PIPELINE.md)
- [MODEL_EVALUATION](../ai/MODEL_EVALUATION.md)
- [SECURITY_PRIVACY](../security/SECURITY_PRIVACY.md)
