-- "Armaduras do clã": armadura equipada de cada personagem dos membros (lida 1x por dia; vale quem jogou nos últimos 14 dias)
CREATE TABLE IF NOT EXISTS carm (
  g TEXT NOT NULL,      -- id do clã
  mid TEXT NOT NULL,    -- membro
  cid TEXT NOT NULL,    -- personagem
  c INTEGER NOT NULL,   -- classe (0 Titã, 1 Caçador, 2 Arcano)
  s INTEGER NOT NULL,   -- subclasse equipada (item hash)
  a TEXT NOT NULL,      -- JSON: [[peça, [plugs]] × 5] (capacete, braços, peito, pernas, item de classe)
  st TEXT NOT NULL,     -- JSON: atributos do personagem { statHash: valor }
  t INTEGER NOT NULL,   -- quando foi visto
  PRIMARY KEY (g, mid, cid)
);
CREATE INDEX IF NOT EXISTS ix_carm_g ON carm (g);
