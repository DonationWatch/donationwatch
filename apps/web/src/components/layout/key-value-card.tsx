import type { PropsWithChildren, ReactNode } from "react";

import { Card } from "@donationwatch/ui/components/card";
import { cn } from "@donationwatch/ui/lib/utils";

/** A bordered two-column `<dl>` card for short facts, e.g. a dataset profile. */
export const KeyValueCard = ({ children }: PropsWithChildren) => (
  <Card
    render={<dl />}
    className="grid gap-x-8 gap-y-4 p-5 text-sm sm:grid-cols-2"
  >
    {children}
  </Card>
);

const KeyValueRowBase = ({
  label,
  className,
  children,
}: PropsWithChildren<{ label: ReactNode; className?: string }>) => (
  <div className={cn("min-w-0", className)}>
    <dt className="font-semibold">{label}</dt>
    <dd className="mt-0.5 break-words">{children}</dd>
  </div>
);

/** One fact in a `KeyValueCard`, one column wide. */
export const KeyValueRow = (props: PropsWithChildren<{ label: ReactNode }>) => (
  <KeyValueRowBase {...props} />
);

/** One fact spanning both columns, for long values such as URLs. */
export const KeyValueWideRow = (
  props: PropsWithChildren<{ label: ReactNode }>,
) => <KeyValueRowBase {...props} className="sm:col-span-2" />;
