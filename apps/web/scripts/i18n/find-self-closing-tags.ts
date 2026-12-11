import type { Messages } from "./icu-messages.ts";

import { flattenMessages } from "./icu-messages.ts";

export interface SelfClosingTagFinding {
  key: string;
  tag: string;
}

const SELF_CLOSING_TAG_RE = /<([A-Za-z][A-Za-z0-9_-]*)\s*\/>/g;

/**
 * Flags self-closing rich-text tags like `<party/>` or `<br />`.
 * `next-intl`'s ICU parser treats self-closing tags as literal text; rich tags
 * must be written as paired `<tag></tag>` elements.
 */
export function findSelfClosingTags(
  messages: Messages,
): SelfClosingTagFinding[] {
  const findings: SelfClosingTagFinding[] = [];
  for (const [key, value] of flattenMessages(messages)) {
    for (const match of value.matchAll(SELF_CLOSING_TAG_RE)) {
      findings.push({ key, tag: match[1] });
    }
  }
  return findings;
}
