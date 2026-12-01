"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { DRAWN_WIDTH, layout, type GraphBox, type GraphEdge, type Route } from "@/lib/fga/graph";
import type { Model } from "@/lib/fga/model";
import { cn } from "@/lib/utils";

import { defineAnchor } from "./source";

/** The narrowest it is drawn: below that, it scrolls sideways in its own box rather than overlapping. */
const MIN_WIDTH = 520;

interface Point {
  x: number;
  y: number;
}

/** Where an edge starts: the side of its relation's row facing the target. */
function start(box: GraphBox, relation: string, toward: number): Point {
  const row = box.rows.find((candidate) => candidate.relation === relation);
  const right = toward >= box.x + box.width / 2;
  return { x: right ? box.x + box.width : box.x, y: row?.y ?? box.y + 12 };
}

/** Where it ends: a relation's row, on the side facing the source, or the top of a type's box. */
function end(box: GraphBox, relation: string | undefined, from: Point, slot: number): Point {
  if (relation) {
    const row = box.rows.find((candidate) => candidate.relation === relation);
    const right = from.x > box.x + box.width / 2;
    return { x: right ? box.x + box.width : box.x, y: row?.y ?? box.y + 12 };
  }
  return { x: box.x + box.width / 2 + slot, y: box.y };
}

/** The path of an edge, and the point its label sits on. */
function geometry(
  edge: GraphEdge,
  boxes: Map<string, GraphBox>,
  slots: Map<string, number>,
): { d: string; label: Point } | null {
  const source = boxes.get(edge.from.type);
  const target = boxes.get(edge.to.type);
  if (!source || !target) return null;

  // Within one type (a computed relation, an exclusion): an arc beside the box, left for one, right for the other.
  if (source === target) {
    const a = source.rows.find((row) => row.relation === edge.from.relation);
    const b = source.rows.find((row) => row.relation === edge.to.relation);
    if (!a || !b) return null;
    const left = edge.kind !== "exclusion";
    const x = left ? source.x : source.x + source.width;
    const bulge = (left ? -1 : 1) * (14 + Math.abs(a.y - b.y) * 0.25);
    return {
      d: `M ${x} ${a.y} C ${x + bulge} ${a.y}, ${x + bulge} ${b.y}, ${x} ${b.y}`,
      label: { x: x + bulge * 0.75, y: (a.y + b.y) / 2 },
    };
  }

  const slot = slots.get(edge.id) ?? 0;
  const s = start(source, edge.from.relation, target.x + target.width / 2);
  const t = end(target, edge.to.relation, s, slot);
  const outward = s.x === source.x ? -1 : 1;
  const c1 = { x: s.x + outward * 36, y: s.y };
  const c2 = edge.to.relation
    ? { x: t.x + (t.x === target.x ? -36 : 36), y: t.y }
    : { x: t.x, y: t.y - 40 };
  // The label at the curve's middle (t = 0.5 on a cubic Bézier).
  const label = {
    x: (s.x + 3 * c1.x + 3 * c2.x + t.x) / 8,
    y: (s.y + 3 * c1.y + 3 * c2.y + t.y) / 8,
  };
  return { d: `M ${s.x} ${s.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${t.x} ${t.y}`, label };
}

/**
 * The model as a diagram, server-rendered SVG. With an answer selected, its route is drawn in the primary blue
 * and everything else fades to 40%: the page's one bold element. Hovering a relation highlights its `define` line
 * in the source, and the reverse. The SVG is hidden from screen readers; the Why panel is its text.
 */
export function Graph({
  model,
  route,
  hovered,
  onHover,
}: {
  model: Model;
  route: Route | null;
  hovered: string | null;
  onHover: (relation: string | null) => void;
}) {
  // Laid out for the width it has, and shown at that size: a wider column spreads the boxes further apart, so the
  // arrows between them have room, rather than drawing bigger boxes. The server draws it for a typical width; the
  // browser measures and draws it again. Below lg it keeps a minimum and scrolls sideways.
  const frame = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(DRAWN_WIDTH);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const graph = useMemo(() => layout(model, Math.max(width, MIN_WIDTH)), [model, width]);
  const boxes = new Map(graph.boxes.map((box) => [box.type, box]));

  // Edges arriving at the top of one box spread out, so they do not all meet in one point.
  const slots = new Map<string, number>();
  for (const box of graph.boxes) {
    const arriving = graph.edges.filter((edge) => edge.to.type === box.type && !edge.to.relation);
    arriving.forEach((edge, index) => slots.set(edge.id, (index - (arriving.length - 1) / 2) * 14));
  }

  const lit = (edge: GraphEdge): boolean => route?.edges.has(edge.id) ?? false;

  // Two relations going `from` the same tupleset to the same target say the same thing: one label is enough, and
  // the lit edge's wins it.
  const labelled = new Map<string, string>();
  for (const edge of [...graph.edges].sort((a, b) => Number(lit(b)) - Number(lit(a)))) {
    if (!edge.label) continue;
    const key = `${edge.label}->${edge.to.type}#${edge.to.relation ?? ""}`;
    if (!labelled.has(key)) labelled.set(key, edge.id);
  }
  // Labels of edges that end at the same place would print over each other: each one after the first moves down.
  const nudge = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const id of labelled.values()) {
    const edge = graph.edges.find((candidate) => candidate.id === id);
    if (!edge) continue;
    const end = `${edge.to.type}#${edge.to.relation ?? ""}`;
    const index = seen.get(end) ?? 0;
    seen.set(end, index + 1);
    nudge.set(id, index * 11);
  }
  const faded = route !== null;

  return (
    <figure ref={frame} className="grid min-w-0 gap-2 overflow-x-auto">
      <svg
        viewBox={`0 0 ${graph.width} ${graph.height}`}
        width={graph.width}
        height={graph.height}
        className="block overflow-visible text-foreground"
        aria-hidden
        role="presentation"
      >
        <defs>
          <marker
            id="arrow"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="7"
            markerHeight="7"
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <path d="M 0 0 L 8 4 L 0 8 z" fill="context-stroke" />
          </marker>
          <marker
            id="bar"
            viewBox="0 0 4 10"
            refX="2"
            refY="5"
            markerWidth="5"
            markerHeight="10"
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <path d="M 2 0 L 2 10" stroke="context-stroke" strokeWidth="2.5" />
          </marker>
        </defs>

        {graph.edges.map((edge) => {
          const shape = geometry(edge, boxes, slots);
          if (!shape) return null;
          const on = lit(edge);
          return (
            <g
              key={edge.id}
              className={cn(
                "transition-opacity motion-reduce:transition-none",
                faded && !on && "opacity-40",
              )}
            >
              <path
                d={shape.d}
                fill="none"
                strokeWidth={on ? 2.25 : 1.25}
                strokeDasharray={edge.kind === "from" ? "5 4" : undefined}
                markerEnd={edge.kind === "exclusion" ? "url(#bar)" : "url(#arrow)"}
                className={cn(
                  edge.kind === "exclusion"
                    ? "stroke-destructive"
                    : on
                      ? "stroke-primary"
                      : "stroke-muted-foreground/70",
                )}
              />
              {edge.label &&
              labelled.get(`${edge.label}->${edge.to.type}#${edge.to.relation ?? ""}`) ===
                edge.id ? (
                <text
                  x={shape.label.x}
                  y={shape.label.y + (nudge.get(edge.id) ?? 0)}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className={cn(
                    "font-mono text-[9px] [paint-order:stroke] stroke-card stroke-[3px]",
                    edge.kind === "conditional"
                      ? "fill-warning"
                      : on
                        ? "fill-primary"
                        : "fill-muted-foreground",
                  )}
                >
                  {edge.label}
                </text>
              ) : null}
            </g>
          );
        })}

        {graph.boxes.map((box) => {
          const reached = route?.types.has(box.type) ?? false;
          return (
            <g
              key={box.type}
              className={cn(
                "transition-opacity motion-reduce:transition-none",
                faded && !reached && "opacity-40",
              )}
            >
              <rect
                x={box.x}
                y={box.y}
                width={box.width}
                height={box.height}
                rx={6}
                className={cn("fill-card stroke-border", reached && "stroke-primary")}
                strokeWidth={reached ? 1.5 : 1}
              />
              <text
                x={box.x + 10}
                y={box.y + 16}
                className="fill-foreground font-mono text-[11px] font-semibold"
              >
                {box.type}
              </text>
              {box.rows.map((row) => {
                const name = `${box.type}#${row.relation}`;
                const on = route?.relations.has(name) ?? false;
                const hover = hovered === name;
                return (
                  <a
                    key={row.relation}
                    href={`#${defineAnchor(name)}`}
                    // The diagram is hidden from screen readers (Why is its text); the define lines are reachable in
                    // the source itself, so these links are for the mouse.
                    tabIndex={-1}
                    onMouseEnter={() => onHover(name)}
                    onMouseLeave={() => onHover(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={box.x + 3}
                      y={row.y - 8}
                      width={box.width - 6}
                      height={16}
                      rx={3}
                      className={cn(
                        hover ? "fill-accent" : on ? "fill-primary/10" : "fill-transparent",
                      )}
                    />
                    <text
                      x={box.x + 12}
                      y={row.y}
                      dominantBaseline="middle"
                      className={cn(
                        "font-mono text-[10px]",
                        on ? "fill-primary font-semibold" : "fill-muted-foreground",
                      )}
                    >
                      {row.relation}
                    </text>
                  </a>
                );
              })}
            </g>
          );
        })}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        <span className="font-semibold text-primary">━</span> the path of the selected answer.
        Dashed: <code className="font-mono">from</code>. Red with a bar:{" "}
        <code className="font-mono">but not</code>. Click a relation for its definition.
      </figcaption>
    </figure>
  );
}
