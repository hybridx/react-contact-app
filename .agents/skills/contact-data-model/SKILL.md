---
name: contact-data-model
description: Use when changing the contact data model, localStorage persistence, or migrating stored contact data in this repository. Covers the schema, storage key, fail-soft loading, and migration rules.
---

# Contact data model

Contacts live in localStorage under `react-contact-app.contacts` (exported
`STORAGE_KEY` in `src/contactsStorage.js`).

## Schema

A contact is `{ name, email, phone, address, birthday }` (all strings).
When adding fields (e.g. `tags`, `notes`, `favorite`, `id`):

1. Treat every field as optional when loading old data - default it
   (`''`, `[]`, `false`) instead of rejecting the record.
2. Add the default in one place (the loader / normalizer), never scattered
   across components.
3. Never drop or rewrite existing stored records on load - migrate lazily.

## Storage rules

- Loading is fail-soft: unreadable storage keeps the app working with the
  default contacts and a status message (`{ contacts, loadFailed }` return
  shape distinguishes readable / first-run / failed).
- Only values that pass validation are ever persisted (see the validation
  rules in the contact form): an invalid phone or email, or an empty name,
  is never written to storage.
- External sync features (CSV, Google Sheets) must keep localStorage as the
  source of truth and merge by a stable per-contact identity with
  `updatedAt` for last-write-wins.

## Tests

Every schema change needs a test that loads pre-migration-shaped data
(sample JSON with the old fields) and asserts the new defaults appear.
