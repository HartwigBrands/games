# Game Builder: how the builder runs (free version)

Builds run on Gary's Claude plan, not a paid API. A scheduled Claude session follows this file.

## Each run

1. Read new submissions of the Jotform form **Game Builder Requests** (id `263445001970048`)
   with `list_submissions`, then `fetch` each id for its answers. Skip ids already listed in
   `builder/games/processed.json`, and skip test rows (Kind starting with `TEST`).
   Fields: Request ID, Player Folder, Nickname, Kind (`new`, `change`, `checkin`, `app`, `suggest`, `approve`, `reject`), Game ID,
   Base Version, About, Hero, Action, Extra, Request, Rating, Play Minutes, App Minutes,
   Sessions, Device, App Version.
2. Work oldest first. Kinds `app`, `suggest`, `approve`, `reject` change Game Builder itself: see **App changes** below.
   For each other submission:
   - Validate: Player Folder is 16 lowercase hex chars, Game ID matches `^g[a-z0-9]{6,20}$`.
     Anything else: add to processed and skip.
   - Append a row to that player's `log` (see format) for every kind, including `checkin`.
   - `new`: build version 1 from About / Hero / Action / Extra.
   - `change`: build the next version from the version named in Base Version (or the latest)
     plus the Request. Save the Rating on the base version.
   - Game limit: 3 games per player (Gary, 2026-12-11; he can change it, also `MAXG` in index.html).
     A 4th `new` goes to `failed` with "You have 3 games already. Make one of them even better!"
   - Cap: at most 10 builds per player per day. Over the cap, record it in `failed`.
   - If a request can't be built (unsafe, nonsense, too big), add `{rid, reason}` to `failed`
     with a short kid-friendly reason. The app shows it to the player.
3. Write files, update `builder/games/players.json`, add the ids to `processed.json`,
   commit ("Game Builder: N builds") and push to `main`. GitHub Pages publishes in ~1 minute.
4. Report a one-line summary in the thread only when something was built.

## App changes (Gary and Erik only)

Rule from Gary (2026-12-11): only Gary and Erik can change Game Builder itself. Players control
their own games, but their ideas for the app go to Gary and Erik for approval first.

Team code check: `builder/team.json` holds `sha256('hb-team:'+CODE)` for Gary and Erik. A request
is from them only if Nickname is Gary or Erik AND sha256('hb-team:'+Extra.upper()) equals that
person's hash. Never write the code itself anywhere (files, commits, thread).
- `teamset` (Gary chose 2026-12-11: they pick their own codes): Extra is already the hash. If that
  member's hash in team.json is empty, save it and post in the thread "<name> set a team code. If
  that wasn't you, tell me and I'll reset it." If a hash already exists, ignore it and post a
  heads-up (someone tried to replace it). Handle `teamset` before other rows in the same run.
  Then handle every `suggest` before any `approve`/`reject` in the same run (the HB Admin app at /admin/
  can approve an idea before a run has logged it as pending; approve rows from it carry App Ver `admin1`).

- `app` (dashboard box): About = area (`app` = builder/index.html, `dashboard` = builder/admin.html,
  `builds` = the game-writing rules in this file), Request = the change. Valid code: do it.
  No valid code: log `skipped` ("needs Gary or Erik's team code").
- `suggest` (player's 💡 idea in the app): never build it directly. Log it with status `pending`,
  `by` = player nickname, and post a one-line heads-up in the Game Builder thread so Gary sees it.
- `approve` / `reject` (dashboard buttons): Base Version = the `rid` of the pending suggestion.
  Valid code: set that item to `approved` (then build it like `app`, area `app` unless clearly
  otherwise, and set `done` when live) or `rejected`. No valid code: ignore and log `skipped`.
- Even with approval, keep the free setup: no paid services, no new accounts, no personal info
  from kids, games stay sandboxed. If a change would break those or is unclear, set `asked` and
  ask Gary in the thread.
- App edits: change `builder/index.html`, bump `APP_VER`, add an entry to `builder/changes.json`
  (bump `version`, plain words, credit who asked), and set `data-version` on the `/updates.js` tag
  in index.html to match, so open apps show "Update ready". Test with Playwright before pushing.
- Log in `builder/app-changes.json`:
  `{"changes":[{"rid","sid","by","area","request","at","status":"pending|approved|done|asked|rejected|skipped","note","done","decided_by"}]}`
  The dashboard shows this list and the pending queue.
- Post in the Game Builder thread when an app change is live: who asked, what changed.

## Files

```
builder/games/players.json          {"players":[{"folder","nickname","first","last"}]}
builder/games/processed.json        {"processed":["<jotform submission id>", ...]}
builder/games/<folder>/index.json
builder/games/<folder>/<gameId>-v<N>.html
```

`<folder>/index.json`:
```json
{
  "nickname": "Mia",
  "games": [{
    "id": "g...", "title": "Lava Cat", "about": "", "hero": "", "action": "", "extra": "",
    "created": "ISO time", "updated": "ISO time",
    "versions": [{"n": 1, "rid": "r...", "file": "g...-v1.html", "request": "", "notes": "",
                  "rating": null, "built": "ISO time"}]
  }],
  "failed": [{"rid": "r...", "reason": "..."}],
  "log": [{"at": "ISO time", "sid": "<jotform id>", "kind": "new|change|checkin", "game": "g...",
           "base": 1, "request": "", "rating": "", "play_min": 0, "app_min": 0, "sessions": 0,
           "device": "", "result": "built v2 | failed: ... | checkin"}]
}
```
The app finds a finished build by matching `rid` in `versions` or `failed`.

## How to write each game

Players are mostly kids (about 5 to 14) and family, up to 95, on phones in portrait or landscape.

- Kid-friendly: cartoon action is fine (bonk, zap, pop), no gore, realistic weapons, horror,
  romance, bullying, real brands or real people. If a request isn't kid-appropriate, build a fun
  kid-friendly version and gently say what changed. No chat, links or personal information.
- One self-contained HTML file: inline CSS + JS only. No external files, fonts, images, CDNs,
  network requests, localStorage, cookies, alert or prompt (it runs in a locked sandbox).
- Draw on a low-resolution `<canvas>` (like 180x320) scaled up with `image-rendering: pixelated`.
  Fill the viewport, `touch-action: none`, no scrolling.
- Full screen + rotation (Gary, 2026-12-11): the app plays games full screen on phones and the
  phone may be turned. New games (and any rebuild) must fill the screen in BOTH portrait and
  landscape: on resize, pick the play area from the screen's shape (e.g. W=180,H=320 when tall,
  W=320,H=180 when wide), lay out the HUD and buttons for that shape, and keep the game going.
  Keep buttons in the corners away from where thumbs cover the action.
- Never touch `localStorage` directly (the sandbox throws). If a best score should be saved, use
  this shim first: `const LS=(()=>{try{const s=window.localStorage;s.getItem("x");return s}catch(e){const m={};return{getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v)}}}})();`
- Few words (Gary: people don't read). Title screen: name + at most 3 short lines + "Tap to start".
  Messages in play: 2-5 words. Show, don't tell.
- Touch controls (big on-screen buttons, tap, hold, swipe or drag) plus keyboard.
- Always: title screen with the name and "Tap to start", score or progress, a clear goal,
  game over / win screen, tap to play again. Fun within 10 seconds.
- Optional Web Audio beeps after the first tap, in try/catch. Under ~700 lines. Guard the main
  loop so one error doesn't freeze it.
- **Version 1:** simple and a little crude on purpose (chunky pixels, one level, the core
  action working), clearly their hero and their idea.
- **Later versions:** start from the base version's file, keep what they liked, do what they
  asked first (fix any bug they mention), then add one small improvement of your own.
- `notes`: 2-3 short upbeat sentences (keep them short; kids skim) for the player: what changed, then one idea to ask for
  next. Use their nickname sometimes.
- Test each file before publishing with `node builder/tools/check-game.cjs <file>`: it runs the game
  inside a sandboxed iframe like the app, taps to start and fails on any page error.

## Hub, collab and Builder Stars (Gary, 2026-12-11)

Gary's rule: players may send their games to the HB Games hub, but only with Gary's or Erik's
approval. A hub game is a play-only copy. Only its maker, and friends the maker invited, can change it.

- `hubsubmit` (player taps 🌟 Share): Game ID + Base Version = the version to publish. Only the
  game's owner folder can submit. Add a `pending` item to `builder/app-changes.json` with
  `area: "hub"`, `by` = nickname, `request` = "Put <title> v<n> on the HB Games hub",
  `play` = "games/<folder>/<file>" (the dashboard shows a ▶ Play it button), `title`, plus
  `hub: {folder, game, v}`. Set the owner's index.json `hub[<game>] = {status:"pending", v}`.
  Post a one-line heads-up in the Game Builder thread.
- `approve` / `reject` on a hub item (valid team code): approve = copy the file to
  `builder/hub/g/<folder>-<game>.html`, add or update the entry in `builder/hub/hub.json`
  `{hid, folder, game, v, title, by, collab:[nicks], file:"g/<...>.html", approved, approved_by, pick}`,
  set the owner's `hub[<game>].status = "live"`, give +50 stars (first time per game) and
  `awards.hub += 1`. Reject = `hub[<game>] = {status:"rejected", v, note}`. Then run
  `python3 builder/tools/hub-update.py` to refresh Top Games scores and ranks.
- Top Games ranking (Gary, 2026-12-11): stat driven by players. Time played counts most, then plays,
  then likes minus dislikes; version numbers do NOT count. The hub page sends play/like/dislike rows
  (source `hub`) only to the free sheet collector (/collect.js, once its URL and ON.hub are set).
  Each run: read new `hub` rows from the sheet, save them as a JSON list and run
  `python3 builder/tools/hub-update.py --rows that.json` (it skips rids it has seen).
  A later `hubsubmit` for a newer version replaces the hub copy only after a new approval.
- Changes to a hub game: hub copies are never edited directly. Players change their own private
  game as usual; the hub copy only moves when they resubmit and it is approved again.
- `invite` (owner taps "Make an invite code"): Extra = sha256('hb-collab:'+CODE). Save it in the
  owner's game: `invites: [{hash, at}]` (max 3 live codes per game). Never store the code itself.
- `join` (friend types a code): Extra = the code. Hash it the same way and search every player's
  `invites`. Match: add `{folder, nick}` to that game's `editors` (max 3), add
  `{folder, game, title, by}` to the friend's index.json `shared`, give both players +10 stars
  and `awards.collab += 1` the first time. No match: add to the friend's `failed` with
  "That code didn't work. Check it with your friend." Handle `invite` rows before `join` rows.
- `change` with About = "owner:<folder>": a collaborator's change. Allowed only if the sender's
  folder is in that game's `editors`. Build it into the OWNER's folder (new version, `request`
  credits "<friend nick>: ..."), log it in the owner's log, and give the friend +5 stars.
  Not an editor: add to the sender's `failed` ("Only the maker and invited friends can change it").
- Builder Stars live in each player's index.json `stars` (number) and `awards`
  `{hub, collab, picks, top3}`. Give +5 per version built. Staff Pick (Gary/Erik say so, or a
  dashboard request) = set `pick: true` in hub.json, +25 stars, `awards.picks += 1`. Top 3 on
  Mondays (first run after 7 AM ET): +100 stars and `awards.top3 += 1` to the top 3 makers.
- `unlock` (player spends stars): if `stars >= 150` and `slots` (default 3) < 5: `stars -= 150`,
  `slots += 1`. Otherwise add to `failed` with the reason.
