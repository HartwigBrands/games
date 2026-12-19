#!/usr/bin/env python3
"""Game Spark no-AI helper (Gary 2026-12-16: "update game requests without using so much AI, or none").
Handles every request kind that is pure bookkeeping, so Claude only runs for real building work.

  python3 builder/tools/auto-rows.py rows.json            # do it
  python3 builder/tools/auto-rows.py rows.json --dry-run  # only print what it would do

rows.json = list of collector rows {id, source, created, fields{q2..q19}, team?} (oldest first), as returned by the
collector's action=autorows (see .github/workflows/game-spark-auto.yml). 'team' is filled in by the collector for
app/approve/reject rows: the name (Gary/Erik) whose valid team code the row carried, or ''. Codes never reach here.

Done here, no AI:  hub play/like/dislike rows (Top Games), checkin, icon, invite, join, unlock, boost for an
                   already-built request, suggest (to the pending queue), hubsubmit (to the pending queue),
                   approve/reject of a hub item, reject of an app idea.
Left for Claude:   new, change, app, approve of an app idea, teamset, boost of a waiting build, anything unknown.
                   Those stay out of processed.json, so HB Admin keeps showing them as waiting.
Run from the repo root. Prints a short summary; exits 0 even when nothing changed."""
import json, os, re, sys, hashlib, shutil, subprocess

B = 'builder'
G = f'{B}/games'
DRY = '--dry-run' in sys.argv
AI_KINDS = {'new', 'change', 'app', 'teamset'}
FOLDER = re.compile(r'^[0-9a-f]{16}$')
GAME = re.compile(r'^g[a-z0-9]{6,20}$')


def load(p, default):
    try:
        with open(p) as f: return json.load(f)
    except (OSError, ValueError): return default


def save(p, d):
    if DRY: return
    with open(p, 'w') as f: json.dump(d, f, indent=1, ensure_ascii=False)


rows = load(sys.argv[1], []) if len(sys.argv) > 1 else []
processed = load(f'{G}/processed.json', {'processed': []})
done_ids = set(processed['processed'])
players = load(f'{G}/players.json', {'players': []})
changes = load(f'{B}/app-changes.json', {'changes': []})
hub = load(f'{B}/hub/hub.json', {'games': []})
idx = {}          # folder -> index.json data (loaded on demand)
dirty = set()     # folders whose index.json changed
out, waiting = [], []
legends = load(f'{B}/legends.json', {'legends': []}); legends_dirty = False
BAD = re.compile(r'(fuck|shit|bitch|cunt|dick|cock|pussy|nigg|fag|slut|whore|porn|sex|nazi|hitler|kill|rape)')
hub_dirty = changes_dirty = players_dirty = False


def F(r, n): return str(r['fields'].get(f'q{n}', '') or '').strip()


def player(folder, nick='', create=False):
    if folder in idx: return idx[folder]
    p = f'{G}/{folder}/index.json'
    if os.path.exists(p): idx[folder] = load(p, None)
    elif create:
        idx[folder] = {'nickname': nick[:30] or 'Player', 'stars': 0, 'slots': 3, 'games': [], 'failed': [], 'log': []}
        dirty.add(folder)
    else: return None
    return idx[folder]


def game_of(d, gid): return next((g for g in d.get('games', []) if g.get('id') == gid), None)


def num(x):
    try: return round(float(x), 1)
    except ValueError: return 0


def log(d, folder, r, result):
    d.setdefault('log', []).append({'at': r['created'][:19] + 'Z', 'sid': r['id'], 'kind': F(r, 4).lower(), 'game': F(r, 5),
        'base': F(r, 6) or None, 'request': F(r, 9)[:300], 'rating': F(r, 12), 'play_min': num(F(r, 13) or 0),
        'app_min': num(F(r, 14) or 0), 'sessions': int(num(F(r, 15) or 0)), 'device': F(r, 16)[:20], 'result': result, 'auto': True})
    dirty.add(folder)


def fail(d, folder, r, reason):
    d.setdefault('failed', []).append({'rid': F(r, 2), 'reason': reason})
    dirty.add(folder)


def mark(r, note):
    global processed
    done_ids.add(r['id']); processed['processed'].append(r['id']); out.append(note)


def seen_player(folder, nick, at):
    global players_dirty
    p = next((x for x in players['players'] if x.get('folder') == folder), None)
    if p and at > str(p.get('last', '')): p['last'] = at; players_dirty = True


def is_emoji(e):
    return 0 < len(e) <= 8 and not re.search(r'[A-Za-z0-9<>&"\'\s]', e) and any(ord(c) > 0x2000 for c in e)


def item(rid): return next((c for c in changes['changes'] if c.get('rid') == rid), None)


def hub_approve(it, who, r):
    global hub_dirty
    h = it.get('hub') or {}
    folder, gid, v = h.get('folder', ''), h.get('game', ''), int(num(str(h.get('v', 0))))
    d = player(folder) if FOLDER.match(folder) else None
    g = game_of(d, gid) if d else None
    ver = next((x for x in (g or {}).get('versions', []) if x.get('n') == v), None)
    if not ver or not os.path.exists(f"{G}/{folder}/{ver['file']}"): return 'hub item points at a missing build, left for Claude'
    hid = folder[:6] + gid[-6:]
    dst = f'{B}/hub/g/{folder}-{gid}.html'
    if not DRY: shutil.copyfile(f"{G}/{folder}/{ver['file']}", dst)
    e = next((x for x in hub['games'] if x.get('hid') == hid), None)
    first = e is None
    if first:
        e = {'hid': hid, 'folder': folder, 'game': gid, 'collab': [], 'pick': False}
        hub['games'].append(e)
    e.update({'v': v, 'title': g.get('title', 'Game'), 'by': d.get('nickname', ''), 'file': dst[len(B) + 5:],
              'approved': r['created'][:19] + 'Z', 'approved_by': who,
              'collab': [x.get('nick', '') for x in g.get('editors', [])]})
    if ver.get('notes'): e['new'] = ver['notes'][:160]
    d.setdefault('hub', {})[gid] = {'status': 'live', 'v': v}
    if first:
        d['stars'] = d.get('stars', 0) + 50
        d.setdefault('awards', {})['hub'] = d.get('awards', {}).get('hub', 0) + 1
    dirty.add(folder); hub_dirty = True
    return f"{g.get('title')} v{v} is on the hub" + (' (+50 stars)' if first else '')


# 1) Top Games: fold hub play/like rows in with the existing tool.
hub_rows = [r['fields'] for r in rows if r.get('source') == 'hub']
builder_rows = [r for r in rows if r.get('source') == 'builder' and r['id'] not in done_ids and not r['id'].startswith('j')
                and not F(r, 4).upper().startswith('TEST')]
# Rows that add pending items or invite codes go first, so approvals and joins in the same batch find them.
order = {'suggest': 0, 'hubsubmit': 0, 'invite': 0}
builder_rows.sort(key=lambda r: (order.get(F(r, 4).lower(), 1), r['created']))

for r in builder_rows:
    kind, folder, nick, gid = F(r, 4).lower(), F(r, 19).lower(), F(r, 3), F(r, 5)
    if kind in AI_KINDS: waiting.append(f'{kind} from {nick or "?"}'); continue
    if kind in ('approve', 'reject'):
        who, it = r.get('team', ''), item(F(r, 6))
        if 'team' not in r: waiting.append(f'{kind} by {nick} (team code not checked yet)'); continue
        if not who: mark(r, f'{kind} without a valid team code: skipped'); continue
        if not it: waiting.append(f'{kind} by {who} (item not found yet)'); continue
        if it.get('status') not in ('pending', 'asked'): mark(r, f"{kind} by {who}: item already {it.get('status')}"); continue
        if kind == 'reject':
            it.update({'status': 'rejected', 'decided_by': who, 'done': r['created'][:19] + 'Z'})
            if it.get('area') == 'hub':
                h = it.get('hub') or {}; d = player(h.get('folder', ''))
                if d: d.setdefault('hub', {})[h.get('game', '')] = {'status': 'rejected', 'v': h.get('v'), 'note': 'Not this time. Keep building and share it again!'}; dirty.add(h.get('folder'))
            changes_dirty = True; mark(r, f"{who} rejected: {it.get('request', '')[:60]}"); continue
        if it.get('area') != 'hub': waiting.append(f"approved app idea by {who}: {it.get('request', '')[:60]}"); continue
        res = hub_approve(it, who, r)
        if 'missing' in res: waiting.append(res); continue
        it.update({'status': 'done', 'decided_by': who, 'done': r['created'][:19] + 'Z'}); changes_dirty = True
        mark(r, f'{who} approved: {res}'); continue
    if kind == 'legend':  # Scrap Rocket: a player reached the edge of the universe (Erik 2026-12-18). Nickname only.
        name = re.sub(r'[^A-Za-z0-9 ]', '', F(r, 3))[:16].strip()
        if not name or BAD.search(name.lower()): mark(r, 'legend: empty or blocked name, skipped'); continue
        # Erik 2026-12-19: the legend is whoever holds the farthest distance (d). Same name again = update their record.
        m = re.search(r'd=([0-9.]+e[+-]?[0-9]+|[0-9.]+)', F(r, 9)); d = float(m.group(1)) if m else 0.0
        old = next((x for x in legends['legends'] if x['name'].lower() == name.lower()), None)
        if old is None:
            legends['legends'].append({'name': name, 'at': r['created'][:10], 'km': F(r, 8)[:24], 'd': d}); legends_dirty = True
        elif d > float(old.get('d') or 0):
            old.update({'at': r['created'][:10], 'km': F(r, 8)[:24], 'd': d}); legends_dirty = True
        mark(r, f'{name} set a Scrap Rocket distance record'); continue
    if not FOLDER.match(folder): mark(r, f'{kind}: bad player folder, skipped'); continue
    seen_player(folder, nick, r['created'][:19] + 'Z')
    if kind == 'suggest':
        if not item(F(r, 2)):
            changes['changes'].append({'rid': F(r, 2), 'sid': r['id'], 'by': nick[:30], 'area': 'app', 'request': F(r, 9)[:600],
                                       'at': r['created'][:19] + 'Z', 'status': 'pending'}); changes_dirty = True
        mark(r, f'idea from {nick} added to the pending queue'); continue
    d = player(folder)
    if kind == 'checkin':
        if d: log(d, folder, r, 'checkin')
        mark(r, f'checkin from {nick}'); continue
    if d is None and kind not in ('join', 'boost'): mark(r, f'{kind} from {nick}: no games yet, skipped'); continue
    if kind == 'boost':
        target = F(r, 6)
        built = d and any(target == v.get('rid') for g in d.get('games', []) for v in g.get('versions', [])) or \
            d and any(target == x.get('rid') for x in d.get('failed', []))
        if built: log(d, folder, r, 'already built'); mark(r, f'boost from {nick}: already built')
        else: waiting.append(f'boost from {nick} (build it first)')
        continue
    if kind == 'icon':
        g = game_of(d, gid)
        try: spec = json.loads(F(r, 8))
        except ValueError: spec = None
        ok = g and isinstance(spec, dict) and set(spec) <= {'s', 'c', 'e', 'p'} and \
            all(isinstance(spec.get(k), int) and 0 <= spec[k] <= m for k, m in (('s', 5), ('c', 11), ('p', 4)) if k in spec) and \
            is_emoji(str(spec.get('e', ''))) and {'s', 'c', 'e'} <= set(spec)
        if ok:
            g['icon'] = {k: spec[k] for k in ('s', 'c', 'e', 'p') if k in spec}; log(d, folder, r, f"icon set ({spec['e']})")
            if gid in d.get('hub', {}): hub_dirty = True
            mark(r, f"{nick}: new icon for {g.get('title')}")
        else: log(d, folder, r, 'icon skipped (bad spec)'); mark(r, f'{nick}: icon skipped (bad spec)')
        continue
    if kind == 'invite':
        g, h = game_of(d, gid), F(r, 8).lower()
        if g and re.fullmatch(r'[0-9a-f]{64}', h):
            inv = [x for x in g.get('invites', []) if x.get('hash') != h] + [{'hash': h, 'at': r['created'][:19] + 'Z'}]
            g['invites'] = inv[-3:]; log(d, folder, r, f"invite code made for {g.get('title')}")
            mark(r, f"{nick}: invite code for {g.get('title')}")
        else: log(d, folder, r, 'invite skipped'); mark(r, f'{nick}: invite skipped (bad game or code)')
        continue
    if kind == 'join':
        code = F(r, 8).upper().replace(' ', '')
        h = hashlib.sha256(('hb-collab:' + code).encode()).hexdigest()
        me = player(folder, nick, create=True)
        hit = None
        for p in sorted(os.listdir(G)):
            if not FOLDER.match(p) or p == folder: continue
            od = player(p)
            for og in (od or {}).get('games', []):
                if any(x.get('hash') == h for x in og.get('invites', [])): hit = (p, od, og)
        if not hit:
            fail(me, folder, r, "That code didn't work. Check it with your friend."); log(me, folder, r, 'join: no match')
            mark(r, f'{nick}: join code did not match'); continue
        p, od, og = hit
        eds = og.setdefault('editors', [])
        if any(x.get('folder') == folder for x in eds):
            log(me, folder, r, f"already building {og.get('title')}"); mark(r, f'{nick}: already an editor'); continue
        if len(eds) >= 3:
            fail(me, folder, r, f"{og.get('title')} already has 3 friends building it."); log(me, folder, r, 'join: game full')
            mark(r, f'{nick}: join refused, game full'); continue
        eds.append({'folder': folder, 'nick': nick[:30]})
        me.setdefault('shared', []).append({'folder': p, 'game': og['id'], 'title': og.get('title', ''), 'by': od.get('nickname', '')})
        for x in (me, od):
            x['stars'] = x.get('stars', 0) + 10
            x.setdefault('awards', {})['collab'] = x.get('awards', {}).get('collab', 0) + 1
        dirty.update({folder, p}); log(me, folder, r, f"joined {og.get('title')} as editor")
        mark(r, f"{nick} joined {od.get('nickname')}'s {og.get('title')}"); continue
    if kind == 'unlock':
        st, sl = d.get('stars', 0), d.get('slots', 3)
        if st >= 150 and sl < 5:
            d['stars'], d['slots'] = st - 150, sl + 1; log(d, folder, r, f'unlocked slot {sl + 1}'); mark(r, f'{nick}: unlocked game slot {sl + 1}')
        else:
            fail(d, folder, r, 'You need 150 stars to unlock a slot.' if sl < 5 else 'You have the most game slots already!')
            log(d, folder, r, 'unlock: not enough stars or max slots'); mark(r, f'{nick}: unlock refused')
        continue
    if kind == 'hubsubmit':
        g, v = game_of(d, gid), int(num(F(r, 6) or 0))
        ver = next((x for x in (g or {}).get('versions', []) if x.get('n') == v), None)
        if not ver: log(d, folder, r, 'hubsubmit skipped (no such version)'); mark(r, f'{nick}: share skipped'); continue
        if not item(F(r, 2)):
            changes['changes'].append({'rid': F(r, 2), 'sid': r['id'], 'by': nick[:30], 'area': 'hub', 'title': g.get('title', ''),
                'request': f"Put {g.get('title')} v{v} on the HB Games hub", 'play': f"games/{folder}/{ver['file']}",
                'hub': {'folder': folder, 'game': gid, 'v': v}, 'at': r['created'][:19] + 'Z', 'status': 'pending'})
            changes_dirty = True
        cur = d.setdefault('hub', {}).get(gid, {})
        if cur.get('status') != 'live': d['hub'][gid] = {'status': 'pending', 'v': v}
        else: cur['pending'] = v
        log(d, folder, r, 'sent to Gary/Erik for the hub'); mark(r, f"{nick} shared {g.get('title')} v{v} (waiting for OK)")
        continue
    waiting.append(f'{kind} from {nick} (unknown kind)')

# Save
for f in dirty: save(f'{G}/{f}/index.json', idx[f])
for f in dirty:  # brand-new player (from a join): list them
    if not any(p.get('folder') == f for p in players['players']):
        players['players'].append({'folder': f, 'nickname': idx[f].get('nickname', ''), 'first': '', 'last': ''}); players_dirty = True
if players_dirty: save(f'{G}/players.json', players)
if changes_dirty: save(f'{B}/app-changes.json', changes)
if legends_dirty: save(f'{B}/legends.json', legends)
if hub_dirty: save(f'{B}/hub/hub.json', hub)
if out: save(f'{G}/processed.json', processed)
if (hub_rows or hub_dirty) and not DRY:
    with open('/tmp/hub-rows.json', 'w') as f: json.dump(hub_rows, f)
    r = subprocess.run([sys.executable, f'{B}/tools/hub-update.py', '--rows', '/tmp/hub-rows.json'], capture_output=True, text=True)
    if r.returncode: print(r.stderr); sys.exit(1)
    top = r.stdout.strip().splitlines()[:3]
    out.append(f'Top Games refreshed ({len(hub_rows)} hub rows read): ' + ' | '.join(top))
print('Done without AI:\n- ' + '\n- '.join(out) if out else 'Nothing to do without AI.')
if waiting: print('Needs Claude (tap Build now in HB Admin):\n- ' + '\n- '.join(waiting))
