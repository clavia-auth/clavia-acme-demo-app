/**
 * The model as a diagram (docs/model-explorer.md, "The model"): one box per type listing its relations, in layers
 * worked out from the model — a type sits below every type whose relations point at it — so `report` comes out on
 * top and `user` at the bottom, and a type added to the model finds its own place.
 */

import type { Check } from "./check";
import { explain } from "./explain";
import type { Model, Rewrite } from "./model";

export type EdgeKind = "direct" | "userset" | "conditional" | "from" | "computed" | "exclusion";

export interface GraphEdge {
  id: string;
  kind: EdgeKind;
  from: { type: string; relation: string };
  /** A type (a direct restriction) or one of its relations (a userset, a `from`, a computed relation). */
  to: { type: string; relation?: string };
  label?: string;
}

export interface GraphBox {
  type: string;
  layer: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Each relation's row, by its vertical centre. */
  rows: { relation: string; y: number }[];
}

export interface GraphLayout {
  width: number;
  height: number;
  boxes: GraphBox[];
  edges: GraphEdge[];
}

export const BOX_WIDTH = 132;
const HEADER = 24;
const ROW = 17;
const PADDING = 6;
const LAYER_GAP = 84;
const SIDE_GAP = 36;
const MARGIN = 48;

/** Every edge the model draws, from each relation's definition. */
export function edgesOf(model: Model): GraphEdge[] {
  const edges: GraphEdge[] = [];
  const add = (edge: Omit<GraphEdge, "id">): void => {
    const id = `${edge.kind}:${edge.from.type}#${edge.from.relation}->${edge.to.type}${edge.to.relation ? `#${edge.to.relation}` : ""}`;
    if (!edges.some((existing) => existing.id === id)) edges.push({ ...edge, id });
  };

  for (const type of model.types) {
    for (const relation of type.relations) {
      const from = { type: type.name, relation: relation.name };
      const walk = (rewrite: Rewrite, excluded: boolean): void => {
        switch (rewrite.kind) {
          case "direct":
            for (const restriction of rewrite.restrictions) {
              if (restriction.condition) {
                add({
                  kind: "conditional",
                  from,
                  to: { type: restriction.type, relation: restriction.relation },
                  label: restriction.condition,
                });
              } else if (restriction.relation) {
                add({
                  kind: "userset",
                  from,
                  to: { type: restriction.type, relation: restriction.relation },
                  label: `#${restriction.relation}`,
                });
              } else {
                add({
                  kind: "direct",
                  from,
                  to: { type: restriction.type },
                  label: restriction.wildcard ? `${restriction.type}:*` : undefined,
                });
              }
            }
            return;
          case "computed":
            add({
              kind: excluded ? "exclusion" : "computed",
              from,
              to: { type: type.name, relation: rewrite.relation },
            });
            return;
          case "tupleToUserset": {
            const tupleset = type.relations.find(
              (candidate) => candidate.name === rewrite.tupleset,
            );
            if (tupleset?.rewrite.kind !== "direct") return;
            for (const restriction of tupleset.rewrite.restrictions) {
              const target = model.types.find((candidate) => candidate.name === restriction.type);
              if (target?.relations.some((candidate) => candidate.name === rewrite.relation)) {
                add({
                  kind: excluded ? "exclusion" : "from",
                  from,
                  to: { type: restriction.type, relation: rewrite.relation },
                  label: `from ${rewrite.tupleset}`,
                });
              }
            }
            return;
          }
          case "union":
          case "intersection":
            rewrite.children.forEach((child) => walk(child, excluded));
            return;
          case "exclusion":
            walk(rewrite.base, excluded);
            walk(rewrite.subtract, true);
        }
      };
      walk(relation.rewrite, false);
    }
  }
  return edges;
}

/** Each type's layer: 0 for a type nothing points at, and below the deepest type that points at it otherwise. */
export function layersOf(model: Model, edges: GraphEdge[]): Map<string, number> {
  const parents = new Map<string, Set<string>>();
  for (const edge of edges) {
    if (edge.from.type === edge.to.type) continue;
    parents.set(edge.to.type, (parents.get(edge.to.type) ?? new Set()).add(edge.from.type));
  }
  const layers = new Map<string, number>();
  const depth = (type: string, visiting: Set<string>): number => {
    const known = layers.get(type);
    if (known !== undefined) return known;
    if (visiting.has(type)) return 0; // A cycle between types: break it where it was entered.
    visiting.add(type);
    let layer = 0;
    for (const parent of parents.get(type) ?? [])
      layer = Math.max(layer, depth(parent, visiting) + 1);
    visiting.delete(type);
    layers.set(type, layer);
    return layer;
  };
  for (const type of model.types) depth(type.name, new Set());
  return layers;
}

/** The width the diagram is drawn for: about what the model's graph column has on a wide screen. */
export const DRAWN_WIDTH = 760;

/**
 * Where every box goes. The diagram is drawn for `width` and each layer's boxes are spread evenly across it, rather
 * than packed in the middle, so a wide card shows the arrows between types with room to tell them apart. A layer
 * that would not fit widens the drawing instead.
 */
export function layout(model: Model, drawnWidth = DRAWN_WIDTH): GraphLayout {
  const edges = edgesOf(model);
  const layers = layersOf(model, edges);
  const count = Math.max(0, ...layers.values()) + 1;

  const byLayer: string[][] = Array.from({ length: count }, () => []);
  for (const type of model.types) byLayer[layers.get(type.name) ?? 0].push(type.name);

  const widest = Math.max(1, ...byLayer.map((names) => names.length));
  const width = Math.max(drawnWidth, MARGIN * 2 + widest * BOX_WIDTH + (widest - 1) * SIDE_GAP);

  const boxes: GraphBox[] = [];
  let y = 12;
  for (const [layer, names] of byLayer.entries()) {
    const heights = names.map((name) => {
      const type = model.types.find((candidate) => candidate.name === name);
      return HEADER + Math.max(1, type?.relations.length ?? 0) * ROW + PADDING;
    });
    // n boxes split the width into n equal slots, each box centred in its own.
    const slot = (width - MARGIN * 2) / names.length;
    for (const [index, name] of names.entries()) {
      const type = model.types.find((candidate) => candidate.name === name);
      const x = MARGIN + slot * index + (slot - BOX_WIDTH) / 2;
      boxes.push({
        type: name,
        layer,
        x,
        y,
        width: BOX_WIDTH,
        height: heights[index],
        rows: (type?.relations ?? []).map((relation, row) => ({
          relation: relation.name,
          y: y + HEADER + row * ROW + ROW / 2,
        })),
      });
    }
    y += Math.max(0, ...heights) + LAYER_GAP;
  }

  return { width, height: y - LAYER_GAP + 12, boxes, edges };
}

export interface Route {
  /** `type#relation` of every relation the route went through. */
  relations: Set<string>;
  types: Set<string>;
  edges: Set<string>;
}

/**
 * The part of the diagram the selected answer's route used, to draw in the primary blue with the rest faded: the
 * relations its relationships stand in, the types it reached, and the edges between them. A yes draws its path; an
 * exclusion draws the path the exclusion cut, and the exclusion itself. Any other no draws nothing: there is no
 * route to draw, and the Why panel lists where each attempt stopped.
 */
export function routeOf(result: Check, edges: GraphEdge[]): Route | null {
  const explanation = explain(result);
  const steps =
    explanation.answer === "allowed"
      ? explanation.path
      : explanation.answer === "excluded"
        ? (explanation.attempts[0]?.steps ?? [])
        : null;
  if (steps === null) return null;

  const { object, relation, user } = result.question;
  const relations = new Set([`${object.type}#${relation}`]);
  for (const step of steps) {
    if (step.tuple) relations.add(`${step.tuple.object.type}#${step.tuple.relation}`);
  }
  const types = new Set([user.type, ...[...relations].map((name) => name.split("#")[0])]);

  const used = new Set<string>();
  for (const edge of edges) {
    const from = `${edge.from.type}#${edge.from.relation}`;
    if (!relations.has(from)) continue;
    if (edge.kind === "exclusion") {
      if (explanation.answer === "excluded") used.add(edge.id);
      continue;
    }
    const reaches = edge.to.relation
      ? relations.has(`${edge.to.type}#${edge.to.relation}`)
      : types.has(edge.to.type);
    if (reaches) used.add(edge.id);
  }
  return { relations, types, edges: used };
}
