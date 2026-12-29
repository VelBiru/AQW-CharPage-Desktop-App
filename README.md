# AQW CharPage Desktop for Ruffle

A small Windows desktop viewer for public AQW character pages. It embeds Ruffle in a WebView2 window and presents a responsive character preview, pinned badges, title, inventory, achievements, and item preview in one dashboard.

The character title and featured badges come from the public CharPage profile card and render in `CharPage_BadgeTitle.swf`. The original character renderer remains a separate SWF. The companion SWF's ActionScript source is in `src/CharPage_BadgeTitle_MainTimeline.as`.

Inventory rows support hover previews and a Preview button that opens the closable item panel. Class and armor previews show separate, labeled Male and Female artwork when the Wiki provides both. The preview panel scales to the artwork while preserving its full aspect ratio and includes the Wiki location when listed. The viewer looks up public item artwork and rarity on AQW Wiki on demand, then caches results for the session. Wiki links open in the system default browser.

Settings include eight saved color themes (four dark and four light). The clear history and cache action removes recent character searches and the saved item-preview and artwork caches while keeping the character queue and rendering choice.

The inventory filter can switch between item type and item rarity. Item types include a nested Weapons menu with weapon categories; Ground Items, Houses, Floor Items, and Wall Items stay separate. Category counts and AQW's official item type icons from `aq.com` appear in the filter. Achievement categories show their own counts. Rarity metadata is read from AQW Wiki only when rarity filtering is selected, and class items are excluded because they have no item rarity. Four bounded lookups run at once, and Wiki preview metadata is cached locally for 30 days so repeat loads can reuse it. These lookups and icons need an internet connection.

For lower-powered laptops, the inventory and achievement lists render only the visible rows, hover previews wait briefly before fetching and reuse shared requests, and image data is held in a bounded 32 MiB server cache. Character art uses high quality and 60 fps when animation is enabled. Animation starts paused: after the character finishes loading, Ruffle suspends its timeline and scripts so the preview stays on a static frame. The Play animation / Pause animation button sits above the character preview; its large built-in pause overlay is hidden so it does not cover the artwork. Renderer options live in the floating Settings dialog; changing the selection reloads the current character. The window size and position are restored when the app reopens. Recent character searches and a persistent character name queue help switch between requested pages. WGPU-WebGL and Auto are recommended when AQW bitmap colors and blend effects need to match closely; plain WebGL can be faster but may render some artwork differently. Closing the desktop window requests shutdown of its own local data server and no longer kills the entire child process tree.

## Build the desktop app

1. Install the .NET 10 SDK, Python 3, and Microsoft Edge WebView2 Runtime.
2. Run `Build_Desktop_GUI.bat`. It builds and starts the app.
3. Each build gets a fresh `dist/Build-<timestamp>/` folder with its executable, server, HTML, and SWF files. This prevents a running copy from locking the next build's executable.

Internet access is needed for public CharPage data, Ruffle WebAssembly, and AQW character and badge art. The viewer does not request or store an AQW account password.

## Source layout

- `src/Program.cs`: Windows desktop window and WebView2 host.
- `src/charpage_server.py`: loopback-only proxy for public CharPage data and app assets.
- `src/CharacterPage_Ruffle.html`: dashboard markup.
- `src/styles/CharacterPage.css`: dashboard and responsive layout styles.
- `src/scripts/CharacterPage.js`: search, inventory, achievements, preview, and settings behavior.
- `src/scripts/ruffle-config.js`: Ruffle player defaults.
- `src/CharPage_BadgeTitle_MainTimeline.as`: companion SWF timeline source.
- `assets/CharacterPage.swf`: AQW character renderer.
- `assets/CharPage_BadgeTitle.swf`: companion SWF for the name, title, and featured badge strip.

