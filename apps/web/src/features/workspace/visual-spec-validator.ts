import type { VisualNodeV1, VisualPageSpecV1 } from "./workspace-types";

/**
 * Canonical Visual Preview JSON Schema v1 allowlist:
 * 24 total component types = 1 root-only "page" + 23 nested types.
 * Backend validation remains authoritative; never execute arbitrary JSX/HTML/JS.
 */
export const ROOT_ONLY_TYPE = "page" as const;

export const NESTED_COMPONENT_TYPES = [
  "section",
  "header",
  "footer",
  "nav",
  "grid",
  "stack",
  "card",
  "heading",
  "text",
  "badge",
  "button",
  "input",
  "textarea",
  "select",
  "checkbox",
  "table",
  "list",
  "list-item",
  "tabs",
  "stat",
  "divider",
  "alert",
  "avatar",
] as const;

export const ALLOWED_VISUAL_TYPES = new Set<string>([ROOT_ONLY_TYPE, ...NESTED_COMPONENT_TYPES]);

export const VISUAL_SPEC_LIMITS = {
  maxDepth: 8,
  maxNodes: 120,
  maxPayloadBytes: 64 * 1024, // 64 KB UTF-8
} as const;

export interface VisualSpecValidationResult {
  valid: boolean;
  errors: string[];
  nodeCount: number;
  byteLength: number;
  maxDepthSeen: number;
}

/**
 * Strict two-pass validator for Visual Preview JSON Schema v1:
 * Pass 1 collects all node IDs across the entire tree and enforces depth,
 * node count, uniqueness, root-only "page", and allowlist rules.
 * Pass 2 verifies every `target_node_id` reference (supporting forward refs).
 */
export function validateVisualPageSpec(spec: VisualPageSpecV1): VisualSpecValidationResult {
  const errors: string[] = [];
  const byteLength = new TextEncoder().encode(JSON.stringify(spec)).length;

  if (spec.schema_version !== "visual-spec-v1") {
    errors.push(
      `Unsupported schema_version "${String(spec.schema_version)}". Expected "visual-spec-v1".`,
    );
  }

  if (byteLength > VISUAL_SPEC_LIMITS.maxPayloadBytes) {
    errors.push(
      `Payload is ${byteLength} bytes, exceeding the ${VISUAL_SPEC_LIMITS.maxPayloadBytes}-byte UTF-8 limit.`,
    );
  }

  if (!spec.root || spec.root.type !== ROOT_ONLY_TYPE) {
    errors.push(`Root node must have type "${ROOT_ONLY_TYPE}".`);
  }

  const ids = new Set<string>();
  const refChecks: Array<{ fromId: string; targetId: string }> = [];
  let nodeCount = 0;
  let maxDepthSeen = 0;

  // Pass 1: collect IDs and validate structure
  const walk = (node: VisualNodeV1, depth: number, isRoot: boolean) => {
    nodeCount += 1;
    maxDepthSeen = Math.max(maxDepthSeen, depth);

    if (depth > VISUAL_SPEC_LIMITS.maxDepth) {
      errors.push(`Node "${node.id}" exceeds max depth (${VISUAL_SPEC_LIMITS.maxDepth}).`);
      return;
    }

    if (nodeCount > VISUAL_SPEC_LIMITS.maxNodes) {
      if (nodeCount === VISUAL_SPEC_LIMITS.maxNodes + 1) {
        errors.push(`Spec exceeds max node count (${VISUAL_SPEC_LIMITS.maxNodes}).`);
      }
      return;
    }

    if (!node.id || typeof node.id !== "string") {
      errors.push("Every node must define a non-empty string id.");
    } else if (ids.has(node.id)) {
      errors.push(`Duplicate node id "${node.id}".`);
    } else {
      ids.add(node.id);
    }

    if (!ALLOWED_VISUAL_TYPES.has(node.type)) {
      errors.push(`Disallowed component type "${node.type}" on node "${node.id}".`);
    } else if (!isRoot && node.type === ROOT_ONLY_TYPE) {
      errors.push(`Root-only type "${ROOT_ONLY_TYPE}" cannot appear nested (node "${node.id}").`);
    }

    if (node.target_node_id) {
      refChecks.push({ fromId: node.id, targetId: node.target_node_id });
    }

    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        walk(child, depth + 1, false);
      }
    }
  };

  if (spec.root) {
    walk(spec.root, 0, true);
  }

  // Pass 2: validate target_node_id references (supports valid forward references)
  for (const ref of refChecks) {
    if (!ids.has(ref.targetId)) {
      errors.push(`Node "${ref.fromId}" references missing target_node_id "${ref.targetId}".`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    nodeCount,
    byteLength,
    maxDepthSeen,
  };
}
