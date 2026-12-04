import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ImageLocale } from "@donationwatch/core/utils/locales";
import type { PartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { DonationField } from "@donationwatch/core/types/donation";
import { PartyField } from "@donationwatch/core/types/party";
import { makeBrand } from "@donationwatch/core/utils/brand";
import { PROD_URL } from "@donationwatch/core/utils/config";
import { COUNTRIES } from "@donationwatch/core/utils/countries";
import { getBiggestDonors } from "@donationwatch/data/loader/biggest-donors";
import { getParties } from "@donationwatch/data/loader/parties";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "path";

import { getDonations } from "../load-donations";
import { CountryPageImage } from "./images/country-page-image";
import { CountryYearsPageImage } from "./images/country-years-page-image";
import { DonorImage } from "./images/donor-image";
import { PartyPageImage } from "./images/party-page-image";
import { RootPageImage } from "./images/root-page-image";
import { THUMBNAIL_SIZE, createLocaleTranslator, renderOgImage } from "./utils";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PIPELINE_ROOT = path.resolve(__dirname, "../..");
const OUT_DIR = path.join(PIPELINE_ROOT, "out", "og-preview");
const PROD_THUMBNAIL_PREFIX = "https://thumb.donation.watch";

const escapeHtml = (value: string): string => {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
};

interface SampleItem {
  file: string;
  label: string;
  route: string;
  prodUrl: string;
}

const renderCountrySample = async (
  localeCode: "en" | "de",
  country: TrackedCountry,
  prefix: string,
): Promise<SampleItem[]> => {
  const locale = makeBrand<ImageLocale>(localeCode);
  const getTranslations = await createLocaleTranslator(locale);
  const [countryConfig, donations, yearSums, biggestDonors, parties] =
    await Promise.all([
      getCountryConfig(country),
      getDonations(country),
      getPartyYearStatsByYear(country),
      getBiggestDonors(country),
      getParties(country),
    ]);

  const currentYear = new Date().getFullYear();
  const latestYear =
    countryConfig.years.filter((y) => Number(y) <= currentYear).at(-1) ??
    countryConfig.years.at(-1) ??
    String(currentYear);
  const topParty = parties[0]!;
  const topDonor = biggestDonors[0]!;

  const partyDonorSets = new Map<string, Set<string>>();
  const donorPartySets = new Map<string, Set<string>>();
  for (const d of donations) {
    const pid = d[DonationField.Receiver];
    const dname = d[DonationField.DonorName];
    let pSet = partyDonorSets.get(pid);
    if (!pSet) {
      pSet = new Set();
      partyDonorSets.set(pid, pSet);
    }
    pSet.add(dname);

    let dSet = donorPartySets.get(dname);
    if (!dSet) {
      dSet = new Set();
      donorPartySets.set(dname, dSet);
    }
    dSet.add(pid);
  }

  const findSparse = <T>(
    list: T[],
    getCount: (item: T) => number,
  ): { item: T; count: number } | null => {
    let fallback: { item: T; count: number } | null = null;
    for (const item of list) {
      const count = getCount(item);
      if (count >= 2 && count <= 4) {
        return { item, count };
      }
      if (!fallback && count >= 1 && count < 5) {
        fallback = { item, count };
      }
    }
    return fallback;
  };

  const sparseParty = findSparse(
    parties,
    (p) => partyDonorSets.get(p[PartyField.Id])?.size ?? 0,
  );
  const sparseDonor = findSparse(
    biggestDonors,
    (d) => donorPartySets.get(d.name)?.size ?? 0,
  );

  const items: Array<{
    file: string;
    label: string;
    route: string;
    prodUrl: string;
    el: Promise<Awaited<ReturnType<typeof CountryPageImage>>>;
  }> = [
    {
      file: `${prefix}-country.png`,
      label: `TrackedCountry overview (${localeCode.toUpperCase()} · ${country})`,
      route: `/${localeCode}/${country}`,
      prodUrl: `${PROD_THUMBNAIL_PREFIX}/${localeCode}/${country}/cover.png`,
      el: CountryPageImage(locale, getTranslations, countryConfig, yearSums),
    },
    {
      file: `${prefix}-year-${latestYear}.png`,
      label: `Year breakdown (${localeCode.toUpperCase()} · ${country} · ${latestYear})`,
      route: `/${localeCode}/${country}/${latestYear}`,
      prodUrl: `${PROD_THUMBNAIL_PREFIX}/${localeCode}/${country}/years/${latestYear}.png`,
      el: CountryYearsPageImage(
        locale,
        getTranslations,
        countryConfig,
        [latestYear],
        yearSums,
      ),
    },
    {
      file: `${prefix}-party-${topParty[PartyField.Id].toLowerCase()}.png`,
      label: `Party page (${localeCode.toUpperCase()} · ${topParty[PartyField.Short]})`,
      route: `/${localeCode}/${country}/party/${topParty[PartyField.Id]}`,
      prodUrl: `${PROD_THUMBNAIL_PREFIX}/${localeCode}/${country}/parties/${encodeURIComponent(topParty[PartyField.Id])}.png`,
      el: PartyPageImage(
        locale,
        getTranslations,
        countryConfig,
        topParty[PartyField.Id],
        donations,
      ),
    },
    {
      file: `${prefix}-donor.png`,
      label: `Donor page (${localeCode.toUpperCase()} · ${topDonor.name})`,
      route: `/${localeCode}/${country}/donor/${topDonor.id}`,
      prodUrl: `${PROD_THUMBNAIL_PREFIX}/${localeCode}/${country}/donors/${encodeURIComponent(topDonor.id)}.png`,
      el: DonorImage(
        locale,
        getTranslations,
        countryConfig,
        topDonor,
        donations,
      ),
    },
  ];

  if (sparseParty) {
    const p = sparseParty.item;
    items.push({
      file: `${prefix}-party-sparse-${p[PartyField.Id].toLowerCase()}.png`,
      label: `Party page sparse (${localeCode.toUpperCase()} · ${p[PartyField.Short]} · ${sparseParty.count} ${sparseParty.count === 1 ? "donor" : "donors"})`,
      route: `/${localeCode}/${country}/party/${p[PartyField.Id]}`,
      prodUrl: `${PROD_THUMBNAIL_PREFIX}/${localeCode}/${country}/parties/${encodeURIComponent(p[PartyField.Id])}.png`,
      el: PartyPageImage(
        locale,
        getTranslations,
        countryConfig,
        p[PartyField.Id],
        donations,
      ),
    });
  }

  if (sparseDonor) {
    const d = sparseDonor.item;
    items.push({
      file: `${prefix}-donor-sparse.png`,
      label: `Donor page sparse (${localeCode.toUpperCase()} · ${d.name} · ${sparseDonor.count} ${sparseDonor.count === 1 ? "party" : "parties"})`,
      route: `/${localeCode}/${country}/donor/${d.id}`,
      prodUrl: `${PROD_THUMBNAIL_PREFIX}/${localeCode}/${country}/donors/${encodeURIComponent(d.id)}.png`,
      el: DonorImage(locale, getTranslations, countryConfig, d, donations),
    });
  }

  await Promise.all(
    items.map(async (item) => {
      const el = await item.el;
      const png = await renderOgImage(el);
      await fs.writeFile(path.join(OUT_DIR, item.file), png);
    }),
  );

  return items.map(({ file, label, route, prodUrl }) => ({
    file,
    label,
    route,
    prodUrl,
  }));
};

const main = async () => {
  await fs.rm(OUT_DIR, { recursive: true, force: true });
  await fs.mkdir(OUT_DIR, { recursive: true });

  const enLocale = makeBrand<ImageLocale>("en");
  const enTranslator = await createLocaleTranslator(enLocale);

  const countryDatas = await Promise.all(
    [...COUNTRIES].map(
      async (
        c,
      ): Promise<[TrackedCountry, CountryConfig, PartyYearStatsByYear]> => [
        c,
        await getCountryConfig(c),
        await getPartyYearStatsByYear(c),
      ],
    ),
  );

  const rootPng = await renderOgImage(
    await RootPageImage(enLocale, enTranslator, countryDatas),
  );
  await fs.writeFile(path.join(OUT_DIR, "01-root-en.png"), rootPng);

  const samples: SampleItem[] = [
    {
      file: "01-root-en.png",
      label: "Root landing page (EN)",
      route: "/en",
      prodUrl: `${PROD_THUMBNAIL_PREFIX}/en/cover.png`,
    },
    ...(await renderCountrySample(
      "en",
      TrackedCountry.unitedkingdom,
      "02-uk-en",
    )),
    ...(await renderCountrySample("de", TrackedCountry.germany, "03-de-de")),
  ];

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>DonationWatch OG Image Comparison (${THUMBNAIL_SIZE.width}x${THUMBNAIL_SIZE.height})</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: #f6f9fc;
      color: #18181b;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    .wrap {
      --card-w: 504px;
      max-width: 1080px;
      margin: 0 auto;
      padding: 28px 24px 64px;
    }
    .wrap[data-size="800"] {
      --card-w: 800px;
      max-width: 1680px;
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      margin-bottom: 24px;
    }
    h1 {
      margin: 0 0 6px;
      font-size: 24px;
      font-weight: 600;
    }
    p.sub {
      margin: 0;
      color: #52525b;
      font-size: 14px;
    }
    .toggle {
      display: inline-flex;
      gap: 4px;
      padding: 3px;
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 8px;
    }
    .toggle button {
      appearance: none;
      border: 0;
      background: transparent;
      color: #52525b;
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 500;
      padding: 6px 10px;
      border-radius: 6px;
      cursor: pointer;
    }
    .toggle button[aria-pressed="true"] {
      background: #4338ca;
      color: #ffffff;
      font-weight: 600;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 28px;
    }
    .row-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: baseline;
      gap: 10px;
      margin-bottom: 10px;
    }
    .row-head strong {
      font-size: 15px;
      font-weight: 600;
    }
    .route-link {
      color: #52525b;
      text-decoration: none;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
    }
    .route-link:hover {
      text-decoration: underline;
    }
    .compare {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, var(--card-w, 504px)));
      gap: 16px;
    }
    @media (max-width: 780px) {
      .compare {
        grid-template-columns: minmax(0, var(--card-w, 504px));
      }
    }
    .card {
      background: #ffffff;
      border: 1px solid #e4e4e7;
      border-radius: 12px;
      overflow: hidden;
    }
    .bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 8px 12px;
      border-bottom: 1px solid #e4e4e7;
      font-size: 12.5px;
    }
    .bar span.kind {
      font-weight: 600;
    }
    .meta {
      color: #71717a;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-decoration: none;
    }
    .meta:hover {
      text-decoration: underline;
    }
    img {
      display: block;
      width: 100%;
      height: auto;
    }
    .missing {
      aspect-ratio: ${THUMBNAIL_SIZE.width} / ${THUMBNAIL_SIZE.height};
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 20px;
      background: #f4f4f5;
      color: #52525b;
      font-size: 12.5px;
      word-break: break-all;
    }
  </style>
</head>
<body>
  <main class="wrap" data-size="504">
    <div class="top">
      <div>
        <h1>DonationWatch OG Thumbnail Comparison (${THUMBNAIL_SIZE.width}x${THUMBNAIL_SIZE.height})</h1>
        <p class="sub">Live prod thumbnails vs. local renders across all 5 templates in English (UK) and German (DE).</p>
      </div>
      <div class="toggle" role="group" aria-label="Preview width">
        <button type="button" data-width="504" aria-pressed="true">504px (Twitter/X)</button>
        <button type="button" data-width="800" aria-pressed="false">800px (Native 1:1)</button>
      </div>
    </div>
    <div class="rows">
      ${samples
        .map(
          (s) => `
      <section>
        <div class="row-head">
          <strong>${escapeHtml(s.label)}</strong>
          <a class="route-link" href="${escapeHtml(`${PROD_URL}${s.route}`)}" target="_blank" rel="noopener noreferrer">${escapeHtml(`${PROD_URL}${s.route}`)}</a>
        </div>
        <div class="compare">
          <div class="card">
            <div class="bar">
              <span class="kind">Live (prod)</span>
              <a class="meta" href="${escapeHtml(s.prodUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.prodUrl)}</a>
            </div>
            <a href="${escapeHtml(s.prodUrl)}" target="_blank" rel="noopener noreferrer">
              <img src="${escapeHtml(s.prodUrl)}" alt="${escapeHtml(s.label)} (live)" loading="lazy" onerror="this.style.display='none';this.parentElement.nextElementSibling.style.display='flex';" />
            </a>
            <div class="missing" style="display:none">Not found on prod: ${escapeHtml(s.prodUrl)}</div>
          </div>
          <div class="card">
            <div class="bar">
              <span class="kind">New (local)</span>
              <a class="meta" href="./${escapeHtml(s.file)}" target="_blank" rel="noopener noreferrer">./${escapeHtml(s.file)}</a>
            </div>
            <a href="./${escapeHtml(s.file)}" target="_blank" rel="noopener noreferrer">
              <img src="./${escapeHtml(s.file)}" alt="${escapeHtml(s.label)} (new)" loading="lazy" />
            </a>
          </div>
        </div>
      </section>`,
        )
        .join("\n")}
    </div>
  </main>
  <script>
    const wrap = document.querySelector("main.wrap");
    const buttons = document.querySelectorAll(".toggle button");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const w = btn.getAttribute("data-width") || "504";
        wrap.setAttribute("data-size", w);
        buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      });
    });
  </script>
</body>
</html>
`;

  await fs.writeFile(path.join(OUT_DIR, "preview-og.html"), html, "utf8");
  console.log(`\nGenerated ${samples.length} sample OG images in ${OUT_DIR}`);
  console.log(`Preview: ${path.join(OUT_DIR, "preview-og.html")}\n`);
};

void main();
