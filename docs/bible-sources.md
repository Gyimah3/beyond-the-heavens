# Bibles that come with the app

This is what [our content policy](content-policy.md) asks us to record. It is not legal advice.

All seven come from [eBible.org](https://ebible.org/Scriptures/), downloaded on 2026-12-25 as `<file>_usfm.zip`.

| Bible                     | File          | Rights        | Notes                                                                                      | SHA-256 of the file                                                |
| ------------------------- | ------------- | ------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| King James Version        | `eng-kjv2006` | Public domain | The 1769 text. Printing it in the United Kingdom needs permission of the Crown's patentee. | `78f16ccdd16a03866285e103a0bb147480efaab6466d345e6de26a6cf0486d92` |
| American Standard Version | `eng-asv`     | Public domain | Published in 1901.                                                                         | `61922caa2ecb1c052314dfcc2ec57e49fe95dc9e5564e92c17d4ac2ac2a10f63` |
| World English Bible       | `engwebp`     | Public domain | Given to the public domain by its makers. The name is a trademark for the unchanged text.  | `0f08bed55ed9806c0f49390f824f5b6a05ce9b3de9546c39a190e7fd406b4a10` |
| Berean Standard Bible     | `engbsb`      | Public domain | Given to the public domain by its makers.                                                  | `6afa872ce853160e8ef3b7c8f7a18fcaf37ee1de97ec1dd1fab272275e860564` |
| Asante Twi Bible          | `twiasante`   | CC BY-SA 4.0  | © 1996, 2020 Biblica, Inc.                                                                 | `407a2bad6da0059c20e180477b353807aa1f6aff55baf8471595beb81406f3f0` |
| Akuapem Twi Bible         | `twi`         | CC BY-SA 4.0  | © 1996, 2020 Biblica, Inc.                                                                 | `69f93c5608e35c1b65ae2a6fc0ca1741b84cfa945c7ddd6cf91314540a823de2` |
| Ewe Bible                 | `ewe`         | CC BY-SA 4.0  | © 1988, 2006, 2020 Biblica, Inc.                                                           | `270a85ea07fb226805a41c34eb79f176ca77161d8228c0bd45d0304ecdedd2cc` |

- **Our changes:** headings, titles above psalms, footnotes, cross references and the lines of poems are left out. No word of a verse is changed. Some translations leave out or join a few verses, and we keep that.
- **Twi and Ewe:** the texts in `packages/content/bibles` stay under CC BY-SA 4.0, not under the license of our code. Because we left parts out, they may not carry the Biblica name, as Biblica asks. The app credits the original work in Settings. A church may show, copy and change them under the same license.
- **Checked:** `bibleTexts.test.ts` counts the books and verses. People who read Twi and Ewe have not yet compared them with a printed Bible.
- **To build them again:** unpack the files into one folder and run [build.mjs](../scripts/bibles/build.mjs).

## Not included

- **NIV, ESV, NKJV and Good News** belong to their publishers. We may not put them in the app. A church could use them later over the internet, under the rules of each publisher.
- **Ga:** the Bible in use belongs to the Bible Society of Ghana. We need its permission. A New Testament of 1909 is old enough to be free in many countries, but it uses an old spelling, and we found no text of it, only scans.
