import { afterEach, describe, expect, test, vi } from "vitest";

import { createReturnIdLookup, fetchDonorReturns } from "./donor-returns";

const listPage = () =>
  new Response(
    '<input name="__RequestVerificationToken" type="hidden" value="tok" />',
    { headers: { "set-cookie": "antiforgery=abc; path=/; httponly" } },
  );

const row = (ReturnId: number) => ({
  ReturnId,
  FinancialYear: "2024-25",
  CurrentClientName: `Donor ${ReturnId}`,
});

const stubFetch = (...responses: Response[]) => {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchDonorReturns", () => {
  test("reads every page with the token and cookie of the list page", async () => {
    const rows = Array.from({ length: 5001 }, (_, i) => row(i + 1));
    const fetchMock = stubFetch(
      listPage(),
      Response.json({ Data: rows.slice(0, 5000), Total: 5001 }),
      Response.json({ Data: rows.slice(5000), Total: 5001 }),
    );

    const returns = await fetchDonorReturns();

    expect(returns).toHaveLength(5001);
    expect(returns[0]).toEqual({
      returnId: 1,
      financialYear: "2024-25",
      donorName: "Donor 1",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const init = fetchMock.mock.calls[2][1];
    expect(init?.headers).toMatchObject({ cookie: "antiforgery=abc" });
    expect(
      Object.fromEntries(init?.body as unknown as URLSearchParams),
    ).toMatchObject({ __RequestVerificationToken: "tok", page: "2" });
  });

  test("rejects an incomplete list", async () => {
    stubFetch(listPage(), Response.json({ Data: [row(1)], Total: 2 }));

    await expect(fetchDonorReturns()).rejects.toThrow(
      "Expected 2 donor returns, got 1",
    );
  });
});

describe("createReturnIdLookup", () => {
  const donor = { financialYear: "2024-25", donorName: "Farquhar, Scott" };
  const findReturnId = createReturnIdLookup([
    { returnId: 1, financialYear: "2023-24", donorName: " Acme  Pty Ltd" },
    { returnId: 2, financialYear: "2024-25", donorName: "Acme Pty Ltd" },
    { returnId: 3, ...donor },
    { returnId: 4, ...donor },
    { returnId: 5, ...donor },
  ]);

  test("matches the year and the name, ignoring case and spacing", () => {
    expect(findReturnId("2023-24", "ACME Pty Ltd ")).toBe(1);
    expect(findReturnId("2024-25", "Acme Pty Ltd")).toBe(2);
    expect(findReturnId("2022-23", "Acme Pty Ltd")).toBeUndefined();
  });

  test("finds nothing when several returns share the year and the name", () => {
    expect(findReturnId("2024-25", "Farquhar, Scott")).toBeUndefined();
  });
});
