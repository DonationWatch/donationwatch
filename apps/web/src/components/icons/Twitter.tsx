import type { SVGProps } from "react";

import { spriteHref } from "./sprite-href";

export const Twitter = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden={true} width="16px" height="16px" {...props}>
    <use href={spriteHref("twitter")} />
  </svg>
);
