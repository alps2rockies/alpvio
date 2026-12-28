# FolderFrame

The ImmichFrame slideshow, reading photos from a folder tree instead of Immich.

## Run
    python3 -m venv .venv
    .venv/bin/pip install -r requirements.txt      # Windows: .venv\Scripts\pip
    .venv/bin/python server.py /path/to/photos     # Windows: .venv\Scripts\python

Open http://127.0.0.1:8080. To view from another device, add `--host 0.0.0.0` and use
the computer's IP address. Set an access token (below) when you do this.

Options: `--port`, `--config`, `--max-size` (default 2560), `--rescan` (seconds, default 300),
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
You can change display settings, rescan the photo folder and clear the resized-image cache.
Open frames check for new settings every minute and reload themselves. The page is off when
no password is set. Use a password different from the access token.

## Settings (config.json; restart after editing by hand)
- `interval`, `transitionDuration`: seconds
- `layout`: `splitview` shows two consecutive portrait photos side by side; `tripleview` shows
  three portraits side by side (two if only two are available); `grid` shows many photos at
  once, changing a few at a time; `single` shows one at a time
- `gridColumns`, `gridRows`: 1 to 10 each, used by the `grid` layout. Captions, zoom and pan are
  off in the grid; `imageFill` crops photos to fill each cell
- `gridChangeCount`: how many grid photos change together, 1 to 10
- `gridInterval`: seconds between grid changes, 0.1 to 5.0 (`interval` is not used by the grid)
- `transitionDuration` is limited to 0 to 5.0
- `imageZoom`, `imagePan`, `imageFill`, `showProgressBar`: true or false
- `showPhotoDate`, `photoDateFormat`: date from EXIF, else file modified time
- `showAlbumName`: shows the parent folder name

JPEG, PNG, WebP and GIF only. Photos are never modified.

## Rebuilding the UI (only if you change web/src)
    cd web && npm ci && npm run build

Derived from https://github.com/immichFrame/ImmichFrame, modified December 2026.
Licensed GPL-3.0 (see LICENSE.txt).

## Unraid
1. Unzip so that this folder is `/mnt/user/appdata/folderframe-src`.
2. In the Unraid terminal:

       cd /mnt/user/appdata/folderframe-src
       docker build -t folderframe:latest .
       cp my-FolderFrame.xml /boot/config/plugins/dockerMan/templates-user/

3. Docker tab > Add Container > Template: FolderFrame. Set your Photos path, then Apply.

Open `http://<server-ip>:8090`. Settings are in `/mnt/user/appdata/folderframe/config.json`
(restart the container after editing). Resized copies build up in `cache/` beside it;
delete them any time. To update, rebuild the image, then edit the container and Apply.
The image is local, so Unraid cannot check it for updates.
