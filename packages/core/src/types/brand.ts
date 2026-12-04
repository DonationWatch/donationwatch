declare const tags: unique symbol;

export type Brand<BaseType, BrandName extends string> = BaseType & {
  [tags]: { [K in BrandName]: never };
};

export type IsoDate = `${number}-${number}-${number}`;

// To be used as RegExp
export type RegexPattern = string;
