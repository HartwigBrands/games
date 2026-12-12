#!/usr/bin/env python3
"""Recompute Top Games on the HB Games hub. Gary (2026-12-11): rank by what players do, not versions.
Stats come from rows with source 'hub' in the free sheet collector (fields: q2 rid, q3 hid, q4 kind
play|like|dislike, q5 secs, q6 voter). Feed new rows in with --rows rows.json (a list of field dicts);
totals are kept in builder/hub/stats.json. One vote per voter per game (last one counts).
score = minutes played (x2) + plays (x3) + 10 x (likes - dislikes). Staff Picks are a badge, not points.
Writes builder/hub/hub.json and each maker's index.json hub[game].rank. Run from the repo root."""
import json, sys, os
B = 'builder'
hub = json.load(open(f'{B}/hub/hub.json'))
sp = f'{B}/hub/stats.json'
st = json.load(open(sp)) if os.path.exists(sp) else {'seen': [], 'games': {}}
if '--rows' in sys.argv:
    for r in json.load(open(sys.argv[sys.argv.index('--rows') + 1])):
        get = lambda n: next((str(v) for k, v in r.items() if k == str(n) or k.startswith(f'q{n}_') or k == f'q{n}'), '')
        rid, hid, kind = get(2), get(3), get(4)
        if not rid or rid in st['seen'] or not hid: continue
        st['seen'].append(rid)
        g = st['games'].setdefault(hid, {'plays': 0, 'secs': 0, 'votes': {}})
        if kind == 'play':
            try: s = max(0, min(3600, int(float(get(5) or 0))))
            except ValueError: s = 0
            g['plays'] += 1; g['secs'] += s
        elif kind in ('like', 'dislike') and get(6):
            g['votes'][get(6)] = 1 if kind == 'like' else -1
    json.dump(st, open(sp, 'w'), indent=1)
for g in hub['games']:
    s = st['games'].get(g['hid'], {'plays': 0, 'secs': 0, 'votes': {}})
    g['plays'], g['secs'] = s['plays'], s['secs']
    g['likes'] = sum(1 for v in s['votes'].values() if v > 0); g['dislikes'] = sum(1 for v in s['votes'].values() if v < 0)
    g['score'] = max(0, round(2 * g['secs'] / 60 + 3 * g['plays'] + 10 * (g['likes'] - g['dislikes'])))
order = sorted(hub['games'], key=lambda g: (-g['score'], -g['secs']))
for i, g in enumerate(order):
    p = f"{B}/games/{g['folder']}/index.json"; d = json.load(open(p))
    gm = next((x for x in d.get('games', []) if (x.get('id') or x.get('game')) == g['game']), {})
    if gm.get('icon'): g['icon'] = gm['icon']  # player's chosen game icon (app v25)
    d.setdefault('hub', {}).setdefault(g['game'], {}).update({'status': 'live', 'v': g['v'], 'rank': i + 1, 'pick': bool(g.get('pick'))})
    json.dump(d, open(p, 'w'), indent=1, ensure_ascii=False)
json.dump(hub, open(f'{B}/hub/hub.json', 'w'), indent=1, ensure_ascii=False)
print('\n'.join(f"#{i+1} {g['score']:>4} {g['title']} by {g['by']} ({g['secs']//60} min, {g['plays']} plays, +{g['likes']}/-{g['dislikes']})" for i, g in enumerate(order)) or 'hub empty')
