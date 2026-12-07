import { parseId } from "@donationwatch/core/utils/entity-id";
import { isValidLocale } from "@donationwatch/core/utils/validate";

import { loadDonationRecord } from "@/utils/load-donation-record";

/**
 * JSON for one donation, served for `/{locale}/donation/{id}?format=json`
 * (rewritten here by the middleware) for bots and verification scripts.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ donationId: string }> },
) {
  const { donationId } = await params;
  const requestedLocale = new URL(request.url).searchParams.get("locale");
  const locale =
    requestedLocale && isValidLocale(requestedLocale) ? requestedLocale : "en";

  const parsed = parseId(decodeURIComponent(donationId), "txn");
  if (!parsed) {
    return Response.json(
      { error: "invalid_id", message: "Not a valid txn_ donation id." },
      { status: 404 },
    );
  }

  const loaded = await loadDonationRecord(locale, parsed.canonical);
  if (!loaded) {
    return Response.json(
      {
        id: parsed.canonical,
        error: "gone",
        message:
          "This donation record changed or was withdrawn upstream. IDs are computed from the record's data, so a corrected record gets a new id.",
      },
      { status: 410 },
    );
  }

  return Response.json(loaded.record, {
    headers: { "X-Robots-Tag": "noindex" },
  });
}
