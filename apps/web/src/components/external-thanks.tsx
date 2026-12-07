import type { CountryConfig } from "@donationwatch/core/types/country-config";
import type { ConstLocale } from "@donationwatch/core/utils/locales";

import { TrackedCountry } from "@donationwatch/core/types/country";
import { getTranslations } from "next-intl/server";

import { FormatAnd } from "@/components/formatter";
import { ExternalTextLink } from "@/components/text-link";

import { Translation } from "./translation";

const externalThanks: Partial<
  Record<TrackedCountry, { name: string; url: string }[]>
> = {
  [TrackedCountry.serbia]: [
    {
      name: "CINS",
      url: "https://www.cins.rs/",
    },
  ],
  [TrackedCountry.georgia]: [
    {
      name: "Transparency International Georgia",
      url: "https://transparency.ge/",
    },
  ],
  [TrackedCountry.netherlands]: [
    {
      name: "Open State Foundation",
      url: "https://openstate.eu/",
    },
  ],
  [TrackedCountry.australia]: [
    {
      name: "Antipoverty Centre",
      url: "https://antipovertycentre.org/",
    },
  ],
  [TrackedCountry.germany]: [
    {
      name: "LobbyControl",
      url: "https://www.lobbycontrol.de/",
    },
  ],
  [TrackedCountry.france]: [
    {
      name: "Europolitiko",
      url: "https://europolitiko.com",
    },
    {
      name: "M. Francisco Roa Bastos",
      url: "https://www.pantheonsorbonne.fr/page-perso/francisco.roa-bastos%40",
    },
  ],
  [TrackedCountry.europeanunion]: [
    {
      name: "European Democracy Consulting Stiftung",
      url: "https://edcstiftung.eu/",
    },
  ],
};

export const ExternalThanks = async ({
  country,
  locale,
}: {
  country: CountryConfig;
  locale: ConstLocale;
}) => {
  const thanks = externalThanks[country.id];

  if (!thanks) return null;

  const t = await getTranslations({ locale });

  return (
    <div className="container mx-auto space-y-4 px-4 text-sm">
      <div className="border-t border-zinc-200 dark:border-zinc-800"></div>
      <div className="px-2">
        <Translation
          t={t}
          translationId={"thanks"}
          variables={{
            external: (
              <FormatAnd
                locale={locale}
                items={thanks.map((thank) => (
                  <ExternalTextLink key={thank.url} href={thank.url}>
                    {thank.name}
                  </ExternalTextLink>
                ))}
              />
            ),
          }}
        />
      </div>
      <div className="border-t border-zinc-200 dark:border-zinc-800"></div>
    </div>
  );
};
