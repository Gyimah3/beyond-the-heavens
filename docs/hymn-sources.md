# Hymns that come with the app

Words only. No tunes, arrangements or scans. This is what [our content policy](content-policy.md) asks us to record. It is not legal advice.

## Christ in Song (1908)

- **Book:** _Christ in Song_, compiled by F. E. Belden, Review and Herald, 1908. 945 hymns of 949.
- **Text from:** [Advent Hymnals](https://github.com/GospelSounders/adventhymnals), Apache-2.0, commit `9ceabd7`, folder `content/02.christ-in-song`. Transcribed by Brian Onang'o and others.
- **Why we may share it:** published in the United States before 1931, so public domain there. The transcription is openly licensed.
- **Where it may not hold:** some countries count from the death of the author. The compiler, who also wrote many of the hymns, died in 1945. Countries that protect works for longer than 70 years after death may differ. Some hymns name no author, or only initials.
- **Checked against:** two scans of the printed book at the Internet Archive, `christinsongfora00beld` and `songfora00beld`. By computer, 98% of the letters were found in the text of the scans. The rest is mostly scanning errors. People have not yet compared every hymn with the pages.
- **Our changes:** the corrections in [corrections.json](../scripts/hymns/corrections.json). Almost all are words where the scans agree against the transcription.
- **Left out:** 197 and 850, whose choruses are missing in the source, and 389 and 758, which it does not have.
- **To build it again:** see [build.mjs](../scripts/hymns/build.mjs).

The spelling follows the book, such as _heav'n_ and _ev'ry_. Search also finds _heaven_ and _every_.

## Well-known hymns

Eight hymns in the wording most churches know, in `packages/content/src/books/general.json`.

- **Text from:** _The Army and Navy Hymnal_, edited by Henry Augustine Smith, 1920, as transcribed on [Wikisource](https://en.wikisource.org/wiki/The_Army_and_Navy_Hymnal). We joined words that were divided for singing, corrected punctuation and left out the closing _Amen_.
- **Why we may share it:** published before 1931, and every known author died before 1916.
- **Where it may not hold:** we know of no country where these words are still protected.

| Hymn                               | Words by                       | Wikisource revision |
| ---------------------------------- | ------------------------------ | ------------------- |
| Holy, Holy, Holy                   | Reginald Heber, 1783–1826      | 13800122            |
| When I Survey the Wondrous Cross   | Isaac Watts, 1674–1748         | 13800281            |
| Abide with Me                      | Henry Francis Lyte, 1793–1847  | 13800044            |
| Come, Thou Fount of Every Blessing | Robert Robinson, 1735–1790     | 13920497            |
| Blessed Assurance                  | Fanny J. Crosby, 1820–1915     | 13800065            |
| All Hail the Power of Jesus' Name  | Edward Perronet, 1726–1792     | 13800048            |
| Joy to the World                   | Isaac Watts, 1674–1748         | 13830131            |
| How Firm a Foundation              | Unknown, first printed in 1787 | 13920499            |

## Not included

The current Seventh-day Adventist Hymnal (1985) contains protected songs, so it does not come with the app, and neither does its index. A church can add the songs it may use.

## Found a mistake?

Open an issue with the hymnal, the number and a photo of the printed line.
