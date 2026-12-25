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

## Hymns that many churches share

75 hymns that Adventist, Methodist, Baptist, Anglican, Presbyterian and other churches sing, in `packages/content/src/books/well-known.json`. They have no numbers, because each hymnal counts in its own way.

- **Text from:** two hymnals, named beside each hymn below. _The Church Hymnal_ (Review and Herald, 1941) is from [Advent Hymnals](https://github.com/GospelSounders/adventhymnals), Apache-2.0, commit `9ceabd7`, folder `content/03.church-hymnal`. _The Army and Navy Hymnal_ (1920) is from [Wikisource](https://en.wikisource.org/wiki/The_Army_and_Navy_Hymnal).
- **Why we may share it:** we chose only hymns whose words are older than 1931 and whose known authors and translators died before 1955. We used the 1941 book only for the wording of these old hymns, and did not take its numbers or its choice of hymns. The list of the South Pacific Division, which marks the words of each hymn as protected or not, was a first check.
- **Where it may not hold:** countries that protect works for longer than 70 years after death.
- **Checked against:** eleven hymns that are in both books were compared by computer. **Nobody has yet compared the others with a printed page.** Hymnals differ in small words, so a church may know another wording.
- **Our changes:** we corrected clear typing errors, divided long lines and left out the closing _Amen_.

| Hymn                                    | Words by                                         | Text from                                   |
| --------------------------------------- | ------------------------------------------------ | ------------------------------------------- |
| All Glory, Laud, and Honor              | Theodulph of Orleans, tr. John M. Neale          | Church Hymnal 15                            |
| All People That on Earth Do Dwell       | William Kethe                                    | Church Hymnal 13                            |
| Away in a Manger                        | Unknown, first printed in 1885                   | Army and Navy Hymnal 44, revision 11525764  |
| Blessed Jesus, at Thy Word              | Tobias Clausnitzer, tr. Catherine Winkworth      | Church Hymnal 27                            |
| Bread of the World                      | Reginald Heber                                   | Church Hymnal 476                           |
| Breathe on Me, Breath of God            | Edwin Hatch                                      | Church Hymnal 679                           |
| By Christ Redeemed                      | George Rawson                                    | Church Hymnal 475                           |
| Children of the Heavenly King           | John Cennick                                     | Army and Navy Hymnal 185, revision 10932107 |
| Christ Is Made the Sure Foundation      | Latin, tr. John M. Neale                         | Church Hymnal 487                           |
| Christ the Lord Is Risen Today          | Charles Wesley                                   | Church Hymnal 134                           |
| Christian, Seek Not Yet Repose          | Charlotte Elliott                                | Church Hymnal 357                           |
| Come, Ye Thankful People, Come          | Henry Alford                                     | Church Hymnal 496                           |
| Dear Lord and Father of Mankind         | John G. Whittier                                 | Church Hymnal 116                           |
| Father, Lead Me Day by Day              | John P. Hopps                                    | Church Hymnal 331                           |
| From All That Dwell Below the Skies     | Isaac Watts                                      | Church Hymnal 2                             |
| God Will Take Care of You               | Civilla D. Martin                                | Army and Navy Hymnal 26, revision 11766358  |
| God of Our Fathers, Whose Almighty Hand | Daniel C. Roberts                                | Church Hymnal 504                           |
| Hail the Day That Sees Him Rise         | Charles Wesley                                   | Church Hymnal 131                           |
| Hail, Thou Once Despised Jesus          | John Bakewell                                    | Army and Navy Hymnal 70, revision 11525795  |
| Have Thine Own Way, Lord                | Adelaide A. Pollard                              | Church Hymnal 272                           |
| How Beauteous Are Their Feet            | Isaac Watts                                      | Church Hymnal 442                           |
| I Know Whom I Have Believed             | Daniel W. Whittle                                | Army and Navy Hymnal 213, revision 8319968  |
| I Love Thy Kingdom, Lord                | Timothy Dwight                                   | Army and Navy Hymnal 173, revision 10932115 |
| I Saw One Weary                         | Annie R. Smith                                   | Church Hymnal 371                           |
| I Will Sing the Wondrous Story          | Francis H. Rowley                                | Army and Navy Hymnal 202, revision 8319957  |
| I'm a Pilgrim                           | Mary S. B. Dana                                  | Church Hymnal 666                           |
| In Christ There Is No East or West      | John Oxenham                                     | Church Hymnal 436                           |
| Jesus Shall Reign Where'er the Sun      | Isaac Watts                                      | Army and Navy Hymnal 167, revision 10932102 |
| Jesus, Friend of Little Children        | Walter J. Mathams                                | Church Hymnal 420                           |
| Jesus, with Thy Church Abide            | Thomas B. Pollock                                | Army and Navy Hymnal 174, revision 10932115 |
| Just When I Need Him Most               | William C. Poole                                 | Church Hymnal 590                           |
| Lead On, O King Eternal                 | Ernest W. Shurtleff                              | Church Hymnal 362                           |
| Let Every Lamp Be Burning               | F. E. Belden                                     | Church Hymnal 183                           |
| Lift Up Your Heads, Ye Mighty Gates     | Georg Weissel, tr. Catherine Winkworth           | Church Hymnal 294                           |
| Lord of Our Life                        | Matthäus von Löwenstern, tr. Philip Pusey        | Church Hymnal 262                           |
| Lord, We Come Before Thee Now           | William Hammond                                  | Church Hymnal 30                            |
| Lord, While for All Mankind We Pray     | John R. Wreford                                  | Church Hymnal 509                           |
| Make Me a Captive, Lord                 | George Matheson                                  | Church Hymnal 284                           |
| Now Thank We All Our God                | Martin Rinkart, tr. Catherine Winkworth          | Church Hymnal 90                            |
| O Brother, Be Faithful                  | Uriah Smith                                      | Church Hymnal 173                           |
| O Come, All Ye Faithful                 | Latin, tr. Frederick Oakeley                     | Church Hymnal 105                           |
| O Come, O Come, Emmanuel                | Latin, tr. John M. Neale and Henry Sloane Coffin | Church Hymnal 109                           |
| O Happy Band of Pilgrims                | Joseph the Hymnographer, tr. John M. Neale       | Church Hymnal 377                           |
| O Love of God, How Strong and True      | Horatius Bonar                                   | Church Hymnal 67                            |
| O Perfect Love                          | Dorothy F. Gurney                                | Church Hymnal 416                           |
| O Sacred Head, Now Wounded              | Latin, tr. Paul Gerhardt and James W. Alexander  | Church Hymnal 130                           |
| O Solemn Thought                        | Roswell F. Cottrell                              | Church Hymnal 481                           |
| O Zion, Haste                           | Mary A. Thomson                                  | Church Hymnal 449                           |
| Once in Royal David's City              | Cecil Frances Alexander                          | Church Hymnal 424                           |
| Once to Every Man and Nation            | James Russell Lowell                             | Church Hymnal 513                           |
| Praise to the Lord, the Almighty        | Joachim Neander, tr. Catherine Winkworth         | Church Hymnal 12                            |
| Rejoice, Ye Pure in Heart               | Edward H. Plumptre                               | Church Hymnal 17                            |
| Ride On! Ride On in Majesty             | Henry H. Milman                                  | Church Hymnal 127                           |
| Shepherd of Tender Youth                | Clement of Alexandria, tr. Henry M. Dexter       | Church Hymnal 167                           |
| Silent Night, Holy Night                | Joseph Mohr, tr. John F. Young                   | Church Hymnal 102                           |
| Spirit Divine, Attend Our Prayers       | Andrew Reed                                      | Church Hymnal 213                           |
| Spirit of God, Descend Upon My Heart    | George Croly                                     | Army and Navy Hymnal 29, revision 11525738  |
| The Church Has Waited Long              | Horatius Bonar                                   | Church Hymnal 177                           |
| The Day Thou Gavest                     | John Ellerton                                    | Church Hymnal 57                            |
| The Day of Resurrection                 | John of Damascus, tr. John M. Neale              | Church Hymnal 135                           |
| The First Noel                          | Traditional English carol                        | Church Hymnal 108                           |
| The God of Abraham Praise               | Thomas Olivers                                   | Church Hymnal 76                            |
| The Judgment Has Set                    | F. E. Belden                                     | Church Hymnal 482                           |
| The King Shall Come                     | John Brownlie                                    | Church Hymnal 194                           |
| There Is a Green Hill Far Away          | Cecil Frances Alexander                          | Church Hymnal 126                           |
| There's a Song in the Air               | Josiah G. Holland                                | Church Hymnal 106                           |
| This Is My Father's World               | Maltbie D. Babcock                               | Church Hymnal 646                           |
| Watchman, Tell Us of the Night          | John Bowring                                     | Army and Navy Hymnal 45, revision 11525765  |
| We Gather Together                      | Dutch, 1626, tr. Theodore Baker                  | Church Hymnal 8                             |
| We Have Not Known Thee                  | Thomas B. Pollock                                | Church Hymnal 350                           |
| We Three Kings of Orient Are            | John H. Hopkins                                  | Church Hymnal 107                           |
| Where Cross the Crowded Ways of Life    | Frank Mason North                                | Army and Navy Hymnal 145, revision 10932070 |
| While Shepherds Watched Their Flocks    | Nahum Tate                                       | Church Hymnal 101                           |
| Ye Servants of God                      | Charles Wesley                                   | Church Hymnal 342                           |
| Ye Watchers and Ye Holy Ones            | Athelstan Riley                                  | Church Hymnal 77                            |

## Not included

The current Seventh-day Adventist Hymnal (1985) contains protected songs, so it does not come with the app, and neither does its index. A church can add the songs it may use.

## Found a mistake?

Open an issue with the hymnal, the number and a photo of the printed line.
