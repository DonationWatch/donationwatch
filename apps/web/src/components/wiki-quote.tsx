import type { CountryConfig } from "@donationwatch/core/types/country-config";

export const WikiQuote = ({
  pageId,
  wikiCountry,
  extract,
}: {
  pageId: number;
  wikiCountry: CountryConfig["wikiCountry"];
  extract: string;
}) => {
  const url = `https://${wikiCountry}.wikipedia.org/?curid=${pageId}`;
  const text = extract.split("\n")[0];

  return (
    <blockquote
      data-testid="wiki-quote"
      className="mb-4 border-l-4 border-gray-300 py-2 pl-4 dark:border-gray-700"
      cite={url}
    >
      <p className="line-clamp-4 text-base whitespace-pre-wrap">{text}</p>
      <cite className="mt-2 block">
        <a
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-600 dark:text-primary-300 text-sm"
          href={url}
        >
          via wikipedia.org
        </a>
      </cite>
    </blockquote>
  );
};
