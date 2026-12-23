import assert from "node:assert";

const AEC_URL = "https://transparency.aec.gov.au";
const PAGE_SIZE = 5000;

/** A donor return, reduced to the fields that match it to a donation row. */
export interface DonorReturn {
  returnId: number;
  financialYear: string;
  // the donor's current name at the AEC, which `Donations Made.csv` also uses
  donorName: string;
}

interface DonorReturnsPage {
  Data: {
    ReturnId: number;
    FinancialYear: string;
    CurrentClientName: string;
  }[];
  Total: number;
}

/**
 * Downloads the list of all annual donor returns.
 *
 * The bulk archive has no return ids, so this reads the endpoint behind the
 * table on https://transparency.aec.gov.au/AnnualDonor. It is not a documented
 * API and rejects requests without the page's forgery token and cookie.
 */
export const fetchDonorReturns = async (): Promise<DonorReturn[]> => {
  const page = await fetch(`${AEC_URL}/AnnualDonor`);
  assert(page.ok, `Unable to load the donor returns page: ${page.status}`);
  const token = /name="__RequestVerificationToken"[^>]*value="([^"]+)"/.exec(
    await page.text(),
  )?.[1];
  assert(token, "The donor returns page has no forgery token");
  const cookie = page.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");

  const returns = new Map<number, DonorReturn>();
  let total = Infinity;
  for (let pageNumber = 1; (pageNumber - 1) * PAGE_SIZE < total; pageNumber++) {
    const res = await fetch(`${AEC_URL}/AnnualDonor/DonorReturnsRead`, {
      method: "POST",
      headers: { cookie, "x-requested-with": "XMLHttpRequest" },
      body: new URLSearchParams({
        __RequestVerificationToken: token,
        sort: "ReturnId-asc",
        page: String(pageNumber),
        pageSize: String(PAGE_SIZE),
      }),
    });
    assert(res.ok, `Unable to load donor returns: ${res.status}`);

    const { Data, Total } = (await res.json()) as DonorReturnsPage;
    assert(
      Array.isArray(Data) && Number.isInteger(Total),
      "Unexpected donor returns response",
    );
    total = Total;
    for (const { ReturnId, FinancialYear, CurrentClientName } of Data) {
      assert(
        Number.isInteger(ReturnId) && FinancialYear && CurrentClientName,
        `Unexpected donor return ${ReturnId}`,
      );
      returns.set(ReturnId, {
        returnId: ReturnId,
        financialYear: FinancialYear,
        donorName: CurrentClientName,
      });
    }
  }

  assert(
    returns.size > 0 && returns.size === total,
    `Expected ${total} donor returns, got ${returns.size}`,
  );
  return [...returns.values()];
};

const returnKey = (financialYear: string, donorName: string) =>
  `${financialYear}|${donorName.trim().replace(/\s+/g, " ").toLowerCase()}`;

/**
 * Looks up the return that lists a donation by financial year and donor name.
 * Finds nothing when several returns share both, because the archive does not
 * tell which of them lists the donation.
 */
export const createReturnIdLookup = (returns: DonorReturn[]) => {
  const returnIds = new Map<string, number | undefined>();
  for (const { returnId, financialYear, donorName } of returns) {
    const key = returnKey(financialYear, donorName);
    returnIds.set(key, returnIds.has(key) ? undefined : returnId);
  }
  return (financialYear: string, donorName: string): number | undefined =>
    returnIds.get(returnKey(financialYear, donorName));
};
