import type { DonationType } from "@donationwatch/core/types/donation";

export const DonationTypeLabel = ({
  label,
}: {
  label: string;
  donationType: DonationType;
}) => {
  return <div className={"text-sm first-letter:uppercase"}>{label}</div>;
};
