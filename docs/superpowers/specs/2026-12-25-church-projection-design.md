# Beyond the Heavens: foundation and projection module (Beyond Worship)

Date: 2026-12-25. Status: approved 2026-12-25. Suite: Beyond the Heavens. First app: Beyond Worship. Site: beyondtheheavens.org.

"Decided" marks what the project owner said. Everything else is a proposal by Claude that the owner can change.

## Intent

- Decided: an open source alternative to EasyWorship that churches can use, Adventist churches first, then others.
- Decided: it grows into a suite: children's ministry (games, teaching help, quiz management), church management, and preparing and presenting slides.
- Decided: a complete EasyWorship-style app comes first. The intelligent version comes after.
- Decided: use the Neutral project as a reference for desktop, Mac and Android. The foundation must leave room for later modules.
- Decided (added 2026-12-25): the app works for every church. On first start the user picks **General** or a denomination. Seventh-day Adventist is the first denomination.
- Not known: how the owner's church runs projection today. Assumptions about the service below need checking with a real operator.

## Goals for version 1

One volunteer runs a full service from this app, offline, without opening another program. It suits any church, with an Adventist Sabbath service as the first one tested in full.

## Non-goals for version 1

AI features, children's module, church management, cloud accounts or sync, EasyWorship import, PowerPoint import, live streaming output, an iPhone app.

## Anti-goals

- The projector shows something the operator did not send: a desktop, a dialog, an error or a notification.
- The service stops because the internet, a phone or an AI feature failed.
- Copyrighted lyrics or Bible text ship without permission.
- Code, artwork or media copied from EasyWorship.
- Empty placeholder modules shipped to look like a suite.

## Approaches

| | Trade-off |
|---|---|
| **A. New app (chosen)** | We own the base the suite needs, but must earn reliability ourselves |
| B. Fork FreeShow | Most projection features exist, but a large codebase to learn, harder updates over time, GPL-3.0 only |
| C. Add-on for FreeShow | Fastest help to churches, but not our own suite |

The owner chose A by asking for a foundation modelled on Neutral.

## What we take from Neutral

Reference: https://github.com/Zof-AI/neutral (Apache-2.0), read at commit 6608c6b.

| Neutral does | We do |
|---|---|
| pnpm workspace with `apps/*` and `packages/*` | Same |
| Electron with electron-builder: Mac dmg and zip for both CPUs, Windows NSIS, Linux AppImage and deb | Same |
| Separate dev and release app identities, hardened Electron fuses | Same |
| Preload bridge treated as optional, versioned capabilities | Same, so phone and desktop versions can differ |
| Signed release workflow that refuses to publish unsigned builds | Same, once signing accounts exist |
| Android: thin Kotlin WebView shell, messages limited to one allowed origin | Same shape |
| **UI is loaded from a server** | **Not taken.** UI, database and content ship inside the desktop app |

If Neutral code is copied, keep its license and NOTICE text and mark changed files.

## Architecture

```
            DESKTOP APP (Windows, Mac, Linux)
 ┌────────────────────────────────────────────────┐
 │ Main process: owns live state, database, files │
 │   presentation core ── SQLite ── media folder  │
 └──┬──────────────┬───────────────┬──────────────┘
    │ IPC          │ IPC           │ local network, off by default
 Operator       Output windows   Phone remote / stage view
 window         (projector)      (browser first, Android app after)
```

```
apps/desktop         Electron main process, preload, packaging
apps/operator        React operator screen
apps/output          React page for projector and stage screens
apps/remote          React phone page
apps/android         Kotlin shell around apps/remote (milestone 6)
packages/core        Presentation state and commands. Plain TypeScript, no Electron or React
packages/content     Songs, Bible, media, services: types, storage, search
packages/protocol    Validated messages between desktop, windows and phones
packages/ui          Shared components
```

### Rules that hold the suite together

1. **One owner of live state.** Main process holds it. Operator, phone and future AI only send commands (`goLive`, `next`, `previous`, `black`, `clear`, `logo`). Screens only draw the state they receive.
2. **Slides are the common currency.** Every item in a service has a `kind` and a function that turns it into slides. Songs, scripture, media and custom slides are the first kinds.
3. **Modules own their tables** and register item kinds, a panel and database migrations through one typed list in the code. No plugin loading from outside.
4. **Records use UUIDs, `updated_at` and `deleted_at`**, so sync can be added without rewriting data.

### How later work fits

What the later parts contain, and their order, is in [the suite plan](../../suite.md).

| Later | Uses | Needs then |
|---|---|---|
| Quizzes and games | New item kinds, phone connection for answers | Scores and teams tables, child-safe rules |
| Slide maker | Existing slides and output | Rich editor, PPTX import and export |
| Church management | Desktop shell, UI, storage pattern | **Separate encrypted database**, logins, roles, audit log, backups |
| Speech and AI | Sends suggestions; operator approves before going live | Provider choice, consent, offline option |
| EasyWorship import | Song storage | A sample database from a consenting church |
| Other denominations | Church profiles, which are data files | A new profile made with that church, no code fork |

Version 1 builds only rules 1 to 4. Nothing else in this table is built early.

## Features

### Operator screen

```
┌ SERVICE ─────────┬ PREVIEW ───────┬ LIVE ──────────┐
│ 1 Welcome        │ Hymn, verse 2  │ Hymn, verse 1  │
│ 2 Opening hymn ◄ │                │   (projector)  │
│ 3 Scripture      ├────────────────┴────────────────┤
│ 4 Sermon slides  │  GO LIVE   BLACK   CLEAR   LOGO │
├──────────────────┴─────────────────────────────────┤
│ Search everything: ______________________________  │
│ All │ Songs │ Bible │ Media │ Slides               │
└────────────────────────────────────────────────────┘
```

- Selecting an item changes Preview only. Go Live or Enter sends it.
- Right, Down, Space or Page Down: next. Left, Up or Page Up: previous. B: black. C: clear text, keep background. L: logo. Shortcuts are ignored while typing. Presentation clickers send Page Up and Page Down.
- **One search box for everything** (added 2026-12-25). The operator never picks a section first. The tabs only narrow the results.

  | Typed | First result |
  |---|---|
  | `john 3 16` | The verse, ready to preview |
  | `295` | Hymn 295 in the church's first hymnal, then other hymnals |
  | `amazing gr` | Songs by title, then by lyrics |
  | `for god so loved` | Verses and songs holding those words |

- Search works offline, shows results while typing, ignores accents, and forgives small spelling mistakes.
- `/` or Ctrl+F (Cmd+F) jumps to search. Up and Down move through results, Enter previews, Enter again goes live. Escape returns the keys to the live slides.
- Switching tabs, searching or browsing never changes the projector, and never loses the operator's place in the service.
- Recent items stay one click away, and any result can be added to the service order.
- Every later module that shows something on screen joins the same search and the same Preview and Go Live steps.
- Editing an item that is live does not change the projector until it is sent again.

### Church profile

On first start the app asks one question, and it can be changed later in Settings:

```
        Which describes your church best?

   ( General )      ( Seventh-day Adventist )

   This sets your starting service order and hymnals.
   You can use everything either way, and change it later.
```

A profile is a data file, not code. It holds:

| | General | Seventh-day Adventist |
|---|---|---|
| Service templates | Worship service, blank service | Sabbath School, Divine Service, blank service |
| Hymnals shown first | None | Adventist hymnals, by number, as far as rights allow |
| Words used | Service | Sabbath service |
| Bible | KJV | KJV |

Rules:

- A profile sets starting choices only. It never hides or locks a feature. A General church can add an Adventist hymnal, and the reverse.
- Changing profile never deletes or changes songs, services or settings the church already has.
- Skipping the question means General.
- Code never asks which denomination it is. It reads what the profile provides. A test loads every profile and checks it is complete.
- A new denomination is a new profile file, prepared and checked with people from that church. We do not guess at another church's worship.
- Denomination names are used only to describe. No official logos, and no claim of approval, without written permission.

The profile format arrives with songs (milestone 2). The question appears with service orders (milestone 3), when the choice first makes a visible difference.

### Songs
Title, author, copyright line, optional CCLI number, language, sections (verse, chorus, bridge) and play order. Entries can belong to several hymnals, each with its own number. Search covers number, title and lyrics, ignoring accents. Paste lyrics and blank lines become sections. Long sections split into slides by a lines-per-slide setting. Import and export OpenLyrics files.

### Bible
Seven Bibles are included: [their sources](../../bible-sources.md). References such as `john 3 16`, `jn 3:16-18` and `1 cor 13` resolve as typed. Verses split to fit the screen, with reference and translation shown. A whole chapter opens, so the reader can go on. Other translations come later, only where licensing allows.

### Media and slides
Images (PNG, JPEG, WebP) and video (MP4 with H.264, WebM). Files are copied into the app's library so moving the original breaks nothing. Slides have four layouts: title, words or points, picture, and a picture beside words. They are saved while they are typed, found in the same search, and use the same looks. Many pictures at once become one slide each, also those that PowerPoint exports. Themes set font, size, colour, position and background.

### Service order
Create, reorder, copy and save. Every change is saved at once, and the open service is there again after a power cut. New services start from the templates of the church profile. A part may be empty, such as a prayer: then the screen stays as it is. Opening a part only fills the Preview. Export to one file with its songs, slides and media, and open it on another computer.

### Screens
- Operator picks which display is the projector; choice is remembered. Stage view with current and next slide is optional on another display.
- If the projector disconnects, its window hides and never jumps over the operator screen. On reconnect it returns with the current slide.
- With one display, output opens in a normal window.
- Computer sleep is blocked while an output is on.

### Phone remote
Off by default. Turning it on shows a QR code holding a one-time pairing secret. Operator approves each phone and can remove it. Roles: control, or view only. The server accepts only paired devices, listens only while turned on, and exposes no files or database. Traffic is plain HTTP on the church network in version 1, so the screen advises against public Wi-Fi. Losing a phone never affects the projector.

## Failure handling

- Output windows run apart from the operator window. If the operator window crashes, it reloads and the projector keeps its slide.
- Live position is saved on every change. After a full crash, the app offers "Resume service" as the first button.
- Missing or broken media shows the theme background on the projector and an error on the operator screen only.
- The database is backed up before each migration and daily, keeping the last 7.
- Updates never install or prompt while an output is on.

## Content rules

- Each bundled hymn needs a recorded source and reason it is free to share: words, translation, and tune or arrangement if included. No record, no bundling.
- The SDA Hymnal is not bundled as a whole. Its number index may be added after checking rights. Churches can type in songs they have the right to use.
- Advent Hymnals (https://github.com/adventHymnals) is a possible source and partner. Most of its repositories state no license, so ask before using its data.
- KJV is public domain in most countries, but printing rights in the United Kingdom are held by the Crown. Record the source of the text used.

## Technical calls

- TypeScript in strict mode, React, Vite, Electron, electron-builder, pnpm, Vitest, Playwright.
- SQLite with FTS5 for search. Try Electron's built-in `node:sqlite` first, since it needs no native build; use `better-sqlite3` if FTS5 or stability falls short. Settle this in milestone 1.
- License: Apache-2.0, matching Neutral. Consequence: FreeShow, Quelea and other GPL code cannot be copied in.
- Windows 10 and 11 are the main target; Mac is second; Linux is built and lightly tested.
- Interface text goes through a translation file from day one. English ships first.
- No tracking or analytics.

## Milestones

Each ends in something that runs.

1. **Skeleton:** app opens, sends typed text to a second display, black and clear work, database works, installers build for Windows and Mac.
2. **Songs:** church profile format, library, editor, search, themes, live control.
3. **Bible and service order:** first-start church question, KJV, references, saved services, resume after a crash.
4. **Media and slides:** images, video, simple slides, service export.
5. **Phone remote and stage view** in a phone browser.
6. **Android app:** Kotlin shell with QR pairing. Release builds must allow plain HTTP to the paired desktop only.
7. **Church trial:** one real church runs a rehearsal, then a Sabbath service.

Version 1 is milestones 1 to 5 and 7. The Android app can ship before or after the trial.

## Testing

- `packages/core`: unit tests for every command, including black, clear and editing while live.
- `packages/content`: reference parsing, slide splitting, search, migrations from every released version.
- Playwright drives the real desktop app: build a service, run it start to finish, kill the operator window, restart after a crash.
- Checked by hand on Windows with a real projector: unplug and replug, sleep, different resolutions, clicker.

## Success

- A volunteer new to the app runs a prepared service after 15 minutes of practice.
- Next slide appears within 100 ms on an 8 GB Windows laptop with an integrated graphics chip.
- A full service runs with the network turned off.

## Left to the builder

Visual styling, exact table layout, component structure, file naming, and choice of small libraries.
