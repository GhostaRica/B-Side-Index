# B-Side Index

A Firefox/Chrome extension that checks if the song playing on YouTube, YouTube Music or Bandcamp is already in your Subsonic or Ampache music library.

## Development

```sh
npm install
npm run dev               # Chrome with live reload
npm run dev:firefox       # Firefox with live reload
npm run build             # → .output/chrome-mv3/
npm run build:firefox     # → .output/firefox-mv3/
npm run zip               # store-ready zips
npm run zip:firefox
npm run check             # type-check the TypeScript and Svelte code
npm test                  # run the tests in tests/
npm run icons             # redraw src/public/icon/*.png from src/assets/icon/*.svg (needs rsvg-convert)
```

### Dev browser

`npm run dev` opens a browser of its own (set up in `web-ext.config.ts`), with a profile kept in `~/.cache/b-side-index/` between runs: log in to YouTube once and it stays logged in, separate from your own browser. Delete that folder for a fresh dev browser.

### Local config

To start the dev browser with the extension's settings already filled in, put them in `config.local.json` in the project folder (git ignores it), with the keys from `src/core/config/config.schema.ts`:

```json
{
  "server.connection.provider": "subsonic",
  "server.subsonic.url": "https://music.example.com",
  "server.subsonic.username": "me",
  "server.subsonic.password": "secret"
}
```

These values replace the defaults, and the dev build may reach the server without asking for permission. What you save on the options page still wins. Only the dev server reads the file: `npm run build` and `npm run zip` never contain it. Restart `npm run dev` after changing it.

## Licence

Copyright (C) 2026 Roland Moons

B-Side Index is free software: you can redistribute it and/or modify it under the terms of the
GNU General Public License as published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version. It is distributed in the hope that it will be
useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS
FOR A PARTICULAR PURPOSE. See [`LICENSE`](LICENSE) for the full text.

### Name and icon

As an additional term under section 7(e) of the licence, it grants no rights to the name
"B-Side Index" or to the B-Side Index icon. Forks are welcome, but a version you publish yourself
(for example in a browser's add-on store) must use its own name and icon, so that people can tell
it apart from the original.

## Third-party licences

Third-party code bundled into the extension. Their licence texts are in
[`src/assets/licences/`](src/assets/licences/) and shown on the options page under **About**:

- [Lucide](https://lucide.dev) icons (ISC; some icons derived from Feather, MIT)
- [Svelte](https://svelte.dev) (MIT)
- [WXT](https://wxt.dev), the extension framework (MIT)
- [noble-hashes](https://github.com/paulmillr/noble-hashes) for signing in to the music server (MIT)
- [@webext-core/messaging](https://webext-core.aklinker1.io/messaging/) for messages within the extension (MIT)
- Simplified and traditional Chinese character pairs from the [Unicode Han Database](https://www.unicode.org/charts/unihan.html) (Unicode-3.0)

The kanji support bundles code from kuromoji.js (Apache-2.0) and, if downloaded, uses its IPADIC
dictionary (IPADIC licence; see kuromoji's NOTICE.md).
