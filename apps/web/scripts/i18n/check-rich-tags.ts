/**
 * Part of `pnpm test:i18n`, after `check-plurals`. Fails when a message in any
 * locale has a self-closing rich-text tag such as `<party/>`: `next-intl`
 * renders it as literal text, so rich tags are written as `<party></party>`.
 *
 *   node scripts/i18n/check-rich-tags.ts
 */
import { readdirSync, readFileSync } from "node:fs";

import type { Messages } from "./icu-messages.ts";

import { findSelfClosingTags } from "./find-self-closing-tags.ts";

const messagesDir = new URL("../../src/messages/", import.meta.url);

const selfClosing = readdirSync(messagesDir)
  .filter((file) => file.endsWith(".json"))
  .flatMap((file) => {
    const messages: Messages = JSON.parse(
      readFileSync(new URL(file, messagesDir), "utf8"),
    );
    return findSelfClosingTags(messages).map((entry) => ({ file, ...entry }));
  });

if (selfClosing.length > 0) {
  for (const { file, key, tag } of selfClosing) {
    console.error(
      `${file} ${key}: self-closing <${tag}/> is rendered literally by next-intl; use <${tag}></${tag}>`,
    );
  }
  console.error(
    `\n${selfClosing.length} self-closing rich-text tag(s) found. Use paired <tag></tag> tags.\n`,
  );
  process.exit(1);
}
console.log("Rich tags OK: no self-closing tags in any locale.");
