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
npm run icons             # redraw src/public/icon/*.png from src/assets/icon/*.svg (needs rsvg-convert)
```

## Licences

Third-party code bundled into the extension. Their licence texts are in
[`src/assets/licences/`](src/assets/licences/) and shown on the options page under **About**:

- [Lucide](https://lucide.dev) icons (ISC; some icons derived from Feather, MIT)
- [Svelte](https://svelte.dev) (MIT)

The kanji support bundles code from kuromoji.js (Apache-2.0) and, if downloaded, uses its IPADIC
dictionary (IPADIC licence; see kuromoji's NOTICE.md).
