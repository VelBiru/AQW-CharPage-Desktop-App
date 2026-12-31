# AQW CharPage Desktop for Ruffle

A Windows desktop viewer for public AdventureQuest Worlds character pages. View character artwork, titles, pinned badges, inventory, achievements, and item previews in one dashboard.

## Download and run

1. Download the latest release ZIP from [GitHub Releases](https://github.com/VelBiru/AQW-CharPage-Desktop-App/releases).
2. Extract the entire ZIP to a folder.
3. Run `AqwCharPageDesktop.exe` from that folder.

Keep the accompanying files and folders together.

### Requirements

- Windows
- .NET 10 Desktop Runtime
- Python 3
- Microsoft Edge WebView2 Runtime
- Internet access for AQW data, Ruffle, and item previews

## Features

- Search public characters and save recent names or a character queue.
- View character artwork, title, and pinned badges with Ruffle.
- Browse inventory with category icons, type and rarity filters, and hover or click previews.
- Browse achievements in a grid with descriptions on hover or keyboard focus.
- Preview item artwork and Wiki locations when available. Class and armor previews can show male and female artwork.
- Choose a renderer, pause or play animation, and select from eight color themes in Settings.
- Clear search history and cached previews while preserving the queue and settings.

The viewer uses public character data and does not request an AQW account password. Wiki links open in your default browser.

## Build from source

Install the .NET 10 SDK and the runtime requirements above, then run from the repository root.

```powershell
dotnet build src/AqwCharPageDesktop.csproj -c Release
```

The executable and supporting files are in `src/bin/Release/net10.0-windows/`.

## Source layout

- `src/Program.cs` — Windows Forms and WebView2 host
- `src/charpage_server.py` — local data server and cache
- `src/pages/CharacterPage_Ruffle.html` — dashboard markup
- `src/scripts/core.js` — shared state and API helpers
- `src/scripts/character.js` — character search and rendering
- `src/scripts/grouped-list.js` — grouped virtual list layout
- `src/scripts/inventory.js` — inventory filters and rows
- `src/scripts/achievements.js` — achievement grid
- `src/scripts/previews.js` — item and hover previews
- `src/scripts/preferences.js` — settings, history, and queue
- `src/scripts/app.js` — dashboard startup
- `src/styles/CharacterPage.css` — dashboard styles and themes
- `src/CharPage_BadgeTitle_MainTimeline.as` — badge and title SWF source
- `assets/` — application artwork, SWFs, and item category icons

See [CHANGELOG.md](CHANGELOG.md) for changes.
