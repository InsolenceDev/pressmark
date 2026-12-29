# Pressmark

Turn a spreadsheet of links into QR labels you can cut out. Pressmark lays out ten **84 × 48 mm** labels on A4 or US Letter paper. The editor, encoder and fonts run locally in your browser. Pressmark sends no label data to a server.

**[Open the label maker](https://insolencedev.github.io/pressmark/)** · [Mobile preview](docs/mobile.png) · [Test runs](https://github.com/InsolenceDev/pressmark/actions/workflows/pages.yml) · [Source and credits](THIRD_PARTY.md)

[![Pressmark editor showing a cobalt Field guide label beside the ink, icon and paper controls](docs/preview.png)](https://insolencedev.github.io/pressmark/)

## Make a sheet

1. Choose **Batch → Try example** to preview a full sheet. For your own labels, copy two spreadsheet columns and paste them into **Links or text**. Put the value to encode in the first column and the visible caption in the second. Omit the second column to use a shared caption.
2. Pick an icon, ink and number of copies. Switch between **Label** and **Sheet** to inspect the artwork, page breaks and optional crop marks.
3. Choose **Print sheet**. Match the paper size, use portrait orientation at 100% scale, and disable margins, headers and footers. Choose **Save as PDF** to keep the batch. Test one print with a ruler and a phone before printing the rest.

For one image, choose **Download** and save the selected label or just its QR code as SVG or PNG. The full label PNG is 1680 × 960 pixels.

## How it works

Pressmark builds on [Project Nayuki’s QR Code generator and input demo](https://github.com/nayuki/QR-Code-generator/tree/9a217d443937f60cc56c1458c39a211d7f2d3af5/typescript-javascript). The build verifies the original TypeScript encoder against a pinned checksum, then compiles it as a browser module.

- [QR rendering](src/qr.js) joins adjacent dark modules into horizontal runs and keeps four blank modules around the code. Icons and captions stay outside that border.
- [Print layout](src/artwork.js) fits captions to the ink panel and positions each label on a millimetre grid with 4 mm gutters. The same SVG drawing drives preview, exports and print.
- [Batch planning](src/job.js) validates tab-separated rows, keeps copies together and paginates up to 100 labels per job. The editor reuses encoded symbols when you change a caption, colour or paper size.

A value can contain up to 360 UTF-8 bytes and a caption up to 40 Unicode code points. Use single mode for multiline text. The fixed grid is intended for plain paper or full adhesive sheets. Pre-cut label stock may have different spacing. The app does not save your work between visits.

## Run locally

Use Node.js 22.13 or newer and npm. The browser checks use an installed copy of Edge on Windows or Chrome on other platforms. Set `BROWSER_CHANNEL` to `chrome` or `msedge` to switch browsers.

```sh
npm ci --ignore-scripts
npm test
npm run test:browser
```

`npm test` builds the app, checks batch validation, caption fitting and paper dimensions, and uses [jsQR](https://github.com/cozmo/jsQR) to decode rasterized SVG paths independently of the encoder.

The [browser suite](scripts/browser.mjs) serves the build under `/pressmark/`, checks layouts from 320 to 1,360 pixels wide and runs axe accessibility checks. It [decodes the actual downloads and print output](scripts/verify-exports.mjs), including SVG and PNG images, a label selected on the second sheet, and a 100-label print job. It checks paper size, page count and QR contents in reading order on A4 and US Letter. GitHub Actions runs both suites before publishing.

Run `npm run test:browser -- --preview` to refresh the [phone screenshot](docs/mobile.png) from the Field guide example.

To try the build yourself, start a local server with Python 3.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost:8080](http://127.0.0.1:8080/). Python is only used for the example static server. Run `npm run build` after edits and deploy the contents of `dist/` to any static host.

## License

[MIT](LICENSE) for Pressmark and Project Nayuki’s QR code library. DM Sans is distributed under the SIL Open Font License. See [third-party notices](THIRD_PARTY.md) for the original source, licensing and changes.
