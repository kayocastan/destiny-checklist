/* Pré-carrega no banco do servidor (D1) as definições do jogo, a partir do manifesto da Bungie.
   Assim o servidor quase nunca precisa buscar um nome na Bungie na hora (o que gastava tempo de CPU).
   Roda no GitHub Actions: todo dia confere a versão do manifesto; se mudou (ou a carga anterior não terminou),
   grava só o que é novo ou mudou, até MAX_WRITES linhas por execução (o plano grátis permite 100 mil gravações por dia). */
import { compact, compactSet } from '../worker/src/compact.js';

const ACC = process.env.CLOUDFLARE_ACCOUNT_ID, TOK = process.env.CLOUDFLARE_API_TOKEN;
const SITE = process.env.SITE || 'https://destinyparallel.vercel.app';
// cada linha gravada conta ~2 (a tabela e o índice da chave). No plano pago o limite é mensal (50 milhões); 60 mil linhas por dia é folgado
const MAX_WRITES = +process.env.MAX_WRITES || 60000;
const CF = `https://api.cloudflare.com/client/v4/accounts/${ACC}/d1/database`;
if (!ACC || !TOK) throw new Error('faltam CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN');

const BOTH = ['DestinyInventoryItemDefinition', 'DestinyActivityDefinition', 'DestinyDestinationDefinition', 'DestinyStatDefinition', 'DestinyLoadoutNameDefinition', 'DestinyMilestoneDefinition', 'DestinyEquipableItemSetDefinition'];
const EN_ONLY = ['DestinyObjectiveDefinition', 'DestinyLocationDefinition'];
const LC = { pt: 'pt-br', en: 'en' };
const FMT = 5; // formato do resumo (compact.js); mudou → recarrega mesmo sem versão nova do manifesto (2 = raridade do item, q; 3 = descrição dos perks, custo e atributos dos encaixes: pd, e, iv; 4 = campeão próprio da arma: bk; 5 = armação da arma: fr)
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function cf(path, init = {}) {
  const r = await fetch(CF + path, { ...init, headers: { Authorization: `Bearer ${TOK}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const j = await r.json().catch(() => null);
  if (!j?.success) throw new Error(`Cloudflare ${r.status}: ${JSON.stringify(j?.errors || j).slice(0, 300)}`);
  return j.result;
}
let DB;
const q = async (sql, params) => (await cf(`/${DB}/query`, { method: 'POST', body: JSON.stringify(params ? { sql, params } : { sql }) }))[0];

async function main() {
  DB = (await cf('?name=dni')).find(d => d.name === 'dni')?.uuid;
  if (!DB) throw new Error('banco "dni" não encontrado');
  await q('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  const br = JSON.parse((await q("SELECT v FROM meta WHERE k = 'brake'")).results?.[0]?.v || 'null');
  if (br?.level) { log('freio de gastos ligado (uso do ciclo em', Math.round(br.pct * 100) + '%): pré-carga adiada'); return; }

  const { apiKey } = await (await fetch(SITE + '/api/config')).json();
  const mr = await (await fetch('https://www.bungie.net/Platform/Destiny2/Manifest/', { headers: { 'X-API-Key': apiKey, Origin: SITE } })).json();
  if (mr.ErrorCode !== 1) throw new Error('manifesto: ' + mr.Message);
  const M = mr.Response, version = M.version;
  const prev = JSON.parse((await q("SELECT v FROM meta WHERE k = 'manifest'")).results?.[0]?.v || 'null');
  const getDefs = async (lc, type) => { const path = M.jsonWorldComponentContentPaths?.[LC[lc]]?.[type]; const r = await fetch('https://www.bungie.net' + path); if (!r.ok) throw new Error(`${type} ${lc}: HTTP ${r.status}`); return r.json(); };
  // gêmeos por nome (Roll Appraiser: arma relançada ou Adept usa os rolls recomendados da outra versão)
  const tw = JSON.parse((await q("SELECT v FROM meta WHERE k = 'twins'")).results?.[0]?.v || 'null');
  const saveTwins = async defs => { const by = {}; for (const [h, d] of Object.entries(defs)) { if (d.itemType !== 3 || d.inventory?.tierType !== 5 || !d.displayProperties?.name || d.redacted) continue; (by[d.displayProperties.name] ||= []).push(+h >>> 0); }
    // famílias: mesmo tipo de arma e mesmo frame (perk intrínseco), para estimar a nota de arma sem roll no Voltron
    const fam = {}; for (const [h, d] of Object.entries(defs)) { if (d.itemType !== 3 || d.inventory?.tierType !== 5 || d.redacted) continue; const fr = d.sockets?.socketEntries?.[0]?.singleInitialItemHash; if (!fr) continue; (fam[`${d.itemSubType}:${fr >>> 0}`] ||= []).push(+h >>> 0); }
    const f = Object.fromEntries(Object.entries(fam).filter(([, l]) => l.length > 1));
    const g = Object.values(by).filter(x => x.length > 1); await q("INSERT OR REPLACE INTO meta (k, v) VALUES ('twins', ?)", [JSON.stringify({ v: version, g, f })]); log('gêmeos por nome:', g.length, 'grupos · famílias:', Object.keys(f).length);
    // lista de armas/armaduras lendárias e exóticas (espaço, classe, exótico) que o site usa no inventário e para aplicar builds: código = espaço*100 + classe*10 + exótico
    const SL = [1498876634, 2465295065, 953998645, 3448274439, 3551918588, 14239492, 20886954, 1585787867], m = {};
    for (const [h, d] of Object.entries(defs)) { if (d.redacted || !d.equippable || ![5, 6].includes(d.inventory?.tierType)) continue; const sl = SL.indexOf(d.inventory?.bucketTypeHash >>> 0); if (sl < 0) continue;
      m[+h >>> 0] = sl * 100 + (sl <= 2 ? 3 : [0, 1, 2, 3].includes(d.classType) ? d.classType : 3) * 10 + (d.inventory.tierType === 6 ? 1 : 0); }
    await q("INSERT OR REPLACE INTO meta (k, v) VALUES ('items', ?)", [JSON.stringify({ v: version, m })]); log('itens (armas/armaduras):', Object.keys(m).length); };
  const it0 = (await q("SELECT substr(v, 1, 120) AS v FROM meta WHERE k = 'items'")).results?.[0]?.v || '';
  const twinsOld = tw?.v !== version || !tw?.f || !it0.includes(`"v":"${version}"`);
  // colecionáveis: listas de coleta já enxutas por idioma (o site baixava ~MBs da Bungie a cada atualização do jogo)
  for (const lc of Object.keys(LC)) {
    const old = (await q("SELECT substr(v, 1, 80) AS v FROM meta WHERE k = ?", ['chk:' + lc])).results?.[0]?.v || '';
    if (old.includes(JSON.stringify(version)) && !process.env.FORCE) continue;
    const [CD, DD] = await Promise.all([getDefs(lc, 'DestinyChecklistDefinition'), getDefs(lc, 'DestinyDestinationDefinition')]);
    const dn = {}; for (const [h, d] of Object.entries(DD)) { const n = d.displayProperties?.name; if (n) dn[h] = { n, b: Object.fromEntries((d.bubbles || []).map(b => [b.hash, b.displayProperties?.name || '']).filter(x => x[1])) }; }
    const cl = Object.entries(CD).map(([h, d]) => ({ h, n: d.displayProperties?.name || '', s: d.scope || 0, e: (d.entries || []).map(e => ({ h: e.hash, n: e.displayProperties?.name || e.displayProperties?.description || '', d: e.destinationHash || 0, b: e.bubbleHash || 0, a: e.activityHash || 0 })) })).filter(x => x.n && x.e.length);
    const v = JSON.stringify({ v: version, cl, dn }); await q("INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)", ['chk:' + lc, v]); log('colecionáveis', lc, Math.round(v.length / 1024), 'KB');
  }
  // padrões de armas forjáveis (aba Arsenal › Padrões): registro "Weapon Pattern" + a arma com o mesmo nome (tipo, ícone) + onde dropa (coleção)
  { const RD = await getDefs('en', 'DestinyRecordDefinition'), pats = Object.values(RD).filter(r => r.recordTypeName === 'Weapon Pattern' && r.displayProperties?.name);
    const need = [];
    for (const lc of Object.keys(LC)) { const old = (await q("SELECT substr(v, 1, 80) AS v FROM meta WHERE k = ?", ['pat:' + lc])).results?.[0]?.v || ''; if (!old.includes(JSON.stringify(version)) || process.env.FORCE) need.push(lc); }
    if (need.length) {
      const IE = await getDefs('en', 'DestinyInventoryItemDefinition'), byName = {};
      for (const d of Object.values(IE)) if (d.itemType === 3 && d.displayProperties?.name && !d.redacted) (byName[d.displayProperties.name] ||= []).push(d);
      const base = pats.map(r => { const ws = byName[r.displayProperties.name] || []; const w = ws.find(x => x.collectibleHash) || ws[0]; return w ? { r: r.hash >>> 0, w: w.hash >>> 0, c: w.collectibleHash || 0, s: r.scope || 0 } : null; }).filter(Boolean);
      for (const lc of need) {
        const [I, C, R] = lc === 'en' ? [IE, await getDefs(lc, 'DestinyCollectibleDefinition'), RD] : await Promise.all([getDefs(lc, 'DestinyInventoryItemDefinition'), getDefs(lc, 'DestinyCollectibleDefinition'), getDefs(lc, 'DestinyRecordDefinition')]);
        const l = base.map(b => { const w = I[b.w] || {}, r = R[b.r] || {}; return [b.r, r.displayProperties?.name || w.displayProperties?.name || '', w.itemTypeDisplayName || '', (b.c && C[b.c]?.sourceString) || '', w.displayProperties?.icon || '', b.w, b.s, w.inventory?.tierType || 0, w.defaultDamageType || 0]; });
        const v = JSON.stringify({ v: version, l }); await q("INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)", ['pat:' + lc, v]); log('padrões', lc, l.length, Math.round(v.length / 1024), 'KB');
      }
    } }
  if (prev?.version === version && prev?.done && prev?.fmt === FMT && !process.env.FORCE) { log('manifesto já carregado:', version); if (twinsOld) await saveTwins(await getDefs('en', 'DestinyInventoryItemDefinition')); return; }
  log('manifesto', version, prev ? `(anterior: ${prev.version}, completo: ${prev.done})` : '(primeira carga)');

  // o que já está no banco (para gravar só o que mudou)
  const have = new Map(); let after = '';
  for (;;) {
    const r = await q('SELECT k, v FROM defs WHERE k > ? ORDER BY k LIMIT 20000', [after]);
    const rows = r.results || []; for (const x of rows) have.set(x.k, x.v);
    if (rows.length < 20000) break; after = rows[rows.length - 1].k;
  }
  log('linhas no banco:', have.size);

  const get = async (lc, type) => {
    const path = M.jsonWorldComponentContentPaths?.[LC[lc]]?.[type]; if (!path) throw new Error(`sem caminho para ${type} (${lc})`);
    const r = await fetch('https://www.bungie.net' + path); if (!r.ok) throw new Error(`${type} ${lc}: HTTP ${r.status}`);
    return r.json();
  };
  const jobs = [];
  for (const lc of ['pt', 'en']) for (const t of BOTH) jobs.push([t, lc]);
  for (const t of EN_ONLY) jobs.push([t, 'en']);

  let total = 0, written = 0, pending = 0; const now = Date.now();
  const flush = async rows => {
    // INSERT com os valores no próprio SQL (o limite de parâmetros do D1 é 100); lotes de até ~90 KB
    const esc = s => "'" + s.replace(/'/g, "''") + "'";
    let batch = [], size = 0;
    const send = async () => { if (!batch.length) return; await q(`INSERT OR REPLACE INTO defs (k, v, t) VALUES ${batch.join(',')}`); written += batch.length; batch = []; size = 0; };
    for (const [k, v] of rows) {
      if (written + batch.length >= MAX_WRITES) { pending++; continue; }
      const sql = `(${esc(k)},${esc(v)},${now})`; if (size + sql.length > 90000) await send();
      batch.push(sql); size += sql.length + 1;
    }
    await send();
  };
  for (const [type, lc] of jobs) {
    const defs = await get(lc, type);
    if (type === 'DestinyInventoryItemDefinition' && lc === 'en' && twinsOld) await saveTwins(defs);
    const perks = type === 'DestinyEquipableItemSetDefinition' || type === 'DestinyInventoryItemDefinition' ? await get(lc, 'DestinySandboxPerkDefinition') : null;
    const rows = [];
    for (const [h, d] of Object.entries(defs)) {
      if (d.redacted || d.blacklisted) continue;
      const v = JSON.stringify(type === 'DestinyEquipableItemSetDefinition' ? compactSet(d, x => perks[x]) : compact(type, d, x => perks?.[x]));
      const k = `${type}:${lc}:${h >>> 0}`; total++;
      if (have.get(k) !== v) rows.push([k, v]);
    }
    log(`${type} ${lc}: ${Object.keys(defs).length} definições, ${rows.length} novas ou mudadas`);
    await flush(rows);
  }
  const state = { version, fmt: FMT, done: pending === 0, total, written, pending, at: now };
  await q("INSERT OR REPLACE INTO meta (k, v) VALUES ('manifest', ?)", [JSON.stringify(state)]);
  log('fim:', JSON.stringify(state));
}
main().catch(e => { console.error(e); process.exit(1); });
