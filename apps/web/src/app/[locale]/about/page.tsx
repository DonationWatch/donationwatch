import type { Metadata } from "next";

import { CONTACT_MAIL } from "@donationwatch/core/utils/config";
import { LOCALES } from "@donationwatch/core/utils/locales";
import { isValidLocale } from "@donationwatch/core/utils/validate";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import {
  INSTITUTION_CITATIONS,
  MEDIA_CITATIONS,
  type CitationEntry,
} from "@/app/[locale]/about/citations";
import {
  ArticleHeader,
  ArticleLead,
  ArticleSection,
  ArticleTitle,
  ArticleWithToc,
} from "@/components/layout/article";
import { NonCountryRootLayout } from "@/components/layout/non-country-root-layout";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

function CitationList({
  title,
  items,
}: {
  title: string;
  items: CitationEntry[];
}) {
  return (
    <div className="space-y-2">
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <ul className="list-disc space-y-2 pl-6">
        {items.map((item) => (
          <li key={item.url}>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary-700 dark:text-primary-400 underline hover:no-underline"
            >
              {item.name}
            </a>{" "}
            ({item.region}, {item.year})
          </li>
        ))}
      </ul>
    </div>
  );
}

export const dynamicParams = false;

export async function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(
  props: PageProps<"/[locale]/about">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const tAbout = await getTranslations({
    locale: params.locale,
    namespace: "about",
  });

  return {
    title: `${tAbout("title")} | DonationWatch`,
    description: tAbout("description.p0"),
    alternates: generateAlternates("about"),
  };
}

export default async function Page(props: PageProps<"/[locale]/about">) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  setRequestLocale(params.locale);

  const { locale } = params;

  const tAbout = await getTranslations({ locale, namespace: "about" });

  return (
    <NonCountryRootLayout locale={locale}>
      <ArticleWithToc tocTitle={tAbout("title")}>
        <ArticleHeader>
          <ArticleTitle>{tAbout("title")}</ArticleTitle>
          <ArticleLead>
            <p>{tAbout("description.p0")}</p>
          </ArticleLead>
        </ArticleHeader>

        <ArticleSection id="sec-mission" title={tAbout("sections.mission")}>
          <div className="space-y-4">
            <p>{tAbout("description.p1")}</p>
            <p>{tAbout("description.p2")}</p>
            <p>{tAbout("source")}</p>
          </div>
        </ArticleSection>

        <ArticleSection id="sec-contact" title={tAbout("sections.contact")}>
          <p>
            {tAbout("description.p3")} {tAbout("description.mail")}:{" "}
            <a
              href={`mailto:${CONTACT_MAIL}`}
              className="text-primary-700 dark:text-primary-400 inline-block underline hover:no-underline"
            >
              {CONTACT_MAIL}
            </a>
            .
          </p>
        </ArticleSection>

        <ArticleSection id="sec-citations" title={tAbout("citations.title")}>
          <div className="space-y-6">
            <p>{tAbout("citations.intro")}</p>
            <CitationList
              title={tAbout("citations.groups.institutions")}
              items={INSTITUTION_CITATIONS}
            />
            <CitationList
              title={tAbout("citations.groups.media")}
              items={MEDIA_CITATIONS}
            />
          </div>
        </ArticleSection>
      </ArticleWithToc>
    </NonCountryRootLayout>
  );
}
