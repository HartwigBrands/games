-- Game Builder database. One row per player, game, version (build), play session and event.
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  nick_key TEXT NOT NULL UNIQUE,      -- lowercased nickname, used to sign back in
  pin_hash TEXT NOT NULL,             -- salted hash of the 4-digit secret code
  device TEXT,
  created_at INTEGER NOT NULL,
  last_seen INTEGER,
  total_secs INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE tokens (
  token_hash TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE games (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  title TEXT,
  about TEXT, hero TEXT, action TEXT, extra TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  current_n INTEGER NOT NULL DEFAULT 0,
  play_secs INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX games_player ON games(player_id);
CREATE TABLE versions (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  n INTEGER NOT NULL,                 -- version number shown to the player
  base_n INTEGER,                     -- version it was built from (null for v1)
  request TEXT,                       -- the idea (v1) or the player's feedback
  status TEXT NOT NULL,               -- building | ready | failed
  title TEXT, notes TEXT, html TEXT, error TEXT,
  rating INTEGER,                     -- player's 1-5 rating of this version
  play_secs INTEGER NOT NULL DEFAULT 0,
  model TEXT, tokens_in INTEGER, tokens_out INTEGER, cost_cents REAL, build_ms INTEGER,
  day TEXT NOT NULL,                  -- YYYY-MM-DD (UTC) for the daily build cap
  created_at INTEGER NOT NULL
);
CREATE INDEX versions_game ON versions(game_id, n);
CREATE INDEX versions_day ON versions(day);
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  device TEXT,
  started_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  secs INTEGER NOT NULL DEFAULT 0,
  play_secs INTEGER NOT NULL DEFAULT 0,
  build_secs INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX sessions_player ON sessions(player_id);
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT,
  game_id TEXT,
  kind TEXT NOT NULL,                 -- join, login, new_game, build, build_done, build_failed, rate, crash
  detail TEXT,
  at INTEGER NOT NULL
);
CREATE INDEX events_at ON events(at);
