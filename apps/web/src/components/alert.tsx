import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactElement } from "react";

import { Card } from "@donationwatch/ui/components/card";
import { cn } from "@donationwatch/ui/lib/utils";
import { CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react";

type CardVariant = ComponentProps<typeof Card>["variant"];

const alertToneClassNames = {
  info: "border-blue-500/30 bg-blue-500/10 dark:border-blue-500/30 dark:bg-blue-500/15 dark:ring-blue-500/20",
  success:
    "border-green-500/30 bg-green-500/10 dark:border-green-500/30 dark:bg-green-500/15 dark:ring-green-500/20",
  error:
    "border-red-500/30 bg-red-500/10 dark:border-red-500/30 dark:bg-red-500/15 dark:ring-red-500/20",
  warn: "border-amber-500/30 bg-amber-500/10 dark:border-amber-500/30 dark:bg-amber-500/15 dark:ring-amber-500/20",
} as const;

type AlertTone = keyof typeof alertToneClassNames;

type AlertProps = Omit<ComponentProps<"div">, "color"> & {
  icon?: LucideIcon;
};

/** The shared look: a tinted card with an icon beside short text. */
const AlertBase = ({
  variant = "default",
  tone,
  icon: Icon,
  iconClassName,
  render,
  className,
  children,
  ...props
}: Omit<ComponentProps<"div">, "color"> & {
  variant?: CardVariant;
  tone?: AlertTone;
  icon: LucideIcon;
  iconClassName?: string;
  render?: ReactElement;
}) => (
  <Card
    variant={variant}
    padding="none"
    render={render}
    className={cn(
      "flex items-center gap-3 px-4 py-2 text-sm",
      tone && alertToneClassNames[tone],
      className,
    )}
    {...props}
  >
    <Icon
      aria-hidden={true}
      className={cn("size-4.5 shrink-0", iconClassName)}
    />
    <div className="min-w-0">{children}</div>
  </Card>
);

/** A neutral note about the data shown, e.g. its resolution. */
export const InfoAlert = ({ icon = Info, ...props }: AlertProps) => (
  <AlertBase
    role="note"
    tone="info"
    icon={icon}
    iconClassName="text-blue-700 dark:text-blue-400"
    {...props}
  />
);

/** Confirms that something went well. */
export const SuccessAlert = ({ icon = CircleCheck, ...props }: AlertProps) => (
  <AlertBase
    role="note"
    tone="success"
    icon={icon}
    iconClassName="text-green-700 dark:text-green-400"
    {...props}
  />
);

/** Reports that something failed or will not happen. */
export const ErrorAlert = ({ icon = CircleX, ...props }: AlertProps) => (
  <AlertBase
    role="note"
    tone="error"
    icon={icon}
    iconClassName="text-red-700 dark:text-red-400"
    {...props}
  />
);

/**
 * Flags a limit of the data shown: stale, preliminary or incomplete.
 * Pass `icon` to replace the default warning triangle.
 */
export const WarnAlert = ({ icon = TriangleAlert, ...props }: AlertProps) => (
  <AlertBase role="note" tone="warn" icon={icon} {...props} />
);

/** A neutral notice that is itself a link, e.g. a suggested next page. */
export const AlertLink = ({
  icon,
  className,
  children,
  ...props
}: ComponentProps<"a"> & { icon: LucideIcon }) => (
  <AlertBase
    variant="action"
    icon={icon}
    className={className}
    render={<a {...props} />}
  >
    {children}
  </AlertBase>
);
