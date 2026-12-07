import type { MetadataLocale } from "@donationwatch/core/utils/locales";
import type { Metadata } from "next";
import type { DonateAction, WithContext } from "schema-dts";

import { DonorType } from "@donationwatch/core/types/donor";
import { PartyField } from "@donationwatch/core/types/party";
import { BRAND_COLOR } from "@donationwatch/core/utils/config";
import { isYearOnlyDate } from "@donationwatch/core/utils/date";
import { parseId } from "@donationwatch/core/utils/entity-id";
import {
  formatCountryCurrency,
  formatDate,
} from "@donationwatch/core/utils/formatter";
import { isValidMetadataLocale } from "@donationwatch/core/utils/validate";
import { getParty } from "@donationwatch/data/config/parties";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { AbsoluteMultipleColorsGradient } from "@/components/absolute-multiple-colors-gradient";
import { EntityActionsMenu } from "@/components/entity-id/entity-actions-menu";
import {
  ArticleHeader,
  ArticleLead,
  ArticleSection,
  ArticleTitle,
  ArticleWithToc,
} from "@/components/layout/article";
import {
  KeyValueCard,
  KeyValueRow,
  KeyValueWideRow,
} from "@/components/layout/key-value-card";
import { SiteShell } from "@/components/layout/site-shell";
import { TitleRow } from "@/components/layout/title-row";
import { CountryScope } from "@/components/providers/country-scope";
import { JsonLdScript } from "@/components/schema";
import { wikidataReference } from "@/utils/donation-record";
import {
  donationPath,
  donorPath,
  methodologyIdentifiersPath,
  partyPath,
  withQuery,
} from "@/utils/entity-routes";
import { loadDonationRecord } from "@/utils/load-donation-record";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

const linkClassName =
  "text-primary-700 dark:text-primary-400 underline hover:no-underline";

const formatDonationDate = (locale: MetadataLocale, date: string) =>
  isYearOnlyDate(date) ? date : formatDate(locale, new Date(date));

export async function generateMetadata(
  props: PageProps<"/[locale]/donation/[donationId]">,
): Promise<Metadata> {
  const params = await props.params;
  if (!isValidMetadataLocale(params.locale)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const parsed = parseId(decodeURIComponent(params.donationId), "txn");
  if (!parsed) return notFoundMetadata;

  const loaded = await loadDonationRecord(params.locale, parsed.canonical);
  if (!loaded) return notFoundMetadata;

  const { record, countryConfig } = loaded;
  const t = await getTranslations({
    locale: params.locale,
    namespace: "donation",
  });

  return {
    title: `${t("title", { id: record.id })} | DonationWatch`,
    description: t("meta_description", {
      amount: formatCountryCurrency(
        params.locale,
        record.amount,
        countryConfig,
      ),
      donor: record.donor.name,
      party: record.party.name,
      date: formatDonationDate(params.locale, record.date),
      source: record.source.name,
    }),
    // donor and party pages are the indexed content; this page is a citation target
    robots: { index: false, follow: true },
    alternates: generateAlternates(`donation/${record.id}`),
  };
}

/**
 * One donation, addressed only by its `txn_` id: the target of the Wikidata
 * formatter URL `https://donation.watch/en/donation/$1`.
 */
export default async function DonationPage(
  props: PageProps<"/[locale]/donation/[donationId]">,
) {
  const params = await props.params;
  if (!isValidMetadataLocale(params.locale)) return notFound();
  setRequestLocale(params.locale);
  const locale = params.locale;

  const raw = decodeURIComponent(params.donationId);
  const parsed = parseId(raw, "txn");
  // unknown ids and withdrawn records render the segment's not-found page
  if (!parsed) return notFound();
  if (parsed.canonical !== raw) {
    return permanentRedirect(
      withQuery(
        donationPath(locale, parsed.canonical),
        await props.searchParams,
      ),
    );
  }

  const loaded = await loadDonationRecord(locale, parsed.canonical);
  if (!loaded) return notFound();

  const { record, countryConfig } = loaded;
  const [t, tDonationType, tDonorType] = await Promise.all([
    getTranslations({ locale, namespace: "donation" }),
    getTranslations({ locale, namespace: "donation_type" }),
    getTranslations({ locale, namespace: "donor_type" }),
  ]);

  const amount = formatCountryCurrency(locale, record.amount, countryConfig);
  // the receiving party's color, else the site color
  const gradientColor =
    getParty(countryConfig.id, record.party.receiverId)?.[PartyField.Color] ??
    BRAND_COLOR;
  const date = formatDonationDate(locale, record.date);
  const retrieved = new Date().toISOString().slice(0, 10);
  const isAnonymized = record.donor.type === DonorType.AnonymizedDonor;

  const jsonLd: WithContext<DonateAction> = {
    "@context": "https://schema.org",
    "@type": "DonateAction",
    identifier: record.id,
    url: record.url,
    price: record.amount,
    priceCurrency: record.currency,
    startTime: record.date,
    agent: {
      "@type":
        record.donor.type === DonorType.Individual ? "Person" : "Organization",
      name: record.donor.name,
      ...(isAnonymized
        ? {}
        : { identifier: record.donor.id, url: record.donor.url }),
    },
    recipient: {
      "@type": "PoliticalParty",
      name: record.party.name,
      identifier: record.party.id,
      url: record.party.url,
    },
  };

  return (
    // country-free URL, but the record belongs to one country: scope the
    // sidebar, search and header to it
    <CountryScope country={record.country} locale={locale}>
      <SiteShell locale={locale}>
        <AbsoluteMultipleColorsGradient
          colors={[{ color: gradientColor, width: 100 }]}
        />
        <JsonLdScript data={jsonLd} />
        <ArticleWithToc tocTitle={t("heading")}>
          <ArticleHeader>
            <div className="space-y-2">
              <TitleRow>
                <ArticleTitle>{t("heading")}</ArticleTitle>
                <EntityActionsMenu
                  id={record.id}
                  href={donationPath(locale, record.id)}
                />
              </TitleRow>
              <p>
                <code className="font-mono text-sm break-all select-all">
                  {record.id}
                </code>
              </p>
            </div>
            <ArticleLead>
              <p>
                {t("lead", {
                  amount,
                  donor: record.donor.name,
                  party: record.party.name,
                  date,
                })}
              </p>
            </ArticleLead>
          </ArticleHeader>

          <ArticleSection id="sec-details" title={t("details")}>
            <KeyValueCard>
              <KeyValueRow label={t("amount")}>
                <span className="tabular-nums">{amount}</span>
              </KeyValueRow>
              <KeyValueRow label={t("date")}>
                <time dateTime={record.date}>{date}</time>
              </KeyValueRow>
              {record.donationType !== undefined ? (
                <KeyValueRow label={t("donation_type")}>
                  {tDonationType(`${record.donationType}`)}
                </KeyValueRow>
              ) : null}
              <KeyValueRow label={t("recipient")}>
                <Link
                  href={partyPath(
                    locale,
                    record.country,
                    record.party.receiverId,
                  )}
                  className={linkClassName}
                >
                  {record.party.name}
                </Link>
              </KeyValueRow>
              {record.originalReceiver ? (
                <KeyValueRow label={t("original_receiver")}>
                  {record.originalReceiver}
                </KeyValueRow>
              ) : null}
              <KeyValueRow label={t("donor")}>
                <Link
                  href={`${donorPath(locale, record.country, record.donor.id)}#${record.id}`}
                  rel="nofollow"
                  className={linkClassName}
                >
                  {record.donor.name}
                </Link>
              </KeyValueRow>
              {record.donor.type !== undefined ? (
                <KeyValueRow label={t("donor_type")}>
                  {tDonorType(`${record.donor.type}`)}
                </KeyValueRow>
              ) : null}
              {record.state ? (
                <KeyValueRow label={t("state")}>{record.state}</KeyValueRow>
              ) : null}
            </KeyValueCard>
          </ArticleSection>

          <ArticleSection id="sec-citation" title={t("citation")}>
            <p>{t("citation_hint")}</p>
            <KeyValueCard>
              <KeyValueWideRow label={t("reference_url")}>
                <code className="font-mono break-all select-all">
                  {record.url}
                </code>
              </KeyValueWideRow>
              <KeyValueRow label={t("retrieved")}>
                <time dateTime={retrieved}>{retrieved}</time>
              </KeyValueRow>
              <KeyValueWideRow label={t("quickstatements")}>
                <code className="font-mono break-all whitespace-pre-wrap select-all">
                  {wikidataReference(record.url, retrieved)}
                </code>
              </KeyValueWideRow>
            </KeyValueCard>
          </ArticleSection>

          <ArticleSection id="sec-source" title={t("source")}>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <a
                  href={record.source.url}
                  rel="noopener noreferrer"
                  target="_blank"
                  className={linkClassName}
                >
                  {record.source.name}
                </a>
              </li>
              {record.sourceRef ? (
                <li>
                  {t("source_ref")}:{" "}
                  {record.sourceRefUrl ? (
                    <a
                      href={record.sourceRefUrl}
                      rel="nofollow noopener noreferrer"
                      target="_blank"
                      className={linkClassName}
                    >
                      {record.sourceRef}
                    </a>
                  ) : (
                    <code className="font-mono">{record.sourceRef}</code>
                  )}
                </li>
              ) : null}
              <li>
                <Link
                  href={methodologyIdentifiersPath(locale, record.country)}
                  className={linkClassName}
                >
                  {t("methodology")}
                </Link>
              </li>
              <li>
                <a
                  href={`${donationPath(locale, record.id)}?format=json`}
                  rel="nofollow"
                  className={linkClassName}
                >
                  {t("json")}
                </a>
              </li>
            </ul>
          </ArticleSection>
        </ArticleWithToc>
      </SiteShell>
    </CountryScope>
  );
}
