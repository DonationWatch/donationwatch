/** All balls together, or an area for each party. */
export const FIELD_VIEWS = ["mixed", "parties"] as const;
export type FieldView = (typeof FIELD_VIEWS)[number];
