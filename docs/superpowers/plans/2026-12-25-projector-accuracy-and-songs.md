# Projector accuracy without hardware, then songs

Studied: FreeShow, OpenLP and Quelea. All three are GPL, so we learn from their behaviour and bug reports and copy no code.

**First: merge pull request 2** into `main`. Windows and Linux pass on GitHub. GitHub had no free Mac machines today, so its Mac jobs never started; the same tests pass on your Mac.

## Part 1: projector fixes learned from them
1. **Wrong size on Windows with mixed screen scaling.** FreeShow sets the window size three times because once is not reliable. We will set it, check it, and correct it.
2. **Screens flickering on and off** crashed OpenLP. We will hide at once when a screen goes, but wait about a second before returning.
3. **Clickers that send 5 to 15 presses per click** (Logitech R400 on Mac, FreeShow). Ignore repeats that arrive faster than a person can press.
4. **Old verse flashing when going to black** (OpenLP). Add a test that it never happens.
5. **Laptop sleep and wake.** Recheck the screens on waking.
6. **Linux on Wayland** put the output on the wrong screen (FreeShow). Start in X11 mode.

## Part 2: test without owning the equipment
7. **Linux:** two virtual screens on GitHub, with one really removed and added back.
8. **Windows:** GitHub installs our real installer, opens the app, projects, then uninstalls it.
9. **Windows second screen:** try a virtual display driver on GitHub's machine. It may not work there; if not, I will say so.
10. **Random test:** hundreds of random plug, unplug, move and wake events. The output must never cover the operator.
11. **Still unproven after this:** real cables, real projectors and real clickers. A church rehearsal stays required before we go public or say "ready".

## Part 3: songs milestone
12. **Song library:** title, author, copyright, verses, chorus, play order, and numbers in several hymnals.
13. **Editor:** paste words, blank lines become verses, long verses split into slides.
14. **One search box:** number, title, then words. Ignores accents and small spelling mistakes. Tested that our built-in database can do this offline.
15. **Speed goal:** results within 100 ms with 10,000 songs.
16. **Profiles:** General and Seventh-day Adventist as data files. The first-start question comes with service orders, as agreed.
17. **Songs included:** a few hymns with a recorded public domain source each. Not the SDA Hymnal, which has copyrighted material.
18. **OpenLyrics import and export**, so churches can bring songs from other apps.
19. **Themes:** font, colours and background, starting with ours.

**Order:** merge, Parts 1 and 2 as one pull request, then Part 3 as another. Tests first, and I ask before each merge.
