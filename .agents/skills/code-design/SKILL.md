---
name: code-design
description: House code design and smells - existing solutions first (repo helpers, stdlib, dependencies, packages, actions, tools, apps), ownership, construction, errors, file layout, tests. Language-agnostic. Use when planning, writing, refactoring or reviewing code, or before adding a function, class, file, helper, script or workflow.
---

# Code design

How code is reviewed. Apply to new code and to code you touch. The repo's `AGENTS.md` and existing conventions win on conflict; language specifics live in the language skills.

## Existing solutions first

Custom code is the last resort. Before designing a function, helper, class, script, workflow or service, look for something that already does the job, nearest first:

1. This repo: helpers, utils, shared modules, components, scripts, established patterns.
2. The language standard library and platform features.
3. Installed dependencies.
4. Maintained external packages, CI actions, CLI tools, applications or services.
5. Published approaches: official examples, reference implementations, documented patterns.

- Fits: use it the way the surrounding code does. Almost fits: extend or configure it; don't write a near-duplicate or hand-roll a mechanic that already has an owner.
- A new dependency, tool or service must earn its cost: maintained, license-compatible, and smaller to adopt than the code it replaces. Not for a few lines.
- Plans state what was searched and the result: the existing solution adopted, or why each candidate does not fit. A plan proposing custom code without that is incomplete; raise it before implementing.
- In review, custom code that duplicates an existing solution is a finding; name the solution.

## Design

- Generic code lives in its owning layer and is exported for reuse. Feature code keeps only feature logic.
- Each value has one owner; others ask it rather than keep a copy that can disagree. A function that uses a class's state lives on that class.
- A component holding a reference to its owner reads shared state from it (`this.cache.halfLifeMs`), not from a context bag of copies passed alongside.
- Option and config types live with the class that consumes them; composing classes reuse them (`CacheOptions.memory: MemoryStoreOptions`), never mirror them.
- One shape per concept end to end (memory, wire, disk): no parallel `Stored`/`Persisted`/`Entry` variants converted between layers.
- A type lives in its owner's file, not in a file holding that one type.
- APIs generally align with platform vocabulary eg for a Map type: `get`/`set`/`delete`/`has`/`keys`, `getOrInsertComputed`, not `read`/`write`/`remove`.
- Private methods that exist only to be called by the public method of the same name use `_` syntax (`delete` calls `_delete`).
- Classes keyed by identity (url, path, id): `static from(...)` with a private constructor, instances cached in a static map named for what it holds (`Apple.apples`). Same key, same instance.
- Constructors validate: throw on state that should not exist.
- A function that fails throws; one whose value is known to be absent returns `undefined`/`None`. No `{ ok, error }` bags: errors propagate until something can handle them.
- Error messages name the operation and the input (`` `load config ${path}` ``), never "Something went wrong" or "An error occurred".
- Log and trace contexts mirror the call site under the class's tracer source (`` `.method(${key}).step` ``), so a line leads straight to the class and method; descriptive method names keep the log readable.
- Validate once, at the trust boundary. Inward code trusts the types and does not re-check.
- Public state beats accessor ceremony. Pass a value once; if the callee already holds it, read it from there.
- Cache a derived value only when the cost is real.
- Inline a function called once, unless that bloats the file. Extract only what is large or generic enough to reuse: `Class.stepName.ts` beside the class, `stepName.ts` for a standalone helper.
- Functions are arrow consts (`const name = (args) => ...`), not `function` declarations. Use `function` only where it needs `this`, a generator, or hoisting above its first use. Class methods stay methods.
- One class per file, named for its role. A class spanning several files gets a folder.
- A file over 200 lines holding more than one function is worth splitting.
- Await what you start. Feature-detect platform APIs that may be missing.
- A platform API missing from the toolchain's lib: update the toolchain, don't hand-roll or avoid the API. Insert-if-missing uses `Map.prototype.getOrInsert`/`getOrInsertComputed`, not get-then-set.

## Smells to fix rather than add

- A third copy of the same logic: extract it into the owning layer and call it from every site.
- An export nobody imports; a wrapper that only forwards arguments.
- An interface, trait or abstract base with one implementation, or a factory with one product, unless it is a published boundary or a test seam.
- Guards for states the types or an earlier check rule out: re-validating validated data, `try` around code that cannot throw, `x !== null && x !== undefined && x !== ""` chains, handling for scenarios nobody asked for.
- A raw platform API where a repo helper exists.
- Hand-rolled code for a job an installed dependency, standard tool or maintained package already does.
- Type escape hatches covering a mismatch (`any`, `as`, `unwrap` on input that can fail), unused parameters, dead or commented-out code, a `TODO` with no issue.
- A `catch` that loses an error by accident. Turning an error into `undefined` on purpose is fine.
- Listeners, timers, subscriptions or handles with no cleanup path.
- Comments that narrate the code, describe the change or vouch for it: rules in `code-readability`.

Naming, layout, control flow and comments: the `code-readability` skill.

## Types and tests

- Uncertain input is `unknown`, then narrowed.
- Fixes and features come with a test. A test's name is the bug it prevents.
- No tests for states the types rule out or for a dependency's own behavior.

## Before reporting done

Read your own diff as a reviewer against this skill, `code-readability` and the language skill: every comment, guard, export and new file must earn its place.
