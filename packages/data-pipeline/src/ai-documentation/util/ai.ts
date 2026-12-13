import {
  CONTACT_MAIL,
  DATA_LICENSE,
  LLMS_URL,
  OPENAPI_URL,
  SITE_NAME,
} from "@donationwatch/core/utils/config";

export const buildWellKnownAi = () => {
  return {
    api_spec: OPENAPI_URL,
    name: SITE_NAME,
    description:
      "Comprehensive political donation data for multiple countries.",
    contact_email: CONTACT_MAIL,
    capabilities: ["data_retrieval", "political_analysis"],
    usage_guidelines: `DonationWatch's own work is licensed under ${DATA_LICENSE}; the official sources' records stay under their terms, listed per country in ${LLMS_URL}. Please cite donation.watch as the source.`,
  };
};
