import { afterEach, expect, test, vi } from "vitest";

import { GET } from "./route";

const { resolveLegacyDonor } = vi.hoisted(() => ({
  resolveLegacyDonor: vi.fn(),
}));

// the loader reads the legacy table through the Cloudflare ASSETS binding
vi.mock("@donationwatch/data/queries/server-loaders", () => ({
  resolveLegacyDonor,
}));

afterEach(() => {
  resolveLegacyDonor.mockReset();
});

const SHA1 = "3b2c6e3b3c3e1f7a0d7c8b6a5f4e3d2c1b0a9f8e";

const requestLegacyDonor = (
  params: { locale: string; country: string; sha1: string },
  search = "",
) =>
  GET(
    new Request(
      `https://example.com/${params.locale}/${params.country}/donor-legacy/${params.sha1}${search}`,
    ),
    { params: Promise.resolve(params) },
  );

test("a known legacy id gets an edge-cacheable 308 to the dnr_ page, keeping the query string", async () => {
  resolveLegacyDonor.mockResolvedValue("dnr_de_b653ekt4vp4ekqzq");

  const response = await requestLegacyDonor(
    { locale: "de", country: "germany", sha1: SHA1 },
    "?ref=test&ref=again",
  );

  expect(response.status).toBe(308);
  expect(response.headers.get("location")).toBe(
    "/de/germany/donor/dnr_de_b653ekt4vp4ekqzq?ref=test&ref=again",
  );
  expect(response.headers.get("cache-control")).toBe(
    "public, max-age=86400, s-maxage=31536000",
  );
  expect(resolveLegacyDonor).toHaveBeenCalledWith("germany", SHA1);
});

test("the router's `_rsc` cache key, forwarded on rewrites, stays out of the target", async () => {
  resolveLegacyDonor.mockResolvedValue("dnr_de_b653ekt4vp4ekqzq");

  const response = await requestLegacyDonor(
    { locale: "de", country: "germany", sha1: SHA1 },
    "?ref=test&_rsc=1a2b3",
  );

  expect(response.headers.get("location")).toBe(
    "/de/germany/donor/dnr_de_b653ekt4vp4ekqzq?ref=test",
  );
});

test("an unknown legacy id is a 404 that shared caches do not keep", async () => {
  resolveLegacyDonor.mockResolvedValue(null);

  const response = await requestLegacyDonor({
    locale: "en",
    country: "germany",
    sha1: SHA1,
  });

  expect(response.status).toBe(404);
  expect(response.headers.get("location")).toBeNull();
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

test.each([
  { locale: "xx", country: "germany", sha1: SHA1 },
  { locale: "en", country: "nowhere", sha1: SHA1 },
  { locale: "en", country: "germany", sha1: "dnr_de_b653ekt4vp4ekqzq" },
])(
  "an invalid route param is a 404 without a table read: %o",
  async (params) => {
    const response = await requestLegacyDonor(params);

    expect(response.status).toBe(404);
    expect(resolveLegacyDonor).not.toHaveBeenCalled();
  },
);
