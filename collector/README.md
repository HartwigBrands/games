# HB collector (free Jotform replacement)

Plays, feedback and Game Builder requests go into one Google Sheet instead of Jotform, so there's no 100-a-month cap. Google Apps Script is free (about 20,000 calls a day).

## One-time setup (Gary, about 2 minutes)
1. Open the Google Sheet "HB Games Collector" (or make a blank sheet with that name).
2. Extensions > Apps Script. Delete what's there, paste all of `collector/Code.gs`, click Save.
3. Deploy > New deployment > gear icon > Web app. Execute as: **Me**. Who has access: **Anyone**. Deploy.
4. Google asks to authorize: pick your account > Advanced > Go to project > Allow.
5. Copy the Web app URL (ends in `/exec`) and paste it in the thread.

Then Claude puts the URL in `/collect.js` and pushes. Nothing changes for players until then.

## How it works
- `/collect.js` sends `src` (play, feedback, builder, hub) plus q-numbered fields. `ON` picks which sources use the sheet; the rest still go to Jotform.
- Sheet tab `rows`: id, source, created (UTC), fields (JSON keyed q2, q3...). Same q-numbers as the Jotform forms.
- Read: `GET <exec>?code=<team code>&limit=60[&source=play|feedback|builder|hub][&since=ISO]` returns `{ok, rows:[{id, source, created, fields}]}` newest first. Needs a Gary/Erik team code from `builder/team.json`. q8 is removed on builder app/approve/teamset rows.
- `GET <exec>?ping=1` is a health check.
- If you edit Code.gs later: Deploy > Manage deployments > edit > Version: New version (keeps the same URL).
- `GET <exec>?code=<team code>&action=buildnow&name=Gary` fires the builder scheduled task (HB Admin "Build now"). Needs Script Properties `BUILD_FIRE_URL` and `BUILD_FIRE_TOKEN`, which Gary pastes in Apps Script > Project Settings > Script Properties. Limited to once per 2 minutes.
- Both team-code calls also work as a form-encoded POST (`action=read` or `action=buildnow`, plus `code`, `name`, `limit`...), which keeps the code out of URLs and logs. Prefer POST.
- `src=live` is a "Playing now" heartbeat (games send on open and every 60 s while visible). It upserts one row per q2 in the `presence` tab (rows quiet 2+ days are pruned) instead of appending. Read with `action=read&source=live`; `created` is the last ping. Fields: q2 id, q3 name, q4 game key, q5 title, q6 version, q7 screen, q8 device, q9 minutes this session.
- Free quota note: a personal Google account gets about 90 minutes of script time a day. Heartbeats are the biggest user; fine for family testing, revisit if many kids play for hours.
