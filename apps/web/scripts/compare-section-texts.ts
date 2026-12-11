/** The text items (paragraphs and list rows) of one page section. */
export interface SectionTexts {
  id: string;
  items: string[];
}

export type SectionComparison =
  | {
      id: string;
      // Every server item is still there after hydration, in order
      status: "same";
      // Items that appear only after the donations load (e.g. list rows)
      addedItems: number;
    }
  | {
      id: string;
      status: "changed";
      // The first server item missing after hydration, and the item in its place
      server: string;
      hydrated: string | null;
    }
  | { id: string; status: "server-only" | "hydrated-only" };

const clean = (text: string) => text.replace(/\s+/g, " ").trim();

const compareItems = (
  id: string,
  serverItems: string[],
  hydratedItems: string[],
): SectionComparison => {
  let next = 0;
  for (const item of serverItems) {
    const found = hydratedItems.indexOf(item, next);
    if (found === -1) {
      return {
        id,
        status: "changed",
        server: item,
        hydrated: hydratedItems[next] ?? null,
      };
    }
    next = found + 1;
  }
  return {
    id,
    status: "same",
    addedItems: hydratedItems.length - serverItems.length,
  };
};

/**
 * Compares the section texts of the server HTML with the hydrated page. Server
 * text must stay after hydration; rows added after loading are counted, not
 * failed. Results follow the page order: server sections, then sections that
 * only the hydrated page has.
 */
export function compareSectionTexts(
  server: SectionTexts[],
  hydrated: SectionTexts[],
): SectionComparison[] {
  const hydratedById = new Map(
    hydrated.map(({ id, items }) => [id, items.map(clean)]),
  );
  const serverIds = new Set(server.map(({ id }) => id));

  return [
    ...server.map(({ id, items }): SectionComparison => {
      const hydratedItems = hydratedById.get(id);
      return hydratedItems
        ? compareItems(id, items.map(clean), hydratedItems)
        : { id, status: "server-only" };
    }),
    ...hydrated
      .filter(({ id }) => !serverIds.has(id))
      .map(({ id }): SectionComparison => ({ id, status: "hydrated-only" })),
  ];
}
