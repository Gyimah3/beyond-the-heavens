# Slide editor

Date: 2026-12-25. Status: asked for by the project owner, built without a separate approval. Part of Worship.

## Intent

- Decided by the owner: someone who knows PowerPoint feels at home at once. We learn from other projects, but write our own code and draw our own icons.
- Decided by the owner: church templates come with the app, and PowerPoint files open directly.
- A volunteer who never used PowerPoint must still make a good slide in a minute: choose a template, click, type.

This replaces decision 19 (four fixed layouts).

## Data

A slide is measured in points, as in PowerPoint: 960 × 540 for a wide screen. Font sizes therefore mean the same in both.

```
Presentation  id, title, theme?, size?, design?, slides
Slide         id, layout, objects, notes, hidden?, background?, transition?, builds?
Object        id, frame?, rotation?, group?, hidden?, slot?, prompt? and one of
              box      a shape with or without words; a text box is one without a fill
              picture  a picture or a silent video
              line     with arrow heads
              table    cells with words
Words         paragraphs (level, list, alignment, spacing) of runs (font, size, bold, colour…)
Design        colours, two fonts, a background, drawings behind each layout
```

- An object with a `slot` is a placeholder. What it does not say itself comes from the layout, then from the design. That is why a change of theme or layout reaches every slide.
- A colour is a hex value or the name of a theme colour, such as `accent1`.
- Every look of the church is also a design, so old choices keep working.
- Groups are a shared name on objects, one level deep.

`packages/core/src/slides` holds all rules as plain functions: words, geometry, snapping, edits, undo, themes, steps, and reading and writing PowerPoint files.

## One drawing

`drawPage` turns a slide and a design into a **page**: every position, colour and size is final. Notes, prompts of empty placeholders and hidden objects are not in a page, so they cannot reach the output. The editor, thumbnails, gallery, presenter view and output all show pages with the same component, `PageView`, laid out at 960 × 540 and scaled. Lines therefore break at the same place everywhere.

The live state keeps a copy of the pages. It also counts the build step that is shown.

## Editor

One screen of its own inside Worship: title bar, tabs with tools, slides on the left, canvas, notes, and a status bar with zoom. All changes go through one history, so undo covers everything. Every change is saved.

The words on the canvas are typed into the drawn text itself. We change the data and draw again; the browser never edits the page by itself, except while an accent is being composed.

With nothing selected, the tools for letters work on all words of the slide, and the background, layout and design are on the first tab. "Back" is always at the top left. Slides that nobody used are not kept.

## Templates

The church profiles in `packages/content/src/profiles` hold the templates as data: a design and slides whose examples are prompts, so they cannot reach the church by mistake. A denomination says which come first and adds its own. The gallery draws the real slides.

## PowerPoint files

They are read in the page, which is a sandbox without access to files, by our own code: a small ZIP reader with limits, a small XML reader that refuses DTDs, and a reader for shapes, words, pictures, backgrounds, notes, tables, masters and layouts. The result is checked by the same schema as any other presentation. What could not be read is listed for the user.

Saving goes the other way. The finished page is written with every position, color and size, next to a theme, a master and all layouts, so that the file can also be edited further. Our fonts become Arial, Georgia and Verdana, because Office may not have ours. Backgrounds that move or are dimmed, and videos, become still pictures. The main process asks where the file goes; the page never names a path.

## First version

Everything above, church templates in several designs, transitions, builds (appear, fade), a presenter view with notes and the next slide, `.pptx` in and out.

## Not in this version

Charts, SmartArt editing, comments, working together, spelling, sound, videos with sound, animations other than appear and fade, motion paths, equations, editing of masters, printing, `.ppt` and `.odp` files.

## Old presentations

A database migration turns the four old layouts into placeholders at the same places, with the old way of fitting words. Words that an old layout did not show become hidden objects. The database is copied before.
