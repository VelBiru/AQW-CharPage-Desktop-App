# AQW CharPage Desktop for Ruffle

A small Windows desktop viewer for public AQW character pages. It embeds Ruffle in a WebView2 window and presents the fixed-size character preview, pinned badges, title, inventory, achievements, and item preview in one responsive dashboard.

The character title and featured badges come from the public CharPage profile card and render in `CharPage_BadgeTitle.swf`. The original character renderer remains a separate SWF. The companion SWF's ActionScript source is in `src/CharPage_BadgeTitle_MainTimeline.as`.

Inventory rows support hover previews and a Preview button that opens the closable item panel. The selected item art displays in a larger 320 px preview with its wiki link underneath. The viewer looks up public item artwork on AQW Wiki on demand, shows one image in the detail panel, and caches results for the session. Wiki links open in the system default browser.

The inventory type filter shows the item count for each category and uses AQW's official item type icons from `aq.com`. These icons load from the official site and need an internet connection.

For lower-powered laptops, the inventory and achievement lists render only the visible rows, hover previews wait briefly before fetching and reuse shared requests, and image data is held in a bounded 32 MiB server cache. Character art uses high quality and 60 fps when animation is enabled. Animation starts paused: after the character finishes loading, Ruffle suspends its timeline and scripts so the preview stays on a static frame. The Play animation / Pause animation button sits above the character preview; its large built-in pause overlay is hidden so it does not cover the artwork. The GPU / CPU mode selector sits at the right side of the header and can use automatic selection or request WebGPU, WGPU-WebGL, WebGL, or the Canvas fallback; changing the selection reloads the current character in place. WGPU-WebGL and Auto are recommended when AQW bitmap colors and blend effects need to match closely; plain WebGL can be faster but may render some artwork differently.

## Build the desktop app

1. Install the .NET 8 SDK, Python 3, and Microsoft Edge WebView2 Runtime.
2. Run `Build_Desktop_GUI.bat`. It builds and starts the app.
3. The executable and its matching server, HTML, and SWF files are in `dist/`.

Internet access is needed for public CharPage data, Ruffle WebAssembly, and AQW character and badge art. The viewer does not request or store an AQW account password.

## Source layout

- `src/Program.cs`: Windows desktop window and WebView2 host.
- `src/charpage_server.py`: loopback-only proxy for public CharPage data and app assets.
- `src/Eebiru_Character_Ruffle.html`: dashboard and Ruffle integration.
- `src/CharPage_BadgeTitle_MainTimeline.as`: companion SWF timeline source.
- `assets/Eebiru_Character.swf`: AQW character renderer.
- `assets/CharPage_BadgeTitle.swf`: companion SWF for the name, title, and featured badge strip.

