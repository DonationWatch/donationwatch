import type { ReactNode } from "react";

function renderBlock(block: string, blockIdx: number): ReactNode {
  const lines = block
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return null;

  const elements: ReactNode[] = [];
  let bulletBuffer: string[] = [];

  const flushBullets = (key: string) => {
    if (!bulletBuffer.length) return;
    elements.push(
      <ul key={key} className="list-disc space-y-2 pl-5">
        {bulletBuffer.map((item, idx) => {
          const colonIdx = item.indexOf(":");
          const hasLabel = colonIdx > 0 && colonIdx < 48;
          return (
            <li key={idx}>
              {hasLabel ? (
                <>
                  <strong className="font-semibold">
                    {item.slice(0, colonIdx + 1)}
                  </strong>
                  {item.slice(colonIdx + 1)}
                </>
              ) : (
                item
              )}
            </li>
          );
        })}
      </ul>,
    );
    bulletBuffer = [];
  };

  lines.forEach((line, lineIdx) => {
    if (line.startsWith("•")) {
      bulletBuffer.push(line.replace(/^•\s*/, ""));
      return;
    }

    flushBullets(`b-${blockIdx}-${lineIdx}`);

    const isSubheading =
      line.endsWith(":") && line.length < 90 && lineIdx < lines.length - 1;
    if (isSubheading) {
      elements.push(
        <h3 key={`h-${blockIdx}-${lineIdx}`} className="pt-1 font-semibold">
          {line.slice(0, -1)}
        </h3>,
      );
      return;
    }

    elements.push(<p key={`p-${blockIdx}-${lineIdx}`}>{line}</p>);
  });

  flushBullets(`b-${blockIdx}-end`);

  return (
    <div key={blockIdx} className="space-y-2.5">
      {elements}
    </div>
  );
}

/**
 * Splits a multi-paragraph translation string (separated by `\n\n`) into real
 * paragraphs, `<h3>` subheadings (short lines ending in `:`), and `<ul><li>`
 * lists (lines starting with `•`), bolding short `Label:` prefixes.
 */
export const StructuredTextBlocks = ({
  blocks,
}: {
  blocks: readonly string[];
}) => <>{blocks.map((block, idx) => renderBlock(block, idx))}</>;

export function splitTextBlocks(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}
