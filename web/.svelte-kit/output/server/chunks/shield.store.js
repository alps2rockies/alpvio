import * as Oazapfts from "@oazapfts/runtime";
import * as QS from "@oazapfts/runtime/query";
import { w as writable, d as derived, g as get } from "./index.js";
import { mdiPlayBoxMultipleOutline, mdiMovieOpenOutline } from "@mdi/js";
import "clsx";
import "@sveltejs/kit/internal";
import "./exports.js";
import "./utils.js";
import "@sveltejs/kit/internal/server";
import "./root.js";
import { p as page } from "./index2.js";
const defaults = {
  headers: {},
  baseUrl: "/"
};
const oazapfts = Oazapfts.runtime(defaults);
function getAssets({ clientIdentifier } = {}, opts) {
  return oazapfts.fetchJson(`/api/Asset${QS.query(QS.explode({
    clientIdentifier
  }))}`, {
    ...opts
  });
}
function getAssetInfo(id, { clientIdentifier } = {}, opts) {
  return oazapfts.fetchJson(`/api/Asset/${encodeURIComponent(id)}/AssetInfo${QS.query(QS.explode({
    clientIdentifier
  }))}`, {
    ...opts
  });
}
function getAssetFaces(id, { clientIdentifier } = {}, opts) {
  return oazapfts.fetchJson(`/api/Asset/${encodeURIComponent(id)}/AssetFaces${QS.query(QS.explode({
    clientIdentifier
  }))}`, {
    ...opts
  });
}
function getAlbumInfo(id, { clientIdentifier } = {}, opts) {
  return oazapfts.fetchJson(`/api/Asset/${encodeURIComponent(id)}/AlbumInfo${QS.query(QS.explode({
    clientIdentifier
  }))}`, {
    ...opts
  });
}
function getAsset(id, { clientIdentifier, assetType } = {}, opts) {
  return oazapfts.fetchBlob(`/api/Asset/${encodeURIComponent(id)}/Asset${QS.query(QS.explode({
    clientIdentifier,
    assetType
  }))}`, {
    ...opts
  });
}
function getConfig({ clientIdentifier } = {}, opts) {
  return oazapfts.fetchJson(`/api/Config${QS.query(QS.explode({
    clientIdentifier
  }))}`, {
    ...opts
  });
}
const AssetTypeEnum = {
  Image: "image",
  Video: "video"
};
function persistStore(key, defaultValue) {
  const storedValue = localStorage?.getItem(key);
  const initialValue = storedValue ? JSON.parse(storedValue) : defaultValue;
  const store = writable(initialValue);
  store.subscribe((value) => {
    localStorage?.setItem(key, JSON.stringify(value));
  });
  return store;
}
function generateGUID() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c === "x" ? r : r & 3 | 8;
    return v.toString(16);
  });
}
const clientIdentifierStore = persistStore("clientIdentifier", generateGUID());
const authSecretStore = persistStore("authSecret", null);
const playTransitionStore = persistStore("playTransition", "fade");
const playDelayStore = persistStore("playDelay", "2");
const playKenBurnsStore = persistStore("playKenBurns", "off");
const viewedPhoto = writable(void 0);
const playingPhotos = writable(false);
const wallOpen = writable(false);
const wallSize = writable(0);
const galleryOpen = writable(false);
const videosOpen = writable(false);
const viewedVideo = writable(void 0);
const slideshowWaits = derived(
  [viewedPhoto, viewedVideo, galleryOpen, wallOpen],
  ([photo, video, gallery, wall]) => !!photo || !!video || gallery || wall
);
const videoControls = writable(false);
const galleryBars = writable(true);
const inFavorites = writable(false);
const searchOpen = writable("");
const chosenFound = writable(void 0);
const markChanged = writable(void 0);
const undoLineShown = writable(false);
const menuButtonShown = writable(false);
const videosLeaving = writable(/* @__PURE__ */ new Set());
const removedPhotos = writable(/* @__PURE__ */ new Set());
const galleryAtTop = writable(false);
const favoritesAgain = writable(false);
const pauseShown = writable(void 0);
const PAUSE_SHOWN_MS = 800;
let pauseTimer;
function showPause(symbol) {
  pauseShown.set(symbol);
  window.clearTimeout(pauseTimer);
  pauseTimer = window.setTimeout(() => pauseShown.set(void 0), PAUSE_SHOWN_MS);
}
const namesHeld = writable(false);
const colorsTried = writable({});
function createConfigStore(settings) {
  const { subscribe, set } = writable(settings);
  function ps(settings2) {
    set(settings2);
  }
  return { subscribe, ps };
}
const configStore = createConfigStore({});
const photoFolders = "M21.2 4.64A1.84 1.84 0 0 1 23.04 6.48V15.68A1.84 1.84 0 0 1 21.2 17.52H6.48A1.84 1.84 0 0 1 4.64 15.68V4.64A1.84 1.84 0 0 1 6.48 2.8H12L13.84 4.64H21.2M2.8 6.48V19.36H19.36V21.2H2.8A1.84 1.84 0 0 1 0.96 19.36V11.08H0.96V6.48H2.8M6.48 6.48V15.68H21.2V6.48H6.48ZM9.24 13.84L11.82 10.44L13.66 12.64L15.86 9.7L18.9 13.84Z";
const pictureWall = "M3.4 1.5h9a1.9 1.9 0 0 1 1.9 1.9v9.2a1.9 1.9 0 0 1-1.9 1.9h-9a1.9 1.9 0 0 1-1.9-1.9v-9.2a1.9 1.9 0 0 1 1.9-1.9zM3.3 3.3v9.4h9.2v-9.4zM4.2 11.8l2.5-3.3 1.8 2.1 2.1-2.9 2.6 4.1zM17.9 1.5h2.7a1.9 1.9 0 0 1 1.9 1.9v2.4a1.9 1.9 0 0 1-1.9 1.9h-2.7a1.9 1.9 0 0 1-1.9-1.9v-2.4a1.9 1.9 0 0 1 1.9-1.9zM17.8 3.3v2.6h2.9v-2.6zM17.9 9.4h2.7a1.9 1.9 0 0 1 1.9 1.9v9.3a1.9 1.9 0 0 1-1.9 1.9h-2.7a1.9 1.9 0 0 1-1.9-1.9v-9.3a1.9 1.9 0 0 1 1.9-1.9zM17.8 11.2v9.5h2.9v-9.5zM3.4 16.2h9a1.9 1.9 0 0 1 1.9 1.9v2.5a1.9 1.9 0 0 1-1.9 1.9h-9a1.9 1.9 0 0 1-1.9-1.9v-2.5a1.9 1.9 0 0 1 1.9-1.9zM3.3 18v2.7h9.2v-2.7z";
const galleryState = () => page.state;
const POP_MS = 500;
let steps = Promise.resolve();
const inTurn = (step) => steps = steps.then(step);
const pop = (entries) => entries < 1 ? void 0 : travel(-entries);
function travel(entries) {
  return new Promise((resolve) => {
    window.addEventListener("popstate", () => window.setTimeout(resolve), { once: true });
    window.setTimeout(resolve, POP_MS);
    history.go(entries);
  });
}
const settled = () => inTurn(() => {
});
const goBackTo = (entry) => inTurn(() => pop((galleryState().gallery ?? 0) - entry));
const allModes = [
  { mode: "wall", text: "Picture wall", icon: pictureWall },
  { mode: "slideshow", text: "Slideshow", icon: mdiPlayBoxMultipleOutline },
  { mode: "gallery", text: "Folders", icon: photoFolders },
  { mode: "videos", text: "Videos", icon: mdiMovieOpenOutline }
];
const currentMode = derived(
  [galleryOpen, videosOpen, wallOpen],
  ([gallery, videos, wall]) => gallery ? videos ? "videos" : "gallery" : wall ? "wall" : "slideshow"
);
const modes = derived(
  [configStore, currentMode],
  ([config, current]) => allModes.filter(({ mode }) => mode !== "videos" || config.hasVideos || current === "videos")
);
let wanted;
async function openMode(mode) {
  wanted = mode;
  if (mode === get(currentMode)) return;
  if (mode === "wall" || mode === "slideshow") {
    wallOpen.set(mode === "wall");
    galleryOpen.set(false);
    return;
  }
  await (get(galleryOpen) ? goBackTo(1) : settled());
  if (wanted !== mode) return;
  wallOpen.set(false);
  videosOpen.set(mode === "videos");
  galleryOpen.set(true);
}
const DURATION_MS = 2e3;
const MAX_WAIT_MS = 5e3;
const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;
const image = new Image();
let playing;
const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
function playSplash() {
  playing ??= Promise.race([start(), sleep(MAX_WAIT_MS)]);
  return playing;
}
async function start() {
  try {
    image.src = "/splash.webp";
    await image.decode();
  } catch {
    return;
  }
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  performance.now() - (still ? DURATION_MS : 0);
  if (!still) await sleep(DURATION_MS);
}
const opening = writable(void 0);
const openingShown = writable(false);
let held = false;
let releaseTimer;
let waiting = [];
function release() {
  window.clearTimeout(releaseTimer);
  held = false;
  waiting.forEach((goOn) => goOn());
  waiting = [];
}
async function openingDone() {
  await playSplash();
  while (held) await new Promise((resolve) => waiting.push(resolve));
}
function endOpening() {
  opening.set(void 0);
  release();
}
function openView(view = "slideshow") {
  opening.set(view);
  galleryOpen.subscribe((open) => open && endOpening());
  wallOpen.subscribe((open) => open && endOpening());
  if (view !== "slideshow")
    openingDone().then(() => {
      const mode = get(opening);
      if (mode && mode !== "slideshow") openMode(mode);
    });
}
const shieldPending = writable(void 0);
export {
  AssetTypeEnum as A,
  menuButtonShown as B,
  CANVAS_WIDTH as C,
  wallSize as D,
  galleryOpen as E,
  viewedPhoto as F,
  viewedVideo as G,
  playKenBurnsStore as H,
  namesHeld as I,
  videoControls as J,
  shieldPending as K,
  playingPhotos as L,
  chosenFound as M,
  playDelayStore as N,
  playTransitionStore as O,
  markChanged as P,
  currentMode as Q,
  galleryAtTop as R,
  favoritesAgain as S,
  wallOpen as T,
  getConfig as U,
  openView as V,
  authSecretStore as a,
  configStore as b,
  clientIdentifierStore as c,
  defaults as d,
  colorsTried as e,
  CANVAS_HEIGHT as f,
  openingShown as g,
  endOpening as h,
  openingDone as i,
  getAssets as j,
  getAlbumInfo as k,
  getAssetInfo as l,
  modes as m,
  getAssetFaces as n,
  opening as o,
  pauseShown as p,
  getAsset as q,
  removedPhotos as r,
  slideshowWaits as s,
  showPause as t,
  undoLineShown as u,
  videosOpen as v,
  inFavorites as w,
  videosLeaving as x,
  searchOpen as y,
  galleryBars as z
};
