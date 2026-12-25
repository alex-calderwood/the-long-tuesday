#!/bin/bash
# Saves each Wikipedia page named in sources.tsv (as wikitext) under sources/, once, then prints the lines that hold the key phrases.
# usage: research/fetch-sources.sh [sources.tsv]   (needs curl; one request per page, a second apart)
cd "$(dirname "$0")" || exit 1
mkdir -p sources
list="${1:-sources.tsv}"
while IFS=$'\t' read -r slug title pats; do
  [ -z "$slug" ] && continue
  f="sources/$slug.wikitext"
  if [ ! -s "$f" ]; then
    curl -sL -A 'running-story-research/1.0 (story research)' "https://en.wikipedia.org/w/index.php?title=$title&action=raw" -o "$f"; sleep 1
  fi
  echo "=== $slug  https://en.wikipedia.org/wiki/$title  ($(wc -c < "$f") bytes)"
  grep -n -i -E "$pats" "$f" | sed -E 's/\[\[([^]|]*\|)?([^]]*)\]\]/\2/g; s/<ref[^>]*>.*<\/ref>//g; s/<[^>]+>//g; s/\{\{[^}]*\}\}//g' | cut -c1-260 | head -${LINES_PER:-8}
done < "$list"
