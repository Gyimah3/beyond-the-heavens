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

239 hymns that Adventist, Methodist, Baptist, Anglican, Presbyterian and other churches sing, in `packages/content/src/books/well-known.json`. They have no numbers, because each hymnal counts in its own way. The first 75 are listed here, the other 164 in the next section.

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

## The other free hymns that Adventists sing

164 more hymns in the same file. With them, the app has the words of 513 of the 530 hymns whose words are free in the _Seventh-day Adventist Hymnal_ of 1985. That hymnal has 695 hymns. The words of the other 165 are protected, and are not in the app.

- **Text from:** [sdah-hymnal](https://github.com/rejnac-foundation/sdah-hymnal), MIT, commit `a455d61`. The table names the entry in its file. That file has no lines, so the ends of the lines are from [sdahymns.net](https://sdahymns.net/) and from old hymnals on the Internet Archive.
- **Why we may share it:** the list of the South Pacific Division marks the words of each of these hymns as public domain. As far as we know, all are older than 1931 and their known authors and translators died before 1955. A license on a file cannot free the words of a hymn, so the MIT license was not the reason.
- **Where it may not hold:** countries that protect works for longer than 70 years after death. Some hymns have words that a later hymnal changed, such as _you_ for _thee_. The list calls these free too. If someone shows a right to them, we take them out.
- **Checked against:** a computer compared the hymns with about 30 hymnals printed before 1931. Not all were in them. We added the names of the authors ourselves. **Nobody has yet compared these hymns with a printed page.**
- **Our changes:** we corrected clear typing errors, divided long lines and left out the closing _Amen_. _I Vow to Thee, My Country_ has its first wording.
- **Left out:** 15 hymns that the list calls free. Three are from 1931, one is from 1952, and for the others we could not show the age of the words or saw signs of a newer wording: 95, 133, 168, 259, 275, 380, 496, 510, 532, 553, 564, 580, 646, 668 and 693. A separate _Amen_ and second wordings of a hymn that is already there are left out too.

| Hymn                                         | Words by                                              | Entry |
| -------------------------------------------- | ----------------------------------------------------- | ----- |
| A Song of Heaven and Homeland                | Eben E. Rexford                                       | 472   |
| Abide With Me, 'Tis Eventide                 | Lowrie M. Hofford                                     | 46    |
| All Creatures of Our God and King            | Francis of Assisi, tr. William H. Draper              | 2     |
| All My Hope on God is Founded                | Joachim Neander, tr. Robert Bridges                   | 5     |
| All Praise to Thee, My God, This Night       | Thomas Ken                                            | 53    |
| Alleluia! Sing to Jesus                      | William C. Dix                                        | 167   |
| And Can It Be?                               | Charles Wesley                                        | 198   |
| As Jacob With Travel Was Weary               | Unknown                                               | 628   |
| As Pants the Hart for Cooling Streams        | Nahum Tate and Nicholas Brady                         | 113   |
| As the Bridegroom to His Chosen              | John Tauler, tr. Emma F. Bevan                        | 459   |
| At the Name of Jesus                         | Caroline M. Noel                                      | 232   |
| Awake, Awake to Love and Work                | Geoffrey A. Studdert Kennedy                          | 576   |
| Be Still, My Soul                            | Katharina von Schlegel, tr. Jane L. Borthwick         | 461   |
| Be Thou My Vision                            | Irish, tr. Mary E. Byrne and Eleanor H. Hull          | 547   |
| Beautiful Zion                               | George Gill                                           | 450   |
| Bless Thou the Gifts Our Hands Have Brought  | Samuel Longfellow                                     | 686   |
| Can You Count the Stars?                     | Johann W. Hey, tr. Henry W. Dulcken                   | 98    |
| Cause Me to Hear Thy Loving Kindness         | Psalm 143:8                                           | 685   |
| Christ, Whose Glory Fills the Skies          | Charles Wesley                                        | 233   |
| Come, Christians, Join to Sing               | Christian H. Bateman                                  | 10    |
| Come Down, O Love Divine                     | Bianco da Siena, tr. Richard F. Littledale            | 257   |
| Come, Labor On                               | Jane L. Borthwick                                     | 357   |
| Come, My Way, My Truth, My Life              | George Herbert                                        | 247   |
| Come, O Sabbath Day                          | Gustav Gottheil                                       | 387   |
| Come, You Faithful, Raise the Strain         | John of Damascus, tr. John M. Neale                   | 170   |
| Creator of the Stars of Night                | Latin, tr. John M. Neale                              | 72    |
| Day by Day, Dear Lord                        | After Richard of Chichester                           | 689   |
| Day of Judgment, Day of Wonders!             | John Newton                                           | 418   |
| Don't You See My Jesus Coming                | Unknown                                               | 454   |
| Eternal God, Whose Power Upholds             | Henry H. Tweedy                                       | 90    |
| Father, Who on Us Do Shower                  | Percy Dearmer                                         | 643   |
| Fight the Good Fight With All Thy Might      | John S. B. Monsell                                    | 613   |
| For Thee, O Dear, Dear Country               | Bernard of Cluny, tr. John M. Neale                   | 424   |
| From the Eastern Mountains                   | Godfrey Thring                                        | 360   |
| Gentle Jesus, Meek and Mild                  | Charles Wesley                                        | 540   |
| Give Me Jesus                                | Spiritual                                             | 305   |
| Give to Our God Immortal Praise              | Isaac Watts                                           | 106   |
| Give to the Winds Your Fears                 | Paul Gerhardt, tr. John Wesley                        | 519   |
| God Be in My Head                            | Sarum Primer, 1514                                    | 678   |
| God, Be Merciful to Me                       | The Psalter, 1912                                     | 297   |
| God Is My Strong Salvation                   | James Montgomery                                      | 339   |
| God Is Working His Purpose Out               | Arthur C. Ainger                                      | 225   |
| God, Who Made the Earth and Heaven           | Reginald Heber, Richard Whately, and others           | 47    |
| Good Christians, Now Rejoice                 | Latin, tr. John M. Neale                              | 136   |
| Hark, the Vesper Hymn Is Stealing            | Thomas Moore                                          | 58    |
| He Hideth My Soul                            | Fanny J. Crosby                                       | 520   |
| Hear Our Prayer, O Lord                      | George Whelpton                                       | 684   |
| Heavenly Father, Bless Us Now                | Alexander Clark                                       | 293   |
| Holy God, We Praise Your Name                | Ignaz Franz, tr. Clarence A. Walworth                 | 30    |
| Holy, Holy, Is What the Angels Sing          | Johnson Oatman, Jr.                                   | 425   |
| Holy Spirit, Gracious Guest                  | Christopher Wordsworth                                | 589   |
| Holy Spirit, Hear Us                         | William H. Parker                                     | 680   |
| How Lovely Is Thy Dwelling Place             | Scottish Psalter                                      | 62    |
| I Cannot Tell Why                            | William Y. Fullerton                                  | 255   |
| I Must Tell Jesus                            | Elisha A. Hoffman                                     | 485   |
| I Need the Prayers                           | James D. Vaughan                                      | 505   |
| I Shall See the King                         | William C. Poole                                      | 426   |
| I Vow to Thee, My Country                    | Cecil Spring Rice                                     | 648   |
| I Want Jesus to Walk With Me                 | Spiritual                                             | 624   |
| I Will Sing of My Redeemer                   | Philip P. Bliss                                       | 343   |
| I Would Be Like Jesus                        | James Rowe                                            | 311   |
| I'm Going Home                               | William Hunter                                        | 437   |
| Immortal, Invisible, God Only Wise           | Walter Chalmers Smith                                 | 21    |
| Immortal Love, Forever Full                  | John G. Whittier                                      | 455   |
| In a Little While We're Going Home           | Eliza E. Hewitt                                       | 626   |
| In Our Work and in Our Play                  | Whitfield G. Wills                                    | 591   |
| In the Bleak Midwinter                       | Christina G. Rossetti                                 | 126   |
| In the Garden                                | C. Austin Miles                                       | 487   |
| Infant Holy, Infant Lowly                    | Polish carol, tr. Edith M. G. Reed                    | 127   |
| Jesus, I Come                                | William T. Sleeper                                    | 292   |
| Jesus Invites His Saints                     | Isaac Watts                                           | 409   |
| Jesus Is All the World to Me                 | Will L. Thompson                                      | 185   |
| Jesus, Priceless Treasure                    | Johann Franck, tr. Catherine Winkworth                | 239   |
| Jesus, Stand Among Us                        | William Pennefather                                   | 683   |
| Jesus Walked This Lonesome Valley            | Spiritual                                             | 151   |
| Jesus! What a Friend for Sinners             | J. Wilbur Chapman                                     | 187   |
| Jesus, Your Blood and Righteousness          | Nikolaus L. von Zinzendorf, tr. John Wesley           | 177   |
| Joyful, Joyful, We Adore Thee                | Henry van Dyke                                        | 12    |
| Just as I Am, Thine Own to Be                | Marianne Hearn                                        | 324   |
| King of Glory, King of Peace                 | George Herbert                                        | 243   |
| Lead Me, Lord                                | Psalms 5:8 and 4:8                                    | 691   |
| Let All Mortal Flesh Keep Silence            | Liturgy of St. James, tr. Gerard Moultrie             | 662   |
| Let All the Earth Their Voices Raise         | Isaac Watts                                           | 89    |
| Let All the World in Every Corner Sing       | George Herbert                                        | 9     |
| Let Us With a Gladsome Mind                  | John Milton                                           | 112   |
| Light of Light, Enlighten Me                 | Benjamin Schmolck, tr. Catherine Winkworth            | 389   |
| Like a River Glorious                        | Frances R. Havergal                                   | 74    |
| Lo, How a Rose E'er Blooming                 | German carol, tr. Theodore Baker                      | 131   |
| Lo, What a Glorious Sight Appears            | Isaac Watts                                           | 446   |
| Lord, Enthroned in Heavenly Splendor         | George H. Bourne                                      | 408   |
| Lord, I Have Made Thy Word My Choice         | Isaac Watts                                           | 273   |
| Lord, I Want to Be a Christian               | Spiritual                                             | 319   |
| Lord Jesus, Think on Me                      | Synesius of Cyrene, tr. Allen W. Chatfield            | 504   |
| Lord of the Sabbath and Its Light            | Unknown                                               | 393   |
| Love Consecrates the Humblest Act            | Silas B. McManus                                      | 406   |
| Loving Shepherd of Thy Sheep                 | Jane E. Leeson                                        | 549   |
| Marvelous Grace of Our Loving Lord           | Julia H. Johnston                                     | 109   |
| May the Grace of Christ Our Savior           | John Newton                                           | 659   |
| Mine Eyes Have Seen the Glory                | Julia Ward Howe                                       | 647   |
| My Faith Has Found a Resting Place           | Eliza E. Hewitt                                       | 523   |
| My Shepherd Will Supply My Need              | Isaac Watts                                           | 104   |
| My Song Is Love Unknown                      | Samuel Crossman                                       | 188   |
| Nature With Open Volume Stands               | Isaac Watts                                           | 94    |
| Near to the Heart of God                     | Cleland B. McAfee                                     | 495   |
| Nothing Between                              | Charles A. Tindley                                    | 322   |
| Now All the Woods Are Sleeping               | Paul Gerhardt, tr. Catherine Winkworth                | 57    |
| Now That the Daylight Fills the Sky          | Latin, tr. John M. Neale                              | 42    |
| O Come, Let Us Sing to the Lord              | Scottish Psalter                                      | 63    |
| O Gladsome Light                             | Greek, tr. Robert Bridges                             | 54    |
| O God, Unseen, Yet Ever Near                 | Edward Osler                                          | 405   |
| O God, Whose Will Is Life and Good           | Hardwicke D. Rawnsley                                 | 644   |
| O Gracious Father of Mankind                 | Henry H. Tweedy                                       | 497   |
| O How I Love Jesus                           | Frederick Whitfield                                   | 248   |
| O Listen to Our Wondrous Story               | James M. Gray                                         | 180   |
| O Love of God Most Full                      | Oscar Clute                                           | 77    |
| O Praise Ye the Lord                         | Henry W. Baker                                        | 20    |
| O Sing a New Song to the Lord                | Scottish Psalter                                      | 19    |
| O Sing a Song of Bethlehem                   | Louis F. Benson                                       | 144   |
| O Splendor of God's Glory Bright             | Ambrose of Milan, tr. Robert Bridges                  | 41    |
| O That Will Be Glory                         | Charles H. Gabriel                                    | 435   |
| O, When Shall I See Jesus                    | John Leland                                           | 448   |
| Of the Father's Love Begotten                | Prudentius, tr. John M. Neale and Henry W. Baker      | 116   |
| On Jordan's Banks the Baptist's Cry          | Charles Coffin, tr. John Chandler                     | 333   |
| Open My Eyes, That I May See                 | Clara H. Scott                                        | 326   |
| Open Now Thy Gates of Beauty                 | Benjamin Schmolck, tr. Catherine Winkworth            | 45    |
| Praise the Lord! You Heavens Adore Him       | Foundling Hospital Collection, 1796, and Edward Osler | 26    |
| Rejoice, Rejoice, Believers                  | Laurentius Laurenti, tr. Sarah B. Findlater           | 599   |
| Rejoice, the Lord Is King                    | Charles Wesley                                        | 221   |
| Rise Up, Shepherd, and Follow                | Spiritual                                             | 138   |
| Savior, Teach Me Day by Day                  | Jane E. Leeson                                        | 193   |
| Sing Praise to God Who Reigns Above          | Johann J. Schütz, tr. Frances E. Cox                  | 29    |
| Sing to the Great Jehovah's Praise           | Charles Wesley                                        | 105   |
| Son of God, Eternal Savior                   | Somerset C. Lowry                                     | 637   |
| Songs of Thankfulness and Praise             | Christopher Wordsworth                                | 145   |
| Star of Our Hope                             | N. Billings                                           | 174   |
| The Advent of Our God                        | Charles Coffin, tr. John Chandler                     | 117   |
| The Head That Once Was Crowned With Thorns   | Thomas Kelly                                          | 199   |
| The Lord Is Coming                           | Unknown                                               | 200   |
| The Lord Is in His Holy Temple               | Habakkuk 2:20                                         | 692   |
| The Strife Is O'er                           | Latin, tr. Francis Pott                               | 172   |
| The Unveiled Christ                          | N. B. Herrell                                         | 178   |
| The Wise May Bring Their Learning            | Unknown                                               | 638   |
| There Is a Balm in Gilead                    | Spiritual                                             | 475   |
| Thine Is the Glory                           | Edmond Budry, tr. R. Birch Hoyle                      | 171   |
| This Is the Day the Lord Hath Made           | Isaac Watts                                           | 681   |
| Throned Upon the Awful Tree                  | John Ellerton                                         | 161   |
| Thy Broken Body, Gracious Lord               | Unknown                                               | 410   |
| Thy Hand, O God, Has Guided                  | Edward H. Plumptre                                    | 351   |
| Thy Word Is a Lantern                        | Psalm 119:105                                         | 676   |
| 'Tis Almost Time for the Lord to Come        | Unknown                                               | 212   |
| Together Let Us Sweetly Live                 | Unknown                                               | 451   |
| Unto the Hills Around                        | John Campbell, Marquis of Lorne                       | 102   |
| Wake, Awake, for Night Is Flying             | Philipp Nicolai, tr. Catherine Winkworth              | 210   |
| We Are Climbing Jacob's Ladder               | Spiritual                                             | 627   |
| We Have Heard From the Bright, the Holy Land | William H. Hyde                                       | 453   |
| We Plow the Fields, and Scatter              | Matthias Claudius, tr. Jane M. Campbell               | 561   |
| Were You There?                              | Spiritual                                             | 158   |
| What Child Is This                           | William C. Dix                                        | 141   |
| What Heavenly Music Steals Over the Sea      | Unknown                                               | 452   |
| What Wondrous Love Is This                   | American folk hymn                                    | 162   |
| When We All Get to Heaven                    | Eliza E. Hewitt                                       | 633   |
| Who Is He in Yonder Stall?                   | Benjamin R. Hanby                                     | 150   |
| With Songs and Honors Sounding Loud          | Isaac Watts                                           | 35    |
| You Will See Your Lord A-Coming              | Unknown                                               | 438   |

## Numbers of the Seventh-day Adventist Hymnal

Churches ask for a hymn by its number. `packages/content/src/numbers/sda-hymnal.json` says which hymn in the app has which number in the hymnal of 1985, for 513 hymns with free words.

- **Only numbers:** no words, titles, tunes, headings or readings come from this file. It names the hymns in the other books here. The words may differ a little from the hymnal of 1985, which changed some old hymns.
- **How we know:** we compared the first lines by computer, and looked at every pair whose first lines were not the same.
- **Rights:** we list numbers as facts. The project owner decided this on 25 December 2026. The publisher has not been asked yet, and may see it another way. Then we take the file out.
- **A missing number:** the app says so. It never shows a hymn from another book as if it were the right one.

## Not included

The current Seventh-day Adventist Hymnal (1985) contains protected songs, so the book does not come with the app. A church can add the songs it may use.

## Found a mistake?

Open an issue with the hymnal, the number and a photo of the printed line.
