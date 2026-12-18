import { TrackedCountry } from "@donationwatch/core/types/country";

import type { DataLoader } from "./data-loader";

const loaderFactories: Record<TrackedCountry, () => Promise<DataLoader>> = {
  [TrackedCountry.germany]: async () =>
    new (await import("./de/de-loader")).DeLoader(),
  [TrackedCountry.europeanunion]: async () =>
    new (await import("./eu/eu-loader")).EuLoader(),
  [TrackedCountry.austria]: async () =>
    new (await import("./at/at-loader")).AtLoader(),
  [TrackedCountry.switzerland]: async () =>
    new (await import("./ch/ch-loader")).ChLoader(),
  [TrackedCountry.netherlands]: async () =>
    new (await import("./nl/nl-loader")).NlLoader(),
  [TrackedCountry.estonia]: async () =>
    new (await import("./ee/ee-loader")).EeLoader(),
  [TrackedCountry.czechrepublic]: async () =>
    new (await import("./cz/cz-loader")).CzLoader(),
  [TrackedCountry.latvia]: async () =>
    new (await import("./lv/lv-loader")).LvLoader(),
  [TrackedCountry.australia]: async () =>
    new (await import("./au/au-loader")).AuLoader(),
  [TrackedCountry.unitedkingdom]: async () =>
    new (await import("./uk/uk-loader")).UkLoader(),
  [TrackedCountry.serbia]: async () =>
    new (await import("./rs/rs-loader")).RsLoader(),
  [TrackedCountry.croatia]: async () =>
    new (await import("./hr/hr-loader")).HrLoader(),
  [TrackedCountry.canada]: async () =>
    new (await import("./ca/ca-loader")).CaLoader(),
  [TrackedCountry.georgia]: async () =>
    new (await import("./ge/ge-loader")).GeLoader(),
  [TrackedCountry.norway]: async () =>
    new (await import("./no/no-loader")).NoLoader(),
  [TrackedCountry.ukraine]: async () =>
    new (await import("./ua/ua-loader")).UaLoader(),
  [TrackedCountry.france]: async () =>
    new (await import("./fr/fr-loader")).FrLoader(),
  [TrackedCountry.sweden]: async () =>
    new (await import("./se/se-loader")).SeLoader(),
  [TrackedCountry.finland]: async () =>
    new (await import("./fi/fi-loader")).FiLoader(),
  [TrackedCountry.southafrica]: async () =>
    new (await import("./za/za-loader")).ZaLoader(),
  [TrackedCountry.unitedstates]: async () =>
    new (await import("./us/us-loader")).UsLoader(),
  [TrackedCountry.brazil]: async () =>
    new (await import("./br/br-loader")).BrLoader(),
  [TrackedCountry.italy]: async () =>
    new (await import("./it/it-loader")).ItLoader(),
  [TrackedCountry.taiwan]: async () =>
    new (await import("./tw/tw-loader")).TwLoader(),
  [TrackedCountry.lithuania]: async () =>
    new (await import("./lt/lt-loader")).LtLoader(),
};

const loaded = new Map<TrackedCountry, Promise<DataLoader>>();

/**
 * Loads and instantiates a country's DataLoader on demand, so worker threads
 * and single-country scripts only import and transpile the loaders they use.
 */
export const getLoader = (country: TrackedCountry): Promise<DataLoader> => {
  let instance = loaded.get(country);
  if (!instance) {
    instance = loaderFactories[country]();
    loaded.set(country, instance);
  }
  return instance;
};
