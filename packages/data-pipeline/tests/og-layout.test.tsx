import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import satori from "satori";
import { beforeAll, describe, expect, it } from "vitest";

import {
  OG_RANKING_ROW_MAX_HEIGHT,
  OgRankingList,
  OgRankingRow,
} from "../src/social-images/components/og-frame";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, "../src/social-images/fonts");

const CONTAINER_WIDTH = 730;
const CONTAINER_HEIGHT = 208;

interface SvgRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const extractRowRects = (svg: string): SvgRect[] => {
  const rects: SvgRect[] = [];
  const regex =
    /<rect[^>]*\sx="([^"]+)"[^>]*\sy="([^"]+)"[^>]*\swidth="([^"]+)"[^>]*\sheight="([^"]+)"[^>]*\sfill="#fff"/g;
  for (const match of svg.matchAll(regex)) {
    const x = Number(match[1]);
    const y = Number(match[2]);
    const width = Number(match[3]);
    const height = Number(match[4]);
    // Match full-width OgRankingRow boxes while excluding the outer container (height === 208).
    if (width === CONTAINER_WIDTH && height > 0 && height < CONTAINER_HEIGHT) {
      rects.push({ x, y, width, height });
    }
  }
  return rects.toSorted((a, b) => a.y - b.y);
};

describe("OG ranking list layout", () => {
  let fonts: Parameters<typeof satori>[1]["fonts"];

  beforeAll(async () => {
    fonts = [
      {
        name: "NotoSans",
        data: await fs.readFile(path.join(FONTS_DIR, "NotoSans-Regular.ttf")),
        style: "normal",
        weight: 400,
      },
      {
        name: "NotoSans",
        data: await fs.readFile(path.join(FONTS_DIR, "NotoSans-Medium.ttf")),
        style: "normal",
        weight: 500,
      },
      {
        name: "NotoSans",
        data: await fs.readFile(path.join(FONTS_DIR, "NotoSans-SemiBold.ttf")),
        style: "normal",
        weight: 600,
      },
    ];
  });

  it.each([1, 2, 3, 4, 5])(
    "stacks %i ranking row(s) tightly starting at the top",
    async (count) => {
      const element = (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: `${CONTAINER_WIDTH}px`,
            height: `${CONTAINER_HEIGHT}px`,
            fontFamily: "NotoSans",
          }}
        >
          <OgRankingList>
            {Array.from({ length: count }, (_, idx) => (
              <OgRankingRow
                key={idx}
                rank={idx + 1}
                dotColor="#00B1DA"
                label={`Party ${idx + 1}`}
                amount={`£${(5 - idx) * 100}k`}
                share={`${Math.round(100 / count)}%`}
                showDivider={idx < count - 1}
              />
            ))}
          </OgRankingList>
        </div>
      );

      const svg = await satori(element, {
        width: CONTAINER_WIDTH,
        height: CONTAINER_HEIGHT,
        fonts,
      });

      const rows = extractRowRects(svg);
      expect(rows).toHaveLength(count);

      for (const row of rows) {
        expect(row.height).toBeLessThanOrEqual(OG_RANKING_ROW_MAX_HEIGHT);
        expect(row.height).toBeGreaterThanOrEqual(40);
      }

      for (let i = 0; i < rows.length - 1; i++) {
        const current = rows[i]!;
        const next = rows[i + 1]!;
        const gap = next.y - (current.y + current.height);
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThanOrEqual(1);
      }

      const first = rows[0]!;
      const last = rows.at(-1)!;
      expect(first.y).toBe(0);
      expect(last.y + last.height).toBeLessThanOrEqual(CONTAINER_HEIGHT);
    },
  );
});
