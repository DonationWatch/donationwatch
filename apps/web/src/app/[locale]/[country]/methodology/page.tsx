import type { Metadata } from "next";

import {
  ALL_POLICY_INTEREST_TAGS,
  ALL_POLICY_MACRO_DOMAINS,
  POLICY_INTEREST_TAG_METADATA,
  POLICY_MACRO_DOMAIN_COLORS,
  POLICY_MACRO_DOMAIN_SLUGS,
} from "@donationwatch/core/types/interests";
import { PartyStatField } from "@donationwatch/core/types/party-stats";
import { CONTACT_MAIL, GITHUB_URL } from "@donationwatch/core/utils/config";
import { COUNTRIES, getCountryName } from "@donationwatch/core/utils/countries";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { ENTITY_KINDS } from "@donationwatch/core/utils/entity-id";
import { Features, hasFeature } from "@donationwatch/core/utils/features";
import {
  formatDate,
  formatDonationDate,
  formatYearsRange,
} from "@donationwatch/core/utils/formatter";
import { LOCALES } from "@donationwatch/core/utils/locales";
import { yearPartiesHaveYearOnlyDonations } from "@donationwatch/core/utils/party";
import {
  isValidCountry,
  isValidLocale,
} from "@donationwatch/core/utils/validate";
import { getBuild } from "@donationwatch/data/loader/build";
import { getParties } from "@donationwatch/data/loader/parties";
import { getPartyYearStatsByYear } from "@donationwatch/data/loader/party-year-stats";
import { getCountryCategorizedDonors } from "@donationwatch/data/queries/categorized-donors";
import { getCountryElectionResults } from "@donationwatch/data/queries/election-results";
import { getCountryConfig } from "@donationwatch/data/queries/get-country-config";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import {
  MethodologyAnonymisationSection,
  MethodologyCollapsibles,
} from "@/app/[locale]/[country]/methodology/methodology-collapsibles";
import {
  FormattedCountryCurrency,
  FormattedNumber,
} from "@/components/browser-based-formatter";
import { FormatAnd } from "@/components/formatter";
import { CountryScopedIntl } from "@/components/i18n/scoped-intl";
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
import { SourceTerms } from "@/components/source-terms";
import {
  splitTextBlocks,
  StructuredTextBlocks,
} from "@/components/structured-text-blocks";
import { ExternalTextLink, TextAnchor, TextLink } from "@/components/text-link";
import { Translation } from "@/components/translation";
import {
  METHODOLOGY_IDENTIFIERS_SECTION_ID,
  METHODOLOGY_LICENSE_SECTION_ID,
} from "@/utils/entity-routes";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

export const dynamicParams = false;

export async function generateStaticParams() {
  return [...COUNTRIES].flatMap((country) =>
    LOCALES.map((locale) => ({ locale, country })),
  );
}

export async function generateMetadata(
  props: PageProps<"/[locale]/[country]/methodology">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  if (!isValidCountry(params.country)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const { country } = params;

  const tMethodology = await getTranslations({
    locale: params.locale,
    namespace: "methodology",
  });
  const tCountries = await getTranslations({
    locale: params.locale,
    namespace: "countries",
  });
  const countryConfig = await getCountryConfig(country);
  const localizedCountryName = getCountryName(countryConfig, tCountries);

  return {
    title: `${tMethodology("title")} - ${localizedCountryName}`,
    description: tMethodology("intro", { country: localizedCountryName }),
    alternates: generateAlternates(`${country}/methodology`),
  };
}

export default async function Page(
  props: PageProps<"/[locale]/[country]/methodology">,
) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  if (!isValidCountry(params.country)) return notFound();
  setRequestLocale(params.locale);

  const { country, locale } = params;

  const [
    tMethodology,
    tTransparency,
    tHome,
    tCountries,
    tDonationType,
    tDonorType,
    tInterests,
    countryConfig,
    parties,
    partySums,
  ] = await Promise.all([
    getTranslations({ locale, namespace: "methodology" }),
    getTranslations({ locale, namespace: "transparency" }),
    getTranslations({ locale, namespace: "home" }),
    getTranslations({ locale, namespace: "countries" }),
    getTranslations({ locale, namespace: "donation_type" }),
    getTranslations({ locale, namespace: "donor_type" }),
    getTranslations({ locale, namespace: "interests" }),
    getCountryConfig(country),
    getParties(country),
    getPartyYearStatsByYear(country),
  ]);

  const staticConfig = COUNTRY_CONFIG[country];
  const countryName = getCountryName(countryConfig, tCountries);
  const buildMeta = getBuild(countryConfig.id);

  const updateCadence =
    countryConfig.updateCadence ?? staticConfig.updateCadence;
  const knownPartyRequirements =
    countryConfig.knownPartyRequirements ?? staticConfig.knownPartyRequirements;

  // Compute compiled dataset totals across all years and parties
  let totalDonationSum = 0;
  let totalDonationCount = 0;
  for (const yearStats of Object.values(partySums)) {
    for (const stat of Object.values(yearStats)) {
      totalDonationSum += stat[PartyStatField.Sum];
      totalDonationCount += stat[PartyStatField.Count];
    }
  }

  const yearsRange = formatYearsRange(countryConfig.years);
  const formattedBuildDate = formatDate(locale, new Date(buildMeta.t));
  const formattedLatestTransaction = countryConfig.lastDonationDate
    ? formatDonationDate(locale, countryConfig.lastDonationDate)
    : null;

  const [categorizedDonors, electionResults] = await Promise.all([
    getCountryCategorizedDonors(countryConfig.id),
    hasFeature(countryConfig, Features.ElectionResults)
      ? getCountryElectionResults(countryConfig.id)
      : undefined,
  ]);

  const hasIndividualDonors = hasFeature(countryConfig, Features.Donors);
  const hasExactDates = hasFeature(countryConfig, Features.Date);
  const hasMixedDates =
    hasExactDates &&
    yearPartiesHaveYearOnlyDonations(partySums, countryConfig.years);
  const hasOrigin = hasFeature(countryConfig, Features.Origin);
  const hasExternalTransactionIds = hasFeature(
    countryConfig,
    Features.ExternalDonationIds,
  );
  const hasCompanyRegistrationIds = hasFeature(
    countryConfig,
    Features.DonorRegistrationNumber,
  );

  const partyThresholdType = knownPartyRequirements
    ? knownPartyRequirements.count === -1
      ? "sum"
      : knownPartyRequirements.sum === -1
        ? "count"
        : "both"
    : null;

  const includedDonationTypeItems =
    hasFeature(countryConfig, Features.DonationType) &&
    countryConfig.usedDonationTypes?.length
      ? countryConfig.usedDonationTypes.map((type) => (
          <span key={type}>{tDonationType(`${type}`)}</span>
        ))
      : null;

  const classifiedDonorTypes =
    hasFeature(countryConfig, Features.DonorType) &&
    countryConfig.usedDonorTypes?.length
      ? countryConfig.usedDonorTypes
          .map((type) => tDonorType(`${type}`))
          .join(", ")
      : null;

  const externalIdsSummary =
    hasExternalTransactionIds && hasCompanyRegistrationIds
      ? tMethodology("profile.external_ids_both")
      : hasExternalTransactionIds
        ? tMethodology("profile.external_ids_transaction")
        : hasCompanyRegistrationIds
          ? tMethodology("profile.external_ids_company")
          : tMethodology("profile.external_ids_none");

  const loaderGithubUrl = `${GITHUB_URL}/tree/main/tasks/load-data/${countryConfig.code.toLowerCase()}`;
  const exportPageHref = `/${locale}/${countryConfig.id}/tools/data`;

  // Check for country-specific detailed source override in home.what.source.<country>
  const hasCountrySourceOverride = tHome.has(`what.source.${country}`);
  const countrySourceOverride = hasCountrySourceOverride
    ? tHome(`what.source.${country}`)
    : null;

  return (
    <CountryScopedIntl
      locale={locale}
      namespaces={["methodology", "interests", "party"]}
    >
      <ArticleWithToc
        tocHeader={{
          label: countryName,
          title: tMethodology("title"),
          subtitle: countryConfig.source.name,
          stats: yearsRange,
        }}
      >
        <ArticleHeader>
          <ArticleTitle>{tMethodology("title")}</ArticleTitle>
          <ArticleLead>
            <p>{tMethodology("intro", { country: countryName })}</p>
          </ArticleLead>
        </ArticleHeader>
        {/* Dataset Profile Summary Card */}
        <ArticleSection
          id="sec-profile"
          title={tMethodology("sections.profile")}
        >
          <KeyValueCard>
            <KeyValueRow label={tMethodology("profile.source")}>
              <ExternalTextLink href={countryConfig.source.url}>
                {countryConfig.source.name}
              </ExternalTextLink>
            </KeyValueRow>

            <KeyValueRow label={tMethodology("profile.coverage")}>
              {countryConfig.preliminaryDataSince
                ? tMethodology("profile.coverage_preliminary", {
                    range: yearsRange,
                    preliminarySince: countryConfig.preliminaryDataSince,
                  })
                : yearsRange}
            </KeyValueRow>

            {totalDonationCount > 0 && (
              <KeyValueRow label={tMethodology("profile.volume")}>
                <Translation
                  t={tMethodology}
                  translationId="profile.volume_value"
                  variables={{
                    count: totalDonationCount,
                    formattedCount: (
                      <FormattedNumber value={totalDonationCount} />
                    ),
                    sum: <FormattedCountryCurrency value={totalDonationSum} />,
                    parties: parties.length,
                    formattedParties: (
                      <FormattedNumber value={parties.length} />
                    ),
                  }}
                />
              </KeyValueRow>
            )}

            <KeyValueRow label={tMethodology("profile.cadence")}>
              {tMethodology("profile.cadence_value", {
                cadence: updateCadence ?? "default",
              })}
            </KeyValueRow>

            {formattedLatestTransaction && (
              <KeyValueRow label={tMethodology("profile.latest_transaction")}>
                {formattedLatestTransaction}
              </KeyValueRow>
            )}

            <KeyValueRow label={tMethodology("profile.last_processed")}>
              {formattedBuildDate}
            </KeyValueRow>

            <KeyValueRow
              label={tMethodology(
                hasIndividualDonors
                  ? "profile.donation_threshold"
                  : "profile.donation_threshold_total",
              )}
            >
              {countryConfig.minPublicDonationAmount > 1 ? (
                <>
                  &ge;{" "}
                  <FormattedCountryCurrency
                    value={countryConfig.minPublicDonationAmount}
                  />
                </>
              ) : (
                tMethodology("profile.donation_threshold_all")
              )}
            </KeyValueRow>

            <KeyValueRow label={tMethodology("profile.party_threshold")}>
              {knownPartyRequirements && partyThresholdType ? (
                <Translation
                  t={tMethodology}
                  translationId="profile.party_threshold_value"
                  variables={{
                    type: partyThresholdType,
                    count: knownPartyRequirements.count,
                    formattedCount: (
                      <FormattedNumber value={knownPartyRequirements.count} />
                    ),
                    sum: (
                      <FormattedCountryCurrency
                        value={Math.max(0, knownPartyRequirements.sum)}
                      />
                    ),
                  }}
                />
              ) : (
                tMethodology("profile.party_threshold_all")
              )}
            </KeyValueRow>

            <KeyValueRow label={tMethodology("profile.granularity")}>
              {hasIndividualDonors
                ? tMethodology("profile.granularity_individual")
                : tMethodology("profile.granularity_aggregate")}
            </KeyValueRow>

            <KeyValueRow label={tMethodology("profile.temporal_resolution")}>
              {hasMixedDates
                ? tMethodology("profile.resolution_mixed")
                : hasExactDates
                  ? tMethodology("profile.resolution_date")
                  : tMethodology("profile.resolution_year")}
            </KeyValueRow>

            <KeyValueRow label={tMethodology("profile.origin_coverage")}>
              {hasOrigin
                ? tMethodology("profile.origin_yes")
                : tMethodology("profile.origin_no")}
            </KeyValueRow>

            <KeyValueRow label={tMethodology("profile.external_ids")}>
              {externalIdsSummary}
            </KeyValueRow>

            {includedDonationTypeItems && (
              <KeyValueWideRow label={tMethodology("profile.donation_types")}>
                <FormatAnd locale={locale} items={includedDonationTypeItems} />
              </KeyValueWideRow>
            )}

            {classifiedDonorTypes && (
              <KeyValueWideRow label={tMethodology("profile.donor_types")}>
                {classifiedDonorTypes}
              </KeyValueWideRow>
            )}

            {electionResults && (
              <KeyValueWideRow label={tMethodology("profile.election_results")}>
                <ExternalTextLink href={electionResults.source.url}>
                  {electionResults.source.name}
                </ExternalTextLink>
                {electionResults.source.ballot
                  ? ` (${electionResults.source.ballot})`
                  : null}
                {" · "}
                {electionResults.elections.map((e) => e.year).join(", ")}
              </KeyValueWideRow>
            )}

            <KeyValueWideRow label={tMethodology("profile.access")}>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                <TextLink href={exportPageHref}>
                  {tMethodology("profile.export_link")}
                </TextLink>
                <ExternalTextLink href={loaderGithubUrl}>
                  {tMethodology("profile.pipeline_link")}
                </ExternalTextLink>
              </div>
            </KeyValueWideRow>
          </KeyValueCard>
        </ArticleSection>

        {/* Section 1: Data Source & Scope */}
        <ArticleSection id="sec-source" title={tMethodology("sections.source")}>
          <div className="space-y-4">
            {countrySourceOverride ? (
              <StructuredTextBlocks
                blocks={splitTextBlocks(countrySourceOverride)}
              />
            ) : (
              <p>
                {tMethodology("source.default", {
                  country: countryName,
                  source: countryConfig.source.name,
                })}
              </p>
            )}
            {!hasIndividualDonors && (
              <p>
                {tHome("what.no_donors", {
                  country: countryName,
                })}
              </p>
            )}
            <p className="mt-2">
              <ExternalTextLink href={countryConfig.source.url}>
                {tMethodology("source.link")} ({countryConfig.source.name})
              </ExternalTextLink>
            </p>
          </div>
        </ArticleSection>

        {/* Section 2: Coverage & Thresholds */}
        <ArticleSection
          id="sec-coverage"
          title={tMethodology("sections.coverage")}
        >
          <div className="space-y-3">
            <p>
              {tMethodology("coverage.default", {
                minYear: countryConfig.minYear,
              })}
            </p>
            {countryConfig.preliminaryDataSince && (
              <p>
                {tMethodology("coverage.preliminary", {
                  preliminarySince: countryConfig.preliminaryDataSince,
                })}
              </p>
            )}
            {countryConfig.minPublicDonationAmount > 1 ? (
              <>
                <p>
                  <Translation
                    t={tMethodology}
                    translationId={
                      hasIndividualDonors
                        ? "threshold.default"
                        : "threshold.default_total"
                    }
                    variables={{
                      amount: (
                        <FormattedCountryCurrency
                          value={countryConfig.minPublicDonationAmount}
                        />
                      ),
                    }}
                  />
                </p>
                {hasIndividualDonors ? (
                  <p>{tMethodology("threshold.note")}</p>
                ) : null}
              </>
            ) : (
              <p>{tMethodology("threshold.all")}</p>
            )}
            {knownPartyRequirements && partyThresholdType ? (
              <p>
                <Translation
                  t={tMethodology}
                  translationId="threshold.party"
                  variables={{
                    type: partyThresholdType,
                    count: knownPartyRequirements.count,
                    formattedCount: (
                      <FormattedNumber value={knownPartyRequirements.count} />
                    ),
                    sum: (
                      <FormattedCountryCurrency
                        value={Math.max(0, knownPartyRequirements.sum)}
                      />
                    ),
                  }}
                />
              </p>
            ) : (
              <p>{tMethodology("threshold.party_all")}</p>
            )}
            {hasIndividualDonors && (
              <p>{tMethodology("threshold.net_positive")}</p>
            )}
          </div>
        </ArticleSection>

        {/* Section 3: Update Cadence */}
        <ArticleSection
          id="sec-cadence"
          title={tMethodology("sections.cadence")}
        >
          <p>
            {updateCadence
              ? tMethodology(`cadence.${updateCadence}`)
              : tMethodology("cadence.default")}
          </p>
        </ArticleSection>

        {/* Section 4: Processing & Normalization (with Collapsibles) */}
        <ArticleSection
          id="sec-processing"
          title={tMethodology("sections.processing")}
        >
          <div className="space-y-4">
            <p>{tMethodology("processing.summary")}</p>
            <ul className="list-inside list-disc space-y-2">
              <li>{tMethodology("processing.step_cleaning")}</li>
              {hasIndividualDonors && (
                <li>{tMethodology("processing.step_clustering")}</li>
              )}
              <li>{tMethodology("processing.step_receivers")}</li>
              {hasMixedDates && (
                <li>{tMethodology("processing.step_year_only_dates")}</li>
              )}
            </ul>
            {hasIndividualDonors && (
              <p>{tMethodology("processing.donor_identity")}</p>
            )}

            <MethodologyCollapsibles
              texts={{
                filteredReceivers: {
                  title: tTransparency("section.filtered_receivers"),
                  p0: tTransparency("filtered_receivers.p0"),
                  p1: tTransparency("filtered_receivers.p1"),
                },
                filteredDonors: {
                  title: tTransparency("section.filtered_donors"),
                  p0: tTransparency("filtered_donors.p0"),
                  p1: tTransparency("filtered_donors.p1"),
                },
                normalizedReceivers: {
                  title: tTransparency("receivers.title"),
                  p0: tTransparency("receivers.p0", {
                    country: countryName,
                  }),
                },
                aggregatedDonors: {
                  title: tTransparency("section.aggregated"),
                  p0: tTransparency("p0"),
                  p1: tTransparency("p1"),
                },
                categorizedDonors: {
                  title: tTransparency.has("section.categorized")
                    ? tTransparency("section.categorized")
                    : "Categorized Donors & Lobby Interests",
                  p0: tTransparency.has("categorized.p0")
                    ? tTransparency("categorized.p0")
                    : "To measure industry influence and lobbying exposure, donors are mapped to a standardized 24-tag international policy interest taxonomy grouped into 6 Macro-Domains. Attribution distinguishes between Direct Industry operators (primary commercial revenue or sole lobbying mandate in the sector) and Peak Bodies & Umbrella Groups (multi-sector industry associations, conglomerates, or diversified groups).",
                  p1: tTransparency.has("categorized.p1")
                    ? tTransparency("categorized.p1")
                    : "Below is the registry of categorized donors along with their assigned policy interest tags and attribution roles.",
                },
              }}
              categorizedDonors={categorizedDonors}
            />
          </div>
        </ArticleSection>

        {electionResults && (
          <ArticleSection
            id="sec-election-results"
            title={tMethodology("election_results.title")}
          >
            <div className="space-y-3">
              <p>
                <Translation
                  t={tMethodology}
                  translationId={
                    electionResults.source.ballot
                      ? "election_results.source_ballot"
                      : "election_results.source"
                  }
                  variables={{
                    source: (
                      <ExternalTextLink href={electionResults.source.url}>
                        {electionResults.source.name}
                      </ExternalTextLink>
                    ),
                    ballot: electionResults.source.ballot ?? "",
                    elections: (
                      <FormatAnd
                        locale={locale}
                        items={electionResults.elections.map((e) => e.name)}
                      />
                    ),
                  }}
                />
              </p>
              <p>
                <Translation
                  t={tMethodology}
                  translationId="election_results.scope"
                  variables={{
                    minSum: (
                      <FormattedCountryCurrency
                        value={countryConfig.minPublicDonationAmount}
                      />
                    ),
                  }}
                />
              </p>
            </div>
          </ArticleSection>
        )}

        {categorizedDonors.length > 0 && (
          <ArticleSection
            id="sec-policy-domains"
            title={tMethodology("policy_domains.title")}
            tocTitle={tMethodology("policy_domains.toc_title")}
          >
            <div className="space-y-3">
              <p>
                {tMethodology("policy_domains.intro", {
                  country: countryName,
                })}
              </p>
              <p>
                {tMethodology.rich("policy_domains.disclaimer", {
                  email: CONTACT_MAIL,
                  github: (chunks) => (
                    <ExternalTextLink href={`${GITHUB_URL}/issues/new`}>
                      {chunks}
                    </ExternalTextLink>
                  ),
                  emailLink: (chunks) => (
                    <TextAnchor href={`mailto:${CONTACT_MAIL}`}>
                      {chunks}
                    </TextAnchor>
                  ),
                })}
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {ALL_POLICY_MACRO_DOMAINS.map((domain) => {
                  const domainSlug = POLICY_MACRO_DOMAIN_SLUGS[domain];
                  const tags = ALL_POLICY_INTEREST_TAGS.filter(
                    (tag) =>
                      POLICY_INTEREST_TAG_METADATA[tag].macroDomain === domain,
                  );

                  return (
                    <div
                      key={domain}
                      className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800"
                    >
                      <div className="flex items-center gap-2 font-semibold">
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: POLICY_MACRO_DOMAIN_COLORS[domain],
                          }}
                          aria-hidden="true"
                        />
                        <span>
                          {tInterests(
                            `domains.${domainSlug}.label` as Parameters<
                              typeof tInterests
                            >[0],
                          )}
                        </span>
                      </div>
                      <ul className="mt-2 space-y-1 text-sm">
                        {tags.map((tag) => {
                          const meta = POLICY_INTEREST_TAG_METADATA[tag];
                          return (
                            <li key={tag} className="flex items-start gap-2">
                              <span
                                className="mt-1.5 size-2 shrink-0 rounded-full"
                                style={{ backgroundColor: meta.color }}
                                aria-hidden="true"
                              />
                              <div>
                                <div className="font-medium">
                                  {tInterests(
                                    `tags.${meta.slug}.label` as Parameters<
                                      typeof tInterests
                                    >[0],
                                  )}
                                </div>
                                <div>
                                  {tInterests(
                                    `tags.${meta.slug}.description` as Parameters<
                                      typeof tInterests
                                    >[0],
                                  )}
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          </ArticleSection>
        )}

        {/* Section 5: Anonymisation & Redactions (omitted if none) */}
        <MethodologyAnonymisationSection />

        {/* Stable identifiers (see core utils/entity-id.ts) */}
        <ArticleSection
          id={METHODOLOGY_IDENTIFIERS_SECTION_ID}
          title={tMethodology("sections.identifiers")}
        >
          <div className="space-y-3">
            <p>
              {tMethodology("identifiers.summary", {
                example: ENTITY_KINDS.map(
                  (kind) => `${kind}_${countryConfig.code.toLowerCase()}_…`,
                ).join(", "),
              })}
            </p>
            <p>{tMethodology("identifiers.computed")}</p>
            <p>{tMethodology("identifiers.changes")}</p>
            {hasFeature(countryConfig, Features.ExternalDonationIds) ? (
              <p>{tMethodology("identifiers.source_ref")}</p>
            ) : null}
          </div>
        </ArticleSection>

        {/* Section 6: Licence & Provenance */}
        <ArticleSection
          id={METHODOLOGY_LICENSE_SECTION_ID}
          title={tMethodology("sections.licence")}
        >
          <div className="space-y-3">
            <SourceTerms locale={locale} country={country} />
            <p>
              <Translation
                t={tMethodology}
                translationId="licence.export_prompt"
                variables={{
                  country: countryName,
                  exportLink: (
                    <TextLink href={exportPageHref}>
                      {tMethodology("profile.export_link")}
                    </TextLink>
                  ),
                  pipelineLink: (
                    <ExternalTextLink href={loaderGithubUrl}>
                      {tMethodology("profile.pipeline_link")}
                    </ExternalTextLink>
                  ),
                }}
              />
            </p>
          </div>
        </ArticleSection>

        {/* Section 7: Data Version & Timestamps */}
        <ArticleSection
          id="sec-version"
          title={tMethodology("sections.version")}
        >
          <div className="space-y-2">
            <p>
              {tMethodology("version.last_updated", {
                date: formattedBuildDate,
              })}
            </p>
            {formattedLatestTransaction && (
              <p>
                {tMethodology("version.latest_donation", {
                  date: formattedLatestTransaction,
                })}
              </p>
            )}
            <p>{tMethodology("version.explanation")}</p>
          </div>
        </ArticleSection>

        {/* Section 8: Disclaimer */}
        <ArticleSection
          id="sec-disclaimer"
          title={tMethodology("sections.disclaimer")}
        >
          <p>{tMethodology("disclaimer.text")}</p>
        </ArticleSection>
      </ArticleWithToc>
    </CountryScopedIntl>
  );
}
