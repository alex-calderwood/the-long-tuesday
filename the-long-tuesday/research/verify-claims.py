#!/usr/bin/env python3
"""Reads claims.tsv (id, source slug, regexes the source must hold) and sources/<slug>.wikitext, and prints for each regex whether the
saved page holds it, with a short snippet around the first hit. A regex with no hit means that part of the claim is not confirmed by that page."""
import re, sys, os
here = os.path.dirname(os.path.abspath(__file__))
def clean(t):
    t = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', t)
    t = re.sub(r'<ref[^>]*?/>|<ref[^>]*>.*?</ref>', '', t, flags=re.S)
    t = re.sub(r"'''?|\{\{[^{}]*\}\}|<[^>]+>", '', t)
    return re.sub(r'\s+', ' ', t)
for line in open(os.path.join(here, sys.argv[1] if len(sys.argv) > 1 else 'claims.tsv')):
    line = line.rstrip('\n')
    if not line or line.startswith('#'): continue
    cid, slug, *pats = line.split('\t')
    path = os.path.join(here, 'sources', slug + '.wikitext')
    if not os.path.exists(path): print(f'{cid}\tNO PAGE {slug}'); continue
    text = clean(open(path, encoding='utf-8', errors='replace').read())
    print(f'## {cid}  [{slug}]')
    for p in pats:
        m = re.search(p, text, re.I)
        if m:
            a, b = max(0, m.start() - 90), min(len(text), m.end() + 90)
            print(f'  YES {p}: ...{text[a:b]}...')
        else:
            print(f'  NO  {p}')
