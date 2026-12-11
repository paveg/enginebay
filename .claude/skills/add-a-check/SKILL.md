---
name: add-a-check
description: Use when a rule, convention or correction should hold in this repo, instead of writing it in AGENTS.md or a comment.
---

# Add a check

A rule goes in the cheapest place that fails on a violation, with a message that names the fix:

1. A type or a narrower API, so the wrong code does not compile.
2. A rule in `tools/oxlint/app-rules.ts`, on in `vite.config.ts` (`app/<name>`), with RuleTester
   cases in `tools/oxlint/app-rules.test.ts`.
3. A test in `tests/` whose ID prefix is new or extends a group (T theme, U ui parts, C config,
   CM comments, AP agent prose). Include a calibration: a planted violation the test rejects.
4. A CI step in `.github/workflows/ci.yml`, when the check needs a build or a tool.

Before you finish, plant one real violation in the repo, run `bun run check` or `bun run test`,
see it fail with your message, then revert it. Delete any prose the check replaces.

Only a rule no check can hold goes in AGENTS.md (test AP1 caps its size). A code comment stays
only to cite, with an https:// link, the tool, vendor or standard that forces the code.
