import { DonationField } from "../types/donation";

// Same ordering as `String#localeCompare` with no arguments, without re-resolving
// the locale on every call (hot in large donation sorts).
const compareStrings = new Intl.Collator().compare;

export const donationDateSorter = (
  a: {
    idx: string;
    [DonationField.Date]: string;
    [DonationField.Id]?: string;
  },
  b: {
    idx: string;
    [DonationField.Date]: string;
    [DonationField.Id]?: string;
  },
) => {
  if (!a[DonationField.Date] && b[DonationField.Date]) return 1;
  if (a[DonationField.Date] && !b[DonationField.Date]) return -1;
  if (!a[DonationField.Date] && !b[DonationField.Date]) return 0;

  if (a[DonationField.Date] === b[DonationField.Date]) {
    if (a[DonationField.Id] && b[DonationField.Id])
      return compareStrings(a[DonationField.Id], b[DonationField.Id]);

    return compareStrings(`${b.idx ?? 0}`, `${a.idx ?? 0}`);
  }

  return b[DonationField.Date]! > a[DonationField.Date]! ? -1 : 1;
};
