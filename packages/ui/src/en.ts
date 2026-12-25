const sections: Record<string, string> = {
  v: "Verse",
  c: "Chorus",
  p: "Pre-Chorus",
  b: "Bridge",
  i: "Intro",
  e: "Ending",
  o: "Other",
};

export const en = {
  appName: "Beyond Worship",
  projectorTitle: "Beyond Worship: Projector",
  suiteName: "Beyond the Heavens",

  search: "Search songs",
  searchHint: "Title, words or number",
  songs: "Songs",
  quickText: "Quick text",
  noSongs: "No song has those words. Try fewer words, or add the song.",
  newSong: "New song",
  editSong: "Edit song",
  songTitle: "Title",
  songWords: "Words",
  songWordsHint: "Leave a blank line between verses. Write Chorus above the chorus.",
  songAuthor: "Author",
  songCopyright: "Copyright",
  songCcli: "CCLI song number",
  songHymnal: "Hymnal",
  songNumber: "Number",
  songOrder: "Play order",
  songOrderUnknown: (names: string) => `This song has no ${names}.`,
  songDetails: "More details",
  save: "Save",
  cancel: "Cancel",
  discard: "Discard changes",
  deleteSong: "Delete song",
  songDeleted: (title: string) => `“${title}” was deleted.`,
  undo: "Undo",
  close: "Close",
  couldNotSaveSong: "The song was not saved. Your words are still here. Try again.",
  couldNotOpenSong: "That did not work. Try again.",
  section: (name: string) => `${sections[name[0]!] ?? name} ${name.slice(1)}`.trim(),

  settings: "Settings",
  church: "Church",
  churchHint: "Songs from your hymnal come first.",
  theme: "Look of the slides",
  themeNames: {
    sapphire: "Sapphire",
    black: "Plain black",
    forest: "Forest",
    wine: "Wine",
    light: "Light",
  },
  font: "Letters",
  fontOfTheme: "Same as the look",
  fontNames: { clear: "Clear", serif: "Classic", wide: "Wide" },
  lines: "Most lines on a slide",
  settingsHint: "What is live now does not change until you go live again.",
  songFiles: "Song files",
  songFilesHint: "Uses OpenLyrics, which other worship apps can read too.",
  imported: (added: number, skipped: number, failed: string[]) =>
    [
      `${added} ${added === 1 ? "song" : "songs"} added.`,
      skipped > 0 && `${skipped} already here.`,
      failed.length > 0 &&
        `Could not read ${failed.slice(0, 3).join(", ")}${failed.length > 3 ? ` and ${failed.length - 3} more` : ""}.`,
    ]
      .filter(Boolean)
      .join(" "),
  exported: (count: number) => `${count} ${count === 1 ? "song" : "songs"} exported.`,
  couldNotImport: "The songs could not be imported. Try again.",
  couldNotExport: "The songs could not be exported. Choose another folder.",

  textToShow: "Text to show",
  textHint: "Leave a blank line to start a new slide.",
  slides: "Slides",
  slide: (number: number, isLive: boolean) => `Slide ${number}${isLive ? ", live" : ""}`,
  preview: "Preview",
  previewHint: "Only you see this",
  previewEmpty: "Choose a song or type some words. You see them here first.",
  live: "Live",
  liveEmpty: "Nothing is showing yet.",
  churchSees: "The church sees this",
  windowSees: "Showing in a window",
  projectorIsOff: "Projector is off",
  projectorIsMissing: "Projector is not connected",
  projectorIsBlocked: "Projector is waiting",
  screenIsBlack: "Screen is black",
  screenIsLogo: "Showing the logo",
  textIsHidden: "Words are hidden",
  daylightLook: "Daylight look",
  serviceLook: "Service look",

  goLive: "Go Live",
  previous: "Previous",
  next: "Next",
  black: "Black",
  clear: "Clear",
  logo: "Logo",

  projector: "Projector",
  projectorOff: "Off",
  projectorWindow: "Window on this screen",
  projectorDisplay: (label: string, width: number, height: number) =>
    `${label || "Screen"} (${width} × ${height})`,
  operatorIsHere: "this window is here",
  notConnected: "not connected",
  projectorDisconnected:
    "The projector is not connected. Check its cable and power. Your slide returns by itself.",
  projectorBlocked:
    "This window is on the projector screen. Move it to your own screen and your slide returns by itself.",
  couldNotChoose: "That screen could not be used. Choose another one.",
  couldNotShow: "That text is too long to show. Split it into smaller parts and try again.",

  importSongs: "Import songs",
  importButton: "Import",
  exportSongs: "Export all songs",
  exportButton: "Export Here",

  storageDamaged:
    "Your saved data file is damaged. We left it as it is. You can still project, but changes will not be saved.",
  storageNewer:
    "Your saved data comes from a newer version of this app. Update the app to use it. You can still project, but changes will not be saved.",
  storageUnavailable:
    "Your saved data could not be opened. You can still project, but changes will not be saved.",

  storageNotSaving:
    "Your changes are not being saved. Your disk may be full. You can still project.",

  quitWhileLive: "The projector is on. Quit and turn it off?",
  keepProjecting: "Keep Projecting",
  quit: "Quit",
};
