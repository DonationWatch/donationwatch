import type { ConstLocale } from "@donationwatch/core/utils/locales";
import type { FunctionComponent, SVGAttributes } from "react";

import type messages from "../src/messages/en.json";

declare module "*.svg" {
  const content: FunctionComponent<SVGAttributes<SVGElement>>;
  export default content;
}

declare module "next-intl" {
  interface AppConfig {
    Locale: ConstLocale;
    Messages: typeof messages;
  }
}
