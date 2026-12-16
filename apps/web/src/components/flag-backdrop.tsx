import { cn } from "@donationwatch/ui/lib/utils";

export const FlagBackdrop = ({
  src,
  className,
}: {
  src: string;
  className?: string;
}) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img
    aria-hidden="true"
    alt=""
    src={src}
    className={cn(
      "absolute inset-0 size-full scale-[2.2] rotate-12 object-cover saturate-150",
      className,
    )}
  />
);
