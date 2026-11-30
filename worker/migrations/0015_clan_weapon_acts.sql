-- Armas do clã por atividade: abates por arma nas atividades CONCLUÍDAS que membros do clã jogaram juntos (relatório da partida)
CREATE TABLE IF NOT EXISTS cwact (
  g TEXT NOT NULL,      -- id do clã
  iid TEXT NOT NULL,    -- partida (instanceId)
  mid TEXT NOT NULL,    -- membro
  h INTEGER NOT NULL,   -- arma (item hash)
  c TEXT NOT NULL,      -- tipo: raid, dungeon, nf, pvp, trials, gambit, strike, other
  a INTEGER NOT NULL,   -- atividade (hash)
  k INTEGER NOT NULL,   -- abates com a arma
  t INTEGER NOT NULL,   -- quando foi a partida
  PRIMARY KEY (g, iid, mid, h)
);
CREATE INDEX IF NOT EXISTS ix_cwact_g ON cwact (g, c);
