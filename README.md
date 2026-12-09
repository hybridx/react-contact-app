# react-contact-app

A contact manager with a neomorphic (soft UI) design, built with
[Create React App](https://facebook.github.io/create-react-app/docs/getting-started),
React and Bootstrap styling.

## Features

- **Contact-card grid** — a grid of contact cards; clicking a card opens the
  contact detail modal and fills in the contact's details.
- **Contact search** — the search box above the grid filters the contact
  cards by name as you type, matching case-insensitively: searching for
  "john" finds "John Doe".
- **Contact favorites** — every card carries a star toggle. Favorited
  contacts lead the grid (under an active search too), the order within
  each group is kept, and the starred state persists in `localStorage`.
  The star is a separate button with `aria-pressed`, so no interactive
  element is nested inside the card.
- **Contact notes** — a free-text notes field per contact, shown in the
  detail modal and persisted with the contact like the other fields.
- **Data migration** — contacts saved before the notes and favorite
  fields existed are loaded with the missing fields backfilled to their
  defaults (`favorite: false`, `notes: ""`), so older data keeps working
  without errors.
- **Persistent contact list** — the contact list is stored in the browser's
  `localStorage` (key `react-contact-app.contacts`) and restored on the next
  visit, so contacts survive a page refresh; added and removed contacts are
  persisted too, and the demo contacts serve as the first-run default. The
  data never leaves the browser. When storage is unavailable or the saved
  list is unreadable, the app keeps working from the default contacts and
  says so via a status message instead of failing silently.
- **Contact detail modal** — shows the contact's name, email, phone,
  address, birthday and notes, with Edit and Remove actions and an Add
  Contact action in the header. Add Contact appends the current form
  values to the list (and persists them); an invalid phone or email
  value, or an empty name, is never persisted. When the list is empty,
  an Add Contact button beside the "No contacts yet" message opens the
  same modal, so an empty list can grow again.
- **Phone validation** — a phone number may contain digits, spaces and the
  separators `+ - ( )`, and is otherwise rejected. The field is optional: an
  empty value is valid.
- **Email validation** — an email must be a well-formed address such as
  `name@example.com`. The field is optional: an empty value is valid.
- **Accessible inline errors** — an invalid value or a missing name shows
  an inline error message wired to the input via `aria-invalid` /
  `aria-errormessage` and announced politely (`role="status"`).
- **Edit protection** — clicking a contact card never clobbers a name,
  phone, email, address, birthday or notes value the user is typing, and an
  invalid value is never persisted by a card click.

## Getting started

Prerequisites: [Node.js](https://nodejs.org/) (LTS) and npm.

```sh
npm install
```

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.<br />
Open [http://localhost:3000](http://localhost:3000) to view it in the browser.

The page will reload if you make edits.<br />
You will also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.<br />
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests)
for more information.

To run the suite once:

```sh
CI=true npm test
```

The test suite in `src/App.test.js` covers the phone and email validation
rules, the inline error behaviour, the contact-card interactions, the
localStorage storage helpers and the contact-list persistence.

### `npm run build`

Builds the app for production to the `build` folder.<br />
It correctly bundles React in production mode and optimizes the build for the
best performance.

The build is minified and the filenames include the hashes.<br />
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment)
for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can’t go back!**

If you aren’t satisfied with the build tool and configuration choices, you
can `eject` at any time. This command will remove the single build dependency
from your project.

Instead, it will copy all the configuration files and the transitive
dependencies (webpack, Babel, ESLint, etc) right into your project so you
have full control over them. All of the commands except `eject` will still
work, but they will point to the copied scripts so you can tweak them. At
this point you’re on your own.

You don’t have to ever use `eject`. The curated feature set is suitable for
small and middle deployments, and you shouldn’t feel obligated to use this
feature.

## Deployment

Pushes to the `develop` branch run the CI workflow in
`.github/workflows/nodejs.yml`, which installs dependencies, builds the app
and deploys the `build` folder to GitHub Pages. The workflow does not yet
run the tests — its intended Test step is malformed (see #29) — so run the
suite locally before pushing.

## Fullsend configuration for GitHub

This repository uses
[fullsend](https://github.com/fullsend-ai/fullsend) — an autonomous agent
automation layer — in per-repo installation mode. It triages issues, opens
implementation PRs, reviews them and applies fixes, all from GitHub events.

### Per-repo configuration

The fullsend configuration is split across two files, installed and
managed by `fullsend repos install` from the fleet manifest in
[`hybridx/fullsend-fleet`](https://github.com/hybridx/fullsend-fleet):

- [`.fullsend/config.yaml`](.fullsend/config.yaml) — the per-repo overlay.
  It is machine-managed: the file's own header warns "Do not edit this
  file directly; changes will be overwritten", so changes belong in the
  fleet manifest, not in this file. It holds only this repository's
  overrides — here, the `runtime` (`pi`) and remapped models for the
  `code` and `fix` agents.
- [`.fullsend/config.base.yaml`](.fullsend/config.base.yaml) — the shared
  fleet preset, layered under every fleet repo's overlay. It defines:

  - **Tracker** — `tracker.github.allowed_targets`, the GitHub
    repositories and organizations where agents may create issues beyond
    this repository. It does not restrict where the automation itself
    runs: agents can always create issues in the repository they run in,
    and the allow-list only extends issue creation to the listed
    targets.
  - **Runtime** — the agent runtime (`pi`).
  - **Roles** — the enabled agent roles: `triage`, `coder`, `review`,
    `fix`, `retro` and `prioritize`.
  - **Agents** — the model assignment for each role. The `review` agent
    also maps each review persona (correctness, security,
    style-conventions, …) to a model.
  - **Allowed remote resources** — remote origins the agents may fetch
    from.
  - **Inference gateway** — the endpoint the agents call for model
    inference, its authentication mode (`api-key`) and the served
    models.

Settings resolve per field, first match wins, in this order: the repo
overlay (`.fullsend/config.yaml`), then the shared preset
(`.fullsend/config.base.yaml`), then fullsend's compiled-in defaults.
This repo's overlay only remaps the `code` and `fix` agent models and
sets the runtime; every other setting falls through to the preset.

An excerpt of the two checked-in files:

```yaml
# .fullsend/config.yaml — managed overlay (do not edit; changes are
# overwritten by the next `fullsend repos install`)
runtime: pi
agents:
    - name: code
      model: <model-id>
    - name: fix
      model: <model-id>
```

```yaml
# .fullsend/config.base.yaml — shared fleet preset
version: "1"
tracker:
    github:
        allowed_targets:
            repos:
                - <owner>/<repo>
roles:
    - triage
    - coder
    - review
    - fix
inference:
    gateway:
        url: <gateway-url>
        auth: api-key
        models:
            <model-id>:
                api: openai-completions
```

The gateway API key is supplied through the repository's
`FULLSEND_INFERENCE_GATEWAY_API_KEY` secret — never hardcode credentials in
the config file. See the
[layered configuration reference](https://fullsend.sh/docs/guides/infrastructure/layered-config-reference)
for the full schema.

### Workflows

Two GitHub Actions workflows (both managed by fullsend — do not edit them
directly) wire the configuration to GitHub:

- [`.github/workflows/fullsend.yaml`](.github/workflows/fullsend.yaml) — the
  shim workflow. It listens to issue events (opened, edited, labeled), issue
  comments, `pull_request_target` and pull request reviews, and forwards them
  to fullsend's reusable dispatch workflow, which decides which agent role
  runs. It does not check out pull-request code, which limits the risk of
  "pwn request" style credential exfiltration from fork PRs.
- [`.github/workflows/prioritize.yml`](.github/workflows/prioritize.yml) —
  runs the `prioritize` role to score and order work items.

### Using it

Agents are invoked with slash-command comments:

- `/fs-code` on an issue asks the coder agent to implement it; append an
  instruction (for example `/fs-code focus on accessibility`) to guide it.
- `/fs-fix` on a pull request asks the fix agent to address review feedback.
- `/fs-fix-stop` on a pull request disables the fix agent for that PR.

Labeling an issue `ready-to-code` also triggers the coder agent, and the
triage agent runs automatically when an issue is opened or edited.

## Learn More

You can learn more in the
[Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).
