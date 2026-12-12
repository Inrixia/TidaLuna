---
name: code-readability
description: House readability rules - explaining variables, naming, line shape, blank-line paragraphs, control flow, ordering, comments. Language-agnostic. Use when writing, refactoring or reviewing any code, alongside code-design.
---

# Code readability

Readability ranks with design and performance: a reader should take in each line without evaluating it in their head. Applies to code you write and touch; repo conventions and the formatter win on conflict. A line spent on a name or a blank line is worth it, whatever a smallest-diff preference says. Grounded in Fowler's *Refactoring*, Beck's *Tidy First?*, Boswell and Foucher's *The Art of Readable Code* and Ousterhout's *A Philosophy of Software Design*.

## Explaining variables and constants

- An expression the reader must evaluate gets a named const (Extract Variable): a value built inline in a call or `map`, each long ternary branch, part of a message.
- A compound condition becomes named booleans or a predicate (Decompose Conditional): `if (isTestFile && !isLoaded)`.
- Regexes and magic literals become named module-level consts: the name explains the pattern, and it compiles once.
- Destructure the fields you use instead of repeating `a.b.c`.

## Line shape

- A statement the formatter wraps because of an inline expression: extract the expression.
- A one-line arrow that wraps: give it a block body or move its arguments into a const.
- Ternaries only when short and on one line; never nested.
- A chain whose callbacks run past one line: name the intermediate results or the callbacks.

## Paragraphs and order

- Blank lines split a function into its steps (Chunk Statements): read input, guard, work, result. One step's lines stay together; a step that needs explaining gets a one-line comment heading it.
- Declare a value right before its first use.
- Order code for reading and cohesion: follow the repo's caller/callee order, keep what changes together together.
- Parallel cases look parallel (Normalize Symmetries), so the difference stands out.

## Flow

- Guard clauses and early returns over nested `if`s; the main path runs unindented.
- Positive or normal case first; no negated condition with an `else`.
- The changing value on the left: `bytes >= MAX_BYTES`.
- Deep nesting or high cognitive complexity means a step wants an early return or its own function.

## Names

- Say what the thing is for in this domain, not its type.
- Length scales with scope: single letters only in a few-line loop or callback; nothing a newcomer must decode.
- Booleans and predicates read as yes/no, positively: `isEnabled`, `hasUser`, `isReady()`, not `notDisabled` or `shouldSkip()`.
- Units and trust state when the type does not carry them: `timeoutMs`, `rawHtml`. Ranges: `min`/`max` inclusive limits, `first`/`last` inclusive, `begin`/`end` half-open.
- One name per thing across the change.
- Option names say what they do: `clearPinned`, not `pinned`.

## Comments

- One line: the non-obvious constraint and its reason. Multi-line only for invariants, safety or protocol behavior. Never narrate the code.
- Plain prose: no numbered steps (`// 1.`) or banners.
- Never about the change ("now uses", "previously", "fixed"), vouching ("tested", "works now") or dated, except a live constraint (expiry, spec version).
- Doc comments say what the signature cannot: units, invariants, throws, side effects.
- No numbers unless a code constraint or a sourced measurement.

## When not to

- Obvious short code stays inline; a name that only restates clear code is noise.
- No shallow helper functions for readability: a named const or blank line usually does it, and a function called once is inlined (`code-design`).
- Never add work to a hot path for readability: hoist, do not allocate per iteration.
- Do not reformat code the change does not otherwise touch.

Linters encode some of this: ESLint `no-nested-ternary`, `max-depth`, `no-negated-condition`; Biome `noNestedTernary`, `noExcessiveCognitiveComplexity`; Clippy `cognitive_complexity`, `min_ident_chars`. Do not add lint config unless asked.

Examples: [references/examples.md](references/examples.md) - read when refactoring for readability or unsure how far to take a rule.

## Before reporting done

Read each changed function top to bottom once as a newcomer. A line you had to evaluate gets a name; a wall of code gets paragraphs.
