# Beyond the Heavens

Free, open source worship software for churches. <https://beyondtheheavens.org>

> And they saw the God of Israel: and there was under his feet as it were a paved work of a sapphire stone, and as it were the body of heaven in his clearness.
>
> Exodus 24:10, KJV

The first app is **Beyond Worship**: songs, Scripture, media and slides on a church screen, with no internet needed. Children's ministry, slide preparation and church management are planned after it. It is for every church. You will be able to pick **General**, or a denomination that sets up fitting hymnals and service orders, starting with Seventh-day Adventist.

**Status:** early development. The app shows typed text on a projector, with black, clear and logo. Songs, Scripture and service order come next. Do not rely on it for a service yet.

![The operator screen: words on the left, a preview, and the live slide in a gold frame](docs/images/operator.png)

## Try it

You need Git and Node.js 24.22 or newer.

```sh
corepack enable
pnpm install
pnpm dev
```

Then set **Projector** to a second screen, or to **Window on this screen**.

| Command                                            | Does                                         |
| -------------------------------------------------- | -------------------------------------------- |
| `pnpm check`                                       | Formatting, lint, types and unit tests       |
| `pnpm e2e`                                         | Builds the app and tests it from the outside |
| `pnpm package:test`                                | Tests a packaged development build           |
| `pnpm package:mac`, `package:win`, `package:linux` | Makes installers in `apps/desktop/dist`      |

Installers are not signed yet, so Windows and macOS warn before opening them. Only use ones you built yourself or got from this project.

## Read more

- [Design](docs/superpowers/specs/2026-12-25-church-projection-design.md) and [first milestone plan](docs/superpowers/plans/2026-12-25-m1-skeleton.md)
- [Engineering principles](ENGINEERING.md) and [decisions](docs/decisions.md)
- [How to contribute](CONTRIBUTING.md)
- [Hymn, Bible and media policy](docs/content-policy.md)

## License

[Apache-2.0](LICENSE). Hymns, Bible text and media may have their own terms, listed with each item.

This project is independent. It is not affiliated with EasyWorship or an official product of the Seventh-day Adventist Church.
