import { channels } from "@bth/protocol/channels";
import type { OperatorBridge } from "@bth/protocol";
import { contextBridge, ipcRenderer, webUtils } from "electron";
import { listen } from "./bridge";

const bridge: OperatorBridge = {
  version: 1,
  send: (command) => ipcRenderer.invoke(channels.command, command),
  getState: () => ipcRenderer.invoke(channels.getState),
  onState: (listener) => listen(channels.state, listener),
  getProjector: () => ipcRenderer.invoke(channels.getProjector),
  onProjector: (listener) => listen(channels.projector, listener),
  chooseProjector: (choice) => ipcRenderer.invoke(channels.chooseProjector, choice),
  openDisplaySettings: () => ipcRenderer.invoke(channels.openDisplaySettings),
  getScreens: () => ipcRenderer.invoke(channels.getScreens),
  onScreens: (listener) => listen(channels.screens, listener),
  setScreens: (screens) => ipcRenderer.invoke(channels.setScreens, screens),
  refreshScreen: (id) => ipcRenderer.invoke(channels.refreshScreen, id),
  showMessage: (message) => ipcRenderer.invoke(channels.showMessage, message),
  showNames: () => ipcRenderer.invoke(channels.showNames),
  getDraft: () => ipcRenderer.invoke(channels.getDraft),
  saveDraft: (text) => ipcRenderer.invoke(channels.saveDraft, text),
  searchSongs: (query) => ipcRenderer.invoke(channels.searchSongs, query),
  getRecentSongs: () => ipcRenderer.invoke(channels.getRecentSongs),
  getSong: (id) => ipcRenderer.invoke(channels.getSong, id),
  saveSong: (song) => ipcRenderer.invoke(channels.saveSong, song),
  deleteSong: (id) => ipcRenderer.invoke(channels.deleteSong, id),
  restoreSong: (id) => ipcRenderer.invoke(channels.restoreSong, id),
  importSongs: () => ipcRenderer.invoke(channels.importSongs),
  exportSongs: () => ipcRenderer.invoke(channels.exportSongs),
  getChildrenShelf: () => ipcRenderer.invoke(channels.getChildrenShelf),
  getJourneys: () => ipcRenderer.invoke(channels.getJourneys),
  saveJourneys: (journeys) => ipcRenderer.invoke(channels.saveJourneys, journeys),
  getOwnLessons: () => ipcRenderer.invoke(channels.getOwnLessons),
  saveOwnLesson: (lesson) => ipcRenderer.invoke(channels.saveOwnLesson, lesson),
  deleteOwnLesson: (id) => ipcRenderer.invoke(channels.deleteOwnLesson, id),
  restoreOwnLesson: (id) => ipcRenderer.invoke(channels.restoreOwnLesson, id),
  addSound: (file) =>
    ipcRenderer.invoke(channels.addSound, { path: webUtils.getPathForFile(file) }),
  getProfiles: () => ipcRenderer.invoke(channels.getProfiles),
  getSongSettings: () => ipcRenderer.invoke(channels.getSongSettings),
  saveSongSettings: (settings) => ipcRenderer.invoke(channels.saveSongSettings, settings),
  getBibles: () => ipcRenderer.invoke(channels.getBibles),
  searchBible: (bible, query) => ipcRenderer.invoke(channels.searchBible, { bible, query }),
  getChapter: (bible, book, chapter) =>
    ipcRenderer.invoke(channels.getChapter, { bible, book, chapter }),
  searchPresentations: (query) => ipcRenderer.invoke(channels.searchPresentations, query),
  getPresentation: (id) => ipcRenderer.invoke(channels.getPresentation, id),
  savePresentation: (presentation) => ipcRenderer.invoke(channels.savePresentation, presentation),
  deletePresentation: (id) => ipcRenderer.invoke(channels.deletePresentation, id),
  restorePresentation: (id) => ipcRenderer.invoke(channels.restorePresentation, id),
  getServices: () => ipcRenderer.invoke(channels.getServices),
  getService: (id) => ipcRenderer.invoke(channels.getService, id),
  saveService: (service) => ipcRenderer.invoke(channels.saveService, service),
  deleteService: (id) => ipcRenderer.invoke(channels.deleteService, id),
  restoreService: (id) => ipcRenderer.invoke(channels.restoreService, id),
  getThemes: () => ipcRenderer.invoke(channels.getThemes),
  saveTheme: (theme) => ipcRenderer.invoke(channels.saveTheme, theme),
  removeTheme: (id) => ipcRenderer.invoke(channels.removeTheme, id),
  exportTheme: (theme) => ipcRenderer.invoke(channels.exportTheme, theme),
  importTheme: () => ipcRenderer.invoke(channels.importTheme),
  getPictures: () => ipcRenderer.invoke(channels.getPictures),
  addPicture: (about, source) => {
    const from =
      source instanceof Uint8Array ? { bytes: source } : { path: webUtils.getPathForFile(source) };
    return ipcRenderer.invoke(channels.addPicture, { ...about, ...from });
  },
  removePicture: (id) => ipcRenderer.invoke(channels.removePicture, id),
  readPicture: (id) => ipcRenderer.invoke(channels.readPicture, id),
  saveSlideFile: (file) => ipcRenderer.invoke(channels.saveSlideFile, file),
  wasInterrupted: () => ipcRenderer.invoke(channels.wasInterrupted),
  getStorageProblem: () => ipcRenderer.invoke(channels.getStorageProblem),
  onStorageProblem: (listener) => listen(channels.storageProblem, listener),
};

contextBridge.exposeInMainWorld("bth", bridge);
