---
name: testing-conventions
description: Use when writing or updating tests in this repository. How to run the suite, what every PR must test, and the patterns used in src/App.test.js.
---

# Testing conventions

Run with `npm test` (CRA / React Testing Library, jsdom). The whole suite
must pass in CI for a PR to merge - do not skip or delete failing tests to
get green; fix the code or the test honestly.

## What every change tests

- Pure logic (validation, filtering, sorting, merge, migration) gets direct
  unit tests with boundary cases: empty input, single item, unicode names,
  date edge cases (leap birthdays, year wrap).
- User-visible behavior gets a Rendering Library test: render, act, assert
  on accessible roles and labels rather than CSS classes.
- localStorage behavior is tested through the storage module's real
  contract: readable data, first run, corrupt data -> fail-soft path.

## Patterns

- Follow the structure of `src/App.test.js`: arrange state, fire user
  events, assert visible outcomes and persisted state.
- No snapshot tests as the only coverage of a behavior.
- New public helpers are exported and tested directly; keep component tests
  for wiring only.
