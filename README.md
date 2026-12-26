<<<<<<< HEAD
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
=======
# AQW Character Page App

I created a Character Page App for AQW as an alternative to using the official website. It comes with its own custom UI and is designed to provide a smoother experience when browsing player characters.

I didn't build this without a reason. I've personally experienced browser lag when searching for players and viewing characters in AQW. One of the downsides is that Ruffle isn't fully optimized for displaying animations on the website. I know that some high-performance computers and laptops can handle this without any issues, but not everyone has access to that kind of hardware.

This is especially relevant for streamers using low-end laptops who want to gain followers by hosting character-opening events and showcasing other players' characters. Not everyone has a powerful device that can handle the experience smoothly.

To address these issues, I added optimized and filtered ways to browse and search for items in the inventory, along with a filtered view of character achievements. The goal is to make finding and viewing things easier without unnecessary clutter or performance issues.

As for development, this project is primarily vibecoded. It started as a simple idea, and I didn't want to lose track of something that could be built relatively quickly with the help of AI. I know how to code, but since AI can speed up development and make the process more efficient, I decided to take advantage of it. That doesn't mean I blindly rely on AI, though. I still read and review the code to understand what's happening and, of course, learn along the way.

**How to use it:**

You just need to download the pre-installed application as a ZIP file and extract it wherever you want. Once extracted, you can launch and start using the application.

Development is still ongoing, so expect more features, improvements, and bug fixes in future updates.

That's all for now. Enjoy!
>>>>>>> bc373613197bbe826a33844fc837787f5a9d702a
