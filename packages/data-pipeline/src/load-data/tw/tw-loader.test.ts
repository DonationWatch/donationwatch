import {
  DonationField,
  DonationType,
} from "@donationwatch/core/types/donation";
import { DonorType } from "@donationwatch/core/types/donor";
import { smallDonorsPool } from "@donationwatch/core/utils/donor";
import { beforeEach, describe, expect, test } from "vitest";

import type { TwIncomeRow } from "./tw-loader";

import { TwLoader } from "./tw-loader";

let loader: TwLoader;

beforeEach(() => {
  loader = new TwLoader();
});

const row = (fields: Partial<TwIncomeRow>): TwIncomeRow => ({
  "擬參選人／政黨": "民主進步黨",
  交易日期: "1131014",
  收支科目: "個人捐贈收入",
  "捐贈者／支出對象": "王小明",
  "身分證／統一編號": "A12*******",
  收入金額: "10000.00",
  存入專戶日期: "1131015",
  "返還/繳庫": "",
  金錢類: "金錢",
  ...fields,
});

describe("TW loader transformRawDonation", () => {
  test("individual donation, masked ID is not kept", () => {
    const extracted = loader.transformRawDonation(row({}), "2024", 0)!;

    expect(extracted[DonationField.Amount]).toBe(10_000);
    expect(extracted[DonationField.DonorName]).toBe("王小明");
    expect(extracted[DonationField.Date]).toBe("2024-10-14");
    expect(extracted[DonationField.Receiver]).toBe("民主進步黨");
    expect(extracted[DonationField.DonorType]).toBe(DonorType.Individual);
    expect(extracted[DonationField.DonationType]).toBe(DonationType.Money);
    expect(extracted[DonationField.DonorRegistrationNumber]).toBeUndefined();
  });

  test("company donation keeps a valid business number", () => {
    const extracted = loader.transformRawDonation(
      row({
        收支科目: "營利事業捐贈收入",
        "捐贈者／支出對象": "國原營造股份有限公司",
        "身分證／統一編號": "33857130",
        收入金額: "1035000.00",
      }),
      "2024",
      1,
    )!;

    expect(extracted[DonationField.DonorType]).toBe(DonorType.Company);
    expect(extracted[DonationField.DonorRegistrationNumber]).toBe("33857130");
  });

  test("anonymous donation goes to the party's small donors pool", () => {
    const extracted = loader.transformRawDonation(
      row({ 收支科目: "匿名捐贈收入", "捐贈者／支出對象": "匿名捐款" }),
      "2024",
      2,
    )!;

    expect(extracted[DonationField.DonorName]).toBe(
      smallDonorsPool("2024", "DPP"),
    );
    expect(extracted[DonationField.DonorType]).toBe(DonorType.AnonymizedDonor);
  });

  test("small individual donation goes to the party's small donors pool", () => {
    const extracted = loader.transformRawDonation(
      row({ 收入金額: "9999.00" }),
      "2024",
      2,
    )!;

    expect(extracted[DonationField.Amount]).toBe(9999);
    expect(extracted[DonationField.DonorName]).toBe(
      smallDonorsPool("2024", "DPP"),
    );
    expect(extracted[DonationField.DonorType]).toBe(DonorType.Individual);
  });

  test("small company donation keeps its name", () => {
    const extracted = loader.transformRawDonation(
      row({
        收支科目: "營利事業捐贈收入",
        "捐贈者／支出對象": "國原營造股份有限公司",
        "身分證／統一編號": "33857130",
        收入金額: "500.00",
      }),
      "2024",
      2,
    )!;

    expect(extracted[DonationField.DonorName]).toBe("國原營造股份有限公司");
    expect(extracted[DonationField.DonorType]).toBe(DonorType.Company);
  });

  test("in-kind donation", () => {
    const extracted = loader.transformRawDonation(
      row({ 金錢類: "非金錢" }),
      "2024",
      3,
    )!;

    expect(extracted[DonationField.DonationType]).toBe(
      DonationType.PropertyOrService,
    );
  });

  test.each([
    [
      "other income",
      row({ 收支科目: "其他收入", "捐贈者／支出對象": "利息收入" }),
    ],
    ["other income (older spelling)", row({ 收支科目: "其它收入" })],
    ["returned donation", row({ "返還/繳庫": "已返還" })],
    ["donation paid to the treasury", row({ "返還/繳庫": "已繳庫" })],
  ])("skips %s", (_title, input) => {
    expect(loader.transformRawDonation(input, "2024", 4)).toBeUndefined();
  });

  test("maps a former party name to the current one", () => {
    const extracted = loader.transformRawDonation(
      row({ "擬參選人／政黨": "台灣團結聯盟" }),
      "2018",
      5,
    )!;

    expect(extracted[DonationField.Receiver]).toBe("台聯黨");
  });

  test("falls back to the deposit date, then to the report year", () => {
    expect(
      loader.transformRawDonation(row({ 交易日期: "000" }), "2021", 6)![
        DonationField.Date
      ],
    ).toBe("2024-10-15");
    expect(
      loader.transformRawDonation(
        row({ 交易日期: "000", 存入專戶日期: "" }),
        "2021",
        7,
      )![DonationField.Date],
    ).toBe("2021");
  });
});
