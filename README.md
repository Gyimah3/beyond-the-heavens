# Beyond the Heavens

Free, open source worship software for churches. <https://beyondtheheavens.org>

⬇️ **Download Beyond Worship:** **[Windows](docs/download/windows.md)** · **[Mac](docs/download/macos.md)** · **[Linux](docs/download/linux.md)**

Free, with no account. The app is new and not signed yet, so your computer warns you the first time. Each page shows what to do.

> And they saw the God of Israel: and there was under his feet as it were a paved work of a sapphire stone, and as it were the body of heaven in his clearness.
>
> Exodus 24:10, KJV

The first app is **Beyond Worship**: songs, Scripture, media and slides on a church screen, with no internet needed. **Children** has begun: ten Bible stories with pictures, team quizzes with sounds, a quiz and games for one child, stories to build with pictures and tell again, songs, and lessons that teachers make themselves from templates. Bible study and prayer, and church management are [planned after it](docs/suite.md). It is for every church. In Settings you pick any church, or a denomination whose hymnals come first, starting with Seventh-day Adventist.

**Status:** early development. The app finds, edits and shows songs, Bible verses, or any text you type, on a projector. It comes with 1,192 public domain hymns, seven Bibles in English, Twi and Ewe, and moving backgrounds, and shows your own pictures and videos behind the words. You make slides in an editor that works like PowerPoint, starting from church templates, and open and save PowerPoint files. You prepare the order of service before church, then go through it part by part. Do not rely on it for a service yet.

![The home screen: a large Worship card with a river at sunset, smaller cards for the parts that come later, and songs used lately](docs/images/home.png)

![The operator screen: song search on the left, a preview, and the live slide in a gold frame](docs/images/operator.png)

## Run it from the code

This is for developers. To only use the app, [download it](#beyond-the-heavens).

You need Git and Node.js 24.22 or newer.

```sh
corepack enable
pnpm install
pnpm dev
```

## First steps

Plug in a projector and choose **Use it as the projector**, or set **Projector** to **Window on this screen**. When the projector shows the same as your own screen, the computer only copies it: on Windows hold the Windows key, press P and choose Extend; on a Mac set "Use as" to "Extended display" in the display settings.

With more televisions, open **Screens**. Each one has its own name and shows the same as the projector, the same words in another theme, a stage view with the next slide and a clock, or its own slides. A short message, such as for a car that is in the way, goes to the screens that you choose. Every television needs its own cable from the computer: a splitter shows the same picture on all of them.

To show a hymn or a verse with only the keyboard: press `/`, type a few words, a number or `john 3 16`, press Enter to see it, and Enter again to go live. The arrow keys move the slides.

To change how slides look, open **Theme** and click one, or drop a picture, video or GIF on the window. Nothing reaches the church until you press **Go Live**.

## Commands for developers

| Command                                            | Does                                         |
| -------------------------------------------------- | -------------------------------------------- |
| `pnpm check`                                       | Formatting, lint, types and unit tests       |
| `pnpm e2e`                                         | Builds the app and tests it from the outside |
| `pnpm package:test`                                | Tests a packaged development build           |
| `pnpm package:mac`, `package:win`, `package:linux` | Makes installers in `apps/desktop/dist`      |

Installers are not signed yet, so Windows and macOS warn before opening them. Only use ones you built yourself or got from this project.

## Read more

- [Where the Bibles come from](docs/bible-sources.md)
- [What the suite will contain](docs/suite.md)
- [Design](docs/superpowers/specs/2026-12-25-church-projection-design.md) and [first milestone plan](docs/superpowers/plans/2026-12-25-m1-skeleton.md)
- [Engineering principles](ENGINEERING.md) and [decisions](docs/decisions.md)
- [How to contribute](CONTRIBUTING.md)
- [Hymn, Bible and media policy](docs/content-policy.md), and [where the hymns are from](docs/hymn-sources.md)

## License

[Apache-2.0](LICENSE). Hymns, Bible text and media may have their own terms, listed with each item. The app uses the [Inter](https://github.com/rsms/inter) font, under the [SIL Open Font License](packages/ui/src/fonts/Inter-LICENSE.txt).

This project is independent. It is not affiliated with EasyWorship or an official product of the Seventh-day Adventist Church.
