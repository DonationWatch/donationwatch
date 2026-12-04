import { expect, test } from "vitest";

import { getGlobalBiggestDonations } from "./global-biggest-donations";

test("getGlobalBiggestDonations loads precomputed donations", async () => {
  const donations = await getGlobalBiggestDonations();
  expect(donations).toBeDefined();
  expect(donations.length).toBeGreaterThanOrEqual(1);
  expect(donations.length).toBeLessThanOrEqual(10);

  // Verify elements have required fields
  const first = donations[0];
  expect(first).toHaveProperty("id");
  expect(first).toHaveProperty("donor");
  expect(first).toHaveProperty("donorId");
  expect(first).toHaveProperty("country");
  expect(first).toHaveProperty("party");
  expect(first).toHaveProperty("amount");
  expect(first).toHaveProperty("currency");
  expect(first).toHaveProperty("amountInEur");
  expect(first).toHaveProperty("date");

  // Sorted descending by amountInEur
  for (let i = 1; i < donations.length; i++) {
    expect(donations[i - 1].amountInEur).toBeGreaterThanOrEqual(
      donations[i].amountInEur,
    );
  }
});
