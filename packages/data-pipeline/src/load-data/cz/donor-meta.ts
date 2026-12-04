import type { DonorMetaSource } from "@donationwatch/core/types/donor";

import { RelationKind } from "@donationwatch/core/types/donor";

export const donorMeta: DonorMetaSource = {
  donors: {},
  relations: [
    [
      ["Boris Šťastný", RelationKind.owner],
      ["Medical Investments a.s", RelationKind.company],
    ],
  ],
};
