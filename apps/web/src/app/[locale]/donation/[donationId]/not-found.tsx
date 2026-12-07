import { NotFoundShell } from "@/components/layout/not-found-shell";

// Ids are computed from a record's data, so a record the source corrected or
// removed no longer resolves.
export default function DonationNotFound() {
  return (
    <NotFoundShell>
      <h1 className="text-2xl font-bold">Donation not found</h1>
      <p>
        This donation ID is unknown, or the record changed or was withdrawn
        upstream.
      </p>
      <p className="text-sm">
        DonationWatch IDs are computed from a donation&apos;s data (donor,
        recipient, date and amount). When the official source corrects one of
        these fields, the donation gets a new ID.
      </p>
    </NotFoundShell>
  );
}
