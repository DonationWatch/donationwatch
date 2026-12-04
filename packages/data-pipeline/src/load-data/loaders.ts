import { TrackedCountry } from "@donationwatch/core/types/country";

import type { DataLoader } from "./data-loader";

import { AtLoader } from "./at/at-loader";
import { AuLoader } from "./au/au-loader";
import { CaLoader } from "./ca/ca-loader";
import { ChLoader } from "./ch/ch-loader";
import { CzLoader } from "./cz/cz-loader";
import { DeLoader } from "./de/de-loader";
import { EeLoader } from "./ee/ee-loader";
import { EuLoader } from "./eu/eu-loader";
import { FrLoader } from "./fr/fr-loader";
import { GeLoader } from "./ge/ge-loader";
import { HrLoader } from "./hr/hr-loader";
import { LvLoader } from "./lv/lv-loader";
import { NlLoader } from "./nl/nl-loader";
import { NoLoader } from "./no/no-loader";
import { RsLoader } from "./rs/rs-loader";
import { SeLoader } from "./se/se-loader";
import { UaLoader } from "./ua/ua-loader";
import { UkLoader } from "./uk/uk-loader";
import { UsLoader } from "./us/us-loader";
import { ZaLoader } from "./za/za-loader";

export const loaders: Record<TrackedCountry, DataLoader> = {
  [TrackedCountry.germany]: new DeLoader(),
  [TrackedCountry.europeanunion]: new EuLoader(),
  [TrackedCountry.austria]: new AtLoader(),
  [TrackedCountry.switzerland]: new ChLoader(),
  [TrackedCountry.netherlands]: new NlLoader(),
  [TrackedCountry.estonia]: new EeLoader(),
  [TrackedCountry.czechrepublic]: new CzLoader(),
  [TrackedCountry.latvia]: new LvLoader(),
  [TrackedCountry.australia]: new AuLoader(),
  [TrackedCountry.unitedkingdom]: new UkLoader(),
  [TrackedCountry.serbia]: new RsLoader(),
  [TrackedCountry.croatia]: new HrLoader(),
  [TrackedCountry.canada]: new CaLoader(),
  [TrackedCountry.georgia]: new GeLoader(),
  [TrackedCountry.norway]: new NoLoader(),
  [TrackedCountry.ukraine]: new UaLoader(),
  [TrackedCountry.france]: new FrLoader(),
  [TrackedCountry.sweden]: new SeLoader(),
  [TrackedCountry.southafrica]: new ZaLoader(),
  [TrackedCountry.unitedstates]: new UsLoader(),
};
