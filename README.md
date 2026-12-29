# Folder to Display

The ImmichFrame slideshow, heavily modified and reading photos from a folder tree instead of Immich.

## Run
    python3 -m venv .venv
    .venv/bin/pip install -r requirements.txt      # Windows: .venv\Scripts\pip
    .venv/bin/python server.py /path/to/photos     # Windows: .venv\Scripts\python

Open http://127.0.0.1:8080. To view from another device, add `--host 0.0.0.0` and use
the computer's IP address. Set an access token (below) when you do this.

Options: `--port`, `--config`, `--max-size` and `--rescan` (starting values for the two admin page settings below),
`--cache` (resized copies are stored here; it is safe to delete).

## Access token
Set the `AUTH_TOKEN` environment variable (on Unraid: the "Auth token" field). Use letters and
numbers only; `openssl rand -hex 16` makes a good one. Then open this once on each screen:

    http://<server-ip>:<port>/?authsecret=YOUR_TOKEN

The browser remembers it. For kiosks that clear storage, use that full address as the start page.
To revoke access, change the token and restart. This is plain HTTP, so for access from outside
your network use a VPN or an HTTPS reverse proxy.

## Admin page
Set `ADMIN_PASSWORD` (on Unraid: "Admin password"), then open `http://<server-ip>:<port>/admin`.
You can change display settings, rescan the photo folder and manage the image cache.
"Image cache" shows how much space the resized copies use and sets a maximum size in GB. It starts at
0, which means no limit. When the cache is full, the copies shown longest ago are deleted first.
While photos on a screen wait for new copies, "Creating image cache - performance may be affected" flashes there.
"Max image size" is the longest edge of a resized copy in pixels (256 to 7680, default 2560).
Changing it clears the cache. Grids use copies of 400 or 800 pixels, and that size only for larger frames.
"Photos processed at once" (4 to 10, default 4) can fill the cache faster, but uses more memory and processor.
"Check for new photos every" (10 seconds to 24 hours, default 5 minutes) is how often
new photos are looked for. These two replace the `MAX_SIZE` and `RESCAN` container variables: values
set there are copied once, the first time this version starts, and the variables are ignored after that.
Open frames check for new settings every minute. The page is off when no password is set. Use a
password different from the access token.

A browser stays signed in for a year unless you untick "Stay signed in on this browser". It stores a
sign-in that the server can end, not the password. Anyone using that browser can open the admin
page, so sign out on shared screens. "Sign out all" or a new `ADMIN_PASSWORD` ends every
sign-in. Sign-ins are kept as hashes in `sessions.json`, beside `config.json`.

## Quick settings and screens
On a keyboard, the right and left arrows show the next or previous photo and the space bar pauses.

Move the mouse or tap the slideshow, then open the menu at the top right. It changes the layout, its
timing or grid size, the transition, zoom, pan, cropping, background, border size and Day / Night mode for that screen only,
and has a full screen button in browsers that allow it (Safari on iPhone does not). It needs the
access token but not the admin password, so anyone at a signed-in screen can use it. "All settings"
opens the admin page.

Each screen (browser) appears on the admin page after it first opens the slideshow. Choose it under
"Settings for" to rename it, change any setting for it, return it to the shared settings or remove
it. A screen follows the shared settings except for the ones changed for it.

Browsers remember which screen they are. For kiosks that clear storage, or to choose the name
yourself, add `client` to the start page: `/?authsecret=YOUR_TOKEN&client=kitchen`.

Screens are stored in `devices.json`, beside `config.json`.

## Settings (config.json; restart after editing by hand)
- `gridSpeed`: how many photos the grid changes every 10 seconds, 1 to 400. They change one at a time, evenly
  spaced. The transition follows from it: 3 seconds at 1, getting gradually shorter to 0.5 seconds at 400.
  Transitions in different frames overlap at faster settings. No frame changes more than 3 times a second,
  because flashing can be harmful, so a grid of 13 photos or fewer has a lower limit. A slow server, network or screen shows fewer
- `photoTime`: how long photos stay in the other layouts, 1 to 3600 seconds
- `fadeTime`: length of the transition in the other layouts, 0 to 5 seconds, but at most 70% of `photoTime`
- `transition`: how photos change. `fade` fades the old photos out before the new ones fade in, and in the grid
  the new photo fades in over the old one. `crossfade` blends them outside the grid, and is the same as `fade`
  in it. `slide` (from a random side each time), `flip` (in a random direction each time) and `scale` (grows a
  little while fading in) work in every layout, and `random` picks one of them for each change. The settings
  above set how long they take
- `layout`: `splitview` shows two photos side by side, whatever their shape. `tripleview` shows three
  portrait photos and `quadview` four, of which a landscape photo takes the place of two;
  `grid` shows many photos at once, changing a few at a time; `single` shows one at a time
- `gridSize`: 1 to 22, the number of square frames along the longer side of the screen. A larger number
  gives more and smaller photos. The numbers across and down follow the window, also when a device is
  rotated, up to about 288 frames. Photos repeat if there are too few to fill the grid. Captions, zoom and
  pan are off in the grid; `imageFill` crops photos to fill each frame
- `gridShape`: the shape of the frames, from tall to wide: `9:16`, `2:3`, `3:4`, `4:5`, `1:1`, `5:4`, `4:3`,
  `3:2` or `16:9`. It doesn't affect which photos are shown
- `gridWideCells`: `true` lets a wide photo take two tall frames side by side, and a tall photo take two
  wide frames, one above the other. Other layouts ignore it. In square frames, or with `false`, every photo takes one
- `gridColumns` and `gridRows` from older versions are converted to the nearest size and shape
- `theme`: `night` (dark, the default), `day` (light) or `auto` (follows the light or dark setting of
  each device), for the slideshow, its menu and the admin page
- `background`: what shows around photos. `blur` is a blurred copy of the photo; in the grid it is
  plain black, or off-white in `day`. `black`, `offblack`, `darkgrey`, `grey`, `lightgrey` and `white` are
  used in every layout, whatever the `theme`
- `borderSize`: space between photos shown together, 0 to 40 pixels. It has the color of the background;
  with `blur` that is black, or off-white in `day`
- `accent`: the color of captions, the menu button and the controls: `blue`, `purple`, `lightgrey`, `darkgrey`
  or `contrast` (the default), which is black in `day` and white in `night`. A chosen `background`
  counts instead of the mode where the color is on it. Colors get lighter or darker as far as needed to stay
  readable. `accentColor` from older versions is converted once to the closest of these; tan becomes `contrast`.
  `red` and `green` from older versions become `blue`
- `fullscreenOnTap`, `keepAwake`: for phones and tablets; computers and TVs ignore them. The first tap opens
  full screen (not on iPhones, which don't offer it to web pages), and the screen doesn't go to sleep.
  Browsers offer the second one over HTTPS only, so it needs a reverse proxy with a certificate that the
  device trusts. Without that, set the device itself to stay on
- `photosAtOnce`, `interval`, `transitionDuration`, `gridChangeCount` and `gridInterval` from older versions
  are converted once to the closest match, and no longer used after that
- `imageZoom`, `imagePan`, `imageFill`, `showProgressBar`: true or false
- `showPhotoDate`, `photoDateFormat`: date from EXIF, else file modified time
- `showAlbumName`: shows the parent folder name
- `showProgressBar`, the caption settings (`showPhotoDate`, `photoDateFormat`, `showAlbumName`, `style`,
  `language`) and `baseFontSize` are not on the admin page; change them here

JPEG, PNG, WebP and GIF only. Photos are never modified.

## Rebuilding the UI (only if you change web/src)
    cd web && npm ci && npm run build

Derived from https://github.com/immichFrame/ImmichFrame, modified December 2026.
Developed with [Claude](https://claude.com/claude-code), Anthropic's AI model, as a contributor.
Licensed GPL-3.0 (see LICENSE.txt).

## Unraid
The ready-made image is `ghcr.io/alps2rockies/folder-to-display:latest` (64-bit Intel/AMD). GitHub
rebuilds it whenever `main` changes, and `:beta` whenever `beta` changes.

### Install
1. In the Unraid terminal, download the template:

       curl -fL -o /boot/config/plugins/dockerMan/templates-user/my-folder-to-display.xml https://raw.githubusercontent.com/alps2rockies/folder-to-display/main/my-folder-to-display.xml

2. Docker tab > Add Container > Template: folder-to-display. Set your Photos path, then Apply.

Open `http://<server-ip>:8090`. Settings are in `/mnt/user/appdata/folder-to-display/config.json`
(restart the container after editing). Resized copies build up in `cache/` beside it, up
to the maximum size set on the admin page; delete them any time.

### Update
Docker tab > Check for Updates, then "apply update" beside folder-to-display. Do not download the
template again: Unraid keeps your photo path, token and password in its own copy.

### Trying the beta
The `beta` branch is published as `ghcr.io/alps2rockies/folder-to-display:beta`. To switch, go to
Docker tab > folder-to-display > Edit, change Repository to that address, then Apply. To go back,
change the end of it to `:latest` again. Both use the same settings, and a screen's name and settings
are kept either way.

### Switching from a locally built image
If folder-to-display is already installed from a local build, go to Docker tab > folder-to-display >
Edit, change Repository to `ghcr.io/alps2rockies/folder-to-display:latest`, then Apply.

### Moving from FolderFrame
The app used to be called FolderFrame. These steps copy its settings, image cache and Unraid
template (photo path, port, access token, admin password) to the new name. The old files are kept.

1. In the Unraid terminal, download the image and the move script:

       docker pull ghcr.io/alps2rockies/folder-to-display:latest
       curl -fL -o /tmp/migrate-from-folderframe.sh https://raw.githubusercontent.com/alps2rockies/folder-to-display/main/migrate-from-folderframe.sh

2. If both downloads work, stop the old container and copy its settings and template:

       docker stop FolderFrame
       sh /tmp/migrate-from-folderframe.sh

3. Docker tab > Add Container > Template: folder-to-display. Check that the Photos path, port,
   token and password are filled in, then Apply.
4. When the new container works, turn on its Autostart, then remove the old FolderFrame container
   so that it does not start again and take the port.

Keep the same server address and port. Browsers store the access token per address, so screens
then stay signed in. To go back, stop folder-to-display and start FolderFrame.

### Building the image yourself
    mkdir -p /mnt/user/appdata/folder-to-display-src
    cd /mnt/user/appdata/folder-to-display-src
    curl -fL https://github.com/alps2rockies/folder-to-display/archive/refs/heads/main.tar.gz | tar xz --strip-components=1
    docker build -t folder-to-display:latest .

Then set Repository to `folder-to-display:latest` in the container's settings. Unraid cannot check
a local image for updates.
