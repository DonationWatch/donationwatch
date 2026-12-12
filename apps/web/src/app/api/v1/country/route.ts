import { countryCodesToCountry } from "@donationwatch/core/utils/countries";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// The answer depends on the visitor's `cf.country`. `private` keeps it out of
// shared caches (the Cloudflare Workers Cache in front of this Worker), so one
// visitor's country is never served to others.
const DETECTED_CACHE_CONTROL = "private, max-age=31536000, immutable";
const UNDETECTED_CACHE_CONTROL = "private, no-store";

export async function GET() {
  const { cf } = getCloudflareContext();

  const countryCode = cf?.country;

  if (!countryCode || !countryCodesToCountry[countryCode]) {
    return Response.json(
      { country: null },
      { headers: { "Cache-Control": UNDETECTED_CACHE_CONTROL } },
    );
  }

  return Response.json(
    { country: countryCode },
    { headers: { "Cache-Control": DETECTED_CACHE_CONTROL } },
  );
}
