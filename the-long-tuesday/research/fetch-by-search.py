#!/usr/bin/env python3
"""For each line of lookups.tsv (slug, search words): finds the best-matching Wikipedia page, follows a redirect once, and saves its wikitext to sources/<slug>.wikitext."""
import json, os, sys, time, urllib.parse, urllib.request
here = os.path.dirname(os.path.abspath(__file__))
UA = {'User-Agent': 'running-story-research/1.0 (story research)'}
def get(url):
    for wait in (0, 20, 45, 90):
        time.sleep(wait)
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
    raise SystemExit('still rate limited; run again later')
def search(q):
    d = json.loads(get('https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'list': 'search', 'srlimit': 1, 'format': 'json', 'srsearch': q})))
    return d['query']['search'][0]['title'] if d['query']['search'] else None
for line in open(os.path.join(here, 'lookups.tsv')):
    line = line.rstrip('\n')
    if not line or line.startswith('#'): continue
    slug, q = line.split('\t')[:2]
    out = os.path.join(here, 'sources', slug + '.wikitext')
    if os.path.exists(out) and os.path.getsize(out) > 4000: continue
    title = search(q)
    if not title: print(slug, 'NO RESULT'); continue
    raw = get('https://en.wikipedia.org/w/index.php?action=raw&title=' + urllib.parse.quote(title.replace(' ', '_')))
    if raw.lstrip().upper().startswith('#REDIRECT'):
        t2 = raw.split('[[', 1)[1].split(']]')[0].split('#')[0]
        raw = get('https://en.wikipedia.org/w/index.php?action=raw&title=' + urllib.parse.quote(t2.replace(' ', '_'))); title = t2
    open(out, 'w', encoding='utf-8').write(raw)
    print(f'{slug}\t{title}\thttps://en.wikipedia.org/wiki/{urllib.parse.quote(title.replace(" ", "_"))}\t{len(raw)}')
    time.sleep(2.5)
