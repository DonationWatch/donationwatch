import type { PropsWithChildren } from "react";

import { PageLogo } from "@donationwatch/ui/components/page-logo";

import { NotFoundButton } from "@/components/layout/not-found-button";
import { NotFoundEyes } from "@/components/layout/not-found-eyes";

/**
 * Full-screen not-found layout: watching eyes, logo, the page's own message
 * (`children`) and a way home. Text is static English: not-found pages have
 * no locale context.
 */
export const NotFoundShell = ({ children }: PropsWithChildren) => (
  <main className="relative flex min-h-screen w-full grow items-center justify-center overflow-hidden p-4 dark:text-white">
    <NotFoundEyes />
    <div className="relative z-10 flex max-w-xl flex-col">
      <div className="mb-8 flex items-center space-x-2 text-xl font-semibold">
        <PageLogo />
        <span>DonationWatch</span>
      </div>
      <div className="mb-12 space-y-4">{children}</div>
      <div>
        <NotFoundButton />
      </div>
    </div>
  </main>
);
