# Pictures, videos and sounds in lessons

Teachers add media from files on their computer. The app copies each file into its own folder, so a lesson still works when the first file is moved or deleted, and without the internet. There are no web addresses, no players of other sites and no downloads.

## Limits

| Kind    | Files                      | Largest | Why                                                                                                        |
| ------- | -------------------------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| Picture | JPEG, PNG, WebP, BMP, AVIF | 50 MB   | More than any phone makes. The app keeps a copy of at most 3840 x 2160, which is enough for a 4K projector |
| GIF     | GIF                        | 50 MB   | It is kept as it is, because a smaller copy would stand still. Larger ones make an older laptop slow       |
| Video   | MP4, M4V, WebM             | 300 MB  | About ten minutes in good quality. A longer film loses the class, and the copy would fill a small disk     |
| Sound   | MP3, M4A, WAV, OGG         | 50 MB   | About five minutes of WAV, or most of an hour of MP3                                                       |

The numbers are in `mediaLimits` in `packages/protocol/src/index.ts`.

## What happens to a file

- The page checks the kind and the size, and opens the file once. A file that is too large, of another kind or damaged gets a message that says what to do.
- The main process checks the size and the first bytes again. It gives the file a name made from its content, so the name that a teacher sees never becomes a path.
- The copy of a picture leaves out hidden facts such as where a photo was taken. Videos, GIFs and sounds are kept as they are, with such facts in them.
- Some videos, such as HEVC from a new phone, cannot be played on every computer. The app refuses them when it cannot play them itself.

## Playing

- Nothing makes a sound until the teacher presses Play. Only the class's screen is heard; the pictures of it in the teacher's window are silent.
- Another page, Black, Clear, Logo, or leaving the lesson stops it.

## Not done yet

- Files stay in the folder when a lesson is deleted, so that Undo always works. Nothing cleans them up later.
- There is no trimming, and no recording in the app.
