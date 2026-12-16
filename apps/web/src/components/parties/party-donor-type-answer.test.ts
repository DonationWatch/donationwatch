import type { PartyDonorStats } from "@donationwatch/data/queries/get-party-donor-stats";

import { DonorType } from "@donationwatch/core/types/donor";
import { describe, expect, test } from "vitest";

import { selectPartyDonorTypeAnswer } from "./party-donor-type-answer";

const stats = (
  overrides: Partial<PartyDonorStats> & Pick<PartyDonorStats, "donorTypes">,
): PartyDonorStats => ({
  computedAt: Date.UTC(2026, 0, 1),
  sum: 1000,
  count: 10,
  firstDonationDate: "2010-01-04",
  topDonors: [],
  donationTypes: {},
  donorTypesByYear: {},
  ...overrides,
});

describe("selectPartyDonorTypeAnswer", () => {
  test("answers with the largest donor type and its latest full year", () => {
    const answer = selectPartyDonorTypeAnswer(
      stats({
        donorTypes: {
          [DonorType.Individual]: { sum: 300, count: 5 },
          [DonorType.TradeUnion]: { sum: 600, count: 4 },
          [DonorType.Other]: { sum: 100, count: 1 },
        },
        donorTypesByYear: {
          "2024": {
            [DonorType.TradeUnion]: {
              sum: 100,
              count: 1,
              topDonor: { name: "GMB", sum: 100 },
            },
          },
          "2025": {
            [DonorType.TradeUnion]: {
              sum: 50,
              count: 2,
              topDonor: { name: "Unite", sum: 40 },
            },
            [DonorType.Individual]: {
              sum: 150,
              count: 1,
              topDonor: { name: "Jane", sum: 150 },
            },
          },
          "2026": {
            [DonorType.Individual]: {
              sum: 150,
              count: 1,
              topDonor: { name: "Jane", sum: 150 },
            },
          },
        },
      }),
      "2026",
    );

    expect(answer).toEqual({
      donorType: DonorType.TradeUnion,
      firstYear: "2010",
      sum: 600,
      share: 0.6,
      latestFullYear: {
        year: "2025",
        sum: 50,
        share: 0.25,
        topDonor: { name: "Unite", sum: 40 },
      },
    });
  });

  test("never answers with the catch-all 'Other' type", () => {
    const answer = selectPartyDonorTypeAnswer(
      stats({
        donorTypes: {
          [DonorType.Other]: { sum: 900, count: 9 },
          [DonorType.Company]: { sum: 100, count: 1 },
        },
      }),
      "2026",
    );

    expect(answer?.donorType).toBe(DonorType.Company);
    expect(answer?.share).toBe(0.1);
  });

  test("returns null when only the 'Other' type has donations", () => {
    expect(
      selectPartyDonorTypeAnswer(
        stats({ donorTypes: { [DonorType.Other]: { sum: 1000, count: 10 } } }),
        "2026",
      ),
    ).toBeNull();
  });

  test("omits the latest full year when the type gave nothing that year", () => {
    const answer = selectPartyDonorTypeAnswer(
      stats({
        donorTypes: {
          [DonorType.TradeUnion]: { sum: 600, count: 4 },
          [DonorType.Individual]: { sum: 400, count: 4 },
        },
        donorTypesByYear: {
          "2024": {
            [DonorType.TradeUnion]: {
              sum: 600,
              count: 4,
              topDonor: { name: "Unite", sum: 600 },
            },
          },
          "2025": {
            [DonorType.Individual]: {
              sum: 400,
              count: 4,
              topDonor: { name: "Jane", sum: 400 },
            },
          },
        },
      }),
      "2026",
    );

    expect(answer).not.toBeNull();
    expect(answer?.latestFullYear).toBeUndefined();
  });

  test("omits the latest full year when it is the first year", () => {
    const answer = selectPartyDonorTypeAnswer(
      stats({
        firstDonationDate: "2025-03-01",
        donorTypes: { [DonorType.Company]: { sum: 1000, count: 10 } },
        donorTypesByYear: {
          "2025": {
            [DonorType.Company]: {
              sum: 1000,
              count: 10,
              topDonor: { name: "Acme", sum: 1000 },
            },
          },
        },
      }),
      "2026",
    );

    expect(answer?.firstYear).toBe("2025");
    expect(answer?.latestFullYear).toBeUndefined();
  });

  test("names no top donor for anonymized or unnamed donors", () => {
    const answerFor = (donorType: DonorType, name?: string) =>
      selectPartyDonorTypeAnswer(
        stats({
          donorTypes: { [donorType]: { sum: 1000, count: 10 } },
          donorTypesByYear: {
            "2025": {
              [donorType]: {
                sum: 500,
                count: 5,
                ...(name !== undefined ? { topDonor: { name, sum: 300 } } : {}),
              },
            },
          },
        }),
        "2026",
      );

    const anonymized = answerFor(DonorType.AnonymizedDonor, "Anonymous");
    expect(anonymized?.latestFullYear?.sum).toBe(500);
    expect(anonymized?.latestFullYear?.topDonor).toBeUndefined();

    expect(
      answerFor(DonorType.Individual, "")?.latestFullYear?.topDonor,
    ).toBeUndefined();
    expect(
      answerFor(DonorType.Individual)?.latestFullYear?.topDonor,
    ).toBeUndefined();
  });
});
