export const en = {
  appName: "Beyond Worship",
  projectorTitle: "Beyond Worship: Projector",
  suiteName: "Beyond the Heavens",

  textToShow: "Text to show",
  textHint: "Leave a blank line to start a new slide.",
  slides: "Slides",
  slide: (number: number) => `Slide ${number}`,
  preview: "Preview",
  live: "Live",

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
  couldNotChoose: "That screen could not be used. Choose another one.",
  couldNotShow: "That text is too long to show. Split it into smaller parts and try again.",

  storageDamaged:
    "Your saved data file is damaged. We left it as it is. You can still project, but changes will not be saved.",
  storageNewer:
    "Your saved data comes from a newer version of this app. Update the app to use it. You can still project, but changes will not be saved.",
  storageUnavailable:
    "Your saved data could not be opened. You can still project, but changes will not be saved.",

  quitWhileLive: "The projector is on. Quit and turn it off?",
  keepProjecting: "Keep Projecting",
  quit: "Quit",
};
