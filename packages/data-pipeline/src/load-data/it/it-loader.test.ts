import { describe, expect, test } from "vitest";

import { extractRegisterUrls } from "./it-loader";

const BASE = "https://parlamento18.camera.it/199";
const UPLOADS =
  "/application/xmanager/projects/parlamento18/attachments/file_parlamento/uploads/000/000";

describe("extractRegisterUrls", () => {
  test("maps each year to the absolute URL of its register", () => {
    const html = `
      <a href="${UPLOADS}/007/ART_5_DL_149_2013_L_3_2019_dal_01012025_al_31122025_agg._03122026.pdf" class="pdf">2025</a>
      <a href="${UPLOADS}/008/ART_5_DL_149_2013_L_3_2019_dal_01012026_v._86.pdf" class="pdf">2026</a>
      <a href="/other/document.pdf">Other</a>`;

    expect([...extractRegisterUrls(html, BASE)]).toEqual([
      [
        "2025",
        `https://parlamento18.camera.it${UPLOADS}/007/ART_5_DL_149_2013_L_3_2019_dal_01012025_al_31122025_agg._03122026.pdf`,
      ],
      [
        "2026",
        `https://parlamento18.camera.it${UPLOADS}/008/ART_5_DL_149_2013_L_3_2019_dal_01012026_v._86.pdf`,
      ],
    ]);
  });

  test("returns nothing when the page has no register links", () => {
    expect(extractRegisterUrls('<a href="/x.pdf">x</a>', BASE).size).toBe(0);
  });
});
