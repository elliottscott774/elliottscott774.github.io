# Bundles the 3D scene, then writes the pages. Needs: npm i three@0.170.0 esbuild@0.24.0 in the folder given as $1
T="${1:?folder with node_modules}"; here="$(cd "$(dirname "$0")" && pwd)"
cp "$here/scene.js" "$here/book.js" "$here/paper.json" "$here/coast.json" "$T/" && (cd "$T" && npx esbuild scene.js --bundle --minify --format=iife --target=es2020 --legal-comments=eof --outfile=out.js --log-level=error) && cp "$T/out.js" "$here/../assets/scene.js" && python -X utf8 "$here/build.py"
