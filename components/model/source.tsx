import type { ReactNode } from "react";

import type { Model } from "@/lib/fga/model";
import { cn } from "@/lib/utils";

const KEYWORDS = new Set([
  "model",
  "schema",
  "type",
  "relations",
  "define",
  "condition",
  "or",
  "and",
  "but",
  "not",
  "from",
  "with",
]);

/**
 * One line of the model, coloured in four tones from the theme: keywords, type names, relation names and
 * conditions. Comments are quiet. It is a reading aid, not a parser: the parser has already accepted the model.
 */
function highlight(line: string, types: Set<string>, conditions: Set<string>): ReactNode {
  const comment = line.trimStart().startsWith("#");
  if (comment) return <span className="text-muted-foreground italic">{line}</span>;

  const parts = line.split(/([A-Za-z_][\w-]*)/);
  let previous = "";
  return parts.map((part, index) => {
    if (!/^[A-Za-z_]/.test(part)) return part;
    const after = previous;
    previous = part;
    if (KEYWORDS.has(part))
      return (
        <span key={index} className="font-medium text-primary">
          {part}
        </span>
      );
    if (conditions.has(part) && (after === "condition" || after === "with")) {
      return (
        <span key={index} className="text-warning">
          {part}
        </span>
      );
    }
    if (types.has(part) && after !== "define") {
      return (
        <span key={index} className="font-semibold text-foreground">
          {part}
        </span>
      );
    }
    return (
      <span key={index} className="text-chart-4">
        {part}
      </span>
    );
  });
}

/**
 * The model's text, highlighted on the server, with line numbers. A `define` line is linked to its relation in the
 * diagram: hovering one highlights the other.
 */
export function Source({
  source,
  model,
  hovered,
  onHover,
}: {
  source: string;
  model: Model | null;
  hovered: string | null;
  onHover: (relation: string | null) => void;
}) {
  const types = new Set(model?.types.map((type) => type.name) ?? []);
  const conditions = new Set(model?.conditions.map((condition) => condition.name) ?? []);
  const relationAt = new Map<number, string>();
  for (const type of model?.types ?? []) {
    for (const relation of type.relations)
      relationAt.set(relation.line, `${type.name}#${relation.name}`);
  }

  return (
    <pre className="overflow-x-auto rounded-md bg-muted/60 py-3 font-mono text-[0.7rem] leading-relaxed">
      <code>
        {source.split(/\r?\n/).map((line, index) => {
          const relation = relationAt.get(index + 1) ?? null;
          return (
            <span
              key={index}
              onMouseEnter={relation ? () => onHover(relation) : undefined}
              onMouseLeave={relation ? () => onHover(null) : undefined}
              className={cn(
                "grid grid-cols-[2.25rem_1fr] pr-3",
                relation && hovered === relation && "bg-accent",
              )}
            >
              <span className="pr-3 text-right text-muted-foreground/60 select-none">
                {index + 1}
              </span>
              <span className="whitespace-pre">{highlight(line, types, conditions) || " "}</span>
            </span>
          );
        })}
      </code>
    </pre>
  );
}
