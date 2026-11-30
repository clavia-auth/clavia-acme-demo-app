/**
 * The part of CEL an OpenFGA condition is written in that this evaluator understands: parameters of type `int`,
 * `uint`, `double`, `bool` and `string`; literals; `!` and unary `-`; `* / %`, `+ -`, comparisons, `&&`, `||`; and
 * parentheses. Lists, maps, timestamps, durations, IP addresses, functions and the ternary operator are refused by
 * name, so a model that uses them says why the explorer cannot read it.
 */

export type ParamType = "int" | "uint" | "double" | "bool" | "string";
export const PARAM_TYPES: readonly ParamType[] = ["int", "uint", "double", "bool", "string"];

/** CEL types OpenFGA conditions may use that this evaluator does not. */
const UNSUPPORTED_TYPES = ["ipaddress", "timestamp", "duration", "list", "map", "any"];

export type Value = number | string | boolean;

type BinaryOp = "||" | "&&" | "==" | "!=" | "<" | "<=" | ">" | ">=" | "+" | "-" | "*" | "/" | "%";

export type ConditionExpr =
  | { kind: "literal"; value: Value; text: string }
  | { kind: "param"; name: string; offset: number }
  | { kind: "unary"; op: "!" | "-"; operand: ConditionExpr }
  | { kind: "binary"; op: BinaryOp; left: ConditionExpr; right: ConditionExpr };

/** What went wrong in an expression, and where: `offset` is from the start of the expression's text. */
export class ExpressionError extends Error {
  constructor(
    message: string,
    readonly offset: number,
  ) {
    super(message);
    this.name = "ExpressionError";
  }
}

/** Why a type is refused: unsupported here, or not a type at all. */
export function paramTypeProblem(type: string): string | null {
  if ((PARAM_TYPES as readonly string[]).includes(type)) return null;
  const base = type.replace(/<.*$/, "");
  return UNSUPPORTED_TYPES.includes(base)
    ? `\`${base}\` conditions are not supported here`
    : `\`${type}\` is not a condition parameter type`;
}

interface Token {
  kind: "number" | "string" | "name" | "op" | "end";
  text: string;
  value?: Value;
  offset: number;
}

const OPERATORS = [
  "||",
  "&&",
  "==",
  "!=",
  "<=",
  ">=",
  "<",
  ">",
  "+",
  "-",
  "*",
  "/",
  "%",
  "!",
  "(",
  ")",
];

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  while (at < source.length) {
    const rest = source.slice(at);
    const space = /^\s+/.exec(rest);
    if (space) {
      at += space[0].length;
      continue;
    }
    const number = /^\d+(\.\d+)?([eE][+-]?\d+)?u?/.exec(rest);
    if (number) {
      const text = number[0];
      tokens.push({ kind: "number", text, value: Number(text.replace(/u$/, "")), offset: at });
      at += text.length;
      continue;
    }
    const quoted = /^("([^"\\]|\\.)*"|'([^'\\]|\\.)*')/.exec(rest);
    if (quoted) {
      const text = quoted[0];
      tokens.push({
        kind: "string",
        text,
        value: text.slice(1, -1).replace(/\\(.)/g, "$1"),
        offset: at,
      });
      at += text.length;
      continue;
    }
    const name = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest);
    if (name) {
      tokens.push({ kind: "name", text: name[0], offset: at });
      at += name[0].length;
      continue;
    }
    const op = OPERATORS.find((candidate) => rest.startsWith(candidate));
    if (op) {
      tokens.push({ kind: "op", text: op, offset: at });
      at += op.length;
      continue;
    }
    const what: Record<string, string> = {
      "?": "the ternary operator",
      "[": "lists",
      "{": "maps",
      ".": "member access",
    };
    throw new ExpressionError(
      what[rest[0]]
        ? `${what[rest[0]]} are not supported in a condition here`.replace(
            "the ternary operator are",
            "the ternary operator is",
          )
        : `unexpected \`${rest[0]}\``,
      at,
    );
  }
  tokens.push({ kind: "end", text: "", offset: source.length });
  return tokens;
}

const LEVELS: BinaryOp[][] = [
  ["||"],
  ["&&"],
  ["==", "!=", "<", "<=", ">", ">="],
  ["+", "-"],
  ["*", "/", "%"],
];

/** Parse a condition's expression, checking every name it uses against the condition's parameters. */
export function parseExpression(source: string, params: readonly string[]): ConditionExpr {
  const tokens = tokenize(source);
  let at = 0;
  const peek = (): Token => tokens[at];
  const next = (): Token => tokens[at++];

  const level = (depth: number): ConditionExpr => {
    if (depth === LEVELS.length) return unary();
    let left = level(depth + 1);
    while (peek().kind === "op" && (LEVELS[depth] as string[]).includes(peek().text)) {
      const op = next().text as BinaryOp;
      left = { kind: "binary", op, left, right: level(depth + 1) };
    }
    return left;
  };

  const unary = (): ConditionExpr => {
    const token = peek();
    if (token.kind === "op" && (token.text === "!" || token.text === "-")) {
      next();
      return { kind: "unary", op: token.text, operand: unary() };
    }
    return primary();
  };

  const primary = (): ConditionExpr => {
    const token = next();
    if (token.kind === "number" || token.kind === "string") {
      return { kind: "literal", value: token.value as Value, text: token.text };
    }
    if (token.kind === "name") {
      if (token.text === "true" || token.text === "false") {
        return { kind: "literal", value: token.text === "true", text: token.text };
      }
      if (peek().kind === "op" && peek().text === "(") {
        throw new ExpressionError(
          `functions (\`${token.text}()\`) are not supported in a condition here`,
          token.offset,
        );
      }
      if (!params.includes(token.text)) {
        throw new ExpressionError(
          `\`${token.text}\` is not a parameter of this condition`,
          token.offset,
        );
      }
      return { kind: "param", name: token.text, offset: token.offset };
    }
    if (token.kind === "op" && token.text === "(") {
      const inner = level(0);
      const close = next();
      if (close.kind !== "op" || close.text !== ")") {
        throw new ExpressionError("expected `)`", close.offset);
      }
      return inner;
    }
    throw new ExpressionError(
      token.kind === "end" ? "the expression ends too soon" : `unexpected \`${token.text}\``,
      token.offset,
    );
  };

  const expression = level(0);
  if (peek().kind !== "end")
    throw new ExpressionError(`unexpected \`${peek().text}\``, peek().offset);
  return expression;
}

/** The parameters an expression reads, in the order it first reads them. */
export function paramsOf(expression: ConditionExpr): string[] {
  const found: string[] = [];
  const walk = (node: ConditionExpr): void => {
    if (node.kind === "param" && !found.includes(node.name)) found.push(node.name);
    if (node.kind === "unary") walk(node.operand);
    if (node.kind === "binary") {
      walk(node.left);
      walk(node.right);
    }
  };
  walk(expression);
  return found;
}

/** Whether a value fits a parameter's type, as OpenFGA would check it before evaluating. */
export function fits(value: Value, type: ParamType): boolean {
  switch (type) {
    case "int":
      return typeof value === "number" && Number.isInteger(value);
    case "uint":
      return typeof value === "number" && Number.isInteger(value) && value >= 0;
    case "double":
      return typeof value === "number";
    case "bool":
      return typeof value === "boolean";
    case "string":
      return typeof value === "string";
  }
}

export class ConditionTypeError extends Error {}

function number(value: Value, op: string): number {
  if (typeof value !== "number") throw new ConditionTypeError(`\`${op}\` needs numbers`);
  return value;
}

/** Evaluate an expression whose parameters all have values. */
export function evaluate(expression: ConditionExpr, values: Record<string, Value>): Value {
  switch (expression.kind) {
    case "literal":
      return expression.value;
    case "param":
      return values[expression.name];
    case "unary": {
      const operand = evaluate(expression.operand, values);
      if (expression.op === "!") {
        if (typeof operand !== "boolean") throw new ConditionTypeError("`!` needs a bool");
        return !operand;
      }
      return -number(operand, "-");
    }
    case "binary": {
      const { op } = expression;
      if (op === "||" || op === "&&") {
        const left = evaluate(expression.left, values);
        if (typeof left !== "boolean") throw new ConditionTypeError(`\`${op}\` needs bools`);
        if (op === "||" ? left : !left) return left;
        const right = evaluate(expression.right, values);
        if (typeof right !== "boolean") throw new ConditionTypeError(`\`${op}\` needs bools`);
        return right;
      }
      const left = evaluate(expression.left, values);
      const right = evaluate(expression.right, values);
      switch (op) {
        case "==":
          return left === right;
        case "!=":
          return left !== right;
        case "+":
          if (typeof left === "string" && typeof right === "string") return left + right;
          return number(left, op) + number(right, op);
        case "-":
          return number(left, op) - number(right, op);
        case "*":
          return number(left, op) * number(right, op);
        case "/": {
          const quotient = number(left, op) / number(right, op);
          return Number.isInteger(left) && Number.isInteger(right)
            ? Math.trunc(quotient)
            : quotient;
        }
        case "%":
          return number(left, op) % number(right, op);
        default: {
          if (typeof left !== typeof right || typeof left === "boolean") {
            throw new ConditionTypeError(`\`${op}\` compares two numbers or two strings`);
          }
          const [a, b] = [left as number | string, right as number | string];
          return op === "<" ? a < b : op === "<=" ? a <= b : op === ">" ? a > b : a >= b;
        }
      }
    }
  }
}

/** The expression with every parameter replaced by its value, as the Why panel shows it: `4200 >= 50000`. */
export function render(
  expression: ConditionExpr,
  values: Record<string, Value>,
  top = true,
): string {
  switch (expression.kind) {
    case "literal":
      return expression.text;
    case "param": {
      const value = values[expression.name];
      return value === undefined
        ? expression.name
        : typeof value === "string"
          ? JSON.stringify(value)
          : String(value);
    }
    case "unary":
      return `${expression.op}${render(expression.operand, values, false)}`;
    case "binary": {
      const text = `${render(expression.left, values, false)} ${expression.op} ${render(expression.right, values, false)}`;
      return top ? text : `(${text})`;
    }
  }
}
