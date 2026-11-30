/**
 * OpenFGA's modelling language (schema 1.1), as far as docs/model-explorer.md asks: types and their relations,
 * direct restrictions (`[user]`, `[user:*]`, `[role#member]`, `with <condition>`), computed relations,
 * `<relation> from <tupleset>`, `or`, `and`, `but not` and parentheses, and conditions over plain parameters.
 * Modules and `extend type` are refused by name.
 *
 * A model that does not parse throws a {@link ParseError} with the line and column of the first problem, which the
 * editor shows under the text. A model that parses has been checked as OpenFGA checks it before accepting it: every
 * type, relation and condition it names exists, and a tupleset is a relation that can be written directly.
 */

import { ExpressionError, paramTypeProblem, parseExpression, type ParamType } from "./condition";
import type {
  ConditionDef,
  Model,
  Position,
  RelationDef,
  Restriction,
  Rewrite,
  TypeDef,
} from "./model";

export class ParseError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly column: number,
  ) {
    super(message);
    this.name = "ParseError";
  }

  /** "line 41: expected a relation name", as the banner over the last model that parsed says it. */
  where(): string {
    return `line ${this.line}: ${this.message}`;
  }
}

const NAME = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const KEYWORDS = ["or", "and", "but", "not", "from", "with"];

interface Token {
  kind: "name" | "punct" | "end";
  text: string;
  column: number;
}

function tokenize(text: string, line: number, startColumn: number): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  while (at < text.length) {
    const char = text[at];
    if (/\s/.test(char)) {
      at++;
      continue;
    }
    if ("[](),#:*".includes(char)) {
      tokens.push({ kind: "punct", text: char, column: startColumn + at });
      at++;
      continue;
    }
    const name = /^[A-Za-z_][A-Za-z0-9_-]*/.exec(text.slice(at));
    if (!name) throw new ParseError(`unexpected \`${char}\``, line, startColumn + at);
    tokens.push({ kind: "name", text: name[0], column: startColumn + at });
    at += name[0].length;
  }
  tokens.push({ kind: "end", text: "", column: startColumn + text.length });
  return tokens;
}

/** A relation's definition, `[user] or manager from owner_team but not employee`, as a rewrite tree. */
function parseDefinition(text: string, line: number, column: number): Rewrite {
  const tokens = tokenize(text, line, column);
  let at = 0;
  const peek = (): Token => tokens[at];
  const next = (): Token => tokens[at++];
  const isWord = (token: Token, word: string): boolean =>
    token.kind === "name" && token.text === word;
  const expect = (text: string, what = `\`${text}\``): Token => {
    const token = next();
    if (token.text !== text) throw new ParseError(`expected ${what}`, line, token.column);
    return token;
  };
  const name = (what: string): Token => {
    const token = next();
    if (token.kind !== "name" || KEYWORDS.includes(token.text)) {
      throw new ParseError(`expected ${what}`, line, token.column);
    }
    return token;
  };
  // The source text between two tokens, for a rewrite's `text`.
  const slice = (from: Token, to: Token): string =>
    text.slice(from.column - column, to.column - column + to.text.length).trim();

  const expression = (): Rewrite => {
    const first = peek();
    let base = term();
    const operator = peek();
    if (isWord(operator, "or") || isWord(operator, "and")) {
      const children = [base];
      while (isWord(peek(), "or") || isWord(peek(), "and")) {
        const joiner = next();
        if (joiner.text !== operator.text) {
          throw new ParseError("mixing `or` and `and` needs parentheses", line, joiner.column);
        }
        children.push(term());
      }
      base = {
        kind: operator.text === "or" ? "union" : "intersection",
        children,
        text: slice(first, tokens[at - 1]),
        line,
        column: first.column,
      };
    }
    if (isWord(peek(), "but")) {
      next();
      if (!isWord(peek(), "not"))
        throw new ParseError("expected `not` after `but`", line, peek().column);
      next();
      const subtract = term();
      return {
        kind: "exclusion",
        base,
        subtract,
        text: slice(first, tokens[at - 1]),
        line,
        column: first.column,
      };
    }
    return base;
  };

  const term = (): Rewrite => {
    const first = peek();
    if (first.text === "(") {
      next();
      const inner = expression();
      expect(")");
      return { ...inner, text: slice(first, tokens[at - 1]) };
    }
    if (first.text === "[") {
      next();
      const restrictions: Restriction[] = [];
      do {
        restrictions.push(restriction());
      } while (peek().text === "," && next());
      expect("]", "`]` or `,`");
      return {
        kind: "direct",
        restrictions,
        text: slice(first, tokens[at - 1]),
        line,
        column: first.column,
      };
    }
    const relation = name("a relation name, `[` or `(`");
    if (isWord(peek(), "from")) {
      next();
      const tupleset = name("the relation after `from`");
      return {
        kind: "tupleToUserset",
        relation: relation.text,
        tupleset: tupleset.text,
        text: slice(first, tupleset),
        line,
        column: first.column,
      };
    }
    return {
      kind: "computed",
      relation: relation.text,
      text: relation.text,
      line,
      column: first.column,
    };
  };

  const restriction = (): Restriction & Position => {
    const type = name("a type name");
    const found: Restriction & Position = { type: type.text, line, column: type.column };
    if (peek().text === ":") {
      next();
      expect("*", "`*` after `:`");
      found.wildcard = true;
    } else if (peek().text === "#") {
      next();
      found.relation = name("a relation name after `#`").text;
    }
    if (isWord(peek(), "with")) {
      next();
      found.condition = name("a condition name after `with`").text;
    }
    return found;
  };

  if (peek().kind === "end") throw new ParseError("expected a definition", line, column);
  const rewrite = expression();
  if (peek().kind !== "end")
    throw new ParseError(`unexpected \`${peek().text}\``, line, peek().column);
  return rewrite;
}

/** Turn a model's text into a {@link Model}, or throw a {@link ParseError} naming the first problem. */
export function parse(source: string): Model {
  const lines = source.split(/\r?\n/);
  const types: TypeDef[] = [];
  const conditions: ConditionDef[] = [];
  let schema: string | null = null;
  let sawModel = false;
  let current: TypeDef | null = null;
  let inRelations = false;

  for (let index = 0; index < lines.length; index++) {
    const raw = lines[index];
    const line = index + 1;
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    const column = raw.indexOf(trimmed) + 1;
    const [keyword] = trimmed.split(/\s+/, 1);

    if (!sawModel) {
      if (trimmed !== "model") throw new ParseError("a model starts with `model`", line, column);
      sawModel = true;
      continue;
    }
    if (schema === null) {
      const match = /^schema\s+(\S+)$/.exec(trimmed);
      if (!match) throw new ParseError("expected `schema 1.1` after `model`", line, column);
      if (match[1] !== "1.1")
        throw new ParseError(`schema ${match[1]} is not supported here: use 1.1`, line, column);
      schema = match[1];
      continue;
    }

    if (keyword === "module" || keyword === "extend") {
      throw new ParseError("modules and `extend type` are not supported here", line, column);
    }

    if (keyword === "type") {
      const match = /^type\s+(\S+)$/.exec(trimmed);
      if (!match || !NAME.test(match[1]))
        throw new ParseError("expected `type <name>`", line, column);
      if (types.some((type) => type.name === match[1])) {
        throw new ParseError(`type \`${match[1]}\` is defined twice`, line, column);
      }
      current = { name: match[1], relations: [], line, column };
      types.push(current);
      inRelations = false;
      continue;
    }

    if (keyword === "relations") {
      if (current === null || trimmed !== "relations") {
        throw new ParseError("`relations` belongs under a `type`", line, column);
      }
      inRelations = true;
      continue;
    }

    if (keyword === "define") {
      if (current === null || !inRelations) {
        throw new ParseError("`define` belongs under a type's `relations`", line, column);
      }
      const match = /^define\s+([^\s:]+)\s*:(.*)$/.exec(trimmed);
      if (!match) throw new ParseError("expected `define <relation>: <definition>`", line, column);
      if (!NAME.test(match[1]) || KEYWORDS.includes(match[1])) {
        throw new ParseError(`\`${match[1]}\` cannot name a relation`, line, column + 7);
      }
      if (current.relations.some((relation) => relation.name === match[1])) {
        throw new ParseError(`\`${current.name}#${match[1]}\` is defined twice`, line, column + 7);
      }
      const definitionColumn = column + trimmed.length - match[2].length;
      const relation: RelationDef = {
        name: match[1],
        rewrite: parseDefinition(match[2], line, definitionColumn),
        line,
        column,
      };
      current.relations.push(relation);
      continue;
    }

    if (keyword === "condition") {
      const [condition, last] = parseCondition(lines, index);
      if (conditions.some((existing) => existing.name === condition.name)) {
        throw new ParseError(`condition \`${condition.name}\` is defined twice`, line, column);
      }
      conditions.push(condition);
      index = last;
      current = null;
      inRelations = false;
      continue;
    }

    throw new ParseError(
      current === null
        ? "expected `type` or `condition`"
        : "expected `relations`, `define`, `type` or `condition`",
      line,
      column,
    );
  }

  if (!sawModel) throw new ParseError("a model starts with `model`", 1, 1);
  if (schema === null) throw new ParseError("expected `schema 1.1` after `model`", lines.length, 1);

  const model: Model = { schema, types, conditions };
  validate(model);
  return model;
}

/** `condition name(a: int, b: int) { expression }`, over as many lines as it takes. Returns the last line's index. */
function parseCondition(lines: string[], index: number): [ConditionDef, number] {
  const raw = lines[index];
  const line = index + 1;
  const column = raw.search(/\S/) + 1;
  const header = /^(\s*)condition\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/.exec(raw);
  if (!header) throw new ParseError("expected `condition <name>(<parameters>) {`", line, column);
  const name = header[2];

  const params: { name: string; type: ParamType }[] = [];
  const paramsColumn = raw.indexOf("(") + 2;
  if (header[3].trim() !== "") {
    for (const part of header[3].split(",")) {
      const match = /^\s*([A-Za-z_]\w*)\s*:\s*(\S+)\s*$/.exec(part);
      const at = paramsColumn + header[3].indexOf(part);
      if (!match) throw new ParseError("expected `<parameter>: <type>`", line, at);
      const problem = paramTypeProblem(match[2]);
      if (problem) throw new ParseError(problem, line, at + part.indexOf(match[2]));
      params.push({ name: match[1], type: match[2] as ParamType });
    }
  }

  // The expression: what follows `{` on this line, then whole lines, up to the `}` that closes it.
  const segments: { line: number; column: number; text: string }[] = [];
  let last = index;
  let rest = raw.slice(header[0].length);
  let restColumn = header[0].length + 1;
  for (;;) {
    const close = rest.lastIndexOf("}");
    if (close >= 0) {
      segments.push({ line: last + 1, column: restColumn, text: rest.slice(0, close) });
      if (rest.slice(close + 1).trim() !== "") {
        throw new ParseError(
          "nothing may follow a condition's `}`",
          last + 1,
          restColumn + close + 1,
        );
      }
      break;
    }
    segments.push({ line: last + 1, column: restColumn, text: rest });
    last++;
    if (last >= lines.length)
      throw new ParseError(`condition \`${name}\` has no closing \`}\``, line, column);
    rest = lines[last];
    restColumn = 1;
  }

  const expression = segments.map((segment) => segment.text).join("\n");
  try {
    const ast = parseExpression(
      expression,
      params.map((param) => param.name),
    );
    return [{ name, params, expression: expression.trim(), ast, line, column }, last];
  } catch (error) {
    if (!(error instanceof ExpressionError)) throw error;
    // Back from an offset in the joined text to the line and column it came from.
    let offset = error.offset;
    for (const segment of segments) {
      if (offset <= segment.text.length) {
        throw new ParseError(error.message, segment.line, segment.column + offset);
      }
      offset -= segment.text.length + 1;
    }
    const end = segments[segments.length - 1];
    throw new ParseError(error.message, end.line, end.column + end.text.length);
  }
}

/** What OpenFGA checks of a model before it accepts it, for the part of the language read here. */
function validate(model: Model): void {
  const typeNamed = (name: string): TypeDef | undefined =>
    model.types.find((type) => type.name === name);

  for (const type of model.types) {
    const relationNamed = (name: string): RelationDef | undefined =>
      type.relations.find((relation) => relation.name === name);

    const walk = (rewrite: Rewrite): void => {
      switch (rewrite.kind) {
        case "direct":
          for (const restriction of rewrite.restrictions) {
            const at = restriction as Restriction & Partial<Position>;
            const where = [at.line ?? rewrite.line, at.column ?? rewrite.column] as const;
            const target = typeNamed(restriction.type);
            if (!target) throw new ParseError(`there is no type \`${restriction.type}\``, ...where);
            if (
              restriction.relation &&
              !target.relations.some((r) => r.name === restriction.relation)
            ) {
              throw new ParseError(
                `\`${restriction.relation}\` is not a relation of \`${restriction.type}\``,
                ...where,
              );
            }
            if (
              restriction.condition &&
              !model.conditions.some((c) => c.name === restriction.condition)
            ) {
              throw new ParseError(`there is no condition \`${restriction.condition}\``, ...where);
            }
          }
          return;
        case "computed":
          if (!relationNamed(rewrite.relation)) {
            throw new ParseError(
              `\`${rewrite.relation}\` is not a relation of \`${type.name}\``,
              rewrite.line,
              rewrite.column,
            );
          }
          return;
        case "tupleToUserset": {
          const tupleset = relationNamed(rewrite.tupleset);
          if (!tupleset) {
            throw new ParseError(
              `\`${rewrite.tupleset}\` is not a relation of \`${type.name}\``,
              rewrite.line,
              rewrite.column,
            );
          }
          if (tupleset.rewrite.kind !== "direct") {
            throw new ParseError(
              `\`${rewrite.tupleset}\` must be written directly (\`[type]\`) to be followed with \`from\``,
              rewrite.line,
              rewrite.column,
            );
          }
          const reachable = tupleset.rewrite.restrictions.some((restriction) =>
            typeNamed(restriction.type)?.relations.some(
              (relation) => relation.name === rewrite.relation,
            ),
          );
          if (!reachable) {
            throw new ParseError(
              `none of the types \`${rewrite.tupleset}\` holds has a relation \`${rewrite.relation}\``,
              rewrite.line,
              rewrite.column,
            );
          }
          return;
        }
        case "union":
        case "intersection":
          rewrite.children.forEach(walk);
          return;
        case "exclusion":
          walk(rewrite.base);
          walk(rewrite.subtract);
      }
    };

    for (const relation of type.relations) walk(relation.rewrite);
  }
}
