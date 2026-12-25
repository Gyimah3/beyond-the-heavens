# Contributing

Thank you for helping churches worship. Code, testing, translation, design, documentation and Sabbath-morning experience are all welcome. You do not need to be Adventist, or belong to a church.

## Setup

You need Git and Node.js 24.22 or newer.

```sh
corepack enable
pnpm install
pnpm check
```

If your default Node is older, use a version manager; `.nvmrc` holds the version we use.

| Command              | Does                                             |
| -------------------- | ------------------------------------------------ |
| `pnpm check`         | Everything CI checks: format, lint, types, tests |
| `pnpm format`        | Fixes formatting                                 |
| `pnpm test:watch`    | Reruns tests as you work                         |
| `pnpm test:coverage` | Shows untested code                              |

## Making a change

1. For anything larger than a small fix, open an issue first so we agree on the approach.
2. Read [ENGINEERING.md](ENGINEERING.md). For hymns, Bible text or media, read the [content policy](docs/content-policy.md).
3. Branch from `main`. Keep one topic per pull request.
4. Start with a failing test, then make it pass.
5. Run `pnpm check`.
6. Commit with a sign-off: `git commit -s`. This certifies the [DCO](DCO): you have the right to contribute the work. It adds the name and email in your Git settings, which become public.
7. Use a commit style title, such as `feat: add hymn number search` or `fix: keep slide after unplugging projector`. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `chore`.

`main` must always work. Every change goes through a pull request, passing checks and a maintainer's review.

AI-assisted work is welcome. You are responsible for it: understand it, test it, and check its sources.

## Reporting problems

Use the issue forms. Never post member details, children's data, private song databases or copyrighted lyrics. For security problems, follow [SECURITY.md](SECURITY.md).

Everyone here follows the [Code of Conduct](CODE_OF_CONDUCT.md).
