Give the game RiTa, a library for working with words, as one local file, so a walk asks no other site for it.

`rita.js` is [RiTa](https://rednoise.org/rita) 4.1.0 with everything it needs, made with:

```bash
npm install --ignore-scripts rita@4.1.0 && echo "export { RiTa } from 'rita';" > in.mjs && npx esbuild@0.25.0 in.mjs --bundle --format=esm --minify --legal-comments=eof --platform=browser --charset=utf8 --outfile=rita.js
```

The licences are in `LICENSES.txt`. The game uses it in one place, `engine/44-choose-the-words.js`. The words themselves are in [story/05-share-the-words/words.md](../story/05-share-the-words/words.md).
