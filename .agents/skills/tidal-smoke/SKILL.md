---
name: tidal-smoke
description: Run the deterministic TIDAL smoke checks against a live client and report a verdict per check. Use after a TIDAL update, before a release, or when asked whether Luna still loads, whether the TIDAL patches still apply, whether the native bridge still round-trips, or whether @luna/lib still reads real media. Drives a test instance through the tidal-test-instance skill, then scripts/smoke.ts.
---

# TIDAL smoke checks

`scripts/smoke.ts` probes a running client and prints `pass` / `warn` / `fail` per check, plus the reason. Every probe
returns JSON from `tidal.mjs eval`; `scripts/smokeChecks.ts` decides what that JSON means. No model reads the output and
no verdict is sampled: the same observations always give the same result.

Run it after a TIDAL update (does Luna still find TIDAL's internals, do the patches still match) and before a release.

## Run it

The build has to be current, since the instance runs `dist/`:

```sh
pnpm run build
```

Start your own instance with the `tidal-test-instance` skill (`.agents/skills/tidal-test-instance/SKILL.md`), then:

```sh
pnpm exec tsx scripts/smoke.ts --instance <name> --summary .tidal-test/smoke/summary.json
```

Without `--instance` it drives instance `1`. `--keep` leaves the instance running afterwards; stop it yourself when
done, the same way the instance skill says to.

## Read it

One line per check, `pass` / `warn` / `fail` and why. Exit code 1 means at least one `fail`. A **missing** observation is
a failure, not a pass: a probe that threw, printed nothing or printed something unparseable must never look like a
healthy app.

`summary.json` holds the same table. `observations.json` holds what the probes saw.

## Replay instead of re-running

A live run saves its observations to `.tidal-test/smoke/observations.json`. Replay them without a client:

```sh
pnpm exec tsx scripts/smoke.ts --from .tidal-test/smoke/observations.json
```

Replaying the same file always prints the same verdicts, which is what makes a failure debuggable after the instance is
gone. That property is asserted in `scripts/smoke.test.ts`.

## The offline half

Run `pnpm test` first: `tidalPatches.test.ts`, `reduxActionTypes.test.ts` and `smokeChecks.test.ts` cover everything
that does not need a client, on every PR. `checkPatches.ts` checks the patch list against a `tidal.mjs dump`, which needs
no instance:

```sh
node .agents/skills/tidal-test-instance/tidal.mjs dump
pnpm exec tsx scripts/checkPatches.ts
```

## Report

Give the check lines and the exit code. Do not paste account data: a logged-in run's observations hold library titles
and filesystem paths, so quote the check names and reasons, never the observations. If a check fails, name the check and
its reason, and say what the probe was reading.

## What this is not

It does not fix anything, does not install or enable plugins, and does not touch the repo. It reads state and compares.
Breaks belong in a commit with a test; this tool only says which contract stopped holding.
