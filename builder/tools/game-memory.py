#!/usr/bin/env python3
"""Game Spark idea memory: every game keeps every idea, and rebuilds can't lose kept features.

Each game in builder/games/<folder>/index.json carries a "memory":
  {
    "pitch": "the player's first idea (about / hero / action / extra)",
    "ideas": [{"v": 2, "rid": "r...", "by": "kenna", "at": "ISO", "text": "what they asked"}],
    "features": [{"id": "golden-fish", "f": "Rare Golden Fish pays a bonus", "by": "kenna", "v": 7,
                  "look": "golden", "status": "kept" | "removed", "why": "who asked to remove it"}]
  }
"ideas" is the full history (never trimmed). "features" is the list of things the game must still
have. "look" is a regex (case-insensitive) that must appear in the game file while the feature is
kept; new features should mark their code with a comment /*F:<id>*/ and use look "F:<id>".

Usage:
  python3 builder/tools/game-memory.py sync                      # add any version not yet in ideas
  python3 builder/tools/game-memory.py brief <folder> <game>     # print the memory to build from
  python3 builder/tools/game-memory.py check <folder> <game> <new.html>   # fail if a kept feature is missing
  python3 builder/tools/game-memory.py add <folder> <game> <id> <by> <v> "<what>" ["<look regex>"]
  python3 builder/tools/game-memory.py remove <folder> <game> <id> "<who asked and why>"
  python3 builder/tools/game-memory.py audit                     # check every game's latest file
"""
import json, os, re, sys, glob

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'games')


def load(folder):
    p = os.path.join(ROOT, folder, 'index.json')
    with open(p, encoding='utf-8') as f:
        return p, json.load(f)


def save(p, d):
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(d, f, indent=1, ensure_ascii=False)
        f.write('\n')


def game_of(d, gid):
    for g in d.get('games', []):
        if g.get('id') == gid:
            return g
    sys.exit('no game %s' % gid)


def who(req, owner, g):
    """Who asked: 'Gary: ...' -> Gary, '<invited friend>: ...' -> friend, else the owner. Returns (by, text)."""
    req = (req or '').strip()
    names = {'gary': 'Gary', 'erik': 'Erik'}
    for e in g.get('editors', []) or []:
        if e.get('nick'):
            names[e['nick'].lower()] = e['nick']
    m = re.match(r'^([^:]{1,24}):\s*(.*)$', req, re.S)
    if m and m.group(1).strip().lower() in names:
        return names[m.group(1).strip().lower()], m.group(2).strip()
    return owner, req


def pitch(g):
    parts = [('Idea', g.get('about')), ('Hero', g.get('hero')), ('Action', g.get('action')), ('Extra', g.get('extra'))]
    return ' | '.join('%s: %s' % (k, v.strip()) for k, v in parts if v and v.strip())


def mem(g):
    m = g.setdefault('memory', {})
    m.setdefault('pitch', pitch(g))
    m.setdefault('ideas', [])
    m.setdefault('features', [])
    return m


def sync_game(d, g):
    m = mem(g)
    seen = {(i.get('v'), i.get('rid')) for i in m['ideas']}
    added = 0
    for v in g.get('versions', []):
        key = (v.get('n'), v.get('rid'))
        if key in seen:
            continue
        by, text = who(v.get('request'), d.get('nickname', ''), g)
        if not text and v.get('n') == 1:
            text = m['pitch']
        m['ideas'].append({'v': v.get('n'), 'rid': v.get('rid', ''), 'by': by, 'at': v.get('built', ''), 'text': text})
        added += 1
    m['ideas'].sort(key=lambda i: (i.get('v') or 0))
    return added


def latest_file(folder, g):
    vs = g.get('versions') or []
    return os.path.join(ROOT, folder, vs[-1]['file']) if vs else None


def missing(g, html):
    out = []
    for f in mem(g)['features']:
        if f.get('status', 'kept') != 'kept':
            continue
        look = f.get('look') or ('F:' + f['id'])
        if not re.search(look, html, re.I):
            out.append(f)
    return out


def cmd_sync():
    n = 0
    for p in sorted(glob.glob(os.path.join(ROOT, '*', 'index.json'))):
        with open(p, encoding='utf-8') as fh:
            d = json.load(fh)
        a = sum(sync_game(d, g) for g in d.get('games', []))
        if a:
            save(p, d)
            n += a
    print('ideas added:', n)


def cmd_brief(folder, gid):
    p, d = load(folder)
    g = game_of(d, gid)
    if sync_game(d, g):
        save(p, d)
    m = g['memory']
    vs = g.get('versions') or []
    print('# %s (%s) by %s, newest v%s = %s' % (g.get('title'), gid, d.get('nickname'),
          vs[-1]['n'] if vs else '?', vs[-1]['file'] if vs else '?'))
    print('Build from the NEWEST version above, never an older one.')
    print('\nFirst idea: ' + m['pitch'])
    print('\nEvery idea so far (all of these still count):')
    for i in m['ideas']:
        print('  v%s %s: %s' % (i.get('v'), i.get('by'), i.get('text') or '(first build)'))
    kept = [f for f in m['features'] if f.get('status', 'kept') == 'kept']
    gone = [f for f in m['features'] if f.get('status') == 'removed']
    print('\nMust keep (%d):' % len(kept))
    for f in kept:
        print('  [%s] %s  (v%s, %s)' % (f['id'], f['f'], f.get('v'), f.get('by')))
    if gone:
        print('\nRemoved on purpose (do not bring back unless asked):')
        for f in gone:
            print('  [%s] %s  (%s)' % (f['id'], f['f'], f.get('why', '')))


def cmd_check(folder, gid, new):
    _, d = load(folder)
    g = game_of(d, gid)
    with open(new, encoding='utf-8') as fh:
        html = fh.read()
    bad = missing(g, html)
    old = latest_file(folder, g)
    warn = ''
    if old and os.path.exists(old) and os.path.abspath(old) != os.path.abspath(new):
        o, n = os.path.getsize(old), len(html.encode('utf-8'))
        if n < 0.6 * o:
            warn = 'WARNING: new file is %d%% the size of v%s. Was it built from the newest version?' % (
                100 * n // o, g['versions'][-1]['n'])
    if warn:
        print(warn)
    if bad:
        print('MISSING kept features (put them back, or remove them only if the player asked):')
        for f in bad:
            print('  [%s] %s  (look: %s)' % (f['id'], f['f'], f.get('look') or 'F:' + f['id']))
        sys.exit(1)
    print('ok: all %d kept features found' % len([f for f in mem(g)['features'] if f.get('status', 'kept') == 'kept']))


def cmd_add(folder, gid, fid, by, v, what, look=''):
    p, d = load(folder)
    g = game_of(d, gid)
    m = mem(g)
    for f in m['features']:
        if f['id'] == fid:
            f.update({'f': what, 'status': 'kept'})
            if look:
                f['look'] = look
            break
    else:
        f = {'id': fid, 'f': what, 'by': by, 'v': int(v), 'status': 'kept'}
        if look:
            f['look'] = look
        m['features'].append(f)
    save(p, d)
    print('kept:', fid)


def cmd_remove(folder, gid, fid, why):
    p, d = load(folder)
    g = game_of(d, gid)
    for f in mem(g)['features']:
        if f['id'] == fid:
            f['status'] = 'removed'
            f['why'] = why
            save(p, d)
            print('removed:', fid)
            return
    sys.exit('no feature %s' % fid)


def cmd_audit():
    fails = 0
    for p in sorted(glob.glob(os.path.join(ROOT, '*', 'index.json'))):
        folder = os.path.basename(os.path.dirname(p))
        with open(p, encoding='utf-8') as fh:
            d = json.load(fh)
        for g in d.get('games', []):
            f = latest_file(folder, g)
            if not f or not os.path.exists(f):
                continue
            with open(f, encoding='utf-8') as fh:
                bad = missing(g, fh.read())
            kept = len([x for x in g.get('memory', {}).get('features', []) if x.get('status', 'kept') == 'kept'])
            print('%-4s %s %s: %d kept%s' % ('ok' if not bad else 'FAIL', folder, g.get('title'), kept,
                  '' if not bad else ', missing ' + ', '.join(x['id'] for x in bad)))
            fails += bool(bad)
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    a = sys.argv[1:]
    cmds = {'sync': cmd_sync, 'brief': cmd_brief, 'check': cmd_check, 'add': cmd_add,
            'remove': cmd_remove, 'audit': cmd_audit}
    if not a or a[0] not in cmds:
        sys.exit(__doc__)
    cmds[a[0]](*a[1:])
