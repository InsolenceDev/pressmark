# Source and licensing

## QR Code generator by Project Nayuki

[Upstream project](https://www.nayuki.io/page/qr-code-generator-library) ·
[GitHub revision 9a217d4](https://github.com/nayuki/QR-Code-generator/tree/9a217d443937f60cc56c1458c39a211d7f2d3af5/typescript-javascript)

- [vendor/qrcodegen.ts](vendor/qrcodegen.ts) is an exact copy of [the original encoder](https://github.com/nayuki/QR-Code-generator/blob/9a217d443937f60cc56c1458c39a211d7f2d3af5/typescript-javascript/qrcodegen.ts). Its SHA-256 is `239c01a99206650266402e8fe5dd34739e7d4e7190df215412fa0d3e2365afa2`. The build adds a named export to the compiled JavaScript.
- [src/qr.js](src/qr.js) adapts the segment encoding and SVG module drawing from the [TypeScript input demo](https://github.com/nayuki/QR-Code-generator/blob/9a217d443937f60cc56c1458c39a211d7f2d3af5/typescript-javascript/qrcodegen-input-demo.ts) to draw horizontal runs, enforce the quiet zone and embed the result in a print label.

Copyright (c) Project Nayuki. (MIT License)
https://www.nayuki.io/page/qr-code-generator-library

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:
- The above copyright notice and this permission notice shall be included in
  all copies or substantial portions of the Software.
- The Software is provided "as is", without warranty of any kind, express or
  implied, including but not limited to the warranties of merchantability,
  fitness for a particular purpose and noninfringement. In no event shall the
  authors or copyright holders be liable for any claim, damages or other
  liability, whether in an action of contract, tort or otherwise, arising from,
  out of or in connection with the Software or the use or other dealings in the
  Software.

## DM Sans

The interface uses the Latin variable weight file from [Fontsource DM Sans](https://fontsource.org/fonts/dm-sans).
Copyright 2014 The DM Sans Project Authors. Distributed under the
[SIL Open Font License 1.1](https://github.com/googlefonts/dm-fonts/blob/main/OFL.txt).
The build copies the license from the pinned package to `assets/dm-sans-license.txt` in the published site.
