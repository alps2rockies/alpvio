# Alpvio

<img src="web/static/icon-192.png" alt="" width="96" align="right">

Turn any screen with a web browser into a photo frame. Alpvio reads a folder of photos,
including its subfolders, and shows them as a slideshow on TVs, computers, tablets and phones. It
runs on your own server with Docker, needs no account or database, and never changes your photos.

It is originally based on the [ImmichFrame](https://github.com/immichFrame/ImmichFrame) slideshow, but doesnt require Immich and has been heavily modified with new features.

![A grid of photos of different animals](docs/grid.jpg)

**Contents:** [Features](#features) · [Install with Docker](#install-with-docker) ·
[First setup](#first-setup) · [Everyday use](#everyday-use) · [Updating](#updating) ·
[Settings reference](#settings-reference) · [Run or build it yourself](#run-or-build-it-yourself) ·
[Moving from Folder to Display](#moving-from-folder-to-display) · [License and credits](#license-and-credits)

## Features

- **Five layouts:** one photo, two, three or four side by side, or a grid of up to about 288 frames.
- **Adjustable grid:** choose the size, the shape of the frames from 9:16 to 16:9, and the speed, from
  1 to 500 photos every 10 seconds. Photos can take two frames when that suits their shape.
- **Gallery:** browse all your folders and photos, from a few large tiles to hundreds of small ones.
- **Videos:** a page like the gallery for folders of videos, which play with sound and full screen.
- **Transitions:** fade, crossfade, slide, flip, scale in, or a random mix of them.
- **Quick settings:** a menu on the slideshow itself, for changes to that screen only.
- **Settings for each screen:** name your screens and give each its own look, or let them share one.
- **Day, Night and Automatic mode,** seven backgrounds and eleven accent colors.
- **Phones and tablets:** full screen on the first tap, and the screen can be kept on.
- **Image cache:** photos are resized once and then load quickly. You can limit how much space it uses.
- **Access control:** a token for the screens and a separate password for the admin page.
- **New photos appear by themselves,** and every photo is shown once before any repeats.

It shows JPEG, PNG, WebP and GIF files, and plays [videos](#videos) that the browser supports. HEIC and RAW are not
supported.

## Install with Docker

The image is `ghcr.io/alps2rockies/alpvio:latest`, for 64-bit Intel and AMD computers. On
others, such as a Raspberry Pi, [build it yourself](#build-the-docker-image).

Choose one of these: [docker run](#docker-run), [Docker Compose](#docker-compose) or
[Unraid](#unraid). They all use the same settings:

| Setting | What it is |
| --- | --- |
| Port `8080` | The web page inside the container. The examples make it available on port `8090` |
| `/sources/<name>` | A photo folder, mounted read-only (`:ro`). Add as many as you like, see [Photo sources](#photo-sources) |
| `/videos/<name>` | Optional. A folder of [videos](#videos), mounted read-only (`:ro`). Add as many as you like |
| `/deleted` | Optional, for [deleting photos and videos](#delete-photos). Leave it out to keep them safe from the app |
| `/config` | Where settings and the image cache are kept. Use a folder that stays when the container is replaced |
| `AUTH_TOKEN` | The [access token](#access-token) for the screens. Without it, anyone who can reach the server can see the photos |
| `ADMIN_PASSWORD` | The password for the [admin page](#admin-page). Without it, that page is off |
| `PUID`, `PGID` | The user and group the app runs as, `99` and `100` by default, which suits Unraid. They must be able to read your photos. On most other Linux computers, use the numbers that `id -u` and `id -g` show |

Use letters and numbers only for the token. `openssl rand -hex 16` makes a good one.

### docker run

Change the two paths, the token and the password:

```sh
docker run -d \
  --name alpvio \
  --restart unless-stopped \
  -p 8090:8080 \
  -v /path/to/photos:/sources/Photos:ro \
  -v /path/to/config:/config \
  -e AUTH_TOKEN=YOUR_TOKEN \
  -e ADMIN_PASSWORD=YOUR_PASSWORD \
  -e PUID=1000 \
  -e PGID=1000 \
  ghcr.io/alps2rockies/alpvio:latest
```

### Docker Compose

Save this as `compose.yaml` in a new folder, and change the photo path, the token and the password:

```yaml
services:
  alpvio:
    image: ghcr.io/alps2rockies/alpvio:latest
    container_name: alpvio
    restart: unless-stopped
    ports:
      - "8090:8080"
    volumes:
      - /path/to/photos:/sources/Photos:ro
      - ./config:/config
    environment:
      AUTH_TOKEN: "YOUR_TOKEN"
      ADMIN_PASSWORD: "YOUR_PASSWORD"
      PUID: "1000"
      PGID: "1000"
```

Then start it from that folder:

```sh
docker compose up -d
```

If your password contains a `$`, write it as `$$` in this file.

### Unraid

1. In the Unraid terminal, download the template:

   ```sh
   curl -fL -o /boot/config/plugins/dockerMan/templates-user/my-alpvio.xml https://raw.githubusercontent.com/alps2rockies/alpvio/main/my-alpvio.xml
   ```

2. Go to Docker tab > Add Container > Template: alpvio.
3. Set your Photos path, "Auth token" and "Admin password", then Apply.
4. For more photo folders, see [Photo sources](#photo-sources).

Settings and the image cache are kept in `/mnt/user/appdata/alpvio`.

### Photo sources

Every folder under `/sources` in the container is a photo source. The end of its path is the name on the
admin page, where you can turn each one on or off:

| Folder on your server | Path in the container | Name |
| --- | --- | --- |
| `/mnt/user/family` | `/sources/Family` | Family |
| `/mnt/user/travel` | `/sources/Travel Photos` | Travel Photos |

- **Docker:** add a `-v` option or a line under `volumes` for each folder, such as
  `/mnt/user/family:/sources/Family:ro`. Put it in quotes if the name has spaces.
- **Unraid:** go to Docker tab > alpvio > Edit > "Add another Path, Port, Variable, Label or
  Device". Choose Path, enter the container path and the host path, set Access Mode to Read Only, then Apply.

After a start, the pages open at once and the photos are counted in the background. The container log shows
how far that is, with a line every 10 seconds, and ends with a line that starts with `READY`:

```
Alpvio is starting
Web server is active on container port 8080. Still looking for files.
Looking for photos in Family
Still looking: 18,400 photos in 212 folders so far (10 seconds)
Photo source Family: 41,250 photos in 480 folders (23 seconds)
Found 41,250 photos in 23 seconds
READY: the web server is active and answering on container port 8080
```

The port is the one inside the container, which can differ from the one on your server. In Unraid, click the
alpvio icon > Logs. Later checks for new photos are not logged.

Photos that are directly in `/sources`, and not in a folder there, are not shown.

**From an older version:** `/photos` is no longer read. Change that container path to `/sources/Photos`.
Resized copies are then made again once.

### Video folders

Videos have folders of their own, apart from the photos. Every folder under `/videos` in the container is a video
source, such as `/videos/Videos` or `/videos/Family`:

- **Docker:** add an option such as `-v /path/to/videos:/videos/Videos:ro`, or that line under `volumes`.
- **Unraid:** a new container has a path named Videos in its template. For a container that you already have, go to
  Docker tab > alpvio > Edit > "Add another Path, Port, Variable, Label or Device". Choose Path, enter `/videos/Videos` as the
  container path and your folder as the host path, set Access Mode to Read Only, then Apply.

They then show on the admin page under **Video sources**. The app only changes them if you set it up to
[delete videos](#delete-videos).

### Delete photos

The app can't change your photos unless you set this up. It then moves photos you delete to a folder of your
choice, and never empties that folder.

1. Make a folder for deleted photos that isn't inside a photo source, and add it to the container as
   `/deleted` with Read/Write access. With Docker, that is `-v /path/to/deleted-photos:/deleted`.
2. Give Read/Write access only to the sources you want to clean up. With Docker, leave out `:ro`. Keep all
   others read-only. `PUID` needs permission to change both folders.
3. On the admin page, turn on **Destructive mode**. It is off at first.

Then [open a photo](#open-one-photo) in a browser that is signed in to the admin page, and press the Delete
key or the trash can at the top right. It shows when the mouse comes close to it. The photo is deleted
without a question, and the next one of the folder follows.

In the [gallery](#gallery), you can delete without opening a photo:

- **One photo:** press the trash can at the top right of it. With a mouse, it shows when you point at the photo, and on a
  touch screen while the "i" beside the slider is on. There is no question, but you can undo it for 3 seconds.
- **The folder of a photo:** with a mouse, hold that trash can down for 2 seconds. A question comes first. Letting go
  between half a second and 2 seconds deletes nothing.

- **A folder:** press the trash can at the top right of its tile. The folders in it are deleted too. A whole photo
  source can't be deleted.
- **Several photos and folders:** tick the box at the bottom right of each. With a mouse, it shows when you point at the
  tile. On a touch screen, press and hold a photo or folder. That selects it and shows the boxes, and then a tap
  selects more. While something is selected, the trash cans are hidden there. To select many in a row, tick the first one, then hold Shift and click the last one, or press and hold
  the last one on a touch screen. Then press Delete at the top right. At the top of the gallery, folders from different
  sources have to be deleted separately. Opening another folder clears the selection.
- **A question comes first** for folders and selections, with the number of photos. If a folder has files that the app doesn't show, such as
  videos, the question lists their names. "Delete anyway" moves them as well, so that nothing is left.
- **This can take a while,** because each file is copied and compared. A line at the bottom shows how far it is, with a
  button to stop. It goes on if you close the page. What was already moved can be put back.

Either way:

- **Undo:** a line at the bottom lets you put it back, for 2 seconds on a large photo and 3 in the gallery. It stays
  while the mouse is on it.
- **Undelete:** open the [filter menu](#filter-menu) with the magnifying glass at the top left, and press **Deleted photos** at its
  bottom. It is there if there is something to put back, and lists the last 50 deleted photos, each with an
  Undelete button. Those that were deleted together are one entry. The **Deleted photos** button
  on the admin page opens the same list while Destructive mode is on. **Clear list** beside it empties the list
  at once. The photos stay in your folder for deleted photos, but you can then only move them back by hand.
- A photo goes back to its old folder, which is made again if needed. It is never put over another file.

More about deleting:

- A deleted photo keeps its source and folders, such as `/deleted/Family/2019/photo.jpg`. If that name is
  taken, it gets a number. To restore it later, move it back by hand.
- The photo is copied and the copy is compared before the original is removed. If anything fails, the
  original stays.
- A folder that is empty about 10 seconds after a delete is removed, and so are empty folders above it, but never the source
  itself. Only files that computers make by themselves are deleted with it: `Thumbs.db`, `desktop.ini`,
  `.DS_Store`, files starting with `._`, and `@eaDir` folders. Anything else keeps the folder.
- Photos that are links, or behind a link, can't be deleted.

## First setup

### Delete videos

This works as for [photos](#delete-photos), with the same `/deleted` folder and the same Destructive mode. The folder of
videos needs Read/Write access: with Docker, leave out `:ro`. While it is read-only, nothing is deleted, and a
message says so.

- **In the player:** press the Delete key or the trash can at the top right. The next video of the folder plays then.
- **In the gallery:** press the trash can at the top right of a video, or select several and press Delete. Folders of videos
  can't be deleted as a whole, so Delete isn't there while one is selected.

Videos go to `/deleted/Videos`, such as `/deleted/Videos/Family/2019/birthday.mp4`. The app copies each video, compares the
copy with the original, and only then removes the original. A large video takes a while, and the line at the bottom shows
how far it is. Stop, a restart or a full disk leaves the original where it was. Undo and **Deleted photos** put a video back in the
same way, which takes as long.

### Access token

Open this address once on each screen, with your server's IP address and your token:

    http://<server-ip>:8090/?authsecret=YOUR_TOKEN

The browser remembers the token. After that, `http://<server-ip>:8090` is enough. While no token is set, each
screen shows a warning for 2 seconds when it opens. To revoke access, change the token and recreate the
container.

This is plain HTTP. For access from outside your network, use a VPN or an HTTPS reverse proxy.

### Admin password

Open `http://<server-ip>:8090/admin` and sign in with your `ADMIN_PASSWORD`. Use a password that is
different from the access token, because people at the screens don't need it.

A browser stays signed in for a year unless you untick "Stay signed in on this browser". Anyone using
that browser can open the admin page, so sign out on shared screens. "Sign out all", or a new
`ADMIN_PASSWORD`, ends every sign-in.

### Naming your screens

Each browser appears on the admin page after it first opens the slideshow, with a name such as
"Screen 3F2A" that you can change there. You can also choose the name in the address:

    http://<server-ip>:8090/?authsecret=YOUR_TOKEN&client=kitchen

Use that full address as the start page of kiosks that clear their storage. They then keep their name
and settings.

### Phones and tablets

- The first tap opens full screen, and so does the next one after it was lost, for example by switching apps. To leave it,
  use its button in the menu. iPhones don't offer full screen to web pages. Android always shows its own bar for a moment
  when you swipe from the edge of the screen.
- The screen can be kept on, but browsers allow it over HTTPS only. That needs a reverse proxy with a
  certificate the device trusts. Without one, set the device itself to stay on.

Both can be turned off on the admin page. Computers and TVs ignore them.

#### Install it on an Android tablet

Installed as an app, the slideshow opens in full screen without Chrome's address bar and without a tap.

1. Open the slideshow over HTTPS, for example through a reverse proxy, with a certificate the tablet trusts.
   Tap the icon left of the address: it has to say that the connection is secure. If not, Chrome says "This app
   cannot be installed" and only makes a shortcut.
2. In a normal Chrome tab, not an Incognito one, open the menu, choose **Add to Home screen** and then
   **Install**. Do this on the slideshow, because the admin page can't be installed. Remove any older icon first.
3. If a strip stays at the top until the first tap, open `chrome://flags/#web-app-short-edges-cutout-mode` in
   Chrome, choose **Enabled** and then **Relaunch**. Close the slideshow and open it twice. This is an
   experimental setting of Chrome, so it may change. On Android, the admin page has a button that copies this
   address.

The app opens the normal address, also if you installed it from `/shield`, `/gallery` or `/slideshow`. So it follows
"Open the app in" on the admin page. A shield that was on stays on.

## Everyday use

### Quick settings

Move the mouse or tap the slideshow, then open the menu at the top right.

![The quick settings menu over a grid of photos](docs/quick-settings.jpg)

It changes the layout, timing or grid, transition, background, accent color, border size, zoom, pan, cropping
and Day / Night mode, for that screen only. The buttons beside the screen's name are Full screen (in
browsers that allow it), Day / Night mode, and Settings, which opens the admin page.

### Filter menu

The magnifying glass at the top left opens a menu for what this screen shows. With a
mouse, it shows in the slideshow and on a large photo when you come close to that corner, or after the Tab key. In the gallery and on
a touch screen, it shows together with the menu button. On a keyboard, press and let go of Alt to open or close the menu. A dot on it means that a filter is on where you are. The menu fades out like the
quick settings do. It has, from top to bottom:

- **The shield,** which shows only the default source, as described below. Its row is red while it is on.
- **A switch for each type of [favorites](#favorites)** in use, in the slideshow and on the favorites page of the gallery.
  See [Filter by type](#filter-by-type).
- **[Deleted photos](#delete-photos),** to put them back, if there are any. Press it to open or close the list.

#### The shield

It shows only the photos of one source on that screen, until you click it again. It appears after
you mark a source as Default on the [admin page](#photos-and-image-cache). All other photos leave the
screen at once, and back can't return to them. If the default source has no photos, the screen says so
instead of showing others. It works even if that source is turned off for the normal slideshow.

A right click on the slideshow or the gallery, the back button on the side of a mouse (except in the gallery),
three quick presses of Escape, or three quick taps in one place on a touch screen turn the shield on too. In the gallery, two quick presses of Escape do that at "All folders" and in the favorites. Inside a
folder, each press only goes up one. The shield's switch in the filter menu turns it off, and so does holding Ctrl, Shift and
the left mouse button for 3 seconds, while a ring fills around a shield at the mouse. On a touch screen, hold two fingers
still for 3 seconds, in the slideshow or the gallery. The ring shows above them. While no source is marked as Default, the right click and the back button do what
they usually do in the browser.

The presses must each come within half a second of the one before. A single press still only closes
what is open, or ends full screen, which counts as the first press in the slideshow.

A double click on the opening picture turns the shield on too.

When the shield turns on, it flashes at the mouse or just above your finger. With Escape, it flashes in the middle of the
screen.

To always open a screen with the shield on, use this address:

    http://<server-ip>:8090/shield

The shield then stays on for that screen, also at the normal address, until you turn it off.

With only one [photo folder](#photo-sources), there is no shield: its switch, its shortcuts and the Default choice
are hidden, and screens that had it turned on show all photos. A folder that is turned off counts too.

### Pinching

On a phone or tablet, **pinch** the slideshow to change the layout without the menu: single, split, triple and
quad view, then the grid from large to small frames. Fingers together shows more photos, and apart fewer. A
wider pinch moves more steps. The label in the middle shows what you get when you let go.

On a computer, hold Ctrl and turn the **scroll wheel** for the same: up for fewer and larger photos, down for more
and smaller ones. The layout changes half a second after you stop. Without Ctrl, the wheel goes to the next or
previous photos, like the arrow keys, but does nothing in the grid. Over the open menu, it scrolls the menu.

The menu closes by itself: after 3 seconds without activity it fades out over 2.25 seconds. With a mouse,
it stays for as long as the mouse is on it, and going back onto it brings it back. On a touch screen, a tap
brings it back. It also stays while a list is open or an error is showing.

The menu needs the access token but not the admin password, so anyone at a signed-in screen can use it.

### Open one photo

In the grid and in split, triple and quad view, click a photo, or press and hold it on a touch screen. It
opens in full over the slideshow, which waits. The X at the top right, another click, a right click, a tap or Escape closes it. After 30 seconds
without any input, it closes by itself.

The left and right arrow keys, or swiping sideways, go through the photos in the same folder by file name, or through
the [favorites](#favorites) if you opened it there. To
pass several photos at once on a touch screen, drag sideways and keep your finger down. A label shows where you
are in the folder.
With a mouse, the **scroll wheel** goes to the next or previous photo, and there are arrows at both sides. Each arrow and
button shows when the mouse comes close to it, and those along the top show together. **F** goes to the next type of [favorite](#favorites). On a touch
screen, all buttons show for 2 seconds, and a tap on the photo brings them back. While they show, a tap closes the photo. A tap outside the
photo always closes it. A double tap on the photo zooms in to that spot, and another one goes back to the normal size.
A quick tap with two fingers closes it too. While it is zoomed in, the first one goes back to the normal size.

To look closer, hold Ctrl and turn the scroll wheel, or pinch, up to 8 times. Then drag to move around. At normal
size, pinching the fingers together closes the photo, and so do four clicks of the scroll wheel in a row, turning
out with Ctrl. After zooming out to normal size, wait a moment first. Zooming loads your
original file, so it can take a moment to get sharp.

The **play button** in the middle goes through the same photos by itself, and starts over after the last one. Press
it again to pause. Hold it for half a second to choose the transition (fade, slide, flip, scale or random) and how long
each photo stays (1, 2 or 3 seconds). It starts with a fade and 2 seconds, and each browser remembers its own choice.
Random never takes the same transition twice in a row. The button isn't there while the photo is zoomed in.
While it plays, the photo doesn't close by itself. The arrows and swiping still work, zooming pauses it, and closing the photo
stops it. If a photo takes long to load, the one before it stays until it is ready.

The "i" button at the bottom right, or the key I, shows the photo's folder and the one above it
beside it. They stay on for the next photos too, until you press it again. Hold the right mouse button to see them only
until you let go.

### Gallery

Move the mouse or tap the slideshow, then press the gallery button left of the menu button. The slideshow waits
while you look through your folders. The picture frame in the same place goes back to the slideshow, and so do
10 minutes without any input.

- **At the top** are the first folders of all your [photo sources](#photo-sources) in one list. If two have the same name,
  each shows its source in small text. Photos that are directly in a source come below the folders.
- **Folders** come first, each with a picture from it and the number of photos in it and further inside. Then
  come the photos, by file name. Files that the app can't show are left out. That includes videos, which have
  [folders of their own](#videos).
- **To go back up,** use the back button of your mouse, the browser or Android, press a name in the path at the
  top, or press the arrow beside it, Escape or Backspace. Escape first closes what is open and clears a selection. In
  full screen, the browser uses the first Escape to leave it. On a touch screen, pinching goes up too once the photos have their smallest size: lift your
  fingers and pinch again. A swipe to the left or right goes up as well. An arrow fills meanwhile, and you go up if you let go once
  it is full. A quick tap with two fingers does the same. Back closes an open photo first, and at the top it does nothing.
- **A click or a tap** opens a photo in the [large view](#open-one-photo), with everything it can do there.
- **To zoom,** pinch, hold Ctrl and turn the scroll wheel, or use the slider at the bottom right. The browser of
  each screen remembers the size for each folder, for up to 1,000 of them. A folder where you haven't changed it has the
  size of the one above.
- **The "i" button** beside the slider shows or hides the names of folders and photos, like the
  key I. On touch screens,
  the symbols for favorites and the trash cans go with the names.
- **The controls** are over the photos. With a mouse, they go away 1.6 seconds after you stop moving it, and
  the bar at the top only shows when you move near the top. On a touch screen,
  the bar goes away when you scroll down, and comes back when you scroll up or tap an empty spot. The slider and the "i"
  show while you scroll and for 1.6 seconds after. All of them stay while something is selected.
- **To delete,** see [Delete photos](#delete-photos).
- **To keep the best ones together,** see [Favorites](#favorites).
- With [the shield](#the-shield) on, only the default source is there. Sources that are turned off are not shown.

The first visit to a folder is slower, because its small copies are made then. While the server makes copies, a small
text at the top says so.

To make them before anyone looks, index your folders. This needs a browser that is signed in to the admin page:

1. Tick the box at the bottom right of each folder or photo. On a touch screen, press and hold one first to show the boxes.
   Folders include everything further inside. To index everything,
   tick all folders at the top. Shift selects many in a row, as for [deleting](#delete-photos).
2. Press **Index** at the top right, and choose what to make:
   - **Small copies** are for the gallery and grids. They need about 0.1 to 0.2 MB for each photo.
   - **Small and large copies** are also for the slideshow and for opening a photo. They need roughly 0.4 to 1 MB for
     each photo, depending on **Max image size**.

A line at the bottom shows how far it is, with a button to stop. It goes on if you close the page, but not if the
container restarts. Copies that are already there are skipped, so you can start again at any time. Indexing uses at most
half of **Photos processed at once**, so that your screens don't have to wait. With a **Max cache size**, it stops when the
cache is full, and doesn't push out older copies.

To open the app in the gallery, choose it at "Open the app in" on the admin page, for all screens or for one. After
10 minutes without any input, it still changes to the slideshow. These addresses don't depend on that choice:

    http://<server-ip>:8090/gallery
    http://<server-ip>:8090/videos
    http://<server-ip>:8090/slideshow

While the opening picture shows, a button at the top of the screen opens the other one instead.

### Videos

If there are [video folders](#video-folders), a clapperboard is at the top right: left of the gallery button in the slideshow, and left of
the picture frame in the gallery. It opens the gallery with your videos. There, the button in the same place goes to the photos. Everything
works as for photos, except that folders can't be indexed or [deleted](#delete-videos) as a whole. Each video shows its length. The slideshow never plays videos.

A click or a tap plays a video with sound. With a mouse, the controls show only when you come close to them, and a click
elsewhere on the video pauses it. A tap shows all of them for a moment. At the bottom are the usual controls of the browser: pause, the bar to move to another
place, the volume and full screen. At the top are the "i", the symbol for [favorites](#favorites) and a button to
close it. The "i" shows the name of the file, also for the next videos, until you press it again. Hold the right mouse button to see it only until you let go.
The arrows at both sides go to the next or previous video of the folder. While a video plays, the 10 minutes
without input don't count.

| Key | What it does |
| --- | --- |
| Space | Pause and go on |
| Left, Right | 5 seconds back or forward |
| Up, Down | Volume |
| M | Sound off or on |
| I | Show or hide the name of the file |
| Page Up, Page Down | Previous or next video |
| Delete | [Delete the video](#delete-videos), if that is set up |
| F, J, P, S | Mark as a [favorite](#favorites) |
| Escape | Close |

The **scroll wheel** moves through the video: down goes forward and up goes back. Each click is 2% of the video, but at least 1 second
and at most 30. Two fingers on a touchpad do the same, more smoothly.

A right click, or going back, closes it too.

**Which files play:** the app lists MP4, M4V, MOV and WebM files, and sends them as they are. What is inside of a file decides
whether it plays. H.264 plays nearly everywhere. HEVC (H.265), which iPhones often record, plays in Safari and in Chrome on Mac and
Android, and on Windows only with the right hardware. A video that this device can't play is grey, with a crossed-out
symbol, and says so when you open it. MKV and AVI files are not listed.

**The shield:** while it is on, only the Default video source shows. If none is marked as Default on the admin page, the videos
and their button are hidden.

**Favorites:** videos have the same types as photos, and a favorites page of their own. They are kept in
`favorite-videos.json`.

The first visit to a folder is slower, because the server reads each video once to make its picture. These are kept in the
image cache.

### Favorites

Mark photos and folders to find them again. There are 13 types: **Favorite** (heart), **Architecture** (building with
columns), **Animals** (paw), **Events** (calendar), **Food & Drink** (fork and knife), **Jewelry** (ring), **Landscape** (mountains),
**Macro** (flower), **Party** (party popper), **Portraits** (person), **Travel** (suitcase), **Transportation** (car) and **Fashion** (high heel).
Choose one to seven of them under Favorites on the admin page, for all screens. At first, these are Favorite, Jewelry, Landscape and
Transportation. The ones in use are at the top. The arrows there change the order, which counts for the presses on the symbol and in the menus.
A type that you turn on goes to the end. What was marked as Auto in
an earlier version is now Transportation.

Each photo or folder has one type at a time. Any screen with the access token can mark them, and all screens share the same marks.

- **In the gallery,** press the symbol at the top left of a photo or folder. Each press goes to the next type in use, and
  after the last one to none. With a mouse, the symbol shows when you point at it,
  and on a touch screen while the "i" beside the slider is on. Marked ones always show it filled.
- **On an open photo,** press the symbol at the top. On a keyboard, F marks it as Favorite, J as Jewelry, P as Party and S as Fashion, if that
  type is in use. The same key again removes the mark.
- **Several at once:** select them in the gallery, press the symbol at the top right and choose a type or None.

**Favorites** at the top right of the gallery shows only what is marked, folders first. On a phone, it is only a heart. The arrows on an open photo
then go through the favorites. **All photos** takes the folders apart: it shows every marked photo and all photos
inside of marked folders, each only once, by folder and file name. It lists at most 50,000. Each screen remembers which
of the two it showed. With [the shield](#the-shield) on, there are only favorites from the default source.
Turning it on or off keeps you in the favorites.

If you turn off a type on the admin page, its photos keep it, but it doesn't show and can't be filtered by. Turn it on
again to get it back. Giving such a photo another type replaces the old one.

A mark belongs to the name and folder of a photo. If you move or rename it outside of Alpvio, it loses its mark.
Deleting it in Alpvio and putting it back keeps it. Your photo folders aren't changed: the list is in
`favorites.json` in your `/config` folder. If you go back to an older version, copy that file first: the first mark you change there removes the types that it doesn't know.

#### Filter by type

Turn on one or more types in the [filter menu](#filter-menu) for one screen, or under "Show only" on the admin page for
all screens or one. With all of them off, everything shows. The slideshow and the favorites page of the gallery share the filter:

- **The slideshow** plays the photos of these types and all photos inside of folders marked with them, in random order, and none repeats before all
  have been shown. A grid with more frames than that repeats some. New ones join in, and photos that no longer match drop
  out, without a reload: at once on the screen where you change them, and within a minute on others. The arrows on a large photo
  stay within them too. If nothing matches, all photos play, or with the shield on, all of the default source.
- **The favorites page** shows the photos and folders marked with these types. It has no switch for the type Favorite
  and ignores it. **Play** there goes to the slideshow with the types that are on, or with all types.

The folders of the gallery always show everything.

### Back, pause and forward

Move the mouse close to the left or right edge or to the middle of the screen, and click the symbol that appears. A click
beside it opens the photo there. On a touch
screen, tap once to show the symbols, then tap one. A small pause symbol stays while the slideshow is
paused.

On a touch screen, you can swipe instead, in any layout: left for the next photos, right for the ones before, and up or
down to pause and to go on. Begin away from the edge of the screen,
where the swipes of the system begin.

In the grid, the symbols only show for a mouse. Forward or a swipe to the left changes all photos at once, and back or a swipe to the right
returns to the page before, up to 10 pages. The photos have to load first, which can take a while in a large grid with an empty image cache.

On a keyboard, the left and right arrows do the same as the symbols or swiping, and the up and down arrows and
the space bar pause and resume. On a large photo, the space bar goes to the next one, and in the gallery it scrolls down
a page.

### Admin page

![The admin page, with settings for photos, cache, layout and grid](docs/admin.png)

Under "Settings for", choose what to change:

- **All screens (shared settings)** applies to every screen, except where a screen has its own setting.
- **One screen** lets you rename it, change any display setting for it, return it to the shared
  settings, or remove it.

The button beside it switches between Day, Night and Automatic mode. Open screens pick up changes
within a minute.

### Photos and image cache

These settings on the admin page are shared by all screens:

- **Photo sources:** which of your [photo folders](#photo-sources) are shown. New ones start turned on, and
  at least one has to stay on. After you turn one off, screens may still show photos that were already in
  their list. Reload a screen to stop that at once. Photos of a source you turn on are mixed in right away.
- **Default:** the one source that screens show while the [shield](#the-shield) in their filter menu is on.
- **Video sources:** the same for your [video folders](#video-folders), if there are any. All of them can be off. Without a Default one, no
  videos show while the shield is on.
- **Check for new photos every:** from 10 seconds to 24 hours, 5 minutes at first. "Rescan photos now"
  does it at once.
- **Max image size:** the longest edge of a resized copy, from 256 to 7680 pixels, 2560 at first.
  Larger is sharper but uses more space. Changing it clears the cache. Grids use copies of 400 or 800
  pixels, and this size only for larger frames.
- **Photos processed at once:** from 4 to 10, 4 at first. More can fill the cache faster, but uses more
  memory and processor.
- **Max cache size:** in GB. It starts at 0, which means no limit. When the cache is full, the copies
  shown longest ago are deleted first.
- **Clean cache:** deletes all resized copies. They are made again when needed.

While photos on a screen wait for new copies, "Creating image cache - performance may be affected"
flashes there. This is normal the first time photos are shown.

## Updating

Your settings, screens and cache are in `/config`, so they are kept.

**Unraid:** Docker tab > Check for Updates, then "apply update" beside alpvio. Do not
download the template again: Unraid keeps your photo path, token and password in its own copy.

**Docker Compose,** from the folder with `compose.yaml`:

```sh
docker compose pull
docker compose up -d
```

**docker run:** download the new image and remove the old container, then use your `docker run` command
again:

```sh
docker pull ghcr.io/alps2rockies/alpvio:latest
docker rm -f alpvio
```

### Trying the beta

New features sometimes appear first in `ghcr.io/alps2rockies/alpvio:beta`. To try it, change
the image to that address. On Unraid, that is Docker tab > alpvio > Edit > Repository, then
Apply. To go back, change the end to `:latest` again. Both use the same settings.

## Settings reference

The admin page is the easiest way to change settings. They are stored in `/config`:

| File | Contents |
| --- | --- |
| `config.json` | The shared settings, listed below. Restart the container after editing it by hand |
| `devices.json` | The screens, with their names and own settings |
| `sessions.json` | Admin sign-ins, stored as hashes and not as passwords |
| `deleted.json`, `deleted-together/` | The list of deleted photos and videos that can be put back |
| `favorites.json` | The marked photos and folders |
| `favorite-videos.json` | The marked videos and their folders |
| `cache/` | Resized copies of photos, and pictures of videos. It is safe to delete them |

### Layout and timing

| Setting | Default | Values |
| --- | --- | --- |
| `layout` | `splitview` | `single` shows one photo. `splitview` shows two side by side, whatever their shape. `tripleview` shows three portrait photos and `quadview` four, of which a landscape photo takes the place of two. `grid` shows many at once |
| `photoTime` | `20` | How long photos stay, 1 to 3600 seconds. Not used in the grid |
| `fadeTime` | `1` | Length of the transition, 0 to 5 seconds, but at most 70% of `photoTime`. Not used in the grid |
| `transition` | `fade` | `fade`, `crossfade`, `slide`, `flip`, `scale` or `random`. See [Transitions](#transitions) |
| `imageZoom`, `imagePan` | `true`, `false` | Slow movement while a photo is shown. In the grid, zoom is 20% and pan 10% of the frame up to `gridSize` 10, and 25% and 15% from 11 to 16. In larger grids photos stay still, because moving more at once is too much for many devices |
| `imageFill` | `false` | `true` crops photos to fill their space |

### Grid

| Setting | Default | Values |
| --- | --- | --- |
| `gridSize` | `5` | 1 to 22, the number of square frames along the longer side of the screen. A larger number gives more and smaller photos, up to about 288 frames |
| `gridSpeed` | `4` | How many photos change every 10 seconds, 1 to 500 |
| `gridShape` | `4:3` | The shape of the frames, from tall to wide: `9:16`, `2:3`, `3:4`, `4:5`, `1:1`, `5:4`, `4:3`, `3:2` or `16:9`. It doesn't affect which photos are shown |
| `gridWideCells` | `true` | Lets a wide photo take two tall frames side by side, and a tall photo take two wide frames, one above the other. In square frames, or with `false`, every photo takes one |

- The numbers of frames across and down follow the window, also when a device is rotated.
- Photos repeat if there are too few to fill the grid. Captions are off in the grid.
- Photos change one at a time, evenly spaced. The transition takes 3 seconds at a speed of 1, and gets
  gradually shorter, to 0.5 seconds at 500.
- No frame changes more than 3 times a second, because flashing can be harmful. A grid of 16 photos or
  fewer therefore has a lower speed limit. A slow server, network or screen also shows fewer.

### Gallery settings

| Setting | Default | Values |
| --- | --- | --- |
| `openIn` | `slideshow` | `slideshow` or `gallery`: what the app opens in at its normal address |
| `gallerySize` | `8` | 2 to 24, the number of photos along the longer side of the screen, at "All folders" and in folders without a size of their own. Small screens show fewer: phones at most 5 along their shorter side, others as many as are at least 98 pixels wide |
| `galleryNames` | `true` | Shows the names of folders and photos in the gallery |
| `favoritesFlat` | `false` | Shows all photos in the [favorites](#favorites), without their folders |
| `favoriteTypes` | `["favorite", "jewelry", "landscape", "transportation"]` | The one to seven [types of favorites](#favorites) in use, also `architecture`, `animals`, `events`, `food`, `macro`, `party`, `portraits`, `travel` and `shoes` (Fashion) |
| `favoriteOrder` | `[]` | The order of the types, or the one above if empty. Types that are missing come last |
| `favoriteFilter` | `[]` | The types that a screen [shows only](#filter-by-type), or everything if empty |

### Transitions

- `fade` fades the old photos out before the new ones fade in. In the grid, the new photo fades in over
  the old one.
- `crossfade` blends the old and new photos. In the grid it is the same as `fade`.
- `slide` comes from a random side each time, and `flip` turns in a random direction.
- `scale` grows a little while fading in.
- `random` picks one of the others for each change.

### Colors

| Setting | Default | Values |
| --- | --- | --- |
| `theme` | `night` | `night` (dark), `day` (light) or `auto`, which follows the light or dark setting of each device |
| `background` | `blur` | What shows around photos: `blur`, `black`, `offblack`, `darkgrey`, `grey`, `lightgrey` or `white`. `blur` is a blurred copy of the photo; in the grid it is plain black, or off-white in `day`, and in the gallery black |
| `borderSize` | `2` | Space between photos shown together, 0 to 40 pixels, in the color of the background. With `blur` it is black, or off-white in `day` |
| `accent` | `contrast` | The color of captions, the menu button and the controls: `blue`, `teal`, `green`, `yellow`, `orange`, `red`, `pink`, `purple`, `lightgrey`, `darkgrey` or `contrast`, which is black in `day` and white in `night`. Colors get lighter or darker as far as needed to stay readable |

### Phones and tablets settings

| Setting | Default | Values |
| --- | --- | --- |
| `fullscreenOnTap` | `true` | Opens full screen on the first tap |
| `keepAwake` | `true` | Keeps the screen on, over HTTPS only |

### Photos and cache settings

| Setting | Default | Values |
| --- | --- | --- |
| `rescanSeconds` | `300` | How often new photos are looked for, 10 to 86400 seconds |
| `maxImageSize` | `2560` | Longest edge of a resized copy, 256 to 7680 pixels |
| `photosProcessed` | `4` | Photos processed at once, 4 to 10 |
| `sourcesOff` | `[]` | Names of the photo sources that are turned off, for example `["Travel Photos"]` |
| `defaultSource` | empty | Name of the source that screens show while their shield is on |
| `videoSourcesOff` | `[]` | Names of the video sources that are turned off |
| `defaultVideoSource` | empty | Name of the video source that screens show while their shield is on |
| `destructive` | `false` | Whether photos and videos can be [deleted](#delete-photos) in the large view and the gallery |
| `cacheLimit` | `0` | Maximum cache size in GB, 0 to 1000. `0` means no limit |

If you change `maxImageSize` here instead of on the admin page, the copies in the old size stay in the
cache until you clean it.

### Captions

These are not on the admin page. Change them in `config.json`.

| Setting | Default | Values |
| --- | --- | --- |
| `showAlbumName` | `false` | The name of the folder the photo is in |
| `style` | `none` | What is behind the captions: `none`, `solid`, `transition` or `blur` |
| `baseFontSize` | `null` | For example `20px`. `null` uses the normal size |

### Settings from older versions

They are converted once to the closest match or ignored, and no longer used after that:

- `photosAtOnce`, `interval`, `transitionDuration`, `gridChangeCount` and `gridInterval` became
  `photoTime`, `fadeTime` and `gridSpeed`.
- `gridColumns` and `gridRows` became `gridSize` and `gridShape`.
- `accentColor` became `accent`, with the closest of its colors.
- `showProgressBar`, `showPhotoDate` and `photoDateFormat` are ignored, because the progress bar and the
  photo date were removed. `language` only set the language of that date.
- The `MAX_SIZE` and `RESCAN` container variables became `maxImageSize` and `rescanSeconds`. You can
  remove the variables from the container after its first start with this version.

## License and credits

Derived from [ImmichFrame](https://github.com/immichFrame/ImmichFrame) and modified since December 2026.
Developed with [Claude](https://claude.com/claude-code), Anthropic's AI model, as a contributor. Licensed
GPL-3.0, see [LICENSE.txt](LICENSE.txt).

The animals in the screenshots were photographed at
[Smithsonian's National Zoo and Conservation Biology Institute](https://www.si.edu/openaccess) (CC0).
