-- Builds do clã (servidor do DPI) ligadas às grades e avisos no Discord de votos/comentários.
CREATE TABLE IF NOT EXISTS grade_builds (activity_id INTEGER PRIMARY KEY, ids TEXT NOT NULL);
-- quem pediu aviso por DM: conta Bungie.net → Discord
CREATE TABLE IF NOT EXISTS clb_dm (uid TEXT PRIMARY KEY, discord_user_id TEXT NOT NULL, at TEXT NOT NULL);
-- último total visto de cada build (para avisar só o que mudou)
CREATE TABLE IF NOT EXISTS clb_seen (id TEXT PRIMARY KEY, n INTEGER NOT NULL, c INTEGER NOT NULL);
