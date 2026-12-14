import type { Metadata } from "next";

import { CONTACT_MAIL, IMPRINT } from "@donationwatch/core/utils/config";
import { LOCALES } from "@donationwatch/core/utils/locales";
import { isValidLocale } from "@donationwatch/core/utils/validate";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";

import {
  ArticleHeader,
  ArticleLead,
  ArticleSection,
  ArticleTitle,
  ArticleWithToc,
} from "@/components/layout/article";
import { SiteShell } from "@/components/layout/site-shell";
import { ExternalTextLink, TextAnchor } from "@/components/text-link";
import { generateAlternates } from "@/utils/meta";
import { notFoundMetadata } from "@/utils/not-found-metadata";

export const dynamicParams = false;

const LAST_UPDATE = "2026-03-09";
const EFFECTIVE_DATE = "2025-02-10";

export async function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata(
  props: PageProps<"/[locale]/privacy">,
): Promise<Metadata> {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFoundMetadata;
  setRequestLocale(params.locale);

  const tPrivacy = await getTranslations({
    locale: params.locale,
    namespace: "privacy",
  });

  return {
    robots: "noindex, nofollow",
    title: `${tPrivacy("title")} | DonationWatch`,
    alternates: generateAlternates("privacy"),
  };
}

export default async function Page(props: PageProps<"/[locale]/privacy">) {
  const params = await props.params;

  if (!isValidLocale(params.locale)) return notFound();
  setRequestLocale(params.locale);

  const { locale } = params;

  const tPrivacy = await getTranslations({ locale, namespace: "privacy" });

  return (
    <SiteShell locale={locale}>
      <ArticleWithToc tocTitle={tPrivacy("title")}>
        <ArticleHeader>
          <ArticleTitle>{tPrivacy("title")}</ArticleTitle>
          <ArticleLead className="space-y-1 text-sm">
            <p>{tPrivacy("last_updated", { date: LAST_UPDATE })}</p>
            <p>{tPrivacy("effective_date", { date: EFFECTIVE_DATE })}</p>
          </ArticleLead>
        </ArticleHeader>

        {/* Controller Section */}
        <ArticleSection
          id="sec-controller"
          title={tPrivacy("controller.title")}
        >
          <p>{tPrivacy("controller.p")}</p>
          <p className="whitespace-pre">{IMPRINT}</p>
          <TextAnchor href={`mailto:${CONTACT_MAIL}`} className="inline-block">
            {CONTACT_MAIL}
          </TextAnchor>
        </ArticleSection>

        {/* Data Collection Section */}
        <ArticleSection id="sec-data-collection" title={tPrivacy("data.title")}>
          <p>{tPrivacy("data.p")}</p>
          <ul className="list-disc space-y-2 pl-6">
            <li>{tPrivacy("data.li0")}</li>
            <li>{tPrivacy("data.li1")}</li>
            <li>{tPrivacy("data.li2")}</li>
          </ul>
        </ArticleSection>

        <ArticleSection id="sec-server-logs" title={tPrivacy("logs.title")}>
          <p>{tPrivacy("logs.p")}</p>
          <ul className="list-disc space-y-2 pl-6">
            <li>{tPrivacy("logs.li0")}</li>
            <li>{tPrivacy("logs.li1")}</li>
            <li>{tPrivacy("logs.li2")}</li>
          </ul>
          <p>{tPrivacy("logs.retention")}</p>
        </ArticleSection>

        {/* Cloudflare Section */}
        <ArticleSection id="sec-cloudflare" title={tPrivacy("cf.title")}>
          <p>{tPrivacy("cf.p")}</p>
          <p>{tPrivacy("cf.p2")}</p>
          <p>{tPrivacy("cf.p3")}</p>
          <ol className="list-decimal space-y-2 pl-6">
            <li>{tPrivacy("cf.workers.summary")}</li>
            <li>{tPrivacy("cf.analytics.summary")}</li>
          </ol>
          <ExternalTextLink
            href="https://www.cloudflare.com/privacypolicy/"
            className="inline-block"
          >
            {tPrivacy("cf.link")}
          </ExternalTextLink>
        </ArticleSection>

        <ArticleSection
          id="sec-user-rights"
          title={tPrivacy("user_rights.title")}
        >
          <p>{tPrivacy("user_rights.p")}</p>
          <p>{tPrivacy("user_rights.erasure")}</p>
          <p>{tPrivacy("user_rights.discretionary")}</p>
        </ArticleSection>
      </ArticleWithToc>
    </SiteShell>
  );
}
