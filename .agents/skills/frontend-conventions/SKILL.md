---
name: frontend-conventions
description: Use when building or changing UI in this repository - forms, cards, modals, styling, or accessibility. Covers the neomorphic design language, validation UX, and ARIA patterns.
---

# Frontend conventions

## Design language

Neomorphic (soft UI): soft raised/sunken surfaces, no hard borders. New
surfaces follow the existing card/modal styling. If a dark theme lands,
express both themes with CSS custom properties, not duplicated CSS.

## Validation UX

- Inline errors wired with `aria-invalid` / `aria-errormessage` on the input
  and `role="status"` for polite announcement - copy this pattern for any
  new field.
- Phone: digits, spaces and `+ - ( )` only; optional. Email: well-formed
  address; optional. Name: required.
- Never persist invalid values; never block the whole form for one bad
  optional field.

## Interaction rules

- Clicking a contact card must never clobber values the user is typing in
  the modal (edit protection).
- Empty states include an Add Contact entry point (see the "No contacts
  yet" pattern).
- Transient feedback (sync results, undo toasts) goes through the existing
  status-message area / toast pattern, never `alert()`.

## Accessibility bar

New UI must be keyboard reachable, labeled, and meet WCAG AA contrast in
every theme. Prefer reusing existing components over new ones.
