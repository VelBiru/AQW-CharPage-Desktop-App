# Changelog

## 1.4.0

- Reuse inventory category counts and avoid unnecessary icon updates.
- Preserve scrolling during rarity loading and skip unchanged list renders.
- Simplify achievement grid styles and publish the project changelog.

- Refresh README for GitHub release downloads and current features.
- Add 1.3.0 release README to the distribution folder.
- Use separate local icons for items and consumables.
- Use bundled item category icons in inventory rows and filters.
- Center each badge card’s contents and increase image-to-title spacing.
- Enlarge achievement cards and icons with more space above their text.
- Fix character searches when the optional character name heading is absent.
- Prefer Century Gothic and align inventory Preview buttons to the right.
- Enlarge achievement artwork, inventory icons, and inventory text.
- Display achievements in a grid with hover descriptions.

## Previous changes

### New Features

- Added 8 customizable themes: 4 dark and 4 light variations.
- Added **Clear Search History & Cache** in Settings.
- Added a custom AQW Character Page header banner.
- Added a custom application logo and Windows title bar icon.

### Improvements

- Theme preferences are saved and restored automatically.
- Clearing cache removes cached item previews and artwork while preserving the character queue and renderer settings.
- Improved theme colors across panels, buttons, filters, and previews.
- Upgraded the desktop application to .NET 10 LTS.
- Improved the build process using separate output folders to avoid executable file locks.

### Bug Fixes

- Fixed the header banner not appearing due to the local server blocking its image path.
- Fixed the Windows title bar displaying the default application icon.
- Addressed `MSB3026` build warnings caused by locked executables.
- Resolved the outdated .NET 8 target framework recommendation.

### Requirements

- .NET 10 Desktop Runtime
- Python 3
- Microsoft Edge WebView2 Runtime
