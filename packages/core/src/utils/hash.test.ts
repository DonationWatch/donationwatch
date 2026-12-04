import crypto from "crypto";
import { describe, expect, test } from "vitest";

import { clientSha1, sha1Sync } from "./hash";

describe("sha1Sync & clientSha1", () => {
  const samples = [
    "",
    "abc",
    "Winfried Stöcker",
    "Christopher Harborne",
    "Dr. med. Hans-Jürgen Müller-Lüdenscheidt",
    "A".repeat(55),
    "A".repeat(56),
    "A".repeat(64),
    "A".repeat(128),
    "Україна — Грузія — България — 日本語",
  ];

  test.each(samples)("matches Node crypto SHA-1 for %j", async (input) => {
    const expected = crypto.createHash("sha1").update(input).digest("hex");
    expect(sha1Sync(input)).toBe(expected);
    await expect(clientSha1(input)).resolves.toBe(expected);
  });
});
