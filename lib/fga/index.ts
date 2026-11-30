// The evaluator behind /model (docs/model-explorer.md): a parser for OpenFGA's modelling language, a checker that
// answers as OpenFGA does and keeps the route it took, and the scenario it is asked against. Pure, with no I/O, so
// it runs on the server for the page and in the browser for an edited model alike.

export {
  check,
  MAX_DEPTH,
  writtenBy,
  type Answer,
  type Check,
  type Question,
  type Step,
  type Trace,
} from "./check";
export { attemptsOf, explain, pathOf, reason, type Attempt, type Explanation } from "./explain";
export {
  refText,
  type Model,
  type Ref,
  type Rewrite,
  type Tuple,
  type TypeDef,
  type Writer,
} from "./model";
export { parse, ParseError } from "./parse";
