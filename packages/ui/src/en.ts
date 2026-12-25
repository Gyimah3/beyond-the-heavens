export const en = {
  appName: "Beyond Worship",
  projectorTitle: "Beyond Worship: Projector",
  suiteName: "Beyond the Heavens",

  textToShow: "Text to show",
  textHint: "Leave a blank line to start a new slide.",
  slides: "Slides",
  slide: (number: number, isLive: boolean) => `Slide ${number}${isLive ? ", live" : ""}`,
  preview: "Preview",
  previewHint: "Only you see this",
  previewEmpty: "Type some words. They appear here before anyone else sees them.",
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
