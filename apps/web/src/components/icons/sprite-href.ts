/** URL of a symbol in the icon sprite, versioned by the sprite's content. */
export const spriteHref = (symbolId: string) =>
  `/icons.svg?v=${process.env.ICON_SPRITE_VERSION}#${symbolId}`;
