-- Avisos por DM das builds do clã foram retirados (29/11): apaga as tabelas e a chave combinada.
DROP TABLE IF EXISTS clb_dm;
DROP TABLE IF EXISTS clb_seen;
DELETE FROM push_keys WHERE k = 'clbkey';
