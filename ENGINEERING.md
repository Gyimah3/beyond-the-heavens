# Engineering principles

A volunteer runs this software in front of a full church. When a choice is unclear, pick what keeps the right words on the screen.

## Principles

1. **The projector is sacred.** It shows only what the operator sent. No errors, dialogs, updates or desktop.
2. **Offline is normal.** Everything needed for a service works with no internet. Online features are extras.
3. **One owner of live state.** The main process holds it. Operator, phone and future AI send commands; screens draw what they receive.
4. **Failure stays small.** A crashed window, bad video, lost phone or damaged database must not stop the service.
5. **Never lose a church's data.** Back up before migrations. Never overwrite a file we cannot read.
6. **People before AI.** AI may suggest. A person decides what goes live.
7. **Private by default.** No tracking. Collect nothing we do not need. Children's and member data get extra protection.
8. **Simple first.** Build what the current milestone needs. Add an abstraction when a second real use appears.
9. **Usable by everyone.** Keyboard access, readable contrast, translatable text, modest computers.
10. **Clean rights.** Every line of code, hymn, Bible text, font and image has a source we may share.

## Boundaries

| Part                                                         | May use                         | Must not use                          |
| ------------------------------------------------------------ | ------------------------------- | ------------------------------------- |
| `packages/core`                                              | Nothing outside itself          | Electron, React, Node, other packages |
| `packages/protocol`                                          | `core`, Zod                     | Electron, React, Node                 |
| `packages/content`                                           | `core`, Node, SQLite            | Electron, React                       |
| `packages/ui`, `apps/operator`, `apps/output`, `apps/remote` | React, `core`, `protocol`, `ui` | Electron, Node, the database          |
| `apps/desktop`                                               | Everything above, Electron      |                                       |

Lint enforces the `core` and screen rows. Review covers the rest.

## Security

- Windows use `contextIsolation`, `sandbox` and no Node access. Navigation and new windows are denied.
- Every message from a window, phone or file is validated before use.
- Imported text is drawn as text, never as HTML.
- SQL uses bound parameters.
- Church management data will live in a separate encrypted database.

## Testing

| Level         | Tool                          | Covers                                                             |
| ------------- | ----------------------------- | ------------------------------------------------------------------ |
| Unit          | Vitest                        | Live-state rules, Bible references, slide splitting, screen choice |
| Property      | fast-check                    | Any order of commands or odd input keeps state valid               |
| Database      | Vitest with real SQLite files | Migrations from each released version, backups, damaged files      |
| Components    | Vitest with Testing Library   | Operator controls, keyboard, labels                                |
| Whole app     | Playwright driving Electron   | A service from start to finish, crashes, restarts, no network      |
| Accessibility | axe through Playwright        | Operator and phone screens                                         |
| By hand       | Release checklist             | Real projector on Windows and Mac: unplug, sleep, clicker          |

Rules:

- New behaviour starts with a failing test. A bug fix includes a test that fails without it.
- Test what a user or caller can see, not private details.
- Use real SQLite and real files in temporary folders. Fake only what we do not control: displays, clock, dialogs.
- A flaky test is a bug. Fix or remove it; do not add retries to hide it.
- `core`, `content` and `protocol` keep at least 90% line and branch coverage. Coverage finds gaps; it does not prove quality.

Tools are installed when the first code that needs them arrives.

## Performance

On an 8 GB Windows laptop with integrated graphics: next slide within 100 ms, song search within 100 ms for 10,000 songs, and no memory growth over a three-hour service.

## Dependencies

Prefer the platform, then a small well-kept library. Each addition needs a reason in the pull request, an Apache-2.0 compatible license, and a release at least 7 days old. No GPL or AGPL code. The lockfile is always committed.

## Versions and releases

Semantic versions. A church can always upgrade directly from any earlier release. Releases avoid Fridays and Saturdays. Installers are signed before we call any version stable.

To release: set the version in `apps/desktop/package.json`, merge it, wait until CI passes on `main`, then push the tag `v` and that version. A draft release appears with the installers that CI tested. Go through the release checklist with those files, then publish the draft. The [download pages](docs/download/windows.md) always lead to the newest published release.

## Decisions

Lasting technical choices are recorded in [docs/decisions.md](docs/decisions.md).
