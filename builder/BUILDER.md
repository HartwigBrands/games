# Game Builder: how the builder runs (free version)

Builds run on Gary's Claude plan, not a paid API. A scheduled Claude session follows this file.

## Each run

1. Read new submissions of the Jotform form **Game Builder Requests** (id `263445001970048`)
   with `list_submissions`, then `fetch` each id for its answers. Skip ids already listed in
   `builder/games/processed.json`, and skip test rows (Kind starting with `TEST`).
   Fields: Request ID, Player Folder, Nickname, Kind (`new`, `change`, `checkin`, `app`), Game ID,
   Base Version, About, Hero, Action, Extra, Request, Rating, Play Minutes, App Minutes,
   Sessions, Device, App Version.
2. Work oldest first. Kind `app` is an app change from the dashboard: see **App changes** below.
   For each other submission:
   - Validate: Player Folder is 16 lowercase hex chars, Game ID matches `^g[a-z0-9]{6,20}$`.
     Anything else: add to processed and skip.
   - Append a row to that player's `log` (see format) for every kind, including `checkin`.
   - `new`: build version 1 from About / Hero / Action / Extra.
   - `change`: build the next version from the version named in Base Version (or the latest)
     plus the Request. Save the Rating on the base version.
   - Cap: at most 10 builds per player per day. Over the cap, record it in `failed`.
   - If a request can't be built (unsafe, nonsense, too big), add `{rid, reason}` to `failed`
     with a short kid-friendly reason. The app shows it to the player.
3. Write files, update `builder/games/players.json`, add the ids to `processed.json`,
   commit ("Game Builder: N builds") and push to `main`. GitHub Pages publishes in ~1 minute.
4. Report a one-line summary in the thread only when something was built.

## App changes (Gary and Erik)

Sent from the "Change the app itself" box on `builder/admin.html`: Kind `app`, Nickname = Gary
or Erik, About = area (`app` = builder/index.html, `dashboard` = builder/admin.html, `builds` =
the "How to write each game" rules in this file), Request = what to change. No Player Folder.

- Only Nickname Gary or Erik. Anything else: record it as `skipped` ("not from Gary or Erik").
- Do it if it is a reasonable change to the app, dashboard or build rules. Keep the free setup:
  no paid services, no new accounts, no collecting personal info from kids, keep games sandboxed.
  If a request would break those, needs spending, deletes player data, or is unclear, record it as
  `asked` with a short note and ask Gary in the thread instead of guessing.
- App changes: edit `builder/index.html`, bump `APP_VER`, add an entry to `builder/changes.json`
  (bump `version`, plain words, credit "Idea from Erik/Gary"), and set `data-version` on the
  `/updates.js` tag in index.html to the same number, so open apps show "Update ready".
- Test with Playwright (sign in, start a new game, open a game) before pushing.
- Log every app change in `builder/app-changes.json`:
  `{"changes":[{"rid","sid","by","area","request","at","status":"done|asked|skipped","note","done"}]}`
  (`note` = one plain sentence on what changed). The dashboard shows this list.
- Post in the Game Builder thread when an app change is live: who asked, what changed, the link.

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

Players are mostly kids (about 6 to 14) and family, on phones held in portrait.

- Kid-friendly: cartoon action is fine (bonk, zap, pop), no gore, realistic weapons, horror,
  romance, bullying, real brands or real people. If a request isn't kid-appropriate, build a fun
  kid-friendly version and gently say what changed. No chat, links or personal information.
- One self-contained HTML file: inline CSS + JS only. No external files, fonts, images, CDNs,
  network requests, localStorage, cookies, alert or prompt (it runs in a locked sandbox).
- Draw on a low-resolution `<canvas>` (like 180x320) scaled up with `image-rendering: pixelated`.
  Fill the viewport, `touch-action: none`, no scrolling, fits any phone in portrait.
- Touch controls (big on-screen buttons, tap, hold, swipe or drag) plus keyboard.
- Always: title screen with the name and "Tap to start", score or progress, a clear goal,
  game over / win screen, tap to play again. Fun within 10 seconds.
- Optional Web Audio beeps after the first tap, in try/catch. Under ~700 lines. Guard the main
  loop so one error doesn't freeze it.
- **Version 1:** simple and a little crude on purpose (chunky pixels, one level, the core
  action working), clearly their hero and their idea.
- **Later versions:** start from the base version's file, keep what they liked, do what they
  asked first (fix any bug they mention), then add one small improvement of your own.
- `notes`: 2-3 short upbeat sentences for the player: what changed, then one idea to ask for
  next. Use their nickname sometimes.
- Test each file before publishing: open it in headless Chromium (Playwright), tap to start,
  run a few seconds, and confirm no page errors.
