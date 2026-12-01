import { useEffect, useRef, type ReactNode } from "react";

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

/** The anchor of a relation's `define` line, which the diagram links to: `define-report-decider`. */
export function defineAnchor(relation: string): string {
  return `define-${relation.replace("#", "-")}`;
}

/**
 * The model's text, highlighted on the server, with line numbers. It never wraps — the text stays as it is in the
 * file, and long lines scroll sideways — and it scrolls on its own, so it can sit beside the diagram at its height.
 *
 * Each `define` line is an anchor the diagram links to, and hovering one highlights its relation there, and the
 * reverse. The lines the selected answer's route went through get a bar in the margin, and the source scrolls (its
 * own box, never the page) to the first of them.
 */
export function Source({
  source,
  model,
  hovered,
  onHover,
  marked,
  className,
}: {
  source: string;
  model: Model | null;
  hovered: string | null;
  onHover: (relation: string | null) => void;
  /** `type#relation` of the relations on the selected route. */
  marked: ReadonlySet<string>;
  className?: string;
}) {
  const box = useRef<HTMLPreElement>(null);
  const types = new Set(model?.types.map((type) => type.name) ?? []);
  const conditions = new Set(model?.conditions.map((condition) => condition.name) ?? []);
  const relationAt = new Map<number, string>();
  for (const type of model?.types ?? []) {
    for (const relation of type.relations) {
      relationAt.set(relation.line, `${type.name}#${relation.name}`);
    }
  }

  const markedKey = [...marked].sort().join(",");
  useEffect(() => {
    const container = box.current;
    const first = container?.querySelector<HTMLElement>("[data-marked]");
    if (container && first)
      container.scrollTo({ top: Math.max(0, first.offsetTop - 24), behavior: "smooth" });
  }, [markedKey]);

  return (
    <pre
      ref={box}
      className={cn(
        "relative overflow-auto rounded-md bg-muted/60 py-3 font-mono text-[0.7rem] leading-relaxed",
        className,
      )}
    >
      <code>
        {source.split(/\r?\n/).map((line, index) => {
          const relation = relationAt.get(index + 1) ?? null;
          const on = relation !== null && marked.has(relation);
          return (
            <span
              key={index}
              id={relation ? defineAnchor(relation) : undefined}
              data-marked={on || undefined}
              onMouseEnter={relation ? () => onHover(relation) : undefined}
              onMouseLeave={relation ? () => onHover(null) : undefined}
              className={cn(
                "grid w-max min-w-full scroll-mt-6 grid-cols-[2.25rem_1fr] border-l-2 border-transparent pr-3 target:bg-accent",
                on && "border-primary bg-primary/5",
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
