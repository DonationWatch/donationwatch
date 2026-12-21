import type { ReceiverId } from "@donationwatch/core/types/donation";

import {
  AddressField,
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { normalizeName } from "@donationwatch/core/utils/entity-id";
import { expect, test } from "vitest";

import type { ExtractedYearData } from "../data-loader";
import type { AnnualListRow } from "./annual-list";

import { annualListAddress, annualListRemainders } from "./annual-list";

const row = (overrides: Partial<AnnualListRow>): AnnualListRow => ({
  party: "CDU",
  name: "Example GmbH",
  amount: 20_000,
  country: "DE",
  zip: "70597",
  drucksache: "21/4150",
  page: 26,
  ...overrides,
});

const notice = (
  name: string,
  amount: number,
  date = "2024-05-02",
  receiver = "CDU",
): ExtractedYearData => ({
  idx: `r-${name}-${date}`,
  [DonationField.Receiver]: receiver as ReceiverId,
  [DonationField.Amount]: amount,
  [DonationField.DonorName]: name,
  [DonationField.Date]: date,
  [DonationField.Address]: { [AddressField.Country]: "DE" },
});

const remainders = (rows: AnnualListRow[], notices: ExtractedYearData[]) =>
  annualListRemainders({
    year: "2024",
    rows,
    notices,
    receiverForParty: (code) => code as ReceiverId,
    receiverKey: (receiver) => receiver.toUpperCase(),
    donorKey: (name: string) => normalizeName(name),
  });

test("adds a donor without dated notices with the full annual total and a year-only date", () => {
  const { donations, noticesAboveTotal } = remainders([row({})], []);

  expect(noticesAboveTotal).toEqual([]);
  expect(donations).toEqual([
    {
      idx: "a2024-0",
      [DonationField.SourceDocument]: "21/4150",
      [DonationField.Receiver]: "CDU",
      [DonationField.Amount]: 20_000,
      [DonationField.DonorName]: "Example GmbH",
      [DonationField.Address]: annualListAddress(row({})),
      [DonationField.Date]: "2024",
    },
  ]);
});

test("adds only the part of the annual total that the dated notices do not cover", () => {
  const { donations } = remainders(
    [row({ amount: 125_000.5 })],
    [notice("Example GmbH", 50_000), notice("example  gmbh", 60_000)],
  );

  expect(donations.map((d) => d[DonationField.Amount])).toEqual([15_000.5]);
});

test("adds no row when the dated notices cover the annual total", () => {
  const { donations, noticesAboveTotal } = remainders(
    [row({ amount: 60_000 })],
    [notice("Example GmbH", 60_000)],
  );

  expect(donations).toEqual([]);
  expect(noticesAboveTotal).toEqual([]);
});

test("keeps the notices and reports the donor when they sum to more than the annual total", () => {
  const { donations, noticesAboveTotal } = remainders(
    [row({ amount: 191_000 })],
    [notice("Example GmbH", 100_000), notice("Example GmbH", 100_000)],
  );

  expect(donations).toEqual([]);
  expect(noticesAboveTotal).toEqual([
    { party: "CDU", donor: "Example GmbH", annual: 191_000, notices: 200_000 },
  ]);
});

test("ignores notices of another party or another year", () => {
  const { donations } = remainders(
    [row({ amount: 80_000 })],
    [
      notice("Example GmbH", 50_000, "2024-03-01", "SPD"),
      notice("Example GmbH", 50_000, "2023-12-30"),
    ],
  );

  expect(donations.map((d) => d[DonationField.Amount])).toEqual([80_000]);
});

test("reports a notice of an unlisted donor with the same party, amount and state as an unmatched list row", () => {
  const stateNotice = (name: string, amount: number, receiver = "CDU") => ({
    ...notice(name, amount, "2024-05-02", receiver),
    [DonationField.Address]: {
      [AddressField.Country]: "DE" as const,
      [AddressField.State]: "BW",
    },
  });
  const { donations, sameAmountNotices } = remainders(
    [row({ name: "Stallbau Example GmbH", amount: 60_000 }), row({})],
    [
      stateNotice("Example Stallbau GmbH", 60_000),
      stateNotice("Other GmbH", 60_000, "SPD"),
      stateNotice("Example GmbH", 15_000),
    ],
  );

  expect(donations.map((d) => d[DonationField.Amount])).toEqual([
    60_000, 5_000,
  ]);
  expect(sameAmountNotices).toEqual([
    {
      party: "CDU",
      donor: "Stallbau Example GmbH",
      notice: "Example Stallbau GmbH",
      amount: 60_000,
    },
  ]);
});

test("adds up several list rows of one donor and party", () => {
  const { donations } = remainders(
    [
      row({ amount: 12_000, page: 26 }),
      row({ amount: 13_000, page: 27, drucksache: "21/4150" }),
    ],
    [],
  );

  expect(donations.map((d) => d[DonationField.Amount])).toEqual([25_000]);
});

test("derives the federal state from a German postcode and keeps only the country for other addresses", () => {
  expect(annualListAddress({ country: "DE", zip: "70597" })).toEqual({
    [AddressField.Country]: "DE",
    [AddressField.Zip]: "70597",
    [AddressField.State]: "BW",
  });
  expect(annualListAddress({ country: "DK" })).toEqual({
    [AddressField.Country]: "DK",
  });
});

test("gives a person row the donation type for donations and fees, and a company row none", () => {
  const { donations } = remainders(
    [
      row({ kind: "person", name: "Erika Mustermann", amount: 12_000 }),
      row({}),
    ],
    [notice("Erika Mustermann", 2_000)],
  );

  expect(
    donations.map((d) => [
      d[DonationField.DonorName],
      d[DonationField.Amount],
      d[DonationField.DonationType],
    ]),
  ).toEqual([
    ["Erika Mustermann", 10_000, DonationType.DonationsAndFees],
    ["Example GmbH", 20_000, undefined],
  ]);
});

test("throws when a person and a company share one donor key", () => {
  expect(() =>
    remainders([row({ kind: "person", name: "Example GmbH" }), row({})], []),
  ).toThrow(/a person and of a company/);
});
