# Elliott Scott's website

Static site for GitHub Pages. The pages, `style.css` and `assets/scene.js` are generated or bundled, so edit the sources:

- `_build/build.py` writes every page. Run `python -X utf8 _build/build.py`.
- `_build/scene.js` is the 3D island on the home page (three.js). `_build/coast.json` is Bermuda's coastline from Natural Earth, public domain.
- `_build/book.js` turns the pages of The 7 Crowns book. `_build/paper.json` is the bending sheet and `assets/book-pages.js` holds the printed pages.
- `_build/make.sh <folder>` bundles the scene and writes the pages. The folder needs `npm i three@0.170.0 esbuild@0.24.0`.
- Home page sections carry `data-stop`, the number of the camera view in `_build/scene.js` they belong to. Keep the numbers in rising order down the page: the camera flies through every view in between.
- `_build/books/` is the book recommender. `page.js` is the page's script, `reader.js` runs the LSTM in a worker, `kernel.ts` is its WebAssembly routine (AssemblyScript, `asc kernel.ts -O3 --noAssert --runtime stub --enable simd --importMemory`) and `export.py` packs the PyTorch checkpoint into `assets/books/`. Rare words are read with HTTP range requests, so test it on a server that supports them (`python -m http.server` does not).

Font: Instrument Sans, SIL Open Font License.
