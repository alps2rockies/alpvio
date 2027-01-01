import { s as ssr_context, n as noop, a as state, b as render_effect, c as set, g as get$1, d as bind_props, f as attr, h as attr_class, i as clsx, e as escape_html, j as derived, k as attributes, l as stringify, m as store_get, u as unsubscribe_stores, o as attr_style, p as run, q as ensure_array_like, t as store_set, v as spread_props, w as head } from "../../chunks/root.js";
import { d as defaults, a as authSecretStore, c as clientIdentifierStore, A as AssetTypeEnum, b as configStore, e as colorsTried, C as CANVAS_WIDTH, f as CANVAS_HEIGHT, o as opening, m as modes, g as openingShown, h as endOpening, p as pauseShown, s as slideshowWaits, r as removedPhotos, i as openingDone, j as getAssets, k as getAlbumInfo, l as getAssetInfo, n as getAssetFaces, q as getAsset, t as showPause, v as videosOpen, u as undoLineShown, w as inFavorites, x as videosLeaving, y as searchOpen, z as galleryBars, B as menuButtonShown, D as wallSize, E as galleryOpen, F as viewedPhoto, G as viewedVideo, H as playKenBurnsStore, I as namesHeld, J as videoControls, K as shieldPending, L as playingPhotos, M as chosenFound, N as playDelayStore, O as playTransitionStore, P as markChanged, Q as currentMode, R as galleryAtTop, S as favoritesAgain, T as wallOpen } from "../../chunks/shield.store.js";
import { g as get, w as writable } from "../../chunks/index.js";
import "clsx";
import { thumbHashToDataURL } from "thumbhash";
import { mdiText, mdiImageAlbum, mdiAccount, mdiTag, mdiMapMarker, mdiPause, mdiPlay, mdiChevronLeft, mdiChevronRight, mdiHeartOutline, mdiHeart, mdiBankOutline, mdiBank, mdiPawOutline, mdiPaw, mdiCalendarStarOutline, mdiCalendarStar, mdiSilverwareForkKnife, mdiRing, mdiImageFilterHdrOutline, mdiImageFilterHdr, mdiFlowerOutline, mdiFlower, mdiAccountOutline, mdiBagSuitcaseOutline, mdiBagSuitcase, mdiCarOutline, mdiCar, mdiFolderOutline, mdiTrashCanOutline, mdiMovieOffOutline, mdiImageBrokenVariant, mdiArrowUp, mdiInformationVariant, mdiCheckboxMarked, mdiCheckboxBlankOutline, mdiMagnify, mdiImageMove, mdiClose, mdiPictureInPictureBottomRight, mdiVolumeHigh, mdiFullscreenExit, mdiFullscreen, mdiCheck, mdiMenu, mdiShieldOffOutline, mdiShieldCheck, mdiCog, mdiWhiteBalanceSunny, mdiWeatherNight, mdiThemeLightDark } from "@mdi/js";
import { p as page } from "../../chunks/index2.js";
function onDestroy(fn) {
  /** @type {SSRContext} */
  ssr_context.r.on_destroy(fn);
}
async function tick() {
}
let isAuthListenerRegistered = false;
const init = () => {
  setBearer();
  sendAuthSecretToServiceWorker();
};
const sendMessage = () => {
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: "SET_AUTH_SECRET",
      authSecret: get(authSecretStore)
    });
  }
};
const sendAuthSecretToServiceWorker = () => {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  sendMessage();
  navigator.serviceWorker.ready.then(sendMessage);
  if (!isAuthListenerRegistered) {
    isAuthListenerRegistered = true;
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data && event.data.type === "REQUEST_AUTH_SECRET") {
        sendMessage();
      }
    });
  }
};
const setBearer = () => {
  defaults.headers = defaults.headers || {};
  defaults.headers["Authorization"] = "Bearer " + get(authSecretStore);
};
class TokenNeeded extends Error {
}
const deviceRequest = async (body, path = "/api/Device", values = {}) => {
  const query = new URLSearchParams({ clientIdentifier: get(clientIdentifierStore), ...values });
  const res = await fetch(`${path}?${query}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + get(authSecretStore), "Content-Type": "application/json" },
    body
  });
  if (res.status === 401) throw new TokenNeeded("This screen needs the access token.");
  if (!res.ok) throw new Error(await res.text());
  return res.json();
};
const SEARCH_FAVORITES = "search-favorites:";
const searchesFavorites = (id) => id.startsWith(SEARCH_FAVORITES);
const kindOf = (videos) => videos ? { kind: "videos" } : {};
let marking = Promise.resolve();
function markFavorites(folders, photos, mark, videos = false) {
  const send = () => deviceRequest(JSON.stringify({ folders, photos, mark, ...kindOf(videos) }), "/api/Favorites");
  return marking = marking.then(send, send);
}
const saveDeviceSettings = (changes) => deviceRequest(JSON.stringify(changes));
const MAX_DOWNLOADS = 5;
let downloads = 0;
const queued = [];
async function downloadPhoto(download) {
  if (downloads < MAX_DOWNLOADS) downloads++;
  else await new Promise((resolve) => queued.push(resolve));
  try {
    return await download();
  } finally {
    const next = queued.shift();
    if (next) next();
    else downloads--;
  }
}
const getAssetStreamUrl = (id, clientIdentifier, assetType) => {
  const params = new URLSearchParams();
  if (clientIdentifier) params.set("clientIdentifier", clientIdentifier);
  if (assetType !== void 0) params.set("assetType", String(assetType));
  const query = params.toString();
  return `/api/Asset/${encodeURIComponent(id)}/Asset${query ? "?" + query : ""}`;
};
const getPhotoAround = async (id, among = "folder", videos = false) => {
  const query = new URLSearchParams({ clientIdentifier: get(clientIdentifierStore), among, ...kindOf(videos) });
  const res = await fetch(`/api/Asset/${encodeURIComponent(id)}/Beside?${query}`, {
    headers: { Authorization: "Bearer " + get(authSecretStore) }
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
};
const adminRequest = (path, body) => {
  const session = localStorage.getItem("adminSession") ?? sessionStorage.getItem("adminSession");
  if (!session) return void 0;
  return fetch("/api/admin/" + path, {
    method: "GET",
    headers: { Authorization: "Bearer " + session },
    body
  });
};
const getRights = async () => {
  try {
    const res = await adminRequest("destructive");
    return { signedIn: !!res?.ok, canDelete: !!res?.ok && (await res.json()).on };
  } catch {
    return { signedIn: false, canDelete: false };
  }
};
const canDeletePhotos = async () => (await getRights()).canDelete;
const checkedAdminRequest = async (path, body) => {
  const res = await adminRequest(path, body);
  if (!res || res.status === 401) throw new Error("Sign in at the admin page in this browser first.");
  if (!res.ok) throw new Error(await res.text());
  return res;
};
const getJob = async (kind = "files") => (await checkedAdminRequest(`job${forClient()}&kind=${kind}`)).json();
const forClient = () => "?clientIdentifier=" + encodeURIComponent(get(clientIdentifierStore));
class MediaQuery {
  current;
  /**
   * @param {string} query
   * @param {boolean} [matches]
   */
  constructor(query, matches = false) {
    this.current = matches;
  }
}
const now = () => Date.now();
const raf = {
  // don't access requestAnimationFrame eagerly outside method
  // this allows basic testing of user code without JSDOM
  // bunder will eval and remove ternary when the user's app is built
  tick: (
    /** @param {any} _ */
    (_) => noop()
  ),
  now: () => now(),
  tasks: /* @__PURE__ */ new Set()
};
function loop(callback) {
  let task;
  if (raf.tasks.size === 0) ;
  return {
    promise: new Promise((fulfill) => {
      raf.tasks.add(task = { c: callback, f: fulfill });
    }),
    abort() {
      raf.tasks.delete(task);
    }
  };
}
function is_date(obj) {
  return Object.prototype.toString.call(obj) === "[object Date]";
}
function linear(t) {
  return t;
}
function get_interpolator(a, b) {
  if (a === b || a !== a) return () => a;
  const type = typeof a;
  if (type !== typeof b || Array.isArray(a) !== Array.isArray(b)) {
    throw new Error("Cannot interpolate values of different type");
  }
  if (Array.isArray(a)) {
    const arr = (
      /** @type {Array<any>} */
      b.map((bi, i) => {
        return get_interpolator(
          /** @type {Array<any>} */
          a[i],
          bi
        );
      })
    );
    return (t) => arr.map((fn) => fn(t));
  }
  if (type === "object") {
    if (!a || !b) {
      throw new Error("Object cannot be null");
    }
    if (is_date(a) && is_date(b)) {
      const an = a.getTime();
      const bn = b.getTime();
      const delta = bn - an;
      return (t) => new Date(an + t * delta);
    }
    const keys = Object.keys(b);
    const interpolators = {};
    keys.forEach((key) => {
      interpolators[key] = get_interpolator(a[key], b[key]);
    });
    return (t) => {
      const result = {};
      keys.forEach((key) => {
        result[key] = interpolators[key](t);
      });
      return result;
    };
  }
  if (type === "number") {
    const delta = (
      /** @type {number} */
      b - /** @type {number} */
      a
    );
    return (t) => a + t * delta;
  }
  return () => b;
}
class Tween {
  #current;
  #target;
  /** @type {TweenOptions<T>} */
  #defaults;
  /** @type {import('../internal/client/types').Task | null} */
  #task = null;
  /**
   * @param {T} value
   * @param {TweenOptions<T>} options
   */
  constructor(value, options = {}) {
    this.#current = state(value);
    this.#target = state(value);
    this.#defaults = options;
  }
  /**
   * Create a tween whose value is bound to the return value of `fn`. This must be called
   * inside an effect root (for example, during component initialisation).
   *
   * ```svelte
   * <script>
   * 	import { Tween } from 'svelte/motion';
   *
   * 	let { number } = $props();
   *
   * 	const tween = Tween.of(() => number);
   * <\/script>
   * ```
   * @template U
   * @param {() => U} fn
   * @param {TweenOptions<U>} [options]
   */
  static of(fn, options) {
    const tween = new Tween(fn(), options);
    render_effect(() => {
      tween.set(fn());
    });
    return tween;
  }
  /**
   * Sets `tween.target` to `value` and returns a `Promise` that resolves if and when `tween.current` catches up to it.
   *
   * If `options` are provided, they will override the tween's defaults.
   * @param {T} value
   * @param {TweenOptions<T>} [options]
   * @returns
   */
  set(value, options) {
    set(this.#target, value);
    let {
      delay = 0,
      duration = 400,
      easing = linear,
      interpolate = get_interpolator
    } = { ...this.#defaults, ...options };
    if (duration === 0) {
      this.#task?.abort();
      set(this.#current, value);
      return Promise.resolve();
    }
    const start = raf.now() + delay;
    let fn;
    let started = false;
    let previous_task = this.#task;
    this.#task = loop((now2) => {
      if (now2 < start) {
        return true;
      }
      if (!started) {
        started = true;
        const prev = this.#current.v;
        fn = interpolate(prev, value);
        if (typeof duration === "function") {
          duration = duration(prev, value);
        }
        previous_task?.abort();
      }
      const elapsed = now2 - start;
      if (elapsed > /** @type {number} */
      duration) {
        set(this.#current, value);
        return false;
      }
      set(this.#current, fn(easing(elapsed / /** @type {number} */
      duration)));
      return true;
    });
    return this.#task.promise;
  }
  get current() {
    return get$1(this.#current);
  }
  get target() {
    return get$1(this.#target);
  }
  set target(v) {
    this.set(v);
  }
}
var ProgressBarStatus = /* @__PURE__ */ ((ProgressBarStatus2) => {
  ProgressBarStatus2["Playing"] = "playing";
  ProgressBarStatus2["Paused"] = "paused";
  return ProgressBarStatus2;
})(ProgressBarStatus || {});
function Progress_bar($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let {
      autoplay = false,
      status = ProgressBarStatus.Paused,
      duration = 5,
      onDone,
      onPlaying = () => {
      },
      onPaused = () => {
      }
    } = $$props;
    const progress = new Tween(0, {
      duration: (from, to) => {
        if (to === 0) return 0;
        return duration * 1e3 * (to - from);
      }
    });
    const play = async () => {
      status = ProgressBarStatus.Playing;
      onPlaying();
      await progress.set(1);
    };
    const pause = async () => {
      status = ProgressBarStatus.Paused;
      onPaused();
      await progress.set(progress.current);
    };
    const restart = async (autoplay2) => {
      await progress.set(0);
      if (autoplay2) {
        await play();
      }
    };
    const reset = async () => {
      status = ProgressBarStatus.Paused;
      await progress.set(0);
    };
    bind_props($$props, { status, play, pause, restart, reset });
  });
}
function createSlideshowStore() {
  const restartState = writable(false);
  const stopState = writable(false);
  const slideshowState = writable(
    "none"
    /* None */
  );
  const instantTransition = writable(false);
  return {
    restartProgress: {
      subscribe: restartState.subscribe,
      set: (value) => {
        if (value) {
          restartState.set(true);
          restartState.set(false);
        }
      }
    },
    stopProgress: {
      subscribe: stopState.subscribe,
      set: (value) => {
        if (value) {
          stopState.set(true);
          stopState.set(false);
        }
      }
    },
    slideshowState,
    instantTransition
  };
}
const slideshowStore = createSlideshowStore();
function Keyboard_shortcuts($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let { next, back, pause } = $$props;
  });
}
const FRAME_SHAPES = [
  { value: "9:16", ratio: 9 / 16, text: "Tall 9:16" },
  { value: "2:3", ratio: 2 / 3, text: "Tall 2:3" },
  { value: "3:4", ratio: 3 / 4, text: "Tall 3:4" },
  { value: "4:5", ratio: 4 / 5, text: "Tall 4:5" },
  { value: "1:1", ratio: 1, text: "Square" },
  { value: "5:4", ratio: 5 / 4, text: "Wide 5:4" },
  { value: "4:3", ratio: 4 / 3, text: "Wide 4:3" },
  { value: "3:2", ratio: 3 / 2, text: "Wide 3:2" },
  { value: "16:9", ratio: 16 / 9, text: "Wide 16:9" }
];
const GRID_SIZES = Array.from({ length: 22 }, (_, i) => i + 1);
const MAX_CELLS = 288;
const LARGEST_MOVING = 16;
const frameShape = (settings) => FRAME_SHAPES.find((x) => x.value === settings.gridShape) ?? FRAME_SHAPES[6];
const canMove = (settings) => settings.layout !== "grid" || (settings.gridSize ?? 5) <= LARGEST_MOVING;
const movingAmounts = (gridSize) => gridSize <= 10 ? { zoom: 0.2, pan: 10 } : { zoom: 0.25, pan: 15 };
function gridMovement(settings, zoomIn, direction) {
  const { imageZoom, imagePan } = settings;
  if (!canMove(settings) || !(imageZoom || imagePan)) return;
  const { zoom, pan } = movingAmounts(settings.gridSize ?? 5);
  const small = imagePan ? 1.02 + pan / 100 : 1;
  const large = imageZoom ? small + zoom : small;
  const half = imagePan ? pan / 2 : 0;
  const [x, y] = [[half, 0], [-half, 0], [0, half], [0, -half]][direction];
  return {
    from: `translate(${x}%, ${y}%) scale(${zoomIn ? small : large})`,
    to: `translate(${-x}%, ${-y}%) scale(${zoomIn ? large : small})`
  };
}
function gridLayout(settings, width, height) {
  const { ratio } = frameShape(settings);
  const side = Math.max(
    Math.max(width, height) / (settings.gridSize ?? 5),
    Math.sqrt(width * height / MAX_CELLS)
  );
  const columns = Math.max(1, Math.round(width / (side * Math.sqrt(ratio))));
  const rows = Math.max(1, Math.round(height / (side / Math.sqrt(ratio))));
  const allowed = settings.gridWideCells !== false;
  const doubles = allowed && ratio < 1 && columns > 1 ? "wide" : allowed && ratio > 1 && rows > 1 ? "tall" : "";
  return { columns, rows, doubles };
}
const layouts = [
  ["single", "Single"],
  ["splitview", "Split view"],
  ["tripleview", "Triple view"],
  ["quadview", "Quad view"],
  ["grid", "Grid"]
];
const RED_MS = 1e3;
function Wheel_steps($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
  });
}
function Error_element($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let authSecret = "";
    let { message = "", authError = false } = $$props;
    let retryMessage = derived(() => !authError ? "The page will automatically refresh every 30 seconds until a connection is re-established." : "");
    $$renderer2.push(`<div class="place-self-center container flex flex-col items-center justify-center px-5 mx-auto my-8 space-y-8 text-center sm:max-w-md">`);
    {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" class="w-40 h-40 text-frame-primary"><path fill="currentColor" d="M256,16C123.452,16,16,123.452,16,256S123.452,496,256,496,496,388.548,496,256,388.548,16,256,16ZM403.078,403.078a207.253,207.253,0,1,1,44.589-66.125A207.332,207.332,0,0,1,403.078,403.078Z"></path><rect width="176" height="32" x="168" y="320" fill="currentColor"></rect><polygon fill="currentColor" points="210.63 228.042 186.588 206.671 207.958 182.63 184.042 161.37 162.671 185.412 138.63 164.042 117.37 187.958 141.412 209.329 120.042 233.37 143.958 254.63 165.329 230.588 189.37 251.958 210.63 228.042"></polygon><polygon fill="currentColor" points="383.958 182.63 360.042 161.37 338.671 185.412 314.63 164.042 293.37 187.958 317.412 209.329 296.042 233.37 319.958 254.63 341.329 230.588 365.37 251.958 386.63 228.042 362.588 206.671 383.958 182.63"></polygon></svg>`);
    }
    $$renderer2.push(`<!--]--> <div class="text-3xl text-frame-primary">`);
    if (authError) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<p>Could not authenticate client</p> <br/> <input type="text" class="text-center bg-transparent border-frame-primary border-2" placeholder="add secret..."${attr("value", authSecret)}/> <button class="text-xl border-frame-primary border-2 rounded-md p-2 m-2">Authenticate</button>`);
    } else if (message) {
      $$renderer2.push("<!--[1-->");
      $$renderer2.push(`<p${attr_class(clsx(""))}>${escape_html(message)}</p>`);
    } else {
      $$renderer2.push("<!--[-1-->");
      $$renderer2.push(`<p>${escape_html(message || "Cannot reach the Alpvio server. Check the container logs.")}</p> <p class="text-lg mt-6 opacity-60 animate-pulse">${escape_html(retryMessage())}</p>`);
    }
    $$renderer2.push(`<!--]--></div></div>`);
  });
}
const isImageAsset = (asset) => asset.type === AssetTypeEnum.Image;
const isVideoAsset = (asset) => asset.type === AssetTypeEnum.Video;
const isWideAsset = (asset) => (asset.exifInfo?.exifImageWidth ?? 0) > (asset.exifInfo?.exifImageHeight ?? 0);
const isTallAsset = (asset) => (asset.exifInfo?.exifImageWidth ?? 0) < (asset.exifInfo?.exifImageHeight ?? 0);
const decodeBase64 = (data) => Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
function Icon($$renderer, $$props) {
  let {
    size = "1em",
    color = "currentColor",
    path,
    title = null,
    desc = "",
    flipped = false,
    outlined = false,
    class: className = "",
    viewBox = "0 0 24 24",
    role = "img",
    ariaHidden = void 0,
    ariaLabel = void 0,
    ariaLabelledby = void 0
  } = $$props;
  $$renderer.push(`<svg${attributes(
    {
      ...size ? { width: size, height: size } : {},
      viewBox,
      class: `${stringify(className)} ${flipped ? "-scale-x-100" : ""}`,
      role,
      "aria-label": ariaLabel,
      "aria-hidden": ariaHidden,
      "aria-labelledby": ariaLabelledby
    },
    void 0,
    void 0,
    void 0,
    3
  )}>`);
  if (title) {
    $$renderer.push("<!--[0-->");
    $$renderer.push(`<title>${escape_html(title)}</title>`);
  } else {
    $$renderer.push("<!--[-1-->");
  }
  $$renderer.push(`<!--]-->`);
  if (desc) {
    $$renderer.push("<!--[0-->");
    $$renderer.push(`<desc>${escape_html(desc)}</desc>`);
  } else {
    $$renderer.push("<!--[-1-->");
  }
  $$renderer.push(`<!--]-->`);
  if (outlined) {
    $$renderer.push("<!--[0-->");
    $$renderer.push(`<path${attr("d", path)} fill="none"${attr("stroke", color)} stroke-width="1.5" stroke-linejoin="round"></path>`);
  } else {
    $$renderer.push("<!--[-1-->");
    $$renderer.push(`<path${attr("d", path)}${attr("fill", color)}></path>`);
  }
  $$renderer.push(`<!--]--></svg>`);
}
function Asset_info($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    let {
      asset,
      albums,
      showLocation,
      showImageDesc,
      showPeopleDesc,
      showTagsDesc,
      showAlbumName,
      split
    } = $$props;
    function formatLocation(format, city, state2, country) {
      const locationParts = [];
      format.split(",").forEach((part) => {
        const trimmedPart = part.trim().toLowerCase();
        if (trimmedPart === "city" && city) {
          locationParts.push(city);
        } else if (trimmedPart === "state" && state2) {
          locationParts.push(state2);
        } else if (trimmedPart === "country" && country) {
          locationParts.push(country);
        }
      });
      return Array.from(locationParts).join(", ");
    }
    let desc = derived(() => asset.exifInfo?.description ?? "");
    let location = derived(() => formatLocation(store_get($$store_subs ??= {}, "$configStore", configStore).imageLocationFormat ?? "City,State,Country", asset.exifInfo?.city ?? "", asset.exifInfo?.state ?? "", asset.exifInfo?.country ?? ""));
    let availablePeople = derived(() => asset.people?.filter((x) => x.name));
    let availableTags = derived(() => asset.tags?.filter((x) => x.name));
    if (showLocation || showImageDesc || showPeopleDesc || showTagsDesc || showAlbumName) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<div id="imageinfo"${attr_class(`immichframe_image_metadata absolute bottom-0 right-0 max-w-full z-100 text-frame-primary [filter:var(--frame-halo)] p-1 text-right ${store_get($$store_subs ??= {}, "$configStore", configStore).style == "solid" ? "bg-frame-secondary rounded-tl-2xl" : ""} ${store_get($$store_subs ??= {}, "$configStore", configStore).style == "transition" ? "bg-linear-to-l from-frame-secondary from-0% pl-10" : ""} ${store_get($$store_subs ??= {}, "$configStore", configStore).style == "blur" ? "backdrop-blur-lg rounded-tl-2xl" : ""} `)}>`);
      if (showImageDesc && desc()) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<p id="imagedescription" class="info-item svelte-1ke6sx">`);
        Icon($$renderer2, { path: mdiText, class: "info-icon" });
        $$renderer2.push(`<!----> <span${attr_class("info-text svelte-1ke6sx", void 0, { "short-text": split })}>${escape_html(desc())}</span></p>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (showAlbumName && albums && albums.length > 0) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<p id="imagealbums" class="info-item svelte-1ke6sx">`);
        Icon($$renderer2, { path: mdiImageAlbum });
        $$renderer2.push(`<!----> <span${attr_class("info-text svelte-1ke6sx", void 0, { "short-text": split })}>${escape_html(albums.map((x) => x.albumName).join(", "))}</span></p>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (showPeopleDesc && availablePeople() && availablePeople().length > 0) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<p id="peopledescription" class="info-item svelte-1ke6sx">`);
        Icon($$renderer2, { path: mdiAccount });
        $$renderer2.push(`<!----> <span${attr_class("info-text svelte-1ke6sx", void 0, { "short-text": split })}>${escape_html(availablePeople().map((x) => x.name).join(", "))}</span></p>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (showTagsDesc && availableTags() && availableTags().length > 0) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<p id="tagsdescription" class="info-item svelte-1ke6sx">`);
        Icon($$renderer2, { path: mdiTag });
        $$renderer2.push(`<!----> <span${attr_class("info-text svelte-1ke6sx", void 0, { "short-text": split })}>${escape_html(availableTags().map((x) => x.name).join(", "))}</span></p>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (showLocation && location()) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<p id="imagelocation" class="info-item svelte-1ke6sx">`);
        Icon($$renderer2, { path: mdiMapMarker });
        $$renderer2.push(`<!----> <span${attr_class("info-text svelte-1ke6sx", void 0, { "short-text": split })}>${escape_html(location())}</span></p>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--></div>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]-->`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
function Asset($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    let {
      asset,
      showLocation,
      showImageDesc,
      showPeopleDesc,
      showTagsDesc,
      showAlbumName,
      imageFill,
      imageZoom,
      imagePan,
      interval,
      split,
      playAudio,
      onVideoWaiting = () => {
      },
      onVideoPlaying = () => {
      },
      onAssetError = () => {
      }
    } = $$props;
    const isVideo = derived(() => isVideoAsset(asset[1]));
    const animationDuration = derived(() => {
      void asset[1].id;
      return run(() => interval);
    });
    let videoElement = null;
    let hasPerson = derived(() => (asset[1].people?.filter((x) => x.name).length ?? 0) > 0);
    let zoomIn = derived(zoomEffect);
    let panDirection = derived(panEffect);
    const enableZoom = derived(() => imageZoom && !isVideo());
    const enablePan = derived(() => imagePan && !isVideo());
    const thumbhashUrl = derived(getThumbhashUrl);
    function getThumbhashUrl() {
      const hash = asset[1].thumbhash;
      if (!hash) return "";
      try {
        return thumbHashToDataURL(decodeBase64(hash));
      } catch {
        return "";
      }
    }
    function GetFace(i) {
      const faces = asset[2];
      const namedFaces = faces.filter((x) => x.person?.name);
      return namedFaces[i] ?? null;
    }
    function getFaceMetric(i, prop) {
      const face = GetFace(i);
      if (!face) return 0;
      const {
        boundingBoxX1 = 0,
        boundingBoxX2 = 0,
        boundingBoxY1 = 0,
        boundingBoxY2 = 0,
        imageWidth = 1,
        imageHeight = 1
      } = face;
      switch (prop) {
        case "x1":
          return calcPercent(boundingBoxX1, imageWidth);
        case "x2":
          return calcPercent(boundingBoxX2, imageWidth);
        case "y1":
          return calcPercent(boundingBoxY1, imageHeight);
        case "y2":
          return calcPercent(boundingBoxY2, imageHeight);
        case "width":
          return calcPercent(boundingBoxX2 - boundingBoxX1, imageWidth);
        case "height":
          return calcPercent(boundingBoxY2 - boundingBoxY1, imageHeight);
        case "centerX":
          return calcPercent(boundingBoxX1 + (boundingBoxX2 - boundingBoxX1) / 2, imageWidth);
        case "centerY":
          return calcPercent(boundingBoxY1 + (boundingBoxY2 - boundingBoxY1) / 2, imageHeight);
      }
    }
    function calcPercent(number1, number2) {
      return number1 / number2 * 100;
    }
    function zoomEffect() {
      return 0.5 > Math.random();
    }
    function panEffect() {
      const directions = ["left", "right", "up", "down"];
      return directions[Math.floor(Math.random() * directions.length)];
    }
    function getScaleValues() {
      if (imageZoom && imagePan) {
        const minScale = 1.15;
        const maxScale = 1.35;
        return {
          startScale: zoomIn() ? minScale : maxScale,
          endScale: zoomIn() ? maxScale : minScale
        };
      } else if (imageZoom) {
        return { startScale: zoomIn() ? 1 : 1.3, endScale: zoomIn() ? 1.3 : 1 };
      } else {
        const panScale = imagePan ? 1.1 : 1;
        return { startScale: panScale, endScale: panScale };
      }
    }
    let scaleValues = derived(getScaleValues);
    const pause = async () => {
      if (!asset) return;
      if (isVideo() && videoElement) ;
    };
    const play = async () => {
      if (!asset) return;
      if (isVideo() && videoElement) ;
    };
    $$renderer2.push(`<div${attr_class(`immichframe_image relative place-self-center overflow-hidden ${imageFill ? "w-full h-full" : ""}`)}><div${attr_class(`relative w-full h-full ${enableZoom() ? "zoom" : ""} ${enablePan() ? "pan" : ""}`, "svelte-1khpqim")}${attr_style(` --interval: ${stringify(animationDuration() + 2)}s; --originX: ${hasPerson() && !isVideo() ? getFaceMetric(0, "centerX") + "%" : "center"}; --originY: ${hasPerson() && !isVideo() ? getFaceMetric(0, "centerY") + "%" : "center"}; --start-scale: ${stringify(scaleValues().startScale)}; --end-scale: ${stringify(scaleValues().endScale)}; --pan-start-x: ${panDirection() === "left" ? "5%" : panDirection() === "right" ? "-5%" : "0"}; --pan-end-x: ${panDirection() === "left" ? "-5%" : panDirection() === "right" ? "5%" : "0"}; --pan-start-y: ${panDirection() === "up" ? "5%" : panDirection() === "down" ? "-5%" : "0"}; --pan-end-y: ${panDirection() === "up" ? "-5%" : panDirection() === "down" ? "5%" : "0"};`)}>`);
    {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (isVideo()) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<video${attr_class(`${imageFill ? "w-screen max-h-screen h-dvh-safe object-cover" : "max-h-screen h-dvh-safe max-w-full object-contain"} w-full h-full`)}${attr("src", asset[0])}${attr("autoplay", !playAudio, true)}${attr("muted", !playAudio, true)} playsinline="" preload="metadata" disableremoteplayback=""${attr("poster", thumbhashUrl())}></video>`);
    } else {
      $$renderer2.push("<!--[-1-->");
      $$renderer2.push(`<img${attr_class(`${imageFill ? "w-screen max-h-screen h-dvh-safe object-cover" : "max-h-screen h-dvh-safe max-w-full object-contain"} w-full h-full`)}${attr("src", asset[0])} alt="data" onerror="this.__e=event"/>`);
    }
    $$renderer2.push(`<!--]--></div></div> `);
    Asset_info($$renderer2, {
      asset: asset[1],
      albums: asset[3],
      showLocation,
      showImageDesc,
      showPeopleDesc,
      showTagsDesc,
      showAlbumName,
      split
    });
    $$renderer2.push(`<!----> `);
    if (!isVideo() && (store_get($$store_subs ??= {}, "$colorsTried", colorsTried).background ?? store_get($$store_subs ??= {}, "$configStore", configStore).background ?? "blur") === "blur") {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<img class="absolute w-full h-full z-[-1] object-cover [filter:var(--backdrop-filter)]"${attr("src", asset[0])} alt=""/>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]-->`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
    bind_props($$props, { pause, play });
  });
}
function LoadingElement($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    onDestroy(() => {
      window.setTimeout(() => {
        if (document.getElementById("logo")) return;
        store_set(openingShown, false);
        if (store_get($$store_subs ??= {}, "$opening", opening) === "slideshow") endOpening();
      });
    });
    $$renderer2.push(`<div class="pointer-events-none fixed inset-0 grid place-content-center overflow-hidden" style="--width: min(160vmin, max(900px, 45vw))"><canvas id="logo" class="w-(--width) max-w-none"${attr("width", CANVAS_WIDTH)}${attr("height", CANVAS_HEIGHT)} aria-label="Loading"></canvas> `);
    if (store_get($$store_subs ??= {}, "$opening", opening)) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<div id="opening-modes" role="group" aria-label="Open" class="svelte-1k49gv6"><!--[-->`);
      const each_array = ensure_array_like(store_get($$store_subs ??= {}, "$modes", modes));
      for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
        let { mode, text, icon } = each_array[$$index];
        $$renderer2.push(`<button type="button"${attr("aria-label", text)}${attr("title", text)}${attr("aria-current", mode === store_get($$store_subs ??= {}, "$opening", opening))}${attr_class("svelte-1k49gv6", void 0, {
          "current": mode === store_get($$store_subs ??= {}, "$opening", opening)
        })}>`);
        Icon($$renderer2, { path: icon, size: "1.7rem", ariaHidden: true });
        $$renderer2.push(`<!----></button>`);
      }
      $$renderer2.push(`<!--]--></div>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--></div>`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
const transitions = [
  ["fade", "Fade"],
  ["crossfade", "Crossfade"],
  ["slide", "Slide"],
  ["flip", "Flip"],
  ["scale", "Scale in"],
  ["random", "Random"]
];
const SIDES = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };
const FLIPS = { left: ["Y", -1], right: ["Y", 1], up: ["X", 1], down: ["X", -1] };
const GRID_KINDS = ["crossfade", "slide", "flip", "scale"];
["fade", ...GRID_KINDS];
function pickKind(setting, inGrid) {
  const kinds = GRID_KINDS;
  const choice = setting === "random" ? oneOf(kinds) : kinds.find((kind) => kind === setting) ?? kinds[0];
  if (choice === "slide") return `slide-${oneOf(Object.keys(SIDES))}`;
  if (choice === "flip") return `flip-${oneOf(Object.keys(FLIPS))}`;
  return choice;
}
function oneOf(items) {
  return items[Math.floor(Math.random() * items.length)];
}
const FADE_LIMIT = 0.7;
const SLOWEST_FADE = 3;
const MIN_TIME = 1 / 3;
const gridSpeeds = [];
for (let x = 1; x <= 500; x += x < 20 ? 1 : x < 40 ? 2 : x < 100 ? 5 : x < 200 ? 10 : 20) gridSpeeds.push(x);
const photoTime = (settings) => settings.photoTime ?? 20;
const slideFade = (settings) => Math.min(settings.fadeTime ?? 1, photoTime(settings) * FADE_LIMIT);
function gridTiming(settings, photos) {
  const shown = Math.max(1, photos);
  const speed = Math.min(settings.gridSpeed ?? 4, Math.round(shown * 10 / MIN_TIME));
  const gap = 10 / speed;
  const time = shown * gap;
  return { speed, gap, time, fade: Math.min(SLOWEST_FADE * speed ** -0.3, time * FADE_LIMIT) };
}
function Confetti($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    const {
      size = 10,
      x = [-0.5, 0.5],
      y = [0.25, 1],
      duration = 2e3,
      infinite = false,
      delay = [0, 50],
      colorRange = [0, 360],
      colorArray = [],
      amount = 50,
      iterationCount = 1,
      fallDistance = "100px",
      rounded = false,
      cone = false,
      noGravity = false,
      xSpread = 0.15,
      disableForReducedMotion = false
    } = $$props;
    function randomBetween(min, max) {
      return Math.random() * (max - min) + min;
    }
    function getColor() {
      if (colorArray.length) return colorArray[Math.round(Math.random() * (colorArray.length - 1))];
      else return `hsl(${Math.round(randomBetween(colorRange[0], colorRange[1]))}, 75%, 50%)`;
    }
    {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<div${attr_class("confetti-holder svelte-rtt661", void 0, {
        "rounded": rounded,
        "cone": cone,
        "no-gravity": noGravity,
        "reduced-motion": disableForReducedMotion
      })}${attr_style(` --fall-distance: ${stringify(fallDistance)}; --size: ${stringify(size)}px; --x-spread: ${stringify(1 - xSpread)}; --transition-iteration-count: ${stringify(infinite ? "infinite" : iterationCount)};`)}><!--[-->`);
      const each_array = ensure_array_like({ length: amount });
      for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
        each_array[$$index];
        $$renderer2.push(`<div class="confetti svelte-rtt661"${attr_style(` --color: ${stringify(getColor())}; --skew: ${stringify(randomBetween(-45, 45))}deg,${stringify(randomBetween(-45, 45))}deg; --rotation-xyz: ${stringify(randomBetween(-10, 10))}, ${stringify(randomBetween(-10, 10))}, ${stringify(randomBetween(-10, 10))}; --rotation-deg: ${stringify(randomBetween(0, 360))}deg; --translate-y-multiplier: ${stringify(randomBetween(y[0], y[1]))}; --translate-x-multiplier: ${stringify(randomBetween(x[0], x[1]))}; --scale: ${stringify(0.1 * randomBetween(2, 10))}; --transition-delay: ${stringify(randomBetween(delay[0], delay[1]))}ms; --transition-duration: ${infinite ? `calc(${duration}ms * var(--scale))` : `${duration}ms`};`)}></div>`);
      }
      $$renderer2.push(`<!--]--></div>`);
    }
    $$renderer2.push(`<!--]-->`);
  });
}
function Asset_component($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    init();
    let {
      assets,
      interval = 20,
      error = false,
      loaded = false,
      split = false,
      hasBday = false,
      showLocation = true,
      showImageDesc = true,
      showPeopleDesc = true,
      showTagsDesc = true,
      showAlbumName = true,
      imageFill = false,
      imageZoom = false,
      imagePan = false,
      playAudio = false,
      onVideoWaiting = () => {
      },
      onVideoPlaying = () => {
      },
      onAssetError = () => {
      }
    } = $$props;
    const cells = (asset) => store_get($$store_subs ??= {}, "$configStore", configStore).layout !== "splitview" && isWideAsset(asset) ? 2 : 1;
    const cellCount = derived(() => assets.reduce((sum, item) => sum + cells(item[1]), 0));
    let assetComponents = [];
    const pause = async () => {
      for (const component of assetComponents) await component?.pause?.();
    };
    const play = async () => {
      for (const component of assetComponents) await component?.play?.();
    };
    if (hasBday) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<div class="z-1000 top-[-50px] fixed l-0 h-dvh-safe w-screen flex justify-center overflow-hidden pointer-events-none">`);
      Confetti($$renderer2, {
        x: [-5, 5],
        y: [0, 0.1],
        delay: [500, 2e3],
        infinite: true,
        duration: 5e3,
        amount: 200,
        fallDistance: "100vh"
      });
      $$renderer2.push(`<!----></div>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (error) {
      $$renderer2.push("<!--[0-->");
      Error_element($$renderer2, {});
    } else if (loaded) {
      $$renderer2.push("<!--[1-->");
      $$renderer2.push(`<!---->`);
      {
        $$renderer2.push(`<div class="isolate grid absolute h-dvh-safe w-screen bg-frame-secondary">`);
        if (split) {
          $$renderer2.push("<!--[0-->");
          $$renderer2.push(`<div class="grid"${attr_style(`column-gap: ${stringify(store_get($$store_subs ??= {}, "$configStore", configStore).borderSize ?? 2)}px; grid-template-columns: repeat(${stringify(cellCount())}, minmax(0, 1fr));`)}><!--[-->`);
          const each_array = ensure_array_like(assets);
          for (let i = 0, $$length = each_array.length; i < $$length; i++) {
            let item = each_array[i];
            $$renderer2.push(`<div${attr("id", `image_portrait_${stringify(i + 1)}`)}${attr("data-photo", item[1].id)} class="relative grid h-dvh-safe overflow-hidden"${attr_style(`grid-column: span ${stringify(cells(item[1]))};`)}>`);
            Asset($$renderer2, {
              asset: item,
              interval,
              showLocation,
              showImageDesc,
              showPeopleDesc,
              showTagsDesc,
              showAlbumName,
              imageFill,
              imageZoom,
              imagePan,
              split,
              playAudio,
              onVideoWaiting,
              onVideoPlaying,
              onAssetError
            });
            $$renderer2.push(`<!----></div>`);
          }
          $$renderer2.push(`<!--]--></div>`);
        } else {
          $$renderer2.push("<!--[-1-->");
          $$renderer2.push(`<div id="image_default"${attr("data-photo", store_get($$store_subs ??= {}, "$configStore", configStore).layout === "single" ? void 0 : assets[0][1].id)} class="relative grid h-dvh-safe w-screen">`);
          Asset($$renderer2, {
            asset: assets[0],
            interval,
            showLocation,
            showImageDesc,
            showPeopleDesc,
            showTagsDesc,
            showAlbumName,
            imageFill,
            imageZoom,
            imagePan,
            split,
            playAudio,
            onVideoWaiting,
            onVideoPlaying,
            onAssetError
          });
          $$renderer2.push(`<!----></div>`);
        }
        $$renderer2.push(`<!--]--></div>`);
      }
      $$renderer2.push(`<!---->`);
    } else {
      $$renderer2.push("<!--[-1-->");
      $$renderer2.push(`<div class="grid absolute h-dvh-safe w-screen">`);
      LoadingElement($$renderer2);
      $$renderer2.push(`<!----></div>`);
    }
    $$renderer2.push(`<!--]-->`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
    bind_props($$props, { pause, play });
  });
}
const ACCENTS = {
  blue: [215, 0.8, 0.5],
  teal: [178, 0.6, 0.48],
  green: [143, 0.51, 0.5],
  yellow: [48, 0.95, 0.55],
  orange: [28, 0.91, 0.57],
  red: [4, 0.85, 0.6],
  pink: [330, 0.87, 0.69],
  purple: [275, 0.65, 0.5],
  lightgrey: [0, 0, 0.83],
  darkgrey: [0, 0, 0.33]
};
const accentNames = [
  ["contrast", "White or black"],
  ["lightgrey", "Light grey"],
  ["darkgrey", "Dark grey"],
  ["red", "Red"],
  ["orange", "Orange"],
  ["yellow", "Yellow"],
  ["green", "Green"],
  ["teal", "Teal"],
  ["blue", "Blue"],
  ["purple", "Purple"],
  ["pink", "Pink"]
];
const accentColors = accentNames.map(([name]) => {
  const [hue, saturation, light] = ACCENTS[name] ?? [];
  return name in ACCENTS ? `hsl(${hue} ${saturation * 100}% ${light * 100}%)` : "var(--contrast-color)";
});
const backgrounds = [
  ["blur", "Blur"],
  ["black", "Black"],
  ["offblack", "Off black"],
  ["darkgrey", "Dark grey"],
  ["grey", "Grey"],
  ["lightgrey", "Light grey"],
  ["white", "White"]
];
const inGallery = (background) => (background ?? "blur") === "blur" ? "black" : background;
const backgroundColors = {
  black: "#000000",
  offblack: "#141414",
  darkgrey: "#333333",
  grey: "#808080",
  lightgrey: "#d3d3d3",
  white: "#ffffff"
};
function Cache_message($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let { waiting } = $$props;
    {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]-->`);
  });
}
function Swipes($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    let arrowTimer;
    onDestroy(() => window.clearTimeout(arrowTimer));
    if (store_get($$store_subs ??= {}, "$pauseShown", pauseShown)) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<div id="pause-shown" role="status"${attr("aria-label", store_get($$store_subs ??= {}, "$pauseShown", pauseShown) === "pause" ? "Paused" : "Playing")} class="pointer-events-none fixed top-1/2 left-1/2 z-90 small-on-phones grid size-14 -translate-1/2 place-items-center rounded-full bg-frame-secondary/50 text-frame-primary inset-ring-2 inset-ring-frame-primary/50">`);
      Icon($$renderer2, {
        path: store_get($$store_subs ??= {}, "$pauseShown", pauseShown) === "pause" ? mdiPause : mdiPlay,
        size: "2.2rem",
        ariaHidden: true
      });
      $$renderer2.push(`<!----></div>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]-->`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
const NEAR = 200;
const isNear = (x, y) => Math.hypot(x, y) < Math.min(NEAR, 0.3 * Math.min(window.innerWidth, window.innerHeight));
const isNearTop = (y, rem) => y < Math.min(8 * rem, 0.25 * window.innerHeight);
function Click_controls($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    let { next, back, pause, paused } = $$props;
    let shown = void 0;
    const isTouchDevice = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    let used = void 0;
    const isShown = (place) => shown === place;
    function control($$renderer3, place, label, path, action, position) {
      const visible = isShown(place) && !(place === "middle" && store_get($$store_subs ??= {}, "$pauseShown", pauseShown));
      const reminder = place === "middle" && paused && !visible && !store_get($$store_subs ??= {}, "$pauseShown", pauseShown);
      $$renderer3.push(`<button type="button" tabindex="-1"${attr("data-control", place)}${attr("data-shown", visible || reminder || void 0)}${attr_class(`group fixed top-1/2 z-90 grid size-24 -translate-y-1/2 place-items-center outline-none ${stringify(position)} ${visible || reminder ? "cursor-pointer" : "cursor-none"} ${isTouchDevice ? "" : "pointer-events-none"}`)}${attr("aria-label", label)}><span${attr_class(`small-on-phones grid size-14 place-items-center rounded-full bg-frame-secondary/50 text-frame-primary transition group-hover:bg-frame-secondary/80 ${reminder ? "" : "inset-ring-2 inset-ring-frame-primary/50"} ${visible ? "" : reminder ? "scale-75 opacity-50" : "opacity-0"} ${!isTouchDevice && (visible || reminder || used === place) ? "pointer-events-auto" : ""}`)}>`);
      Icon($$renderer3, {
        path: reminder ? mdiPause : path,
        size: "2.2rem",
        ariaHidden: true
      });
      $$renderer3.push(`<!----></span></button>`);
    }
    control($$renderer2, "left", "Previous", mdiChevronLeft, back, "left-0");
    $$renderer2.push(`<!----> `);
    control($$renderer2, "middle", paused ? "Play" : "Pause", paused ? mdiPlay : mdiPause, pause, "left-1/2 -translate-x-1/2");
    $$renderer2.push(`<!----> `);
    control($$renderer2, "right", "Next", mdiChevronRight, next, "right-0");
    $$renderer2.push(`<!---->`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
function Home_page($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    init();
    const PRELOAD_ASSETS = 5;
    const TRANSITION_WATCHDOG_MS = 1e4;
    const VIDEO_STALL_MS = 15e3;
    let assetHistory = [];
    let assetBacklog = [];
    let displayingAssets = [];
    const { instantTransition } = slideshowStore;
    let progressBarStatus = ProgressBarStatus.Playing;
    let progressBar = void 0;
    let assetComponent = void 0;
    let currentDuration = photoTime(store_get($$store_subs ??= {}, "$configStore", configStore));
    let consecutiveErrorSkips = 0;
    let errorSkipScheduled = false;
    let watchdogTimer;
    let videoStallTimeout;
    let userPaused = false;
    let error = false;
    let authError = false;
    let errorMessage = "";
    let assetsState = {
      assets: [],
      error: false,
      loaded: false,
      split: false,
      hasBday: false
    };
    let assetPromisesDict = {};
    const authsecret = page.url.searchParams.get("authsecret");
    if (authsecret && authsecret != store_get($$store_subs ??= {}, "$authSecretStore", authSecretStore)) {
      authSecretStore.set(authsecret);
      init();
    }
    async function updateAssetPromises() {
      for (let asset of displayingAssets) {
        if (!(asset.id in assetPromisesDict)) {
          assetPromisesDict[asset.id] = loadAsset(asset);
        }
      }
      for (let i = 0; i < PRELOAD_ASSETS; i++) {
        if (i >= assetBacklog.length) {
          break;
        }
        if (!(assetBacklog[i].id in assetPromisesDict)) {
          assetPromisesDict[assetBacklog[i].id] = loadAsset(assetBacklog[i]);
        }
      }
      const keysToRemove = Object.keys(assetPromisesDict).filter((key) => !displayingAssets.find((item) => item.id === key) && !assetBacklog.find((item) => item.id === key));
      keysToRemove.forEach((key) => {
        const promise = assetPromisesDict[key];
        delete assetPromisesDict[key];
        promise.then(([url]) => revokeObjectUrl(url)).catch((err) => console.warn("Failed to resolve asset during cleanup:", err));
      });
    }
    async function loadAssets() {
      try {
        let assetRequest = await getAssets({
          clientIdentifier: store_get($$store_subs ??= {}, "$clientIdentifierStore", clientIdentifierStore)
        });
        if (assetRequest.status != 200) {
          if (assetRequest.status == 401) {
            authError = true;
          }
          error = true;
          return;
        }
        error = false;
        const waiting = new Set(assetBacklog.map((asset) => asset.id));
        assetBacklog = [
          ...assetBacklog,
          ...assetRequest.data.filter((asset) => (isImageAsset(asset) || isVideoAsset(asset)) && !waiting.has(asset.id))
        ];
      } catch {
        error = true;
      }
    }
    let isHandlingAssetTransition = false;
    let splashEnding = false;
    let transitionEpoch = 0;
    let pendingTransition = null;
    const handleDone = async (previous = false, instant = false) => {
      if (isHandlingAssetTransition) {
        pendingTransition = { previous, instant };
        return;
      }
      const currentEpoch = ++transitionEpoch;
      isHandlingAssetTransition = true;
      clearTimeout(watchdogTimer);
      clearTimeout(videoStallTimeout);
      watchdogTimer = window.setTimeout(
        () => {
          if (currentEpoch === transitionEpoch && isHandlingAssetTransition) {
            console.error("Transition watchdog triggered: Force-resetting lock due to hang");
            isHandlingAssetTransition = false;
            transitionEpoch++;
            const next2 = pendingTransition ?? { previous: false, instant: true };
            pendingTransition = null;
            handleDone(next2.previous, next2.instant).catch((err) => {
              console.error("handleDone failed:", err);
              isHandlingAssetTransition = false;
            });
          }
        },
        TRANSITION_WATCHDOG_MS
      );
      try {
        userPaused = false;
        progressBar.restart(false);
        store_set(instantTransition, instant);
        if (previous) await getPreviousAssets();
        else await getNextAssets();
        await tick();
        if (currentEpoch !== transitionEpoch) return;
        if (store_get($$store_subs ??= {}, "$slideshowWaits", slideshowWaits)) await hold();
        else {
          await assetComponent?.play?.();
          progressBar.play();
        }
        consecutiveErrorSkips = 0;
      } finally {
        if (currentEpoch === transitionEpoch) {
          isHandlingAssetTransition = false;
          clearTimeout(watchdogTimer);
          if (pendingTransition) {
            const next2 = pendingTransition;
            pendingTransition = null;
            handleDone(next2.previous, next2.instant).catch((err) => {
              console.error("handleDone failed:", err);
              isHandlingAssetTransition = false;
            });
          }
        }
      }
    };
    async function hold() {
      await assetComponent?.pause?.();
      await progressBar?.pause();
    }
    const next = async () => {
      await handleDone(false, true);
    };
    const back = async () => {
      await handleDone(true, true);
    };
    const pause = () => {
      showPause(progressBarStatus == ProgressBarStatus.Paused ? "play" : "pause");
      return togglePause();
    };
    const togglePause = async () => {
      if (progressBarStatus == ProgressBarStatus.Paused) {
        userPaused = false;
        await assetComponent?.play?.();
        await progressBar.play();
      } else {
        userPaused = true;
        await assetComponent?.pause?.();
        await progressBar.pause();
      }
    };
    async function getNextAssets() {
      if (assetBacklog.length < photosToChooseFrom()) {
        await loadAssets();
        if (assetBacklog.length) error = false;
      }
      if (!error && !assetBacklog.length) {
        error = true;
        errorMessage = "No assets were found! Check your configuration.";
        return;
      }
      const next2 = takeNextGroup();
      const seen = displayingAssets.filter(({ id }) => !store_get($$store_subs ??= {}, "$removedPhotos", removedPhotos).has(id));
      if (seen.length) {
        assetHistory.push(seen);
      }
      if (assetHistory.length > 250) {
        assetHistory = assetHistory.slice(-250);
      }
      displayingAssets = next2;
      await updateAssetPromises();
      const epoch = transitionEpoch;
      let picked = await pickAssets(next2);
      for (let tries = 0; picked.error && assetBacklog.length && tries < 5 && epoch === transitionEpoch; tries++) {
        displayingAssets = takeNextGroup();
        await updateAssetPromises();
        picked = await pickAssets(displayingAssets);
      }
      splashEnding = true;
      clearTimeout(watchdogTimer);
      await openingDone();
      splashEnding = false;
      if (epoch === transitionEpoch) assetsState = picked;
    }
    async function getPreviousAssets() {
      if (!assetHistory.length) {
        return;
      }
      const next2 = assetHistory.pop();
      if (displayingAssets.length) {
        assetBacklog.unshift(...displayingAssets);
      }
      displayingAssets = next2;
      await updateAssetPromises();
      const epoch = transitionEpoch;
      const picked = await pickAssets(next2);
      if (epoch === transitionEpoch) assetsState = picked;
    }
    const layout = () => store_get($$store_subs ??= {}, "$configStore", configStore).layout?.trim().toLowerCase();
    function photosToChooseFrom() {
      return { splitview: 2, tripleview: 8, quadview: 8 }[layout() ?? ""] ?? 1;
    }
    function takeNextGroup() {
      if (!assetBacklog.length) return [];
      if (layout() === "quadview") return takePlaces(4);
      if (layout() === "tripleview") return takePlaces(3);
      const size = layout() === "splitview" ? 2 : 1;
      if (!isImageAsset(assetBacklog[0])) return assetBacklog.splice(0, 1);
      const group = assetBacklog.filter(isImageAsset).slice(0, size);
      assetBacklog = assetBacklog.filter((asset) => !group.includes(asset));
      return group;
    }
    function takePlaces(places) {
      if (!isImageAsset(assetBacklog[0])) return assetBacklog.splice(0, 1);
      const images = assetBacklog.filter(isImageAsset);
      const group = [];
      let taken = 0;
      for (const asset of images) {
        const size = isWideAsset(asset) ? 2 : 1;
        if (taken + size > places) continue;
        group.push(asset);
        taken += size;
      }
      const other = images.find((asset) => isWideAsset(asset) && !group.includes(asset));
      if (taken === places - 1 && other) {
        if (group.length === 1) {
          group.push(other);
        } else if (!group.some(isWideAsset)) {
          group.splice(-1, 1, other);
        }
      }
      assetBacklog = assetBacklog.filter((asset) => !group.includes(asset));
      return group;
    }
    function hasBirthday(assets) {
      let today = /* @__PURE__ */ new Date();
      let hasBday = false;
      for (let asset of assets) {
        for (let person of asset.people ?? []) {
          let birthdate = new Date(person.birthDate ?? "");
          if (birthdate.getDate() === today.getDate() && birthdate.getMonth() === today.getMonth()) {
            hasBday = true;
            break;
          }
        }
        if (hasBday) break;
      }
      return hasBday;
    }
    function updateCurrentDuration(assets) {
      const durations = assets.map((asset) => getAssetDurationSeconds(asset)).filter((value) => value > 0);
      const fallback = photoTime(store_get($$store_subs ??= {}, "$configStore", configStore));
      currentDuration = durations.length ? Math.max(...durations) : fallback;
    }
    function getAssetDurationSeconds(asset) {
      if (isVideoAsset(asset)) {
        const parsed = parseAssetDuration(asset.duration);
        const fallback = photoTime(store_get($$store_subs ??= {}, "$configStore", configStore));
        return parsed > 0 ? parsed : fallback;
      }
      return photoTime(store_get($$store_subs ??= {}, "$configStore", configStore));
    }
    function parseAssetDuration(duration) {
      if (!duration || duration <= 0) {
        return 0;
      }
      return duration / 1e3;
    }
    async function pickAssets(assets) {
      let newAssets = [];
      try {
        updateCurrentDuration(assets);
        for (let asset of assets) {
          try {
            newAssets.push(await assetPromisesDict[asset.id]);
          } catch (err) {
            console.warn("Skipping photo:", err);
          }
        }
        if (!newAssets.length) throw new Error("No photo to show");
        return {
          assets: newAssets,
          error: false,
          loaded: true,
          split: newAssets.length > 1 && assets.every(isImageAsset),
          hasBday: hasBirthday(assets)
        };
      } catch {
        updateCurrentDuration([]);
        return {
          assets: [],
          error: true,
          loaded: false,
          split: false,
          hasBday: false
        };
      }
    }
    async function loadAsset(assetResponse) {
      let assetUrl;
      if (isVideoAsset(assetResponse)) {
        assetUrl = getAssetStreamUrl(assetResponse.id, store_get($$store_subs ??= {}, "$clientIdentifierStore", clientIdentifierStore), assetResponse.type);
      } else {
        const req = await downloadPhoto(() => getAsset(assetResponse.id, {
          clientIdentifier: store_get($$store_subs ??= {}, "$clientIdentifierStore", clientIdentifierStore),
          assetType: assetResponse.type
        }));
        if (req.status != 200) {
          throw new Error(`Failed to load asset ${assetResponse.id}: status ${req.status}`);
        }
        assetUrl = getObjectUrl(req.data);
      }
      let album = null;
      if (store_get($$store_subs ??= {}, "$configStore", configStore).showAlbumName) {
        const albumReq = await getAlbumInfo(assetResponse.id, {
          clientIdentifier: store_get($$store_subs ??= {}, "$clientIdentifierStore", clientIdentifierStore)
        });
        album = albumReq.data ?? [];
      }
      if (store_get($$store_subs ??= {}, "$configStore", configStore).showPeopleDesc && (assetResponse.people ?? []).length == 0) {
        const assetInfoRequest = await getAssetInfo(assetResponse.id, {
          clientIdentifier: store_get($$store_subs ??= {}, "$clientIdentifierStore", clientIdentifierStore)
        });
        assetResponse.people = assetInfoRequest.data.people;
      }
      let faces = [];
      if (!isVideoAsset(assetResponse) && (store_get($$store_subs ??= {}, "$configStore", configStore).imageZoom || store_get($$store_subs ??= {}, "$configStore", configStore).imagePan)) {
        const facesRequest = await getAssetFaces(assetResponse.id, {
          clientIdentifier: store_get($$store_subs ??= {}, "$clientIdentifierStore", clientIdentifierStore)
        });
        faces = facesRequest.data;
      }
      return [assetUrl, assetResponse, faces, album];
    }
    function getObjectUrl(image) {
      return URL.createObjectURL(image);
    }
    function revokeObjectUrl(url) {
      if (!url.startsWith("blob:")) return;
      try {
        URL.revokeObjectURL(url);
      } catch {
        console.warn("Failed to revoke object URL:", url);
      }
    }
    onDestroy(async () => {
      const revokes = Object.values(assetPromisesDict).map(async (p) => {
        try {
          const [url] = await p;
          revokeObjectUrl(url);
        } catch (err) {
          console.warn("Failed to resolve asset during destroy cleanup:", err);
        }
      });
      await Promise.allSettled(revokes);
      assetPromisesDict = {};
    });
    let $$settled = true;
    let $$inner_renderer;
    function $$render_inner($$renderer3) {
      $$renderer3.push(`<section${attr_class("fixed grid h-dvh-safe w-screen touch-none bg-frame-secondary", void 0, { "cursor-none": false })}>`);
      if (error) {
        $$renderer3.push("<!--[0-->");
        Error_element($$renderer3, { authError, message: errorMessage });
      } else if (displayingAssets) {
        $$renderer3.push("<!--[1-->");
        $$renderer3.push(`<div class="absolute h-screen w-screen">`);
        Asset_component($$renderer3, spread_props([
          {
            showLocation: store_get($$store_subs ??= {}, "$configStore", configStore).showImageLocation,
            interval: currentDuration,
            showImageDesc: store_get($$store_subs ??= {}, "$configStore", configStore).showImageDesc,
            showPeopleDesc: store_get($$store_subs ??= {}, "$configStore", configStore).showPeopleDesc,
            showTagsDesc: store_get($$store_subs ??= {}, "$configStore", configStore).showTagsDesc,
            showAlbumName: store_get($$store_subs ??= {}, "$configStore", configStore).showAlbumName
          },
          assetsState,
          {
            imageFill: store_get($$store_subs ??= {}, "$configStore", configStore).imageFill,
            imageZoom: store_get($$store_subs ??= {}, "$configStore", configStore).imageZoom,
            imagePan: store_get($$store_subs ??= {}, "$configStore", configStore).imagePan,
            playAudio: store_get($$store_subs ??= {}, "$configStore", configStore).playAudio,
            onVideoWaiting: async () => {
              await progressBar.pause();
              clearTimeout(videoStallTimeout);
              if (userPaused) return;
              videoStallTimeout = window.setTimeout(
                () => {
                  if (!userPaused) {
                    console.warn("Video stalled, skipping...");
                    handleDone(false, true);
                  }
                },
                Math.max(5e3, Math.min(VIDEO_STALL_MS, currentDuration * 1e3))
              );
            },
            onVideoPlaying: async () => {
              consecutiveErrorSkips = 0;
              clearTimeout(videoStallTimeout);
              if (!userPaused) {
                await progressBar.play();
              }
            },
            onAssetError: async () => {
              if (errorSkipScheduled) return;
              errorSkipScheduled = true;
              consecutiveErrorSkips++;
              if (consecutiveErrorSkips > 10) {
                error = true;
                errorMessage = "Too many consecutive asset load failures. Please check your network or server connection.";
                errorSkipScheduled = false;
                return;
              }
              await handleDone(false, true);
              errorSkipScheduled = false;
            }
          }
        ]));
        $$renderer3.push(`<!----></div> `);
        Keyboard_shortcuts($$renderer3, { next, back, pause });
        $$renderer3.push(`<!----> `);
        if (layout() !== "grid") {
          $$renderer3.push("<!--[0-->");
          Wheel_steps($$renderer3);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--> `);
        if (assetsState.loaded && !store_get($$store_subs ??= {}, "$slideshowWaits", slideshowWaits)) {
          $$renderer3.push("<!--[0-->");
          Swipes($$renderer3);
          $$renderer3.push(`<!----> `);
          Click_controls($$renderer3, { next, back, pause: togglePause, paused: userPaused });
          $$renderer3.push(`<!---->`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--> `);
        Progress_bar($$renderer3, {
          duration: currentDuration,
          onDone: handleDone,
          get status() {
            return progressBarStatus;
          },
          set status($$value) {
            progressBarStatus = $$value;
            $$settled = false;
          }
        });
        $$renderer3.push(`<!---->`);
      } else {
        $$renderer3.push("<!--[-1-->");
        LoadingElement($$renderer3);
      }
      $$renderer3.push(`<!--]--> `);
      Cache_message($$renderer3, { waiting: isHandlingAssetTransition && !splashEnding });
      $$renderer3.push(`<!----></section>`);
    }
    do {
      $$settled = true;
      $$inner_renderer = $$renderer2.copy();
      $$render_inner($$inner_renderer);
    } while (!$$settled);
    $$renderer2.subsume($$inner_renderer);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
const gridPhotoCount = writable(0);
function Grid_page($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    const authsecret = page.url.searchParams.get("authsecret");
    if (authsecret && authsecret != store_get($$store_subs ??= {}, "$authSecretStore", authSecretStore)) authSecretStore.set(authsecret);
    init();
    const COPY_SIZES = [400, 800, Infinity];
    const wantedLayout = () => gridLayout(store_get($$store_subs ??= {}, "$configStore", configStore), window.innerWidth, window.innerHeight);
    let layout = wantedLayout();
    const columns = derived(() => layout.columns);
    const rows = derived(() => layout.rows);
    const cellCount = derived(() => columns() * rows());
    const step = derived(() => layout.doubles === "tall" ? columns() : 1);
    const MAX_WAITING = 8;
    const MAX_PAGES = 10;
    const DOWNLOADS = 6;
    let tiles = [];
    const timing = derived(() => gridTiming(store_get($$store_subs ??= {}, "$configStore", configStore), tiles.length));
    const fadeMs = derived(() => timing().fade * 1e3);
    let status = ProgressBarStatus.Playing;
    let authError = false;
    let failed = false;
    let waiting = false;
    let behind = false;
    let queue = [];
    let ready = [];
    let filling;
    let fillAgain = false;
    let fetching;
    let repeats = false;
    let stopped = false;
    let order = [];
    let busyUntil = [];
    let changedAt = [];
    let history = [];
    let pages = [];
    let nextId = 1;
    const leaving = /* @__PURE__ */ new Map();
    let sinceNarrow = 0;
    let timer;
    function wantedSpan(asset) {
      const double = layout.doubles === "wide" ? isWideAsset(asset) : layout.doubles === "tall" && isTallAsset(asset);
      return double ? 2 : 1;
    }
    function wantedSize(asset) {
      const double = wantedSpan(asset) === 2;
      const width = window.innerWidth / columns() * (double && layout.doubles === "wide" ? 2 : 1);
      const height = window.innerHeight / rows() * (double && layout.doubles === "tall" ? 2 : 1);
      const pixels = Math.max(width, height) * window.devicePixelRatio * 1.5;
      return COPY_SIZES.find((size) => pixels <= size);
    }
    async function download(asset) {
      const size = wantedSize(asset);
      const address = getAssetStreamUrl(asset.id, store_get($$store_subs ??= {}, "$clientIdentifierStore", clientIdentifierStore));
      const blob = await downloadPhoto(async () => {
        const res = await fetch(size === Infinity ? address : `${address}&size=${size}`, {
          headers: {
            Authorization: "Bearer " + store_get($$store_subs ??= {}, "$authSecretStore", authSecretStore)
          }
        });
        if (!res.ok) throw new Error(`Photo ${asset.id}: status ${res.status}`);
        return res.blob();
      });
      const url = URL.createObjectURL(blob);
      const image = new Image();
      image.src = url;
      await image.decode();
      return { asset, url, size };
    }
    function inUse() {
      const ids = new Set(ready.map((x) => x.asset.id));
      for (const tile of tiles) ids.add(tile.photo.asset.id);
      return ids;
    }
    function fetchMore() {
      fetching ??= requestAssets().finally(() => fetching = void 0);
      return fetching;
    }
    async function requestAssets() {
      const res = await getAssets({
        clientIdentifier: store_get($$store_subs ??= {}, "$clientIdentifierStore", clientIdentifierStore)
      });
      if (res.status != 200) {
        authError = res.status == 401;
        throw new Error(`Asset list: status ${res.status}`);
      }
      const used = inUse();
      queue = [...queue.filter((asset) => !used.has(asset.id)), ...res.data];
    }
    function needed() {
      return cellCount() - ready.length;
    }
    function checkWaiting() {
      if (needed() <= 0) behind = false;
      waiting = behind || false || needed() > 0;
    }
    function fill() {
      fillAgain = true;
      filling ??= (async () => {
        while (fillAgain && !stopped) {
          fillAgain = false;
          await downloadNeeded();
        }
        filling = void 0;
        behind = false;
        waiting = false;
      })();
      checkWaiting();
      return filling;
    }
    async function downloadNeeded() {
      try {
        let fetches = 0;
        const pending = /* @__PURE__ */ new Map();
        const worker = async () => {
          while (!stopped) {
            if (pending.size >= needed()) {
              if (!pending.size) return;
              await Promise.race(pending.values()).catch(() => {
              });
              continue;
            }
            const used = inUse();
            let index = queue.findIndex((x) => !used.has(x.id) && !pending.has(x.id));
            if (index < 0 && repeats && queue.length) index = 0;
            if (index < 0) {
              if (!fetching && ++fetches > Math.ceil(cellCount() / 25) + 4) {
                if (repeats || !queue.length) return;
                repeats = true;
                fetches = 0;
                continue;
              }
              await fetchMore();
              continue;
            }
            const [asset] = queue.splice(index, 1);
            if (queue.length < 1 / timing().gap) fetchMore().catch(() => {
            });
            const downloading = download(asset);
            pending.set(asset.id, downloading);
            try {
              const photo = await downloading;
              if (stopped) ;
              ready.push(photo);
              sinceNarrow = wantedSpan(asset) === 1 ? 0 : sinceNarrow + 1;
              fetches = 0;
              fillEmptyCells(MAX_WAITING);
              checkWaiting();
            } catch (err) {
              console.warn("Skipping photo:", err);
            } finally {
              pending.delete(asset.id);
            }
          }
        };
        await Promise.all(Array.from({ length: DOWNLOADS }, worker));
      } catch (err) {
        console.warn(err);
        failed = true;
      }
    }
    function owners() {
      const covering = Array(cellCount()).fill(void 0);
      for (const tile of tiles) {
        covering[tile.cell] = tile;
        if (tile.span === 2) covering[tile.cell + step()] = tile;
      }
      return covering;
    }
    function show(added) {
      const covered = new Set(added.flatMap(({ cell, span }) => span === 2 ? [cell, cell + step()] : [cell]));
      const removed = tiles.filter((tile) => covered.has(tile.cell) || tile.span === 2 && covered.has(tile.cell + step()));
      const kind = removed.length ? pickKind(store_get($$store_subs ??= {}, "$configStore", configStore).transition) : "crossfade";
      for (const { id } of removed) leaving.set(id, kind);
      tiles = [
        ...tiles.filter((tile) => !removed.includes(tile)),
        ...added.map((tile) => ({
          ...tile,
          id: nextId++,
          kind,
          zoomIn: Math.random() < 0.5,
          direction: Math.floor(Math.random() * 4)
        }))
      ];
      const now2 = performance.now();
      for (const cell of covered) {
        changedAt[cell] = now2;
        busyUntil[cell] = now2 + Math.max(fadeMs(), 50);
      }
      for (const { id, photo } of removed) {
        window.setTimeout(
          () => {
            URL.revokeObjectURL(photo.url);
            leaving.delete(id);
          },
          fadeMs() + 500
        );
      }
      return removed;
    }
    const beside = (a, b) => b >= 0 && b < cellCount() && (layout.doubles === "tall" || Math.floor(a / columns()) === Math.floor(b / columns()));
    function partner(cell, isFree) {
      const sides = Math.random() < 0.5 ? [cell + step(), cell - step()] : [cell - step(), cell + step()];
      return sides.find((side) => beside(cell, side) && isFree(side)) ?? -1;
    }
    function placeAt(cell, covering, now2) {
      const idle = (i) => (busyUntil[i] ?? 0) <= now2;
      const tile = covering[cell];
      const first = tile?.cell ?? cell;
      if (!idle(first) || tile?.span === 2 && !idle(first + step())) return;
      const narrow = ready.filter((photo) => wantedSpan(photo.asset) === 1);
      for (const photo of ready) {
        if (tile?.span === 2) {
          if (wantedSpan(photo.asset) === 2) return [{ cell: first, span: 2, photo }];
          if (narrow.length > 1) {
            return narrow.slice(0, 2).map((x, i) => ({ cell: first + i * step(), span: 1, photo: x }));
          }
        } else if (wantedSpan(photo.asset) === 1) {
          return [{ cell, span: 1, photo }];
        } else {
          const other = partner(cell, (i) => covering[i]?.span !== 2 && idle(i));
          if (other >= 0) return [{ cell: Math.min(cell, other), span: 2, photo }];
          const alone = partner(cell, (i) => covering[i]?.span !== 2) < 0;
          if (alone && sinceNarrow > 20) return [{ cell, span: 1, photo }];
        }
      }
    }
    function newRound() {
      const chance = timing().time * 1e3 * 0.3;
      return Array.from({ length: cellCount() }, (_, cell) => ({ cell, turn: (changedAt[cell] ?? 0) + Math.random() * chance })).sort((a, b) => a.turn - b.turn).map(({ cell }) => cell);
    }
    function change() {
      const now2 = performance.now();
      if (!ready.length) behind = true;
      for (let pass = 0; pass < 2 && ready.length; pass++) {
        if (pass || !order.length) order = newRound();
        for (const cell of order) {
          const added = placeAt(cell, owners(), now2);
          if (!added) continue;
          const used = added.map((x) => x.photo);
          ready = ready.filter((photo) => !used.includes(photo));
          history.push(show(added).map((old) => ({ cell: old.cell, span: old.span, asset: old.photo.asset })));
          const covered = added.flatMap((x) => x.span === 2 ? [x.cell, x.cell + step()] : [x.cell]);
          order = order.filter((x) => !covered.includes(x));
          pass = 2;
          break;
        }
      }
      if (history.length > MAX_PAGES * cellCount()) history.shift();
      fill();
    }
    function stopTimer() {
      window.clearTimeout(timer);
      timer = void 0;
    }
    function schedule(from = performance.now()) {
      stopTimer();
      if (store_get($$store_subs ??= {}, "$slideshowWaits", slideshowWaits) || status === ProgressBarStatus.Paused) return;
      const due = Math.max(from + timing().gap * 1e3, performance.now());
      timer = window.setTimeout(
        () => {
          change();
          schedule(due);
        },
        due - performance.now()
      );
    }
    function pause() {
      showPause(status === ProgressBarStatus.Paused ? "play" : "pause");
      togglePause();
    }
    function togglePause() {
      status = status === ProgressBarStatus.Paused ? ProgressBarStatus.Playing : ProgressBarStatus.Paused;
      schedule();
    }
    const placesOf = (shown) => shown.map(({ cell, span, photo }) => ({ cell, span, asset: photo.asset }));
    async function turn(way, load) {
      return;
    }
    function next() {
      turn();
    }
    function previousPage() {
      const last = pages.at(-1);
      if (last) return { ...last, pages: pages.slice(0, -1) };
      let places = placesOf(tiles);
      const older = [...history];
      const undone = /* @__PURE__ */ new Set();
      while (older.length && undone.size < cellCount()) {
        const replaced = older.pop();
        const cells = new Set(replaced.flatMap((x) => cellsOf(x)));
        places = [
          ...places.filter((x) => !cellsOf(x).some((cell) => cells.has(cell))),
          ...replaced
        ];
        for (const cell of cells) undone.add(cell);
      }
      return undone.size ? { places, history: older, pages } : void 0;
    }
    const cellsOf = ({ cell, span }) => span === 2 ? [cell, cell + step()] : [cell];
    function back() {
      const previous = previousPage();
      if (!previous) return;
      turn();
    }
    function fillEmptyCells(waiting2) {
      return;
    }
    $$renderer2.push(`<section${attr_class("fixed grid h-dvh-safe w-screen touch-none bg-frame-secondary", void 0, { "cursor-none": true })}>`);
    if (failed) {
      $$renderer2.push("<!--[0-->");
      Error_element($$renderer2, {
        authError,
        message: authError ? "" : "No photos could be loaded."
      });
    } else {
      $$renderer2.push("<!--[-1-->");
      $$renderer2.push(`<div id="image_grid" class="absolute isolate grid h-dvh-safe w-screen overflow-hidden"${attr_style(`gap: ${stringify(store_get($$store_subs ??= {}, "$configStore", configStore).borderSize ?? 2)}px; grid-template-columns: repeat(${stringify(columns())}, minmax(0, 1fr)); grid-template-rows: repeat(${stringify(rows())}, minmax(0, 1fr));`)}><!---->`);
      {
        $$renderer2.push(`<!--[-->`);
        const each_array = ensure_array_like(tiles);
        for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
          let { id, cell, span, photo, kind, zoomIn, direction } = each_array[$$index];
          const movement = gridMovement(store_get($$store_subs ??= {}, "$configStore", configStore), zoomIn, direction);
          $$renderer2.push(`<div class="min-h-0 min-w-0 overflow-hidden"${attr_style(`grid-row: ${stringify(Math.floor(cell / columns()) + 1)} / span ${stringify(layout.doubles === "tall" ? span : 1)}; grid-column: ${stringify(cell % columns() + 1)} / span ${stringify(layout.doubles === "tall" ? 1 : span)}; z-index: ${stringify(id)};`)}${attr("data-span", span)}${attr("data-photo", photo.asset.id)}><div class="h-full w-full bg-frame-secondary"><img${attr_class(`h-full w-full ${store_get($$store_subs ??= {}, "$configStore", configStore).imageFill ? "object-cover" : "object-contain"}`, "svelte-1q38pwf", {
            "moving": movement,
            "still": status === ProgressBarStatus.Paused || store_get($$store_subs ??= {}, "$slideshowWaits", slideshowWaits)
          })}${attr("src", photo.url)}${attr("alt", photo.asset.originalFileName)}${attr_style("", { "--from": movement?.from, "--to": movement?.to })}/></div></div>`);
        }
        $$renderer2.push(`<!--]-->`);
      }
      $$renderer2.push(`<!----></div> `);
      {
        $$renderer2.push("<!--[0-->");
        LoadingElement($$renderer2);
      }
      $$renderer2.push(`<!--]--> `);
      Cache_message($$renderer2, { waiting });
      $$renderer2.push(`<!----> `);
      Keyboard_shortcuts($$renderer2, { next, back, pause });
      $$renderer2.push(`<!----> `);
      {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]-->`);
    }
    $$renderer2.push(`<!--]--></section>`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
const highHeel = "M4.6 2.6C3 3.7 2 5.3 2 7.2C2 9.6 2.9 11.6 3 14.5L3.3 21H4.3L4.6 13.4C4.7 11.9 5.9 11.6 7 12.7C8.6 14.3 9 16.5 10.2 18.6C11.2 20.4 12.5 21 14.5 21C17 21 19.8 20.8 21.9 20.3C22.9 20 22.8 18.9 21.8 18.5L16.6 16.2C15.6 17.4 13.2 17.4 12.1 15.8C9.9 12.4 8.6 6.4 4.6 2.6Z";
const partyPopper = "M8.1 7.6L5.5 13.2C6.6 15.4 8.7 17.5 10.8 18.5L16.4 15.9C15.5 12.3 11.7 8.5 8.1 7.6ZM4.7 14.9L2.1 20.5C1.8 21.3 2.7 22.2 3.5 21.9L9.1 19.3C7.3 18.2 5.7 16.6 4.7 14.9ZM10.6 2L12.2 1.6C13.2 4 13 6.3 11.7 8.4L10.3 7.5C11.3 5.8 11.4 4 10.6 2ZM13 10L18.8 4.2L20 5.4L14.2 11.2ZM15.6 12.4C17.7 11 20 10.8 22.4 11.8L22 13.4C20 12.6 18.2 12.7 16.5 13.8ZM16 1.8A1.2 1.2 0 1 0 16 4.2A1.2 1.2 0 1 0 16 1.8ZM21 7.2A1.2 1.2 0 1 0 21 9.6A1.2 1.2 0 1 0 21 7.2ZM6.2 2.8A1.2 1.2 0 1 0 6.2 5.2A1.2 1.2 0 1 0 6.2 2.8ZM20 16.4A1.2 1.2 0 1 0 20 18.8A1.2 1.2 0 1 0 20 16.4Z";
const ALL = [
  { id: "favorite", name: "Favorite", icon: mdiHeart, outline: mdiHeartOutline, key: "f", colors: ["#ff2d46", "#ff7a8a"] },
  { id: "architecture", name: "Architecture", icon: mdiBank, outline: mdiBankOutline, colors: ["#b08a5b", "#dcc3a1"] },
  { id: "animals", name: "Animals", icon: mdiPaw, outline: mdiPawOutline, colors: ["#a8693a", "#d9a67e"] },
  { id: "events", name: "Events", icon: mdiCalendarStar, outline: mdiCalendarStarOutline, colors: ["#4f63f0", "#a5b0fa"] },
  { id: "food", name: "Food & Drink", icon: mdiSilverwareForkKnife, colors: ["#f2b01e", "#ffdb85"] },
  { id: "jewelry", name: "Jewelry", icon: mdiRing, key: "j", colors: ["#19bfd3", "#93e6ef"] },
  { id: "landscape", name: "Landscape", icon: mdiImageFilterHdr, outline: mdiImageFilterHdrOutline, colors: ["#2fb55c", "#8edda8"] },
  { id: "macro", name: "Macro", icon: mdiFlower, outline: mdiFlowerOutline, colors: ["#f0559f", "#fab0d2"] },
  { id: "party", name: "Party", icon: partyPopper, key: "p", colors: ["#c04df0", "#e2a8fa"] },
  { id: "portraits", name: "Portraits", icon: mdiAccount, outline: mdiAccountOutline, colors: ["#e8745a", "#f7b9aa"] },
  { id: "travel", name: "Travel", icon: mdiBagSuitcase, outline: mdiBagSuitcaseOutline, colors: ["#12a594", "#83dbd0"] },
  { id: "transportation", name: "Transportation", icon: mdiCar, outline: mdiCarOutline, colors: ["#2f8dff", "#8cc0ff"] },
  { id: "shoes", name: "Fashion", icon: highHeel, key: "s", colors: ["#f58a1f", "#ffc585"] }
];
const favoriteTypes = (inUse) => (inUse ?? ["favorite"]).flatMap((id) => ALL.find((x) => x.id === id) ?? []);
const pageFilter = (filter) => (filter ?? []).filter((id) => id !== "favorite");
const favoriteType = (id) => ALL.find((x) => x.id === id);
function nextMark(mark, inUse) {
  const ids = favoriteTypes(inUse).map(({ id }) => id);
  return ids[ids.indexOf(mark) + 1] ?? "";
}
function markLabel(mark, inUse, of = "") {
  const next = favoriteType(nextMark(mark, inUse))?.name;
  const now2 = favoriteType(mark)?.name;
  return `${of ? `${of}: ` : ""}${now2 ? `${now2}. ` : ""}${next ? `Mark as ${next}` : "Remove the mark"}`;
}
function Mark($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    let { mark, size, given = false, splash = true } = $$props;
    const BITS = Array.from({ length: 12 }, (_, i) => ({ angle: i * 30, symbol: i % 3 === 0, color: i % 2 }));
    const type = derived(() => favoriteType(mark));
    const first = derived(() => favoriteTypes(store_get($$store_subs ??= {}, "$configStore", configStore).favoriteTypes)[0]);
    if (type() && given) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<!---->`);
      {
        $$renderer2.push(`<span class="given svelte-qfq8nr"${attr_style(`font-size: ${stringify(size)}; --color: ${stringify(type().colors[0])}`)}><span class="swell svelte-qfq8nr">`);
        Icon($$renderer2, {
          path: type().outline ?? type().icon,
          outlined: !type().outline,
          ariaHidden: true
        });
        $$renderer2.push(`<!----> <span class="fill svelte-qfq8nr">`);
        Icon($$renderer2, { path: type().icon, ariaHidden: true });
        $$renderer2.push(`<!----></span> <span class="fill colored svelte-qfq8nr">`);
        Icon($$renderer2, { path: type().icon, ariaHidden: true });
        $$renderer2.push(`<!----></span></span> `);
        if (splash) {
          $$renderer2.push("<!--[0-->");
          $$renderer2.push(`<!--[-->`);
          const each_array = ensure_array_like(BITS);
          for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
            let { angle, symbol, color } = each_array[$$index];
            $$renderer2.push(`<span class="bit svelte-qfq8nr"${attr_style(`--angle: ${stringify(angle)}deg; color: ${stringify(type().colors[color])}`)}>`);
            if (symbol) {
              $$renderer2.push("<!--[0-->");
              Icon($$renderer2, { path: type().icon, size: "0.34em", ariaHidden: true });
            } else {
              $$renderer2.push("<!--[-1-->");
              $$renderer2.push(`<span class="dot svelte-qfq8nr"></span>`);
            }
            $$renderer2.push(`<!--]--></span>`);
          }
          $$renderer2.push(`<!--]-->`);
        } else {
          $$renderer2.push("<!--[-1-->");
        }
        $$renderer2.push(`<!--]--></span>`);
      }
      $$renderer2.push(`<!---->`);
    } else if (type()) {
      $$renderer2.push("<!--[1-->");
      Icon($$renderer2, { path: type().icon, size, ariaHidden: true });
    } else {
      $$renderer2.push("<!--[-1-->");
      Icon($$renderer2, {
        path: first().outline ?? first().icon,
        outlined: !first().outline,
        size,
        ariaHidden: true
      });
    }
    $$renderer2.push(`<!--]-->`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
function Index_line($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let { shown, present = void 0 } = $$props;
    const PROGRESS_MS = 1e3;
    const END_MS = 1e4;
    let job = void 0;
    let ended = "";
    let stopping = false;
    let gone = false;
    let timer;
    const photos = (number) => `${number.toLocaleString()} ${number === 1 ? "photo" : "photos"}`;
    function say(text) {
      job = void 0;
      ended = text;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ended = "", END_MS);
    }
    async function follow(started) {
      let now2 = started;
      stopping = false;
      ended = "";
      for (let missed = 0; now2.running; ) {
        job = now2;
        await new Promise((resolve) => window.setTimeout(resolve, PROGRESS_MS));
        try {
          now2 = await getJob("index");
          missed = 0;
        } catch (err) {
          if (++missed >= 10) return say(err.message);
        }
      }
      const { total, done, failed, reason } = now2;
      if (now2.id !== started.id || gone) return job = void 0;
      const all = done + failed >= total;
      say([
        all ? `${photos(done)} indexed.` : `Stopped after ${photos(done)}.`,
        all && failed ? `${photos(failed)} could not be read.` : "",
        !all && reason ? `${reason}.` : ""
      ].join(" "));
    }
    async function resume() {
      const now2 = await getJob("index").catch(() => void 0);
      if (now2?.running && !job && !gone) follow(now2);
    }
    if (job) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<div id="index-line" data-bar=""${attr_class("line svelte-jm60jy", void 0, { "away": !shown })} role="status"><span class="svelte-jm60jy">Indexing: ${escape_html((job.done + job.failed).toLocaleString())} of ${escape_html(photos(job.total))}</span> <button type="button"${attr("disabled", stopping, true)} class="svelte-jm60jy">${escape_html(stopping ? "Stopping" : "Stop")}</button></div>`);
    } else if (ended) {
      $$renderer2.push("<!--[1-->");
      $$renderer2.push(`<div id="index-line" data-bar="" class="line svelte-jm60jy" role="status"><span class="svelte-jm60jy">${escape_html(ended)}</span></div>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]-->`);
    bind_props($$props, { present, follow, resume });
  });
}
const GAP = 3;
const MIN_SIZE$1 = 2;
const MAX_SIZE$1 = 24;
const MIN_TILE = 98;
const PHONE = 500;
const PHONE_TILES = 5;
const SECTION_GAP = 16;
const columnsFor = (size, width, height) => Math.max(1, Math.round(width * size / (Math.max(width, height) || 1)));
function sizeSteps(width, height) {
  const [short, long] = [Math.min(width, height), Math.max(width, height)];
  const fitting = short && short <= PHONE ? Math.round(PHONE_TILES * long / short) : Math.floor(long / MIN_TILE);
  const most = Math.max(MIN_SIZE$1, Math.min(MAX_SIZE$1, fitting));
  const steps = [];
  for (let size = MIN_SIZE$1; size <= most; size++) {
    const columns = columnsFor(size, width, height);
    if (!steps.length || columns > columnsFor(steps[steps.length - 1], width, height)) steps.push(size);
  }
  return steps;
}
function stepOf(size, steps, width, height) {
  const columns = columnsFor(size, width, height);
  return Math.max(0, steps.findLastIndex((step) => columnsFor(step, width, height) <= columns));
}
function section(top, width, columns, count) {
  const tile = (width - GAP * (columns - 1)) / columns;
  return {
    top,
    columns,
    tile,
    count,
    height: Math.ceil(count / columns) * (tile + GAP)
  };
}
function galleryLayout(size, counts, { width, height, above, below, heading }) {
  const columns = columnsFor(size, width, height);
  let end = above;
  const sections = counts.map((count) => {
    const top = end + (count ? (end > above ? SECTION_GAP : 0) + heading : 0);
    const added = section(top, width, columns, count);
    end = top + added.height;
    return added;
  });
  return { sections, height: end + below };
}
function tilesBetween({ top, columns, tile, count }, from, to) {
  const row = tile + GAP;
  const first = Math.max(0, Math.floor((from - top) / row)) * columns;
  const last = Math.min(count, Math.max(0, Math.ceil((to - top) / row)) * columns);
  return Array.from({ length: Math.max(0, last - first) }, (_, i) => {
    const index = first + i;
    return {
      index,
      x: index % columns * row,
      y: top + Math.floor(index / columns) * row
    };
  });
}
const ONE_BUTTON = "(max-width: 599px), (pointer: coarse) and (max-height: 599px)";
const KEY = "folderSizes";
function read() {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return new Map(stored.filter((x) => Array.isArray(x) && typeof x[0] === "string" && Number.isInteger(x[1])));
  } catch {
    return /* @__PURE__ */ new Map();
  }
}
read();
function Gallery_page($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    const MIN_NAMED = 60;
    const MIN_FOLDER_ICON = 90;
    const HEADING = 2;
    let folder = { path: [], folders: [], photos: [] };
    const home = store_get($$store_subs ??= {}, "$videosOpen", videosOpen);
    let videos = home;
    const wordFor = (video) => video ? "video" : "photo";
    const word = derived(() => wordFor(videos));
    let width = 0;
    let height = 0;
    let scrolled = 0;
    let chosen = /* @__PURE__ */ new Set();
    const chosenCount = derived(() => chosen.size);
    let size = store_get($$store_subs ??= {}, "$configStore", configStore).gallerySize ?? 8;
    const steps = derived(() => sizeSteps(width, height));
    const step = derived(() => stepOf(size, steps(), width, height));
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const isNarrow = derived(() => width <= 640);
    const secondRow = derived(() => isNarrow() && (chosenCount() > 0 || store_get($$store_subs ??= {}, "$inFavorites", inFavorites)));
    const oneButton = new MediaQuery(ONE_BUTTON);
    const buttons = derived(() => (oneButton.current ? 1 : store_get($$store_subs ??= {}, "$modes", modes).length) + 1);
    const taken = derived(() => 0.6 + buttons() * (isNarrow() ? 2.6 : 3) + (isNarrow() ? 2.4 : 6.6 + (store_get($$store_subs ??= {}, "$inFavorites", inFavorites) ? 11.4 : 0) + (chosenCount() ? 20.8 : 0)));
    const halfNotice = window.matchMedia("(hover: none) and (pointer: coarse)").matches ? 8.8 : 11.6;
    const crowded = derived(() => isNarrow() || width / 2 + halfNotice * rem > width - taken() * rem);
    const above = derived(() => ((secondRow() ? 2.8 : 0) + 3.6) * rem);
    const below = 5 * rem;
    let flat = store_get($$store_subs ??= {}, "$configStore", configStore).favoritesFlat === true;
    const heading = derived(() => store_get($$store_subs ??= {}, "$searchOpen", searchOpen) || store_get($$store_subs ??= {}, "$inFavorites", inFavorites) && !flat ? HEADING * rem : 0);
    const groups = derived(() => {
      const { folders, photos } = folder;
      if (!store_get($$store_subs ??= {}, "$searchOpen", searchOpen)) {
        return [
          { title: "Favorite Folders", count: folders.length },
          {
            title: videos ? "Favorite Videos" : "Favorite Photos",
            count: photos.length
          }
        ];
      }
      const [inFolders, files] = [folders, photos].map((list2) => list2.filter((x) => x.video).length);
      return [
        { title: "Photo Folders", count: folders.length - inFolders },
        { title: "Video Folders", count: inFolders },
        { title: "Photos", count: photos.length - files },
        { title: "Videos", count: files }
      ];
    });
    const layout = derived(() => galleryLayout(steps()[step()], groups().map((x) => x.count), { width, height, above: above(), below, heading: heading() }));
    function between(from, to) {
      let before2 = 0;
      return layout().sections.slice(from, to).flatMap((section2) => {
        const first = before2;
        before2 += section2.count;
        const near = tilesBetween(section2, scrolled - height / 2, scrolled + height * 2);
        return near.map((x) => ({ ...x, index: first + x.index, tile: section2.tile }));
      });
    }
    const folderTiles = derived(() => between(0, layout().sections.length / 2));
    const photoTiles = derived(() => between(layout().sections.length / 2, layout().sections.length));
    const filter = derived(() => pageFilter(store_get($$store_subs ??= {}, "$configStore", configStore).favoriteFilter));
    let justMarked = /* @__PURE__ */ new Set();
    const typesInUse = derived(() => favoriteTypes(store_get($$store_subs ??= {}, "$configStore", configStore).favoriteTypes));
    const isLeaving = (mark) => (store_get($$store_subs ??= {}, "$inFavorites", inFavorites) || searchesFavorites(store_get($$store_subs ??= {}, "$searchOpen", searchOpen))) && (!mark || filter().length > 0 && !filter().includes(mark));
    const chosenItems = derived(() => ({
      folders: chosen.size ? folder.folders.filter((x) => chosen.has(x.id)) : [],
      photos: chosen.size ? folder.photos.filter((x) => chosen.has(x.id)) : []
    }));
    const chosenMark = derived(() => {
      const marks = new Set([...chosenItems().folders, ...chosenItems().photos].map((x) => x.mark));
      return marks.size === 1 ? [...marks][0] : "";
    });
    const chosenVideos = derived(() => [...chosenItems().folders, ...chosenItems().photos].filter((x) => x.video).length);
    const canDeleteChosen = derived(() => !chosenVideos() || chosenVideos() === chosenCount() && !chosenItems().folders.length);
    let marking2 = false;
    let canDelete = false;
    const deletable = derived(() => canDelete);
    let trashed = /* @__PURE__ */ new Set();
    let closing = false;
    let holdingTrash = "";
    let indexLineShown = false;
    const touchOnly = window.matchMedia("(hover: none)").matches;
    let zoomVisible = true;
    const held = derived(() => chosen.size > 0 || false || false);
    const topShown = derived(() => store_get($$store_subs ??= {}, "$galleryBars", galleryBars) || held());
    const zoomShown = derived(() => zoomVisible);
    let caching = false;
    store_get($$store_subs ??= {}, "$removedPhotos", removedPhotos);
    let names = store_get($$store_subs ??= {}, "$configStore", configStore).galleryNames !== false;
    function checkbox($$renderer3, id, name) {
      const checked = chosen.has(id);
      $$renderer3.push(`<button type="button" role="checkbox"${attr_class("corner check svelte-yxglnd", void 0, { "shown": chosen.size })} data-bar=""${attr("aria-checked", checked)}${attr("aria-label", `Select ${stringify(name)}`)}>`);
      Icon($$renderer3, {
        path: checked ? mdiCheckboxMarked : mdiCheckboxBlankOutline,
        size: "1.1rem",
        ariaHidden: true
      });
      $$renderer3.push(`<!----></button>`);
    }
    let $$settled = true;
    let $$inner_renderer;
    function $$render_inner($$renderer3) {
      $$renderer3.push(`<section id="gallery"${attr_class("fixed inset-0 z-150 bg-frame-secondary text-frame-primary svelte-yxglnd", void 0, {
        "undo-line": store_get($$store_subs ??= {}, "$undoLineShown", undoLineShown),
        "index-line": indexLineShown
      })} aria-label="Gallery"${attr_style("", { "--button-count": buttons() })}><div id="gallery-list" tabindex="-1"${attr_class("relative h-full overflow-x-hidden overflow-y-scroll overscroll-contain outline-none svelte-yxglnd", void 0, { "selecting": chosen.size, "tools": names, "closing": closing })}><div class="relative svelte-yxglnd"${attr_style(`height: ${stringify(layout().height)}px`)}>`);
      if (heading()) {
        $$renderer3.push("<!--[0-->");
        $$renderer3.push(`<!--[-->`);
        const each_array = ensure_array_like(groups());
        for (let i = 0, $$length = each_array.length; i < $$length; i++) {
          let { title, count } = each_array[i];
          if (count) {
            $$renderer3.push("<!--[0-->");
            $$renderer3.push(`<h2${attr_style(`top: ${stringify(layout().sections[i].top - heading())}px; height: ${stringify(heading())}px`)} class="svelte-yxglnd">${escape_html(title)}</h2>`);
          } else {
            $$renderer3.push("<!--[-1-->");
          }
          $$renderer3.push(`<!--]-->`);
        }
        $$renderer3.push(`<!--]-->`);
      } else {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--> <!--[-->`);
      const each_array_1 = ensure_array_like(folderTiles());
      for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
        let { index, x, y, tile } = each_array_1[$$index_1];
        const { id, name, count, cover, mark, where, source, video } = folder.folders[index];
        $$renderer3.push(`<div${attr_class("cell svelte-yxglnd", void 0, { "leaving": isLeaving(mark), "trashed": trashed.has(id) })}${attr("data-cell", id)} data-hold=""${attr_style(`left: ${stringify(x)}px; top: ${stringify(y)}px; width: ${stringify(tile)}px; height: ${stringify(tile)}px;`)}><button type="button" class="tile svelte-yxglnd"${attr("data-folder", id)}${attr("title", where ?? (source ? `${name} (${source})` : name))}><img alt="" draggable="false" class="svelte-yxglnd"/> <span class="name svelte-yxglnd">`);
        if (tile >= MIN_FOLDER_ICON) {
          $$renderer3.push("<!--[0-->");
          Icon($$renderer3, {
            path: mdiFolderOutline,
            size: "0.75rem",
            class: "flex-none",
            ariaHidden: true
          });
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--> <span class="min-w-0 flex-auto truncate svelte-yxglnd">`);
        if (names) {
          $$renderer3.push("<!--[0-->");
          $$renderer3.push(`${escape_html(name)}`);
          if (source) {
            $$renderer3.push("<!--[0-->");
            $$renderer3.push(`<span class="source svelte-yxglnd">${escape_html(source)}</span>`);
          } else {
            $$renderer3.push("<!--[-1-->");
          }
          $$renderer3.push(`<!--]-->`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--></span> <span class="flex-none svelte-yxglnd">${escape_html(count.toLocaleString())}</span></span></button> `);
        checkbox($$renderer3, id, name);
        $$renderer3.push(`<!----> <button type="button"${attr_class("corner heart svelte-yxglnd", void 0, {
          "on": mark && (!store_get($$store_subs ??= {}, "$inFavorites", inFavorites) || typesInUse().length > 1),
          "given": justMarked.has(id)
        })} data-bar=""${attr("aria-label", markLabel(mark, store_get($$store_subs ??= {}, "$configStore", configStore).favoriteTypes, name))}${attr("title", markLabel(mark, store_get($$store_subs ??= {}, "$configStore", configStore).favoriteTypes))}>`);
        Mark($$renderer3, {
          mark,
          size: "1.1rem",
          given: justMarked.has(id),
          splash: justMarked.size === 1
        });
        $$renderer3.push(`<!----></button> `);
        if (deletable() && !video) {
          $$renderer3.push("<!--[0-->");
          $$renderer3.push(`<button type="button" class="corner trash svelte-yxglnd" data-bar=""${attr("aria-label", `Delete the folder ${stringify(name)}`)} title="Delete this folder">`);
          Icon($$renderer3, { path: mdiTrashCanOutline, size: "1.1rem", ariaHidden: true });
          $$renderer3.push(`<!----></button>`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--></div>`);
      }
      $$renderer3.push(`<!--]--> <!--[-->`);
      const each_array_2 = ensure_array_like(photoTiles());
      for (let $$index_2 = 0, $$length = each_array_2.length; $$index_2 < $$length; $$index_2++) {
        let { index, x, y, tile } = each_array_2[$$index_2];
        const { id, name, mark, where, video } = folder.photos[index];
        $$renderer3.push(`<div${attr_class("cell svelte-yxglnd", void 0, {
          "leaving": !flat && isLeaving(mark),
          "trashed": trashed.has(id) || video && store_get($$store_subs ??= {}, "$videosLeaving", videosLeaving).has(id)
        })}${attr("data-cell", id)} data-hold=""${attr_style(`left: ${stringify(x)}px; top: ${stringify(y)}px; width: ${stringify(tile)}px; height: ${stringify(tile)}px;`)}><div class="tile svelte-yxglnd" role="button" tabindex="0"${attr("data-photo", video ? void 0 : id)}${attr("data-video", video ? id : void 0)}${attr("title", where ?? name)}><span class="broken svelte-yxglnd">`);
        Icon($$renderer3, {
          path: video ? mdiMovieOffOutline : mdiImageBrokenVariant,
          size: "1.6rem",
          ariaHidden: true
        });
        $$renderer3.push(`<!----></span> <img${attr("alt", name)} draggable="false" class="svelte-yxglnd"/> `);
        if (video) {
          $$renderer3.push("<!--[0-->");
          $$renderer3.push(`<span class="about svelte-yxglnd"><span class="unplayable svelte-yxglnd" title="This video can't play on this device">`);
          Icon($$renderer3, { path: mdiMovieOffOutline, size: "0.9rem", ariaHidden: true });
          $$renderer3.push(`<!----></span> <span class="length svelte-yxglnd"></span></span>`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--> `);
        if (names && tile >= MIN_NAMED) {
          $$renderer3.push("<!--[0-->");
          $$renderer3.push(`<span class="name photo svelte-yxglnd"><span class="min-w-0 truncate svelte-yxglnd">${escape_html(name)}</span></span>`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--></div> `);
        checkbox($$renderer3, id, name);
        $$renderer3.push(`<!----> <button type="button"${attr_class("corner heart svelte-yxglnd", void 0, {
          "on": mark && (!store_get($$store_subs ??= {}, "$inFavorites", inFavorites) || typesInUse().length > 1),
          "given": justMarked.has(id)
        })} data-bar=""${attr("aria-label", markLabel(mark, store_get($$store_subs ??= {}, "$configStore", configStore).favoriteTypes, name))}${attr("title", markLabel(mark, store_get($$store_subs ??= {}, "$configStore", configStore).favoriteTypes))}>`);
        Mark($$renderer3, {
          mark,
          size: "1.1rem",
          given: justMarked.has(id),
          splash: justMarked.size === 1
        });
        $$renderer3.push(`<!----></button> `);
        if (deletable()) {
          $$renderer3.push("<!--[0-->");
          $$renderer3.push(`<button type="button"${attr_class("corner trash of-photo svelte-yxglnd", void 0, { "holding": holdingTrash === id })} data-bar=""${attr("aria-label", `Delete ${stringify(name)}`)}${attr("title", video ? "Delete this video" : "Delete this photo. Hold for 2 seconds to delete its folder.")}>`);
          Icon($$renderer3, { path: mdiTrashCanOutline, size: "1.1rem", ariaHidden: true });
          $$renderer3.push(`<!----></button>`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--></div>`);
      }
      $$renderer3.push(`<!--]--></div> `);
      {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--></div> `);
      {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--> <header${attr_class("svelte-yxglnd", void 0, {
        "away": !topShown(),
        "for-path": crowded() && caching,
        "in-middle": !crowded() && caching
      })}${attr_style("", { "--half-notice": `${stringify(halfNotice)}rem` })}><div class="way svelte-yxglnd" data-bar="">`);
      if (folder.path.length > 1) {
        $$renderer3.push("<!--[0-->");
        $$renderer3.push(`<button type="button" id="gallery-up" class="tool svelte-yxglnd" aria-label="One folder up" title="One folder up">`);
        Icon($$renderer3, { path: mdiArrowUp, size: "1.4rem", ariaHidden: true });
        $$renderer3.push(`<!----></button>`);
      } else {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--> <nav aria-label="Folders above" class="svelte-yxglnd">`);
      const each_array_3 = ensure_array_like(folder.path);
      if (each_array_3.length !== 0) {
        $$renderer3.push("<!--[-->");
        for (let i = 0, $$length = each_array_3.length; i < $$length; i++) {
          let { id, name } = each_array_3[i];
          if (i) {
            $$renderer3.push("<!--[0-->");
            $$renderer3.push(`<span aria-hidden="true" class="opacity-60 svelte-yxglnd">/</span>`);
          } else {
            $$renderer3.push("<!--[-1-->");
          }
          $$renderer3.push(`<!--]--> `);
          if (i < folder.path.length - 1) {
            $$renderer3.push("<!--[0-->");
            $$renderer3.push(`<button type="button" class="crumb svelte-yxglnd">${escape_html(name)}</button>`);
          } else {
            $$renderer3.push("<!--[-1-->");
            $$renderer3.push(`<span class="crumb svelte-yxglnd" aria-current="page">${escape_html(name)}</span>`);
          }
          $$renderer3.push(`<!--]-->`);
        }
      } else {
        $$renderer3.push("<!--[!-->");
        $$renderer3.push(`<span class="crumb svelte-yxglnd">${escape_html("")}</span>`);
      }
      $$renderer3.push(`<!--]--></nav></div> `);
      if (chosen.size) {
        $$renderer3.push("<!--[0-->");
        $$renderer3.push(`<div class="chosen svelte-yxglnd" data-bar=""><span role="status" class="svelte-yxglnd">${escape_html(chosen.size.toLocaleString())} selected</span> <div class="relative svelte-yxglnd"><button type="button" id="mark-chosen" class="action svelte-yxglnd" aria-label="Mark as a type of favorite" title="Mark as a type of favorite"${attr("aria-expanded", marking2)}>`);
        Mark($$renderer3, { mark: chosenMark(), size: "1.2rem" });
        $$renderer3.push(`<!----></button> `);
        {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--></div> `);
        {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--> `);
        if (deletable() && canDeleteChosen()) {
          $$renderer3.push("<!--[0-->");
          $$renderer3.push(`<button type="button" id="delete-chosen" class="action svelte-yxglnd">Delete</button>`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--> <button type="button" id="clear-chosen" class="action svelte-yxglnd">Clear</button></div>`);
      } else {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--> `);
      if (store_get($$store_subs ??= {}, "$inFavorites", inFavorites) && !(isNarrow() && chosen.size)) {
        $$renderer3.push("<!--[0-->");
        $$renderer3.push(`<div class="flat svelte-yxglnd" data-bar="">`);
        if (!videos && (folder.folders.length || folder.photos.length)) {
          $$renderer3.push("<!--[0-->");
          $$renderer3.push(`<button type="button" id="play-favorites" class="action svelte-yxglnd" title="Slideshow of only favorites">`);
          Icon($$renderer3, { path: mdiPlay, size: "1.1rem", ariaHidden: true });
          $$renderer3.push(`<!----> Play</button>`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--> <button type="button" id="favorites-flat" class="action svelte-yxglnd"${attr("title", `Every marked ${stringify(word())}, and those in marked folders`)}${attr("aria-pressed", flat)}>All ${escape_html(word())}s</button></div>`);
      } else {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--> <button type="button" id="gallery-favorites" class="tool labeled svelte-yxglnd" data-bar="" aria-label="Favorites" title="Favorites"${attr("aria-pressed", store_get($$store_subs ??= {}, "$inFavorites", inFavorites))}>`);
      Icon($$renderer3, {
        path: store_get($$store_subs ??= {}, "$inFavorites", inFavorites) ? mdiHeart : mdiHeartOutline,
        size: "1.4rem",
        ariaHidden: true
      });
      $$renderer3.push(`<!----> `);
      if (!isNarrow() && !(chosenCount() && width <= 900)) {
        $$renderer3.push("<!--[0-->");
        $$renderer3.push(`<span class="svelte-yxglnd">Favorites</span>`);
      } else {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--></button></header> `);
      {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--> <div${attr_class("zoom svelte-yxglnd", void 0, { "away": !zoomShown() })} data-bar=""><div class="track svelte-yxglnd"><input type="range" id="gallery-size" aria-label="Size of the tiles" title="Size"${attr("min", 0)}${attr("max", steps().length - 1)}${attr("value", steps().length - 1 - step())} class="svelte-yxglnd"/></div> <button type="button" id="gallery-names" class="tool svelte-yxglnd" aria-label="Show the names"${attr("title", `Show the names${touchOnly ? " and buttons" : ""}`)}${attr("aria-pressed", names)}>`);
      Icon($$renderer3, {
        path: mdiInformationVariant,
        size: "1.4rem",
        ariaHidden: true
      });
      $$renderer3.push(`<!----></button></div> `);
      Index_line($$renderer3, {
        shown: zoomShown(),
        get present() {
          return indexLineShown;
        },
        set present($$value) {
          indexLineShown = $$value;
          $$settled = false;
        }
      });
      $$renderer3.push(`<!----> `);
      {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--> `);
      {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--></section>`);
    }
    do {
      $$settled = true;
      $$inner_renderer = $$renderer2.copy();
      $$render_inner($$inner_renderer);
    } while (!$$settled);
    $$renderer2.subsume($$inner_renderer);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
const MIN_SIZE = 10;
const MAX_SIZE = 1500;
const WALL_SIZE = 160;
const wallSizes = [
  10,
  12,
  14,
  17,
  20,
  24,
  28,
  34,
  40,
  48,
  56,
  68,
  80,
  95,
  110,
  135,
  160,
  190,
  225,
  270,
  320,
  380,
  450,
  535,
  640,
  760,
  900,
  1075,
  1280,
  1500
];
const placeOfSize = (size) => Math.log(size / MIN_SIZE) / Math.log(MAX_SIZE / MIN_SIZE);
function Wall_page($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    let waiting = false;
    const saved = run(() => store_get($$store_subs ??= {}, "$configStore", configStore).wallSize ?? WALL_SIZE);
    store_set(wallSize, saved);
    const covered = derived(() => store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) || !!store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) || !!store_get($$store_subs ??= {}, "$viewedVideo", viewedVideo));
    run(() => [
      store_get($$store_subs ??= {}, "$removedPhotos", removedPhotos),
      store_get($$store_subs ??= {}, "$configStore", configStore).favoritesVersion
    ]);
    let sliderShown = false;
    const sizeText = derived(() => `${Math.round(store_get($$store_subs ??= {}, "$wallSize", wallSize))} px`);
    let dragging = false;
    function step($$renderer3, label, text, by) {
      $$renderer3.push(`<button type="button" class="step svelte-10wg7p3"${attr("aria-label", label)}${attr("title", label)}>${escape_html(text)}</button>`);
    }
    $$renderer2.push(`<section id="wall" class="fixed inset-0 z-140 overflow-hidden bg-frame-secondary text-frame-primary" aria-label="Picture wall"><canvas aria-label="A wall of photos. Drag it, or use the arrow keys."${attr_class("svelte-10wg7p3", void 0, { "dragging": dragging })}></canvas> `);
    {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (!covered()) {
      $$renderer2.push("<!--[0-->");
      Cache_message($$renderer2, { waiting });
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> <div${attr_class("zoom svelte-10wg7p3", void 0, {
      "away": covered() || !(store_get($$store_subs ??= {}, "$menuButtonShown", menuButtonShown) || sliderShown)
    })} data-bar="">`);
    step($$renderer2, "Smaller pictures", "−");
    $$renderer2.push(`<!----> <input type="range" id="wall-slider" aria-label="Size of the pictures"${attr("aria-valuetext", sizeText())} min="0" max="1" step="0.002"${attr("value", placeOfSize(store_get($$store_subs ??= {}, "$wallSize", wallSize) || WALL_SIZE))} class="svelte-10wg7p3"/> `);
    step($$renderer2, "Larger pictures", "+");
    $$renderer2.push(`<!----> <output class="svelte-10wg7p3">${escape_html(sizeText())}</output></div></section>`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
function Deleted_photos($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    let { onundo, symbol } = $$props;
    const UNDO_MS = 2e3;
    let line = void 0;
    let undoText = "";
    let undoMs = UNDO_MS;
    const isLineShown = () => !!line;
    let error = "";
    let working = false;
    let lineTimer;
    let mouseAway = !window.matchMedia("(hover: none)").matches;
    window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    const inUse = derived(() => favoriteTypes(store_get($$store_subs ??= {}, "$configStore", configStore).favoriteTypes));
    const amongFavorites = derived(() => store_get($$store_subs ??= {}, "$inFavorites", inFavorites) || searchesFavorites(store_get($$store_subs ??= {}, "$searchOpen", searchOpen)));
    const types = derived(() => !store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) ? inUse() : amongFavorites() ? inUse().filter(({ id }) => id !== "favorite") : []);
    const filter = derived(() => store_get($$store_subs ??= {}, "$configStore", configStore).favoriteFilter ?? []);
    const names = derived(() => types().filter(({ id }) => filter().includes(id)).map(({ name }) => name).join(", "));
    const symbolVisible = derived(() => symbol ?? (store_get($$store_subs ??= {}, "$menuButtonShown", menuButtonShown) && (store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) || !mouseAway)));
    let open = false;
    function deleted(item, photo, total) {
      undoText = "Photo deleted";
      undoMs = UNDO_MS;
      showLine("undo", undoMs);
    }
    function showLine(what, duration) {
      line = what;
      window.clearTimeout(lineTimer);
      lineTimer = window.setTimeout(() => line = void 0, duration);
    }
    $$renderer2.push(`<div data-quick-settings="" data-deleted-photos="">`);
    if (line) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<div id="undo-line" role="status"${attr_class("fixed left-1/2 z-1150 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 rounded-lg px-4 py-1 svelte-41id6j", void 0, {
        "in-gallery": store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) && !store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) && !store_get($$store_subs ??= {}, "$viewedVideo", viewedVideo)
      })}${attr_style("", {
        "--lift": store_get($$store_subs ??= {}, "$viewedVideo", viewedVideo) ? "4.5rem" : "0px"
      })}>`);
      if (line === "undo") {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<span class="py-2">${escape_html(undoText)}</span> <button type="button" class="undo svelte-41id6j"${attr("disabled", working, true)}>Undo</button>`);
      } else {
        $$renderer2.push("<!--[-1-->");
        $$renderer2.push(`<span class="py-2">${escape_html(error)}</span>`);
      }
      $$renderer2.push(`<!--]--></div>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (symbolVisible() || open) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<button type="button" id="filter-button" class="fixed top-3 left-3 z-1150 grid size-[2.1rem] cursor-pointer place-items-center rounded-lg bg-frame-secondary/50 text-frame-primary before:absolute before:-inset-[0.45rem] hover:bg-frame-secondary/80 pointer-coarse:before:-inset-[0.6rem]"${attr("aria-label", names() ? `Filter: ${names()}` : "Filter menu")}${attr("aria-expanded", open)}${attr("title", names() ? `Filter: ${names()}` : "Filter menu")}>`);
      Icon($$renderer2, {
        path: mdiMagnify,
        size: "1.4rem",
        ariaHidden: true
      });
      $$renderer2.push(`<!----> `);
      if (names() && !open) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<span class="dot svelte-41id6j"></span>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--></button>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--></div>`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
    bind_props($$props, { isLineShown, deleted });
  });
}
const playTransitions = [
  ["fade", "Fade"],
  ["slide", "Slide"],
  ["flip", "Flip"],
  ["scale", "Scale"],
  ["random", "Random"]
];
const playDelays = [1, 2, 3, 5];
function Play_menu($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let { transition, delay, ondelay } = $$props;
    function choice($$renderer3, text, chosen, choose, label = text) {
      $$renderer3.push(`<button type="button" tabindex="-1" role="radio"${attr("aria-checked", chosen)}${attr("aria-label", label)} class="svelte-1cn245o">${escape_html(text)}</button>`);
    }
    $$renderer2.push(`<div class="menu bg-frame-panel text-frame-panel-text svelte-1cn245o"><div class="row svelte-1cn245o" role="radiogroup" aria-label="Transition"><!--[-->`);
    const each_array = ensure_array_like(playTransitions);
    for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
      let [id, name] = each_array[$$index];
      choice($$renderer2, name, id === transition);
    }
    $$renderer2.push(`<!--]--></div> <div class="row svelte-1cn245o" role="radiogroup" aria-label="Delay"><!--[-->`);
    const each_array_1 = ensure_array_like(playDelays);
    for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
      let seconds = each_array_1[$$index_1];
      choice($$renderer2, `${seconds} s`, seconds === delay, () => ondelay(seconds), `${seconds} ${seconds === 1 ? "second" : "seconds"}`);
    }
    $$renderer2.push(`<!--]--></div></div>`);
  });
}
function Photo_viewer($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    const MIN_DISTANCE = 40;
    const MESSAGE_MS = 6e3;
    const CONTROLS_MS = 2e3;
    const IDLE_MS = 3e4;
    const isTouchDevice = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const box = derived(() => {
      const ratio = preview?.ratio ?? store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto)?.ratio ?? 1;
      const w = Math.min(width, height * ratio);
      const h = w / ratio;
      return {
        left: (width - w) / 2,
        top: (height - h) / 2,
        width: w,
        height: h
      };
    });
    let shown = void 0;
    let failed = false;
    let busy = false;
    let around;
    const loaded = /* @__PURE__ */ new Map();
    let scrub;
    let preview = void 0;
    let position = "";
    const lookAround = (id) => getPhotoAround(id, store_get($$store_subs ??= {}, "$chosenFound", chosenFound)?.search || (!store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) ? "filter" : store_get($$store_subs ??= {}, "$searchOpen", searchOpen) || (store_get($$store_subs ??= {}, "$inFavorites", inFavorites) ? "favorites" : "folder")));
    let mark = void 0;
    const changeMark = () => setMark((before) => nextMark(before, store_get($$store_subs ??= {}, "$configStore", configStore).favoriteTypes));
    async function setMark(choose) {
      const photo = store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto);
      if (photo && mark === void 0) await around?.catch(() => {
      });
      if (!photo || store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) !== photo || mark === void 0 || /* @__PURE__ */ invisible()) return;
      const before = mark;
      const now2 = mark = choose(before);
      flashMark(!!now2);
      try {
        await markFavorites([], [photo.id], now2);
        store_set(markChanged, { photo: photo.id, mark: now2 });
      } catch (err) {
        if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) !== photo || mark !== now2) return;
        mark = before;
        flash = void 0;
        say(err.message);
      }
    }
    let flash = void 0;
    let flashTimer;
    function flashMark(on) {
      flash = on ? "on" : "off";
      window.clearTimeout(flashTimer);
      flashTimer = window.setTimeout(() => flash = void 0, RED_MS);
    }
    let canDelete = false;
    let message = "";
    let messageTimer;
    function open(photo) {
      flash = void 0;
      hidden = false;
      shown = void 0;
      preview = void 0;
      failed = false;
      flying = [];
      busy = canDelete = controls = others = tabbed = onControl = false;
      folder = parent = "";
      performance.now();
      onInput();
      message = "";
      store_set(viewedPhoto, photo);
      appeared();
      if (isTouchDevice) showControls();
      mark = void 0;
      around = lookAround(photo.id);
      around.then(
        ({ next, ...names }) => {
          if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) !== photo) return;
          ({ mark } = names);
          others = !!next;
          ({ folder, parent } = names);
        },
        () => {
        }
      );
      loadLarge(photo);
      canDeletePhotos().then((can) => {
        if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto)) canDelete = can;
      });
    }
    let kept;
    let wantedCopy = "";
    function close() {
      const copy = wantedCopy;
      wantedCopy = "";
      if (copy) window.setTimeout(() => URL.revokeObjectURL(copy), 1e3);
      store_set(playingPhotos, playMenu = false);
      stopPassing();
      window.clearTimeout(holdTimer);
      window.clearTimeout(closeTimer);
      stopScrub();
      store_set(viewedPhoto, void 0);
      original?.abort();
      original = void 0;
      window.clearTimeout(idleTimer);
      const urls = [Promise.resolve(shown), ...loaded.values()];
      const stays = kept;
      loaded.clear();
      for (const copy2 of urls) copy2.then((x) => x && x !== stays && window.setTimeout(() => URL.revokeObjectURL(x.url), 1e3), () => {
      });
    }
    const request = (id, size = "", original2, signal = original2) => {
      const url = getAssetStreamUrl(id, store_get($$store_subs ??= {}, "$clientIdentifierStore", clientIdentifierStore));
      return fetch(
        url + size,
        {
          headers: {
            Authorization: "Bearer " + store_get($$store_subs ??= {}, "$authSecretStore", authSecretStore)
          },
          signal
        }
      );
    };
    async function loadCopy(id, size = "", signal) {
      const { version } = await getPhotoAround(id);
      const res = await request(id, size, signal);
      if (!res.ok) throw new Error(`Photo ${id}: status ${res.status}`);
      return { version, ...await decoded(await res.blob()) };
    }
    async function decoded(blob) {
      const url = URL.createObjectURL(blob);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        return { url, ratio: image.naturalWidth / image.naturalHeight };
      } catch (err) {
        URL.revokeObjectURL(url);
        throw err;
      }
    }
    async function loadLarge(photo) {
      try {
        const copy = await loadCopy(photo.id);
        if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) !== photo || originalShown === photo) return URL.revokeObjectURL(copy.url);
        show(copy);
      } catch (err) {
        console.warn("Showing the small copy:", err);
        if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) === photo) failed = true;
      }
    }
    let original;
    let originalShown;
    function show(copy) {
      const old = shown?.url;
      shown = copy;
      if (old) window.setTimeout(() => URL.revokeObjectURL(old), 1e3);
    }
    function appeared() {
      const photo = store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto);
      resetZoom();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) === photo) performance.now();
      }));
    }
    function loadBeside(id) {
      if (!loaded.has(id)) {
        const large = store_get($$store_subs ??= {}, "$playingPhotos", playingPhotos);
        const copy = loadCopy(id, large ? "" : "&size=800").then((x) => ({ ...x, large }));
        copy.catch(() => {
        });
        loaded.set(id, copy);
      }
      return loaded.get(id);
    }
    function forget(id) {
      loaded.get(id)?.then(({ url }) => URL.revokeObjectURL(url), () => {
      });
      loaded.delete(id);
    }
    function keepOnly(ids) {
      for (const id of loaded.keys()) {
        if (!ids.includes(id)) forget(id);
      }
    }
    async function goTo(id, way, plays2 = false) {
      const from = store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto);
      const still2 = () => store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) === from && !/* @__PURE__ */ invisible();
      for (let tries = 0; id && id !== from?.id && tries < 20; tries++) {
        try {
          const copy = await loadBeside(id);
          if (!still2()) return true;
          const image = new Image();
          image.src = copy.url;
          await image.decode();
          if (!still2()) return true;
          loaded.delete(id);
          flash = void 0;
          const photo = {
            ...from,
            id,
            src: copy.url,
            ratio: image.naturalWidth / image.naturalHeight
          };
          stopPassing();
          if (plays2) pass();
          store_set(viewedPhoto, photo);
          show(copy);
          appeared();
          if (copy.large) failed = false;
          else loadLarge(photo);
          mark = void 0;
          around = lookAround(id);
          around.then(
            ({ next, previous, ...names }) => {
              if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) !== photo) return;
              ({ mark } = names);
              others = !!next;
              ({ folder, parent } = names);
              keepOnly([next, previous]);
              if (next) loadBeside(next);
              if (previous) loadBeside(previous);
            },
            () => {
            }
          );
          return true;
        } catch (err) {
          console.warn(err);
          loaded.delete(id);
          const after = await lookAround(id).catch(() => void 0);
          if (!still2()) return true;
          id = after?.[way] ?? "";
        }
      }
      return false;
    }
    let playMenu = false;
    const playDelay = derived(() => playDelays.find((x) => x === Number(store_get($$store_subs ??= {}, "$playDelayStore", playDelayStore))) ?? 2);
    const playTransition = derived(() => playTransitions.find(([id]) => id === store_get($$store_subs ??= {}, "$playTransitionStore", playTransitionStore))?.[0] ?? "fade");
    let holdTimer;
    let passing = void 0;
    let moves = [];
    function stopPassing() {
      for (const move of moves) move.cancel();
      moves = [];
      passing = void 0;
    }
    const kenBurns = derived(() => store_get($$store_subs ??= {}, "$playKenBurnsStore", playKenBurnsStore) === "on");
    function drifted() {
      return { scale: 1, x: 0, y: 0 };
    }
    function settled(at) {
      const { scale, x, y } = drifted();
      return {
        x: width / 2 + (at.x - width / 2 - x) / scale,
        y: height / 2 + (at.y - height / 2 - y) / scale
      };
    }
    async function pass() {
      const { left, top, width: w, height: h } = box();
      const photo = {
        src: shown?.url ?? store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto).src,
        style: `left: ${left}px; top: ${top}px; width: ${w}px; height: ${h}px`
      };
      passing = photo;
      await tick();
      return;
    }
    function stopScrub() {
      const current = scrub;
      scrub = void 0;
      position = "";
      if (!current) return;
      busy = false;
      current.stop.abort();
      for (const copy of current.copies.values()) {
        copy.then(({ url }) => window.setTimeout(() => URL.revokeObjectURL(url), url === preview?.url ? IDLE_MS : 0), () => {
        });
      }
    }
    let flying = [];
    let gone = void 0;
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let removed;
    async function showAgain(id) {
      while (busy) await new Promise((resolve) => window.setTimeout(resolve, 50));
      loaded.delete(id);
      if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto)) {
        busy = true;
        gone = store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto);
        try {
          await goTo(id, "next");
        } finally {
          busy = false;
          gone = void 0;
        }
      } else if (removed?.id === id) {
        const copy = await loadBeside(id).catch(() => void 0);
        loaded.delete(id);
        if (!copy) return;
        if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto)) return URL.revokeObjectURL(copy.url);
        open({ ...removed, src: copy.url });
        show(copy);
      }
    }
    function say(text) {
      message = text;
      window.clearTimeout(messageTimer);
      messageTimer = window.setTimeout(() => message = "", MESSAGE_MS);
    }
    let zoom = 1;
    let pan = { x: 0, y: 0 };
    let dragging = false;
    function limited(x, y) {
      const maxX = Math.max(0, (box().width * zoom - width) / 2);
      const maxY = Math.max(0, (box().height * zoom - height) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y))
      };
    }
    const place = derived(() => limited(pan.x, pan.y));
    function resetZoom() {
      gliding = false;
      zoom = 1;
      pan = { x: 0, y: 0 };
      fingers.clear();
      startGesture();
      original?.abort();
      original = void 0;
    }
    const fingers = /* @__PURE__ */ new Map();
    let start = { distance: 0, middle: { x: 0, y: 0 } };
    function gesture() {
      const [a, b] = [...fingers.values()];
      if (!b) return { distance: 0, middle: a ?? { x: 0, y: 0 } };
      return {
        distance: Math.max(MIN_DISTANCE, Math.hypot(a.x - b.x, a.y - b.y)),
        middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      };
    }
    function startGesture() {
      start = { ...gesture(), zoom, ...place() };
      if (start.distance) start.middle = settled(start.middle);
    }
    let gliding = false;
    let closeTimer;
    let idleTimer;
    function onInput() {
      window.clearTimeout(idleTimer);
      if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto)) idleTimer = window.setTimeout(
        () => {
          playMenu = false;
          if (busy || store_get($$store_subs ??= {}, "$playingPhotos", playingPhotos)) onInput();
          else close();
        },
        IDLE_MS
      );
    }
    let folder = "";
    let parent = "";
    let nameShown2 = false;
    const namesShown = derived(() => store_get($$store_subs ??= {}, "$namesHeld", namesHeld));
    let others = false;
    let controls = false;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const BOTTOM = "max(0.75rem, env(safe-area-inset-bottom, 0px) + 0.25rem)";
    const NAME_RIGHT = 3.35;
    let pointer = void 0;
    const nameStyle = derived(() => {
      if (isTouchDevice) return `right: ${NAME_RIGHT}rem; bottom: calc(${BOTTOM} + 1.05rem); max-width: calc(100vw - ${NAME_RIGHT + 0.75}rem)`;
      const top = "max(0.6rem, env(safe-area-inset-top, 0px))";
      if (width < 60 * rem) return `top: calc(${top} + 4.5rem); max-width: calc(100vw - 1.5rem)`;
      return `top: calc(${top} + 1.375rem); max-width: calc(100vw - ${2 * (3.5 * (canDelete ? 5 : 4) + 1.5)}rem)`;
    });
    const middles = derived(() => ({
      previous: { x: 3 * rem, y: height / 2 },
      next: { x: width - 3 * rem, y: height / 2 },
      folder: { x: width - 1.8 * rem, y: height - 1.8 * rem },
      play: { x: width / 2, y: height / 2 }
    }));
    const shows = (button) => {
      if (!controls || !pointer) return controls;
      const { x, y } = middles()[button];
      return isNear(pointer.x - x, pointer.y - y);
    };
    const topShown = derived(() => controls && (!pointer || isNearTop(pointer.y, rem)));
    const heartShown = derived(() => mark !== void 0 && (!!flash || topShown()));
    let tabbed = false;
    const filterShown = derived(() => {
      if (store_get($$store_subs ??= {}, "$viewedVideo", viewedVideo)) return store_get($$store_subs ??= {}, "$videoControls", videoControls);
      if (!store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) || tabbed) return void 0;
      return isTouchDevice && !pointer ? controls : !!pointer && topShown();
    });
    const trashShown = derived(() => canDelete && (!!flying.length || topShown()));
    const positionTop = derived(() => width < 34 * rem ? "calc(4rem + env(safe-area-inset-top, 0px))" : "max(0.75rem, env(safe-area-inset-top, 0px))");
    let controlsTimer;
    let onControl = false;
    function showControls() {
      pointer = void 0;
      controls = true;
      window.clearTimeout(controlsTimer);
      controlsTimer = window.setTimeout(
        () => {
          if (onControl) showControls();
          else controls = false;
        },
        CONTROLS_MS
      );
    }
    let resting = false;
    let hidden = false;
    const invisible = derived(() => hidden || store_get($$store_subs ??= {}, "$shieldPending", shieldPending) !== void 0);
    function arrow($$renderer3, way, label, path, position2) {
      $$renderer3.push(`<button type="button" tabindex="-1"${attr("data-control", way)} data-shown=""${attr_class(`group absolute top-1/2 grid size-24 -translate-y-1/2 cursor-pointer place-items-center outline-none before:absolute pointer-coarse:before:-inset-[0.3rem] ${stringify(position2)}`, "svelte-12rgob")}${attr("aria-label", label)}><span${attr_class(`small-on-phones grid size-14 place-items-center rounded-full inset-ring-2 inset-ring-frame-primary/50 bg-frame-secondary/50 text-frame-primary transition group-hover:bg-frame-secondary/80 ${isTouchDevice ? "opacity-60 group-active:opacity-100" : ""}`, "svelte-12rgob")}>`);
      Icon($$renderer3, { path, size: "2.2rem", ariaHidden: true });
      $$renderer3.push(`<!----></span></button>`);
    }
    function round($$renderer3, id, label, path, action, type, given = false) {
      $$renderer3.push(`<button type="button"${attr("id", id)} tabindex="-1"${attr("data-control", id)} data-shown=""${attr_class(`small-on-phones relative grid [--touch-edge:0.175rem] ${id === "play-photos" ? "size-14" : "size-11"} cursor-pointer place-items-center rounded-full inset-ring-2 inset-ring-frame-primary/50 bg-frame-secondary/50 text-frame-primary transition before:absolute hover:bg-frame-secondary/80 pointer-coarse:before:-inset-[0.175rem] ${isTouchDevice ? "opacity-60 active:opacity-100" : ""}`, "svelte-12rgob")}${attr("aria-label", label)}${attr("aria-pressed", id === "show-folder" ? nameShown2 : void 0)}${attr("title", (type !== void 0 || ["ken-burns", "show-folder"].includes(id)) && !isTouchDevice ? label : void 0)}${attr_style("", { opacity: given ? 1 : void 0 })}>`);
      if (type === void 0) {
        $$renderer3.push("<!--[0-->");
        Icon($$renderer3, {
          path,
          size: id === "play-photos" ? "2.2rem" : "1.5rem",
          ariaHidden: true
        });
      } else {
        $$renderer3.push("<!--[-1-->");
        Mark($$renderer3, { mark: type, size: "1.5rem", given });
      }
      $$renderer3.push(`<!--]--></button>`);
    }
    Deleted_photos($$renderer2, { symbol: filterShown(), onundo: showAgain });
    $$renderer2.push(`<!---->  `);
    if (store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto)) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<div id="photo-viewer"${attr_class("fixed inset-0 z-1100 svelte-12rgob", void 0, {
        "invisible": invisible(),
        "zoomed": zoom > 1,
        "dragging": dragging
      })}><div class="backdrop absolute inset-0 svelte-12rgob"></div> <div class="absolute inset-0 isolate overflow-hidden svelte-12rgob">`);
      if (passing) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<img class="pointer-events-none absolute max-w-none object-cover svelte-12rgob"${attr("src", passing.src)}${attr_style(passing.style)} alt="" decoding="sync"/>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> <img${attr_class(`absolute max-w-none object-cover transition-opacity select-none ${gone === store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) ? "opacity-0 duration-0" : "duration-250"}`, "svelte-12rgob", { "gliding": gliding, "passing": passing })}${attr_style(`left: ${stringify(box().left)}px; top: ${stringify(box().top)}px; width: ${stringify(box().width)}px; height: ${stringify(box().height)}px; transform: translate(${stringify(place().x)}px, ${stringify(place().y)}px) scale(${stringify(zoom)});`, { "--glide": "220ms" })}${attr("src", preview?.url ?? shown?.url ?? store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto).src)} alt="" draggable="false"/></div> <!--[-->`);
      const each_array = ensure_array_like(flying);
      for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
        let flight = each_array[$$index];
        if (flight.src) {
          $$renderer2.push("<!--[0-->");
          $$renderer2.push(`<img class="flying svelte-12rgob"${attr("src", flight.src)}${attr_style(flight.style)} alt=""/>`);
        } else {
          $$renderer2.push("<!--[-1-->");
        }
        $$renderer2.push(`<!--]-->`);
      }
      $$renderer2.push(`<!--]--> `);
      if (others && shows("previous")) {
        $$renderer2.push("<!--[0-->");
        arrow($$renderer2, "previous", "Previous photo in this folder", mdiChevronLeft, "left-0");
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (others && shows("next")) {
        $$renderer2.push("<!--[0-->");
        arrow($$renderer2, "next", "Next photo in this folder", mdiChevronRight, "right-0");
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (isTouchDevice && folder && shows("folder")) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<div data-control="bottom" class="absolute right-0 bottom-0 pt-6 pr-3 pl-6 svelte-12rgob" style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom, 0px) + 0.25rem)"><button type="button" id="show-folder" tabindex="-1" data-control="folder" data-shown="" class="relative grid size-[2.1rem] cursor-pointer place-items-center rounded-lg bg-frame-secondary/50 text-frame-primary before:absolute before:-inset-[0.45rem] hover:bg-frame-secondary/80 pointer-coarse:before:-inset-[0.6rem] svelte-12rgob" aria-label="Folder names"${attr("aria-pressed", nameShown2)}>`);
        Icon($$renderer2, {
          path: mdiInformationVariant,
          size: "1.4rem",
          ariaHidden: true
        });
        $$renderer2.push(`<!----></button></div>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (position) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<p id="photo-position" role="status" class="pointer-events-none absolute left-1/2 w-max -translate-x-1/2 rounded-lg bg-frame-panel/80 px-3 py-1 text-frame-panel-text svelte-12rgob"${attr_style(`top: ${positionTop()}`)}>${escape_html(position)}</p>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (namesShown() && folder && (isTouchDevice || !position)) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<p id="folder-name" role="status"${attr_class(
          `pointer-events-none absolute flex w-max items-center gap-[0.4em] py-0.5 whitespace-nowrap ${isTouchDevice ? "translate-y-1/2 px-1.5 text-[0.55rem]" : "left-1/2 -translate-1/2 px-3 text-base"}`,
          "svelte-12rgob"
        )}${attr_style(nameStyle())}>`);
        if (parent) {
          $$renderer2.push("<!--[0-->");
          $$renderer2.push(`<span${attr_class(`${parent.length > 3 ? "min-w-[2em] shrink-9999" : "shrink-0"} truncate`, "svelte-12rgob")}>${escape_html(parent)}</span> <span class="svelte-12rgob">/</span>`);
        } else {
          $$renderer2.push("<!--[-1-->");
        }
        $$renderer2.push(`<!--]--> <span class="truncate svelte-12rgob">${escape_html(folder)}</span></p>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (topShown() || heartShown() || trashShown()) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<div data-control="top" class="absolute top-0 right-0 flex gap-3 pr-3 pb-3 pl-3 svelte-12rgob" style="padding-top: max(0.6rem, env(safe-area-inset-top, 0px))"><div${attr_class("ken-burns svelte-12rgob", void 0, { "on": kenBurns(), "invisible": !topShown() })}>`);
        round($$renderer2, "ken-burns", kenBurns() ? "Turn Ken Burns off" : "Turn Ken Burns on", mdiImageMove);
        $$renderer2.push(`<!----></div> `);
        if (!isTouchDevice) {
          $$renderer2.push("<!--[0-->");
          $$renderer2.push(`<div${attr_class("svelte-12rgob", void 0, { "invisible": !topShown() || !folder })}>`);
          round($$renderer2, "show-folder", "Folder names", mdiInformationVariant);
          $$renderer2.push(`<!----></div>`);
        } else {
          $$renderer2.push("<!--[-1-->");
        }
        $$renderer2.push(`<!--]--> `);
        if (mark === void 0) {
          $$renderer2.push("<!--[0-->");
          $$renderer2.push(`<div class="size-11 svelte-12rgob"></div>`);
        } else {
          $$renderer2.push("<!--[-1-->");
          $$renderer2.push(`<div${attr_class("svelte-12rgob", void 0, { "invisible": !heartShown() })}>`);
          round($$renderer2, "favorite-photo", markLabel(mark, store_get($$store_subs ??= {}, "$configStore", configStore).favoriteTypes), "", changeMark, mark, flash === "on");
          $$renderer2.push(`<!----></div>`);
        }
        $$renderer2.push(`<!--]--> `);
        if (canDelete) {
          $$renderer2.push("<!--[0-->");
          $$renderer2.push(`<div${attr_class("svelte-12rgob", void 0, { "invisible": !trashShown() })}>`);
          round($$renderer2, "delete-photo", "Delete this photo", mdiTrashCanOutline);
          $$renderer2.push(`<!----></div>`);
        } else {
          $$renderer2.push("<!--[-1-->");
        }
        $$renderer2.push(`<!--]--> <div${attr_class("svelte-12rgob", void 0, { "invisible": !topShown() })}>`);
        round($$renderer2, "close-photo", "Close the photo", mdiClose);
        $$renderer2.push(`<!----></div></div>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (others && zoom === 1 && (playMenu || shows("play"))) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<div data-control="middle" data-play=""${attr_class("absolute top-1/2 left-1/2 -translate-1/2 p-2 transition-opacity svelte-12rgob", void 0, {
          "opacity-0": resting
        })}>`);
        if (playMenu) {
          $$renderer2.push("<!--[0-->");
          $$renderer2.push(`<div id="play-menu" class="absolute bottom-full left-1/2 -translate-x-1/2 svelte-12rgob">`);
          Play_menu($$renderer2, {
            transition: playTransition(),
            delay: playDelay(),
            ondelay: (seconds) => store_set(playDelayStore, String(seconds))
          });
          $$renderer2.push(`<!----></div>`);
        } else {
          $$renderer2.push("<!--[-1-->");
        }
        $$renderer2.push(`<!--]--> <div class="svelte-12rgob">`);
        round($$renderer2, "play-photos", store_get($$store_subs ??= {}, "$playingPhotos", playingPhotos) ? "Pause" : "Play the photos", store_get($$store_subs ??= {}, "$playingPhotos", playingPhotos) ? mdiPause : mdiPlay);
        $$renderer2.push(`<!----></div></div>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      if (message) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<p id="photo-message" role="status" class="pointer-events-none absolute left-1/2 w-max max-w-[90vw] -translate-x-1/2 rounded-lg bg-frame-panel px-4 py-2 text-center text-frame-panel-text svelte-12rgob"${attr_style(`bottom: ${stringify(6)}rem`)}>${escape_html(message)}</p>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--></div>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]-->`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
let volume = 1;
let nameShown = false;
function Video_player($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    let around = void 0;
    let paused = true;
    const name = derived(() => store_get($$store_subs ??= {}, "$viewedVideo", viewedVideo)?.name || around?.name);
    let touch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    let keyed = void 0;
    let moving = false;
    const shows = (part) => touch ? paused : keyed === part || moving;
    let at = 0;
    let loud = volume;
    let isFullscreen = !!document.fullscreenElement;
    const canFloat = document.pictureInPictureEnabled && "requestPictureInPicture" in HTMLVideoElement.prototype;
    let floating = false;
    function volumeSlider($$renderer3) {
      $$renderer3.push(`<input type="range" id="video-volume" aria-label="Volume" min="0" max="1" step="any"${attr("value", loud)} class="svelte-1gok935"/>`);
    }
    $$renderer2.push(`<div id="video-player" role="group" aria-label="Video"${attr_class("fixed inset-0 z-1100 text-frame-primary svelte-1gok935", void 0, { "cursor-none": !paused })}><video class="absolute inset-0 size-full object-contain" playsinline="" preload="auto"${attr("aria-label", store_get($$store_subs ??= {}, "$viewedVideo", viewedVideo)?.name)}></video> `);
    {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (shows("top")) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<header class="svelte-1gok935">`);
      if (canFloat && !touch && true) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<button type="button" id="float-video" data-shown="" class="round small-on-phones size-11 svelte-1gok935" aria-label="Picture in picture" title="Picture in picture"${attr("aria-pressed", floating)}>`);
        Icon($$renderer2, {
          path: mdiPictureInPictureBottomRight,
          size: "1.5rem",
          ariaHidden: true
        });
        $$renderer2.push(`<!----></button>`);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> <button type="button" id="show-video-name" data-shown="" class="round small-on-phones size-11 svelte-1gok935" aria-label="File name" title="File name"${attr("aria-pressed", nameShown)}>`);
      Icon($$renderer2, {
        path: mdiInformationVariant,
        size: "1.5rem",
        ariaHidden: true
      });
      $$renderer2.push(`<!----></button> `);
      {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> `);
      {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> <button type="button" id="close-video" data-shown="" class="round small-on-phones size-11 svelte-1gok935" aria-label="Close the video" title="Close">`);
      Icon($$renderer2, { path: mdiClose, size: "1.5rem", ariaHidden: true });
      $$renderer2.push(`<!----></button></header>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (shows("play")) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<button type="button" id="play-video" data-shown="" class="group absolute top-1/2 left-1/2 grid size-24 -translate-1/2 cursor-pointer place-items-center"${attr("aria-label", "Play")}><span class="round small-on-phones size-14 group-hover:bg-frame-secondary/80 svelte-1gok935">`);
      Icon($$renderer2, {
        path: mdiPlay,
        size: "2.2rem",
        ariaHidden: true
      });
      $$renderer2.push(`<!----></span></button>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (shows("bar")) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<footer class="svelte-1gok935"><span class="time svelte-1gok935">${escape_html("0:00")}</span> <input type="range" id="video-place" aria-label="Place in the video" min="0"${attr("max", 1)} step="any"${attr("value", at)}${attr("disabled", true, true)} class="svelte-1gok935"/> <span class="time svelte-1gok935">${escape_html("")}</span> <div class="relative flex-none"><button type="button" id="video-sound" data-shown="" class="round small-on-phones size-11 svelte-1gok935" aria-label="Sound"${attr("aria-pressed", true)}${attr("aria-expanded", void 0)}>`);
      Icon($$renderer2, {
        path: mdiVolumeHigh,
        size: "1.5rem",
        ariaHidden: true
      });
      $$renderer2.push(`<!----></button> `);
      {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--></div> `);
      if (!touch) {
        $$renderer2.push("<!--[0-->");
        volumeSlider($$renderer2);
      } else {
        $$renderer2.push("<!--[-1-->");
      }
      $$renderer2.push(`<!--]--> <button type="button" id="video-fullscreen" data-shown="" class="round small-on-phones size-11 svelte-1gok935" aria-label="Full screen"${attr("aria-pressed", isFullscreen)}>`);
      Icon($$renderer2, {
        path: isFullscreen ? mdiFullscreenExit : mdiFullscreen,
        size: "1.5rem",
        ariaHidden: true
      });
      $$renderer2.push(`<!----></button></footer>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (store_get($$store_subs ??= {}, "$namesHeld", namesHeld) && name()) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<p id="video-name" role="status"${attr_class("svelte-1gok935", void 0, { "large": !touch })}${attr_style("", {
        "--buttons": 2 + 0 + 0 + (canFloat && !touch ? 1 : 0)
      })}>${escape_html(name())}</p>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--></div>`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
function Touch_screen($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    window.matchMedia("(hover: none) and (pointer: coarse)").matches;
  });
}
function Mode_buttons($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    let { shown, fading, listOpen = void 0, onpress } = $$props;
    const single = new MediaQuery(ONE_BUTTON);
    const shownMode = derived(() => store_get($$store_subs ??= {}, "$modes", modes).find(({ mode }) => mode === store_get($$store_subs ??= {}, "$currentMode", currentMode)) ?? store_get($$store_subs ??= {}, "$modes", modes)[0]);
    let openTimer;
    let holdTimer;
    let listTimer;
    function endHold() {
      window.clearTimeout(holdTimer);
    }
    function onKey(event) {
      if (!listOpen || event.key !== "Escape") return;
      event.stopImmediatePropagation();
      listOpen = false;
    }
    window.addEventListener("keydown", onKey, true);
    onDestroy(() => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerup", endHold, true);
      window.removeEventListener("pointercancel", endHold, true);
      for (const timer of [openTimer, holdTimer, listTimer]) window.clearTimeout(timer);
    });
    if (shown) {
      $$renderer2.push("<!--[0-->");
      if (single.current) {
        $$renderer2.push("<!--[0-->");
        $$renderer2.push(`<button type="button" id="mode-button"${attr_class("mode svelte-tmgaz9", void 0, { "fading": fading })} style="right: calc(0.75rem + var(--button-step))"${attr("aria-label", `${stringify(shownMode().text)}. Press for the next mode, hold for the list`)} aria-haspopup="menu"${attr("aria-expanded", listOpen)}>`);
        Icon($$renderer2, { path: shownMode().icon, size: "1.4rem", ariaHidden: true });
        $$renderer2.push(`<!----></button>`);
      } else {
        $$renderer2.push("<!--[-1-->");
        $$renderer2.push(`<!--[-->`);
        const each_array = ensure_array_like(store_get($$store_subs ??= {}, "$modes", modes));
        for (let i = 0, $$length = each_array.length; i < $$length; i++) {
          let { mode, text, icon } = each_array[i];
          $$renderer2.push(`<button type="button"${attr("id", `${stringify(mode)}-button`)}${attr_class("mode svelte-tmgaz9", void 0, {
            "fading": fading,
            "current": mode === store_get($$store_subs ??= {}, "$currentMode", currentMode)
          })}${attr_style(`right: calc(0.75rem + ${stringify(store_get($$store_subs ??= {}, "$modes", modes).length - i)} * var(--button-step))`)}${attr("aria-label", text)}${attr("title", text)}${attr("aria-current", mode === store_get($$store_subs ??= {}, "$currentMode", currentMode))}>`);
          Icon($$renderer2, { path: icon, size: "1.4rem", ariaHidden: true });
          $$renderer2.push(`<!----></button>`);
        }
        $$renderer2.push(`<!--]-->`);
      }
      $$renderer2.push(`<!--]-->`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (listOpen) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<div class="fixed inset-0 z-200" role="presentation"></div> <div id="mode-list" role="menu" aria-label="Modes" class="svelte-tmgaz9"><!--[-->`);
      const each_array_1 = ensure_array_like(store_get($$store_subs ??= {}, "$modes", modes));
      for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
        let { mode, text, icon } = each_array_1[$$index_1];
        $$renderer2.push(`<button type="button" role="menuitemradio"${attr("aria-checked", mode === store_get($$store_subs ??= {}, "$currentMode", currentMode))} class="svelte-tmgaz9">`);
        Icon($$renderer2, { path: icon, size: "1.4rem", ariaHidden: true });
        $$renderer2.push(`<!----> <span class="svelte-tmgaz9">${escape_html(text)}</span> `);
        if (mode === store_get($$store_subs ??= {}, "$currentMode", currentMode)) {
          $$renderer2.push("<!--[0-->");
          Icon($$renderer2, { path: mdiCheck, size: "1.2rem", ariaHidden: true });
        } else {
          $$renderer2.push("<!--[-1-->");
        }
        $$renderer2.push(`<!--]--></button>`);
      }
      $$renderer2.push(`<!--]--></div>`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]-->`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
    bind_props($$props, { listOpen });
  });
}
function Pinch($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]-->`);
  });
}
function Color_slider($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let { id, label, colors, value, onchange } = $$props;
    const step = derived(() => Math.max(0, colors.findIndex(([x]) => x === value)));
    const track = derived(() => {
      const at = (i) => `${i / colors.length * 100}%`;
      const blocks = colors.map(([, , color], i) => `${color || "transparent"} ${at(i)} ${at(i + 1)}`);
      const pattern = [
        "radial-gradient(circle at 30% 30%, #f9a8d4, transparent 60%)",
        "radial-gradient(circle at 75% 70%, #60a5fa, #6d28d9)"
      ].map((x) => `${x} 1px center / calc(${at(1)} - 1px) 1.3rem no-repeat`);
      return [
        ...colors[0][2] ? [] : pattern,
        `linear-gradient(to right, ${blocks.join(", ")}) center / calc(100% - 2px) 1.3rem no-repeat`,
        "linear-gradient(#888, #888) center / 100% calc(1.3rem + 2px) no-repeat"
      ].join(", ");
    });
    $$renderer2.push(`<label class="flex items-center gap-3"><span class="w-[5.2rem] flex-none">${escape_html(label)}</span> <span class="colors svelte-f2oh9h"><input${attr("id", id)} class="color-slider svelte-f2oh9h" type="range" min="0"${attr("max", colors.length - 1)}${attr_style(`--track: ${stringify(track())}; --count: ${stringify(colors.length)}`)}${attr("value", step())}${attr("title", colors[step()][1])}${attr("aria-valuetext", colors[step()][1])}/></span></label>`);
  });
}
function Step_slider($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    let { id, name, steps, value, valueText, onchange, children } = $$props;
    const position = derived(() => {
      const distances = steps.map((x) => Math.abs(x - value));
      return distances.indexOf(Math.min(...distances));
    });
    const lower = derived(() => steps.findLast((x) => x < value));
    const higher = derived(() => steps.find((x) => x > value));
    function button($$renderer3, text, label, next) {
      $$renderer3.push(`<button type="button" class="step svelte-1wwpdcm"${attr("aria-label", `${stringify(name)}: ${stringify(label)}`)}${attr("disabled", next === void 0, true)}>${escape_html(text)}</button>`);
    }
    $$renderer2.push(`<div><label${attr("for", id)}>`);
    children($$renderer2);
    $$renderer2.push(`<!----></label> <div class="flex items-center gap-3">`);
    button($$renderer2, "−", "less", lower());
    $$renderer2.push(`<!----> <input${attr("id", id)} class="min-w-0 flex-1" type="range" min="0"${attr("max", steps.length - 1)}${attr("value", position())}${attr("aria-valuetext", valueText)}/> `);
    button($$renderer2, "+", "more", higher());
    $$renderer2.push(`<!----></div></div>`);
  });
}
function Quick_settings($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    const SAVE_DELAY_MS = 300;
    const SHIELD_RETRY_MS = 3e3;
    const SHIELD_FLASH_MS = 1e3;
    const RING_SIZE = 5.5;
    const ESCAPES = 3;
    const GALLERY_ESCAPES = 2;
    const ESCAPE_MS = 500;
    const BUTTON_HIDE_MS = 2e3;
    const FADE_AFTER_MS = 3e3;
    const FADE_MS = 2250;
    const RECHECK_MS = 500;
    const LIST_OPEN_MS = 6e4;
    const times = [
      1,
      2,
      3,
      4,
      5,
      6,
      7,
      8,
      9,
      10,
      12,
      15,
      20,
      25,
      30,
      40,
      50,
      60,
      90,
      120,
      180,
      300,
      600,
      900,
      1800,
      3600
    ];
    const modes2 = [
      {
        theme: "day",
        text: "Day mode",
        icon: mdiWhiteBalanceSunny,
        next: "night"
      },
      {
        theme: "night",
        text: "Night mode",
        icon: mdiWeatherNight,
        next: "auto"
      },
      {
        theme: "auto",
        text: "Automatic mode (follows this device)",
        icon: mdiThemeLightDark,
        next: "day"
      }
    ];
    let root;
    let open = false;
    let buttonVisible = false;
    let modeListOpen = false;
    const buttonsShown = derived(() => open || modeListOpen || (store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) ? store_get($$store_subs ??= {}, "$galleryBars", galleryBars) : buttonVisible));
    let message = "";
    let unsaved = {};
    let values = derived(() => ({
      ...store_get($$store_subs ??= {}, "$configStore", configStore),
      ...unsaved
    }));
    const mode = derived(() => modes2.find((x) => x.theme === values().theme) ?? modes2[1]);
    const accents = accentNames.map(([value, text], i) => [value, text, accentColors[i]]);
    const shownBackgrounds = derived(() => backgrounds.filter(([value]) => !store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) || value !== "blur").map(([value, text]) => [value, text, backgroundColors[value] ?? ""]));
    const background = derived(() => store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) ? inGallery(values().background) : values().background);
    const isGrid = derived(() => values().layout === "grid");
    const timeStep = derived(() => {
      const distances = times.map((x) => Math.abs(x - photoTime(values())));
      return distances.indexOf(Math.min(...distances));
    });
    const speedText = derived(() => {
      const { speed, fade: fade2 } = gridTiming(values(), store_get($$store_subs ??= {}, "$gridPhotoCount", gridPhotoCount) || 1e3);
      const chosen = values().gridSpeed ?? 4;
      return `${speed < chosen ? `at most ${speed}` : chosen}, ${formatSeconds(fade2)} transition`;
    });
    const wallText = derived(() => `${Math.round(store_get($$store_subs ??= {}, "$wallSize", wallSize) || WALL_SIZE)} px`);
    const photosText = derived(() => `${store_get($$store_subs ??= {}, "$gridPhotoCount", gridPhotoCount)} ${store_get($$store_subs ??= {}, "$gridPhotoCount", gridPhotoCount) === 1 ? "photo" : "photos"}`);
    const canFullscreen = document.fullscreenEnabled;
    let isFullscreen = !!document.fullscreenElement;
    let hideTimer;
    let saveTimer;
    let saving = Promise.resolve();
    function onActivity() {
      buttonVisible = true;
      fading = false;
      window.clearTimeout(hideTimer);
      if (open) waitToFade();
      else hideTimer = window.setTimeout(() => buttonVisible = false, BUTTON_HIDE_MS);
    }
    function waitToFade(wait = FADE_AFTER_MS) {
      hideTimer = window.setTimeout(
        () => {
          if (message || listIsOpen()) {
            heldOpen = true;
            return waitToFade(RECHECK_MS);
          }
          if (heldOpen) {
            heldOpen = false;
            return waitToFade();
          }
          fading = true;
          hideTimer = window.setTimeout(
            () => {
              close();
              buttonVisible = false;
            },
            FADE_MS
          );
        },
        wait
      );
    }
    let heldOpen = false;
    const canAskList = CSS.supports("selector(select:open)");
    let listTouched = 0;
    function listIsOpen() {
      if (canAskList) return !!root.querySelector("select:open");
      return performance.now() - listTouched < LIST_OPEN_MS && !!root.querySelector("select:focus");
    }
    let fading = false;
    let guarded = false;
    function formatSeconds(seconds) {
      return seconds < 60 ? `${Math.round(seconds * 10) / 10} s` : `${Math.round(seconds / 60 * 10) / 10} min`;
    }
    function close() {
      document.activeElement?.blur();
      open = false;
      onActivity();
    }
    function change(changes) {
      onActivity();
      saveSoon(changes);
    }
    function saveSoon(changes) {
      unsaved = { ...unsaved, ...changes };
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(save, SAVE_DELAY_MS);
    }
    function save() {
      window.clearTimeout(saveTimer);
      saving = saving.then(async () => {
        const changes = unsaved;
        if (!Object.keys(changes).length) return;
        try {
          const config = await saveDeviceSettings(changes);
          message = "";
          configStore.ps(config);
        } catch (err) {
          message = `Not saved. ${err.message}`;
        }
        unsaved = Object.fromEntries(Object.entries(unsaved).filter(([key, value]) => value !== changes[key]));
      });
      return saving;
    }
    const shield = derived(() => store_get($$store_subs ??= {}, "$shieldPending", shieldPending) ?? !!store_get($$store_subs ??= {}, "$configStore", configStore).defaultOnly);
    let shieldTimer;
    function toggleShield() {
      store_set(shieldPending, !shield());
      message = "";
      saveShield();
    }
    function saveShield() {
      window.clearTimeout(shieldTimer);
      saving = saving.then(async () => {
        const wanted = store_get($$store_subs ??= {}, "$shieldPending", shieldPending);
        if (wanted === void 0) return;
        try {
          const config = await saveDeviceSettings({ defaultOnly: wanted });
          configStore.ps(config);
          if (store_get($$store_subs ??= {}, "$shieldPending", shieldPending) !== wanted) return;
          message = "";
          store_set(shieldPending, void 0);
        } catch (err) {
          if (store_get($$store_subs ??= {}, "$shieldPending", shieldPending) !== wanted) return;
          if (err instanceof TokenNeeded) return store_set(shieldPending, void 0);
          message = `Not saved. ${err.message}`;
          if (!wanted) return store_set(shieldPending, void 0);
          message += " No photos are shown until it is.";
          shieldTimer = window.setTimeout(saveShield, SHIELD_RETRY_MS);
        }
      });
    }
    let shieldFlash = void 0;
    let flashTimer;
    let flashAt = void 0;
    function shieldOn(at) {
      if (!shield()) toggleShield();
      flashAt = at;
      flash("on");
    }
    function flash(what) {
      shieldFlash = what;
      window.clearTimeout(flashTimer);
      flashTimer = window.setTimeout(() => shieldFlash = void 0, SHIELD_FLASH_MS);
    }
    const shieldReady = () => !!store_get($$store_subs ??= {}, "$configStore", configStore).defaultSource || shield();
    let escapes = 0;
    let lastEscape = 0;
    let inFavoritesFirst = false;
    function countEscape() {
      const now2 = performance.now();
      if (store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) && (!store_get($$store_subs ??= {}, "$galleryAtTop", galleryAtTop) || store_get($$store_subs ??= {}, "$viewedPhoto", viewedPhoto) || open || modeListOpen || document.getElementById("filter-menu"))) {
        escapes = 0;
        return;
      }
      escapes = now2 - lastEscape < ESCAPE_MS ? escapes + 1 : 1;
      lastEscape = now2;
      if (escapes === 1) inFavoritesFirst = store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) && store_get($$store_subs ??= {}, "$inFavorites", inFavorites);
      if (escapes < (store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) ? GALLERY_ESCAPES : ESCAPES) || !shieldReady()) return;
      escapes = 0;
      store_set(favoritesAgain, inFavoritesFirst && !shield());
      shieldOn();
    }
    function onEscape(event) {
      if (event.key !== "Escape" || event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      countEscape();
    }
    window.addEventListener("keydown", onEscape, true);
    let ringAt = { x: 0, y: 0 };
    function checkbox($$renderer3, key, text, disabled = false) {
      $$renderer3.push(`<label${attr_class("flex items-center gap-3", void 0, { "opacity-50": disabled })}><input class="size-5" type="checkbox"${attr("checked", values()[key], true)}${attr("disabled", disabled, true)}/> ${escape_html(text)}</label>`);
    }
    function frameShapes($$renderer3) {
      $$renderer3.push(`<label class="block"><span class="flex justify-between">Frame shape<output>${escape_html(frameShape(values()).text)}</output></span> <input class="w-full" type="range" min="0"${attr("max", FRAME_SHAPES.length - 1)}${attr("value", FRAME_SHAPES.indexOf(frameShape(values())))}${attr("aria-valuetext", frameShape(values()).text)}/></label>`);
    }
    function borderSizes($$renderer3) {
      $$renderer3.push(`<label class="block"><span class="flex justify-between">Border size<output>${escape_html(values().borderSize)}</output></span> <input class="w-full" type="range" min="0" max="40"${attr("value", values().borderSize)}/></label>`);
    }
    let $$settled = true;
    let $$inner_renderer;
    function $$render_inner($$renderer3) {
      if (shieldFlash === "off") {
        $$renderer3.push("<!--[0-->");
        $$renderer3.push(`<div id="shield-ring" class="pointer-events-none fixed z-1200 grid -translate-1/2 place-items-center rounded-full bg-frame-secondary/60 text-frame-primary"${attr_style(`left: ${stringify(ringAt.x)}px; top: ${stringify(ringAt.y)}px; width: 5.5rem; height: 5.5rem`)}>`);
        Icon($$renderer3, {
          path: mdiShieldOffOutline,
          size: "3rem",
          ariaHidden: true
        });
        $$renderer3.push(`<!----> <svg class="absolute inset-0 -rotate-90" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="6" aria-hidden="true"><circle cx="50" cy="50" r="46" opacity="0.2"></circle>`);
        {
          $$renderer3.push("<!--[-1-->");
          $$renderer3.push(`<circle cx="50" cy="50" r="46"></circle>`);
        }
        $$renderer3.push(`<!--]--></svg></div>`);
      } else if (shieldFlash) {
        $$renderer3.push("<!--[1-->");
        $$renderer3.push(`<div id="shield-flash" class="pointer-events-none fixed top-1/2 left-1/2 z-1200 grid size-28 -translate-1/2 place-items-center rounded-full bg-frame-secondary/60 text-frame-primary"${attr_style(flashAt && `left: ${flashAt.x}px; top: ${flashAt.y}px; width: ${RING_SIZE}rem; height: ${RING_SIZE}rem`)}>`);
        Icon($$renderer3, {
          path: mdiShieldCheck,
          size: flashAt ? "3rem" : "4.5rem",
          ariaHidden: true
        });
        $$renderer3.push(`<!----></div>`);
      } else if (message && store_get($$store_subs ??= {}, "$shieldPending", shieldPending) && !open) {
        $$renderer3.push("<!--[2-->");
        $$renderer3.push(`<p id="shield-message" class="pointer-events-none fixed top-1/2 left-1/2 z-200 w-max max-w-[90vw] -translate-1/2 text-center [@media(hover:none)_and_(pointer:coarse)]:text-xl text-frame-primary">${escape_html(message)}</p>`);
      } else {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--> `);
      Pinch($$renderer3, { values: values() });
      $$renderer3.push(`<!----> <div data-quick-settings="">`);
      if (buttonsShown()) {
        $$renderer3.push("<!--[0-->");
        $$renderer3.push(`<button${attr_class("fixed top-3 right-3 z-200 grid size-[2.1rem] cursor-pointer place-items-center rounded-lg bg-frame-secondary/50 text-frame-primary before:absolute before:-inset-[0.45rem] hover:bg-frame-secondary/80 svelte-1w6nmv1", void 0, {
          "fading": fading && !store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen)
        })}${attr("aria-label", open ? "Close quick settings" : "Quick settings")}${attr("aria-expanded", open)}>`);
        Icon($$renderer3, {
          path: open ? mdiClose : mdiMenu,
          size: "1.4rem",
          ariaHidden: true
        });
        $$renderer3.push(`<!----></button>`);
      } else {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--> `);
      Mode_buttons($$renderer3, {
        shown: buttonsShown() && !(store_get($$store_subs ??= {}, "$opening", opening) && store_get($$store_subs ??= {}, "$openingShown", openingShown)),
        fading: fading && !store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen),
        onpress: close,
        get listOpen() {
          return modeListOpen;
        },
        set listOpen($$value) {
          modeListOpen = $$value;
          $$settled = false;
        }
      });
      $$renderer3.push(`<!----> `);
      if (open) {
        $$renderer3.push("<!--[0-->");
        $$renderer3.push(`<div id="quick-settings" role="dialog" aria-label="Quick settings" tabindex="-1"${attr_class("fixed top-[calc(3.6rem/var(--scale))] right-[calc(0.75rem/var(--scale))] z-200 flex w-88 max-w-[calc(100vw-1.5rem)] flex-col gap-3 overflow-y-auto overscroll-contain rounded-xl bg-frame-panel/75 backdrop-blur-[10px] p-4 text-base text-frame-panel-text shadow-2xl svelte-1w6nmv1", void 0, { "fading": fading, "guarded": fading || guarded })}><div><div class="flex items-start gap-2"><h2 class="min-w-0 flex-auto self-center text-lg font-semibold wrap-break-word">${escape_html("This screen")}</h2> `);
        if (canFullscreen) {
          $$renderer3.push("<!--[0-->");
          $$renderer3.push(`<button type="button" id="full-screen" class="action flex-none svelte-1w6nmv1" title="Full screen" aria-label="Full screen"${attr("aria-pressed", isFullscreen)}>`);
          Icon($$renderer3, {
            path: isFullscreen ? mdiFullscreenExit : mdiFullscreen,
            size: "1.5rem",
            ariaHidden: true
          });
          $$renderer3.push(`<!----></button>`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--> <button type="button" id="mode" class="action flex-none svelte-1w6nmv1"${attr("title", mode().text)}${attr("aria-label", mode().text)}>`);
        Icon($$renderer3, { path: mode().icon, size: "1.5rem", ariaHidden: true });
        $$renderer3.push(`<!----></button> <a id="settings" class="action flex-none svelte-1w6nmv1" href="/admin#this-screen" title="Settings" aria-label="Settings">`);
        Icon($$renderer3, { path: mdiCog, size: "1.5rem", ariaHidden: true });
        $$renderer3.push(`<!----></a></div> <p class="mt-1 text-sm opacity-75">Changes apply to this screen only.</p></div> <div class="flex flex-col gap-2">`);
        Color_slider($$renderer3, {
          id: "background",
          label: "Background",
          colors: shownBackgrounds(),
          value: background(),
          onchange: (background2) => change({ background: background2 })
        });
        $$renderer3.push(`<!----> `);
        Color_slider($$renderer3, {
          id: "accent",
          label: "Accent",
          colors: accents,
          value: values().accent,
          onchange: (accent) => change({ accent })
        });
        $$renderer3.push(`<!----></div> `);
        if (store_get($$store_subs ??= {}, "$currentMode", currentMode) === "wall") {
          $$renderer3.push("<!--[0-->");
          Step_slider($$renderer3, {
            id: "wall-size",
            name: "Picture size",
            steps: wallSizes,
            value: store_get($$store_subs ??= {}, "$wallSize", wallSize) || WALL_SIZE,
            valueText: wallText(),
            onchange: (size) => {
              onActivity();
              store_set(wallSize, size);
            },
            children: ($$renderer4) => {
              $$renderer4.push(`<span class="flex justify-between">Picture size<output>${escape_html(wallText())}</output></span>`);
            }
          });
          $$renderer3.push(`<!----> `);
          frameShapes($$renderer3);
          $$renderer3.push(`<!----> `);
          borderSizes($$renderer3);
          $$renderer3.push(`<!----> <div>`);
          checkbox($$renderer3, "imageFill", "Fill");
          $$renderer3.push(`<!----></div>`);
        } else if (!store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen)) {
          $$renderer3.push("<!--[1-->");
          $$renderer3.push(`<label class="row svelte-1w6nmv1">Layout `);
          $$renderer3.select(
            {
              value: values().layout,
              onchange: (event) => change({ layout: event.currentTarget.value }),
              class: ""
            },
            ($$renderer4) => {
              $$renderer4.push(`<!--[-->`);
              const each_array = ensure_array_like(layouts);
              for (let $$index = 0, $$length = each_array.length; $$index < $$length; $$index++) {
                let [value, text] = each_array[$$index];
                $$renderer4.option({ value }, ($$renderer5) => {
                  $$renderer5.push(`${escape_html(text)}`);
                });
              }
              $$renderer4.push(`<!--]-->`);
            },
            "svelte-1w6nmv1"
          );
          $$renderer3.push(`</label> `);
          if (isGrid()) {
            $$renderer3.push("<!--[0-->");
            Step_slider($$renderer3, {
              id: "grid-size",
              name: "Grid size",
              steps: GRID_SIZES,
              value: values().gridSize ?? 5,
              valueText: photosText(),
              onchange: (gridSize) => change({ gridSize }),
              children: ($$renderer4) => {
                $$renderer4.push(`<span class="flex justify-between">Grid size<output>${escape_html(photosText())}</output></span>`);
              }
            });
            $$renderer3.push(`<!----> `);
            Step_slider($$renderer3, {
              id: "grid-speed",
              name: "Photos every 10 s",
              steps: gridSpeeds,
              value: values().gridSpeed ?? 4,
              valueText: speedText(),
              onchange: (gridSpeed) => change({ gridSpeed }),
              children: ($$renderer4) => {
                $$renderer4.push(`<!---->Photos every 10 s: ${escape_html(speedText())}`);
              }
            });
            $$renderer3.push(`<!---->`);
          } else {
            $$renderer3.push("<!--[-1-->");
            $$renderer3.push(`<label class="block">Time each photo stays: ${escape_html(formatSeconds(photoTime(values())))} <input id="photo-time" class="w-full" type="range" min="0"${attr("max", times.length - 1)}${attr("value", timeStep())}${attr("aria-valuetext", formatSeconds(photoTime(values())))}/></label> <label class="block">Animation length: ${escape_html(formatSeconds(values().fadeTime ?? 1))}${escape_html(slideFade(values()) < (values().fadeTime ?? 1) ? `, limited to ${formatSeconds(slideFade(values()))}` : "")} <input id="fade-time" class="w-full" type="range" min="0" max="5" step="0.1"${attr("value", values().fadeTime)}/></label>`);
          }
          $$renderer3.push(`<!--]--> `);
          if (isGrid()) {
            $$renderer3.push("<!--[0-->");
            frameShapes($$renderer3);
          } else {
            $$renderer3.push("<!--[-1-->");
          }
          $$renderer3.push(`<!--]--> <label class="row svelte-1w6nmv1">Transition `);
          $$renderer3.select(
            {
              id: "transition",
              value: isGrid() && values().transition === "crossfade" ? "fade" : values().transition,
              onchange: (event) => change({ transition: event.currentTarget.value }),
              class: ""
            },
            ($$renderer4) => {
              $$renderer4.push(`<!--[-->`);
              const each_array_1 = ensure_array_like(transitions);
              for (let $$index_1 = 0, $$length = each_array_1.length; $$index_1 < $$length; $$index_1++) {
                let [value, text] = each_array_1[$$index_1];
                if (!(isGrid() && value === "crossfade")) {
                  $$renderer4.push("<!--[0-->");
                  $$renderer4.option({ value }, ($$renderer5) => {
                    $$renderer5.push(`${escape_html(text)}`);
                  });
                } else {
                  $$renderer4.push("<!--[-1-->");
                }
                $$renderer4.push(`<!--]-->`);
              }
              $$renderer4.push(`<!--]-->`);
            },
            "svelte-1w6nmv1"
          );
          $$renderer3.push(`</label> `);
          if (values().layout !== "single") {
            $$renderer3.push("<!--[0-->");
            borderSizes($$renderer3);
          } else {
            $$renderer3.push("<!--[-1-->");
          }
          $$renderer3.push(`<!--]--> <div><div class="flex flex-wrap justify-between gap-3">`);
          checkbox($$renderer3, "imageZoom", "Zoom", !canMove(values()));
          $$renderer3.push(`<!----> `);
          checkbox($$renderer3, "imagePan", "Pan", !canMove(values()));
          $$renderer3.push(`<!----> `);
          checkbox($$renderer3, "imageFill", "Fill");
          $$renderer3.push(`<!----></div> `);
          if (!canMove(values())) {
            $$renderer3.push("<!--[0-->");
            $$renderer3.push(`<p class="mt-1 text-sm opacity-75">Zoom and Pan are off at grid size 17 and up</p>`);
          } else {
            $$renderer3.push("<!--[-1-->");
          }
          $$renderer3.push(`<!--]--></div> `);
          if (isGrid()) {
            $$renderer3.push("<!--[0-->");
            $$renderer3.push(`<label class="flex items-center gap-3"><input class="size-5" type="checkbox"${attr("checked", values().gridWideCells !== false, true)}/> Photos can take two frames</label>`);
          } else {
            $$renderer3.push("<!--[-1-->");
          }
          $$renderer3.push(`<!--]-->`);
        } else {
          $$renderer3.push("<!--[-1-->");
        }
        $$renderer3.push(`<!--]--> <p role="status" class="text-sm font-semibold empty:hidden">${escape_html(message)}</p></div>`);
      } else {
        $$renderer3.push("<!--[-1-->");
      }
      $$renderer3.push(`<!--]--></div>`);
    }
    do {
      $$settled = true;
      $$inner_renderer = $$renderer2.copy();
      $$render_inner($$inner_renderer);
    } while (!$$settled);
    $$renderer2.subsume($$inner_renderer);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
function Token_warning($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<p id="token-warning" role="alert" class="pointer-events-none fixed top-3 left-1/2 z-1200 w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 rounded-lg bg-amber-400 px-4 py-2 text-center text-black">No access token is set. Anyone who can open this address can see your photos.</p>`);
    }
    $$renderer2.push(`<!--]-->`);
  });
}
function _page($$renderer, $$props) {
  $$renderer.component(($$renderer2) => {
    var $$store_subs;
    const isGrid = derived(() => store_get($$store_subs ??= {}, "$configStore", configStore).layout === "grid");
    head("1uha8ag", $$renderer2, ($$renderer3) => {
      $$renderer3.title(($$renderer4) => {
        $$renderer4.push(`<title>Alpvio</title>`);
      });
    });
    if (store_get($$store_subs ??= {}, "$shieldPending", shieldPending) === void 0) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<!---->`);
      {
        if (isGrid()) {
          $$renderer2.push("<!--[0-->");
          Grid_page($$renderer2);
        } else {
          $$renderer2.push("<!--[-1-->");
          Home_page($$renderer2);
        }
        $$renderer2.push(`<!--]-->`);
      }
      $$renderer2.push(`<!---->`);
    } else {
      $$renderer2.push("<!--[-1-->");
      $$renderer2.push(`<div class="fixed h-dvh-safe w-screen bg-frame-secondary"></div>`);
    }
    $$renderer2.push(`<!--]--> `);
    if (store_get($$store_subs ??= {}, "$wallOpen", wallOpen) && store_get($$store_subs ??= {}, "$shieldPending", shieldPending) === void 0) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<!---->`);
      {
        Wall_page($$renderer2);
      }
      $$renderer2.push(`<!---->`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    Quick_settings($$renderer2);
    $$renderer2.push(`<!----> `);
    Photo_viewer($$renderer2);
    $$renderer2.push(`<!----> `);
    if (store_get($$store_subs ??= {}, "$galleryOpen", galleryOpen) && store_get($$store_subs ??= {}, "$shieldPending", shieldPending) === void 0) {
      $$renderer2.push("<!--[0-->");
      $$renderer2.push(`<!---->`);
      {
        Gallery_page($$renderer2);
      }
      $$renderer2.push(`<!---->`);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    if (store_get($$store_subs ??= {}, "$viewedVideo", viewedVideo)) {
      $$renderer2.push("<!--[0-->");
      Video_player($$renderer2);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]--> `);
    Touch_screen($$renderer2);
    $$renderer2.push(`<!----> `);
    if (store_get($$store_subs ??= {}, "$configStore", configStore).tokenMissing) {
      $$renderer2.push("<!--[0-->");
      Token_warning($$renderer2);
    } else {
      $$renderer2.push("<!--[-1-->");
    }
    $$renderer2.push(`<!--]-->`);
    if ($$store_subs) unsubscribe_stores($$store_subs);
  });
}
export {
  _page as default
};
