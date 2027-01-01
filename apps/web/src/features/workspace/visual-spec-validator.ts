import type { VisualNodeV1, VisualPageSpecV1 } from "./workspace-types";

/**
 * Canonical Visual Preview JSON Schema v1 allowlist:
 * 24 total component types = 1 root-only "page" + 23 nested types.
 * Synchronized with `apps/api/app/domain/invariants.py` and
 * `packages/contracts/schemas/visual-spec-v1.schema.json`.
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

export const COMPONENT_ALLOWED_PROPS: Readonly<Record<string, ReadonlySet<string>>> = {
  page: new Set(["description", "layout"]),
  section: new Set(["title", "subtitle", "tone"]),
  header: new Set(["title", "subtitle", "align"]),
  footer: new Set(["text", "align"]),
  nav: new Set(["items", "orientation"]),
  grid: new Set(["columns", "gap"]),
  stack: new Set(["direction", "gap", "align"]),
  card: new Set(["title", "subtitle", "emphasis"]),
  heading: new Set(["text", "level"]),
  text: new Set(["text", "tone", "muted"]),
  badge: new Set(["text", "status", "variant"]),
  button: new Set(["label", "variant", "disabled", "href"]),
  input: new Set(["label", "placeholder", "input_type", "required"]),
  textarea: new Set(["label", "placeholder", "rows", "required"]),
  select: new Set(["label", "options", "placeholder", "required"]),
  checkbox: new Set(["label", "checked", "required"]),
  table: new Set(["columns", "rows", "caption"]),
  list: new Set(["items", "ordered"]),
  "list-item": new Set(["text", "meta"]),
  tabs: new Set(["items", "active_index"]),
  stat: new Set(["label", "value", "delta"]),
  divider: new Set(["label", "orientation"]),
  alert: new Set(["title", "message", "tone"]),
  avatar: new Set(["name", "initials", "size"]),
};

export const FORBIDDEN_PROP_KEYS = new Set<string>([
  "__proto__",
  "constructor",
  "prototype",
  "dangerouslysetinnerhtml",
  "innerhtml",
  "outerhtml",
  "html",
  "script",
  "code",
  "jsx",
  "javascript",
  "eval",
  "fn",
  "function",
]);

export const SAFE_NODE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._\-:]{0,63}$/;
export const SAFE_URL_SCHEME_RE = /^(https?:\/\/|\/[^/])/;

export const VISUAL_SPEC_LIMITS = {
  maxDepth: 8,
  maxNodes: 120,
  maxPayloadBytes: 64 * 1024, // 64 KiB UTF-8
  maxStringLength: 500,
  maxListItems: 50,
  maxRowCells: 20,
} as const;

export interface VisualSpecValidationResult {
  valid: boolean;
  errors: string[];
  nodeCount: number;
  byteLength: number;
  maxDepthSeen: number;
}

function validatePropValue(nodeId: string, key: string, value: unknown, errors: string[]): void {
  if (typeof value === "string") {
    if (value.length > VISUAL_SPEC_LIMITS.maxStringLength) {
      errors.push(
        `Node "${nodeId}": prop "${key}" exceeds ${VISUAL_SPEC_LIMITS.maxStringLength} chars.`,
      );
    }
    if (key === "href" && value && !SAFE_URL_SCHEME_RE.test(value)) {
      errors.push(`Node "${nodeId}": href must use http://, https://, or a safe relative path.`);
    }
    return;
  }
  if (typeof value === "boolean" || typeof value === "number" || value === null) {
    if (typeof value === "number" && !Number.isFinite(value)) {
      errors.push(`Node "${nodeId}": prop "${key}" must be a finite number.`);
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > VISUAL_SPEC_LIMITS.maxListItems) {
      errors.push(
        `Node "${nodeId}": prop "${key}" list exceeds ${VISUAL_SPEC_LIMITS.maxListItems} items.`,
      );
      return;
    }
    for (const item of value) {
      if (typeof item === "string") {
        if (item.length > VISUAL_SPEC_LIMITS.maxStringLength) {
          errors.push(
            `Node "${nodeId}": list entry in "${key}" exceeds ${VISUAL_SPEC_LIMITS.maxStringLength} chars.`,
          );
        }
      } else if (Array.isArray(item)) {
        if (item.length > VISUAL_SPEC_LIMITS.maxRowCells) {
          errors.push(
            `Node "${nodeId}": nested row in "${key}" exceeds ${VISUAL_SPEC_LIMITS.maxRowCells} cells.`,
          );
        }
        for (const cell of item) {
          if (
            cell !== null &&
            typeof cell !== "string" &&
            typeof cell !== "number" &&
            typeof cell !== "boolean"
          ) {
            errors.push(`Node "${nodeId}": nested cell in "${key}" must be primitive.`);
          }
        }
      } else if (item !== null && typeof item !== "number" && typeof item !== "boolean") {
        errors.push(`Node "${nodeId}": list entry in "${key}" must be primitive.`);
      }
    }
    return;
  }
  errors.push(`Node "${nodeId}": prop "${key}" has unsupported type.`);
}

/**
 * Strict two-pass validator for Visual Preview JSON Schema v1:
 * Pass 1 collects all node IDs across the entire tree and enforces depth, node count,
 * uniqueness, root-only "page", 24-type allowlist, strict per-component prop allowlists,
 * forbidden code/event keys, safe href schemes, and string/payload limits.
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

  for (const field of ["id", "title", "route"] as const) {
    const val = spec[field];
    if (typeof val !== "string" || !val.trim()) {
      errors.push(`Top-level field "${field}" must be a non-empty string.`);
    } else if (val.length > VISUAL_SPEC_LIMITS.maxStringLength) {
      errors.push(
        `Top-level field "${field}" exceeds ${VISUAL_SPEC_LIMITS.maxStringLength} chars.`,
      );
    }
  }

  if (!spec.root || typeof spec.root !== "object" || spec.root.type !== ROOT_ONLY_TYPE) {
    errors.push(`Root node must have type "${ROOT_ONLY_TYPE}".`);
  }

  const ids = new Set<string>();
  const refChecks: Array<{ fromId: string; targetId: string }> = [];
  let nodeCount = 0;
  let maxDepthSeen = 0;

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

    const safeId = typeof node.id === "string" ? node.id : "<missing>";
    if (typeof node.id !== "string" || !SAFE_NODE_ID_RE.test(node.id)) {
      errors.push(`Node id "${safeId}" must match ${SAFE_NODE_ID_RE.source} (max 64 chars).`);
    } else if (ids.has(node.id)) {
      errors.push(`Duplicate node id "${node.id}".`);
    } else {
      ids.add(node.id);
    }

    const isAllowedType = ALLOWED_VISUAL_TYPES.has(node.type);
    if (!isAllowedType) {
      errors.push(`Disallowed component type "${node.type}" on node "${safeId}".`);
    } else if (!isRoot && node.type === ROOT_ONLY_TYPE) {
      errors.push(`Root-only type "${ROOT_ONLY_TYPE}" cannot appear nested (node "${safeId}").`);
    }

    if (node.props !== undefined) {
      if (node.props === null || typeof node.props !== "object" || Array.isArray(node.props)) {
        errors.push(`Node "${safeId}": props must be an object.`);
      } else {
        const allowedProps = isAllowedType ? COMPONENT_ALLOWED_PROPS[node.type] : undefined;
        // Iterate own enumerable keys safely (including an explicit __proto__ JSON key if parsed).
        for (const [key, val] of Object.entries(node.props)) {
          const lower = key.toLowerCase();
          if (FORBIDDEN_PROP_KEYS.has(lower) || lower.startsWith("on")) {
            errors.push(`Node "${safeId}": forbidden unsafe prop "${key}".`);
            continue;
          }
          if (allowedProps && !allowedProps.has(key)) {
            errors.push(
              `Node "${safeId}": prop "${key}" is not allowed on component type "${node.type}".`,
            );
            continue;
          }
          validatePropValue(safeId, key, val, errors);
        }
      }
    }

    if (node.target_node_id !== undefined) {
      if (typeof node.target_node_id !== "string" || !node.target_node_id) {
        errors.push(`Node "${safeId}": target_node_id must be a non-empty string.`);
      } else {
        refChecks.push({ fromId: safeId, targetId: node.target_node_id });
      }
    }

    if (node.children !== undefined) {
      if (!Array.isArray(node.children)) {
        errors.push(`Node "${safeId}": children must be an array.`);
      } else {
        for (const child of node.children) {
          if (!child || typeof child !== "object" || Array.isArray(child)) {
            errors.push(`Node "${safeId}": every child node must be an object.`);
            continue;
          }
          walk(child, depth + 1, false);
        }
      }
    }
  };

  if (spec.root && typeof spec.root === "object") {
    walk(spec.root, 0, true);
  }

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
