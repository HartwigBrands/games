#!/usr/bin/env python3
"""Recompute Top Games scores on the HB Games hub (free stats only, Gary's pick pending).
score = 20 (on the hub) + 5 per version + 4 x the maker's average rating
        + play minutes the maker and collaborators logged on that game (max 60) + 50 per Staff Pick.
Writes builder/hub/hub.json and each maker's index.json hub[game].rank. Run from the repo root."""
import json, os
B = 'builder'
hub = json.load(open(f'{B}/hub/hub.json'))
for g in hub['games']:
    d = json.load(open(f"{B}/games/{g['folder']}/index.json"))
    game = next((x for x in d['games'] if x['id'] == g['game']), None)
    if not game: continue
    vs = game.get('versions', [])
    rs = [int(v['rating']) for v in vs if str(v.get('rating') or '').isdigit()]
    mins = sum(float(l.get('play_min') or 0) for l in d.get('log', []) if l.get('game') == g['game'])
    g['score'] = round(20 + 5 * len(vs) + (4 * sum(rs) / len(rs) if rs else 0) + min(60, mins) + 50 * (1 if g.get('pick') else 0))
order = sorted(hub['games'], key=lambda g: -g.get('score', 0))
for i, g in enumerate(order):
    p = f"{B}/games/{g['folder']}/index.json"; d = json.load(open(p))
    d.setdefault('hub', {}).setdefault(g['game'], {}).update({'status': 'live', 'v': g['v'], 'rank': i + 1, 'pick': bool(g.get('pick'))})
    json.dump(d, open(p, 'w'), indent=1, ensure_ascii=False)
json.dump(hub, open(f'{B}/hub/hub.json', 'w'), indent=1, ensure_ascii=False)
print('\n'.join(f"#{i+1} {g['score']:>4} {g['title']} by {g['by']}" for i, g in enumerate(order)) or 'hub empty')
