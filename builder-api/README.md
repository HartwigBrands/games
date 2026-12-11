# Game Builder backend (ON HOLD: paid route for later)

> Parked 2026-12-11. Gary wants no new spending while testing, so v1 runs free: requests go to a
> Jotform form and a scheduled Claude session builds games on his Claude plan (see `builder/BUILDER.md`).
> This folder is the instant, real-time version for later. It needs a Claude API key (paid) and a free
> Cloudflare account. To turn it on, move `deploy-workflow.yml.example` to `.github/workflows/deploy-builder-api.yml`.

Game #4. Players describe a game, Claude builds a crude pixel version, and every round of
feedback makes it better. This folder is the backend; the app itself is `/builder/` and the
dashboard for Gary and Erik is `/builder/admin.html`.

## How it works

- **Cloudflare Worker** (`src/index.js`) is the API the app talks to.
- **D1 database** (`migrations/`) keeps everything: players (nickname + hashed 4-digit code,
  nothing personal), games, every version with the request that produced it, ratings,
  play sessions with minutes spent, and an event log of everything that happens.
- **One Durable Object per build** runs the Claude call, so a build finishes even if the
  phone locks or the player leaves the app. The app polls for progress every ~1 second.
- Each player only ever sees their own games. Nicknames are unique; the 4-digit secret code
  lets a player get back in on any phone (useful on iPhone, where the home-screen app and
  Safari keep separate storage).
- New players need the family **builder code** (`ACCESS_CODE`), so strangers can't spend AI credit.
- **Daily caps:** `DAILY_PER_PLAYER` (15) per player and `DAILY_TOTAL` (120) across everyone,
  set in `wrangler.toml`. Failed builds don't count.
- **Demo mode:** with no `ANTHROPIC_API_KEY`, every build returns a simple sample game, so the
  whole flow and the dashboard can be tried for free.

## Cost

Model `claude-opus-5-5` at effort `low`. A first build is roughly 3k tokens in and 8-12k out;
later builds send the current game back, so roughly 12-15k in and 10-14k out. That's about
**$0.20 to $0.35 per build**. The `DAILY_TOTAL` of 120 caps the worst day at about $40.
Switching `MODEL` to `claude-sonnet-5-5` cuts that roughly in half, with simpler games.
The dashboard shows the real cost of every build.

## One-time setup (Gary)

1. **Claude API key:** sign up at https://console.anthropic.com, add a few dollars of credit
   under Billing (and set a monthly spend limit there), then create an API key.
2. **Cloudflare account** (free plan is enough): sign up at https://dash.cloudflare.com.
   Open *Workers & Pages* once so Cloudflare gives the account its `workers.dev` subdomain.
   - Copy the **Account ID** (right side of the Workers & Pages overview).
   - Create an **API token**: My Profile > API Tokens > Create Token > template
     *Edit Cloudflare Workers*, then add the permission *Account > D1 > Edit*.
3. **GitHub secrets:** in this repo, Settings > Secrets and variables > Actions > New repository
   secret. Add `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `ANTHROPIC_API_KEY`,
   `BUILDER_ACCESS_CODE` (the code you give the family, e.g. a word kids can type) and
   `BUILDER_ADMIN_KEY` (a password for the dashboard, for you and Erik).
4. Merge the pull request, or run *Actions > Deploy Game Builder backend > Run workflow*.
   The run summary shows the backend address (`https://hb-game-builder.<name>.workers.dev`).
5. Put that address in `DEFAULT_API` at the top of the script in `builder/index.html` and
   `builder/admin.html` (Claude can do this step).

## Local testing

```
cd builder-api && npm install
printf 'ACCESS_CODE=family\nADMIN_KEY=adminkey\n' > .dev.vars
npx wrangler d1 migrations apply hb-game-builder --local
npx wrangler dev
```
Then open `/builder/?api=http://localhost:8787` from a local web server at the repo root.
`?api=` is remembered on that device; it's also how to point the app at a test backend.

## Later

- Invite a friend to co-build a game: add a `game_members` table and an invite link; the
  build and version endpoints already key on game id, so this is a small step.
- Online leaderboard for all HB games can live in this same Worker.
