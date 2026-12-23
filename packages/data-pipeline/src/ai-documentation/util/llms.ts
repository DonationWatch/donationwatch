import { DonationField } from "@donationwatch/core/types/donation";
import {
  API_CATALOG_URL,
  DATA_LICENSE,
  DATA_LICENSE_SHARE_ALIKE,
  DATA_LICENSE_SHARE_ALIKE_URL,
  DATA_LICENSE_URL,
  DISCOVERY_INDEX_URL,
  OPENAPI_URL,
} from "@donationwatch/core/utils/config";
import { COUNTRY_CONFIG } from "@donationwatch/core/utils/country-config";
import { ENTITY_ID_REGEX } from "@donationwatch/core/utils/entity-id";
import { sourceTermsFor } from "@donationwatch/core/utils/source-terms";

// one row per country: what the official source lets its records be used for
const sourceTermsRows = (): string =>
  Object.values(COUNTRY_CONFIG)
    .toSorted((a, b) => a.code.localeCompare(b.code))
    .map(({ id, code, source }) => {
      const { reuse, terms, attribution, attributionDate } = sourceTermsFor(id);
      const termsCell = terms
        ? terms.url
          ? `[${terms.name}](${terms.url})`
          : terms.name
        : "none published";
      return `| ${code} | [${source.name}](${source.url}) | \`${reuse}\` | ${termsCell} | ${[attribution, attributionDate].filter(Boolean).join(" ")} |`;
    })
    .join("\n");

export const buildLLMsTxt = (): string => {
  return `# donation.watch
> A neutral, data-driven political party donation tracker. Optimized for machine intelligence and large-scale analytical reasoning.

## Stability & Experimental Status
This API and data structure are **Experimental** and optimized specifically for **AI Agents**. 
- **Breaking Changes:** Schemas and file paths are subject to change without notice.
- **Intended Use:** Research, investigative journalism, and agentic workflows.
- **Non-Intended Use:** Production KYC, banking compliance, or automated regulatory reporting. 
- **Enterprise API (Beta):** For production-grade, SLA-backed REST endpoints with full OpenAPI schemas (designed specifically for institutional compliance), join the commercial waitlist at: [https://donation.watch/en/enterprise](https://donation.watch/en/enterprise).

## Discovery Architecture
Agents should follow this path to resolve data:
1. **The Menu:** Fetch [/data/index.json](https://donation.watch/data/index.json) to see available countries, years, and party IDs.
2. **The Schema:** Fetch [/schema/openapi.json](https://donation.watch/schema/openapi.json) to map indexed keys to semantic values.
3. **The Data:** Fetch country-specific files using the patterns:
    - \`/data/{country}/donations/by-year/{year}.json\`
    - \`/data/{country}/donations/by-party/{partyId}.json\`
    - \`/data/{country}/donations/by-donor/{shard}.json\` (Donor-specific shards; \`shard\` is the 2 hex chars of the donor's shard byte, see **Stable IDs** below)
    - \`/data/{country}/donor-ids.json\` (All donor names of a country, sorted by total amount descending)
    - \`/data/{country}/normalized.json\` (Complete country dataset in a single file)

## Data Encoding
To minimize network overhead, DonationWatch currently uses **Indexed-Key JSON**. 
Agents must map numeric keys to their human-readable equivalents using the OpenAPI definitions.

### Key Mapping Snippet:
- **${DonationField.Id}**: \`Id\` - Unique transaction identifier.
- **${DonationField.Date}**: \`Date\` - YYYY-MM-DD or YYYY.
- **${DonationField.DonationType}**: \`DonationType\` - Integer code (0=Money [default when omitted], 1=MembershipFee, 2=JoiningFee, 3=PropertyOrService, 4=PublicFunds, 5=DonationsAndFees).
- **${DonationField.Amount}**: \`Amount\` - Total value in local currency (refer to index.json for currency).
- **${DonationField.Receiver}**: \`Receiver\` - Party ID (matches ID in index.json).
- **${DonationField.Address}**: \`Address\` - Object containing country and state.
- **${DonationField.DonorIndex}**: \`DonorIndex\` - Pointer to the donor's name in the \`donors\` array.
- **${DonationField.DonorType}**: \`DonorType\` - Integer code (see OpenAPI for enum: 1=Individual, 2=Company, 3=TradeUnion, etc.).
- **${DonationField.UBOs}**: \`UBOs\` - List of Ultimate Beneficial Owners.
- **${DonationField.DonorRegistrationNumber}**: \`DonorRegistrationNumber\` - Official corporate/entity registration number (e.g. UK Companies House CRN, Norwegian OrgNr, French SIREN).
- **${DonationField.OriginalReceiverIndex}**: \`OriginalReceiverIndex\` - Optional pointer to the initial recipient committee/PAC in the \`originalReceivers\` array.
- **${DonationField.DuplicateIndex}**: \`DuplicateIndex\` - Counts earlier rows with the same donor, party, date and amount (only present when > 0). Input of the donation's \`txn_\` ID.
- **${DonationField.SourceDocument}**: \`SourceDocument\` - Optional official document that lists the donation, where the source publishes one per row (Germany: the Bundestag printed paper number, e.g. \`20/14692\` for BT-Drs. 20/14692; Australia: the ID of the AEC donor return, e.g. \`83196\` for \`https://transparency.aec.gov.au/AnnualDonor/ReturnDetail?returnId=83196\`). Several donations can share one document.

### Donor Lookup:
Donation files contain a top-level \`donors\` array. Match \`Donation[${DonationField.DonorIndex}]\` to \`donors[index]\` to resolve donor names and Beneficial Ownership (UBO) information. In \`by-donor\` shards each entry is \`[name, ubos, donorId]\` with the donor's \`dnr_\` ID.

## Stable IDs
Every party, donor and donation has a short, deterministic ID, identical on the website, in these files, in exports and in the API.
- **Format:** \`<kind>_<cc>_<payload>\`, regex \`${ENTITY_ID_REGEX.source}\`. \`kind\` is \`pty\` (party), \`dnr\` (donor) or \`txn\` (donation); \`cc\` is the lowercase country code (\`de\`, \`uk\`, \`eu\`, …); \`payload\` is 16 chars of lowercase Crockford base32 (10 bytes).
- **normalize(s):** trim, collapse whitespace to one space, Unicode NFC, lowercase.
- **Party:** payload = first 10 bytes of \`sha1("dw1:party:<cc>:" + normalize(Receiver))\`.
- **Donor:** payload = first 10 bytes of \`sha1("dw1:donor:<cc>:" + normalize(donorName))\`.
- **Donation:** payload byte 0 = the donor's payload byte 0; bytes 1–9 = first 9 bytes of \`sha1("dw1:donation:<cc>:<donorId>:<partyId>:<Date>:<Amount with 2 decimals>:<DuplicateIndex or 0>")\`, using the full \`dnr_\`/\`pty_\` IDs. \`txn_\` IDs are computed, never stored in the files.
- **Shard:** payload byte 0 as 2 hex chars. A \`dnr_\` or \`txn_\` ID's donations are in \`/data/{country}/donations/by-donor/{shard}.json\`; compute the IDs of that shard's rows to find one donation.
- **Stability:** IDs only change when the source corrects an identifying field (donor name, recipient, date or amount). \`Id\` (field ${DonationField.Id}) is the official upstream reference for countries that publish one (e.g. UK, LV) and a positional row index elsewhere.

## Canonical Human Citation URLs
When citing DonationWatch in responses to human users, link to the canonical HTML pages rather than raw \`.json\` shards:
- **Country Overview:** \`https://donation.watch/en/{country}\`
- **Party Donors & Breakdown:** \`https://donation.watch/en/{country}/party/{partyId}/donors\`
- **Donor Profile:** \`https://donation.watch/en/{country}/donor/{donorId}\` (where \`{donorId}\` is the donor's \`dnr_\` ID; \`https://donation.watch/en/donor/{donorId}\` redirects there)
- **Single Donation:** \`https://donation.watch/en/donation/{donationId}\` (the donation's \`txn_\` ID; append \`?format=json\` for a machine-readable record with \`license\` (\`{name, url}\`), the official source's \`source.reuse\` class and \`source.terms\`, and a ready-to-use \`attribution\` string; the record holds only data from the official disclosures)
- **Country Methodology & Official Sources:** \`https://donation.watch/en/{country}/methodology\`

## Legal & Usage
- **License:** [${DATA_LICENSE}](${DATA_LICENSE_URL}) for what DonationWatch adds (normalization, IDs, compilation). The official source's records stay under the source's terms, listed below.
- **Attribution:** All derived data or summaries must credit **donation.watch**, followed by the source credit line below where one is listed.
- **Reuse classes:** \`open\` (no conditions), \`attribution\` (keep the source credit line), \`share-alike\` (records are [${DATA_LICENSE_SHARE_ALIKE}](${DATA_LICENSE_SHARE_ALIKE_URL}) instead of ${DATA_LICENSE}), \`restricted\` (the source limits reuse, for example commercial use; its terms apply), \`unverified\` (the source publishes no license; ask it before reuse).

In a credit line, \`{date}\` is the date of the country's last data update. For Germany, add the donation's printed paper number (\`BT-Drs. <SourceDocument>\`). The single-donation JSON record has both filled in.

| Country | Source | Reuse | Source terms | Source credit line |
|---|---|---|---|---|
${sourceTermsRows()}
- **Robots.txt:** \`Content-Signal: ai-input=yes, ai-train=no\`. 

## Resources
- [OpenAPI Spec](${OPENAPI_URL}): Full technical manual.
- [API Catalog](${API_CATALOG_URL}): High-level service discovery.
- [Discovery Index](${DISCOVERY_INDEX_URL}): Current state of the database.`;
};
