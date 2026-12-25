# Decisions

One entry per lasting technical choice. To change one, add a new entry and mark the old one replaced.

| #   | Date       | Decision                                                       | Why                                                                            | Cost                                                |
| --- | ---------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------- |
| 1   | 2026-12-25 | Build a new app, not a fork of FreeShow                        | The suite needs its own base for quizzes, slides and church management         | We must earn reliability ourselves                  |
| 2   | 2026-12-25 | Electron, React and TypeScript                                 | Same screens on Windows, Mac and Linux; known video support; proven in Neutral | Large installer and higher memory use               |
| 3   | 2026-12-25 | All screens and data ship inside the desktop app               | A service must run with no internet                                            | Sync has to be added later                          |
| 4   | 2026-12-25 | SQLite, using `node:sqlite` if it passes our tests in Electron | One local file, full text search, no native build                              | Newer API; `better-sqlite3` is the fallback         |
| 5   | 2026-12-25 | Apache-2.0 with DCO sign-off                                   | Churches and companies can use it freely; contributors keep copyright          | GPL code cannot be copied in                        |
| 6   | 2026-12-25 | pnpm, Vitest, Playwright, oxlint, Prettier                     | Fast, few settings, same family as Neutral                                     | oxlint has fewer rules than ESLint                  |
| 7   | 2026-12-25 | Modules live in this repository, with no outside plugins       | One version to test and support                                                | Outside developers contribute through pull requests |
