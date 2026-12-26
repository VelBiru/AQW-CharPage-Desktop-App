# AQW CharPage Desktop for Ruffle

A small Windows desktop viewer for public AQW character pages. It embeds Ruffle in a WebView2 window and puts the fixed-size character preview, pinned badge strip, character title, inventory, achievements, and closable item-preview panel in one responsive dashboard.

The character title and selected badges are read from the profile card in the public CharPage HTML. Badge metadata and equipment data are loaded separately through AQW's public CharPage endpoints.

Hover over an inventory row to see an image popup, following the AQW Wiki hover-preview pattern. Each row also has a Preview button that opens the closable full-width panel below the lists. The viewer looks up public item artwork on AQW Wiki on demand, follows disambiguation pages to the item entry, and serves the selected artwork through the local viewer server. Results are cached for the session; wiki links open in the system default browser.

## Build

1. Install the .NET 8 SDK, Python 3, and the Microsoft Edge WebView2 Runtime.
2. Run `Build_Desktop_GUI.bat`.
3. Start `src/bin/Release/net8.0-windows/AqwCharPageDesktop.exe`.

The viewer needs internet access for public CharPage data, Ruffle WebAssembly, and AQW character and badge art. Wiki item links open with the computer's default HTTP/HTTPS app.

## Source layout

- `src/Program.cs`: Windows desktop window and WebView2 host.
- `src/charpage_server.py`: loopback-only proxy for public CharPage data.
- `src/Eebiru_Character_Ruffle.html`: responsive dashboard and Ruffle integration.
- `assets/Eebiru_Character.swf`: local character renderer SWF used by the project.

The viewer does not request or store an AQW account password.
