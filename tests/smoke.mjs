// Testes de fumaça do DPI: abre o site num navegador sem internet (tudo simulado) com perfis diferentes
// e confere se cada tela monta sem erro. Rodar: node tests/smoke.mjs   (sai com código 1 se algo falhar)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname, ORIGIN = 'http://dpi.test';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
// mesmos atalhos de endereço da Vercel (vercel.json), para testar as abas com endereço próprio
const VJ = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
const REWRITE = { '/': '/index.html', ...Object.fromEntries(VJ.rewrites.filter(r => r.destination.startsWith('/') && !r.source.includes(':')).map(r => [r.source, r.destination])) };
const rewrite = p => REWRITE[p] || (/^\/beta\/[^/]+$/.test(p) ? '/index.html' : null);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const now = Date.now(), iso = t => new Date(t).toISOString();

// perfil de mentira: 3 personagens, sem itens (o site precisa aguentar conta "vazia")
const C = ['2305843009000000001', '2305843009000000002', '2305843009000000003'];
// armas para o Avaliar rolls: A está no Voltron (atual B, dá para chegar a A), T é gêmea por nome de A (sem rolls próprios), X é exótica
const WPN = { A: 877384, T: 2290416, X: 14194600, F: 2307365 };
const VOLT = `title:x\ndimwishlist:item=${WPN.A}&perks=1001,1002,1003,1004#notes:pve\n`;
function arsenal(pr, full) {
  if (full) { const inv = pr.characterInventories.data[C[0]].items; for (let i = 0; i < 9; i++) inv.push({ itemHash: WPN.F, itemInstanceId: '70' + i, bucketHash: 2465295065, quantity: 1, state: 0 }); } // Titã com as Energéticas cheias (9)
  const it = (h, i) => ({ itemHash: h, itemInstanceId: '69' + i, bucketHash: 138197802, quantity: 1, state: 0 });
  pr.profileInventory.data.items = [it(WPN.A, 1), it(WPN.T, 2), it(WPN.X, 3), it(WPN.F, 4)];
  const sk = l => ({ sockets: l.map(h => ({ plugHash: h, isEnabled: true, isVisible: true })) });
  pr.itemComponents.sockets.data = { 691: sk([2000, 1001, 1002, 2003, 2004]), 692: sk([2000, 1001, 1002, 1003, 1004]), 693: sk([2000, 3001]), 694: sk([5000, 1001, 1002, 1003, 9999]) };
  pr.itemComponents.instances.data = { 691: { primaryStat: { value: 2000 } }, 692: { primaryStat: { value: 2001 } }, 693: { primaryStat: { value: 2002 } }, 694: { primaryStat: { value: 2003 } } };
  pr.itemComponents.reusablePlugs = { data: { 691: { plugs: { 3: [{ plugItemHash: 2003, canInsert: true, enabled: true }, { plugItemHash: 1003, canInsert: true, enabled: true }], 4: [{ plugItemHash: 2004, canInsert: true, enabled: true }] } } } };
  return pr;
}
// Meus conjuntos: peças de armadura (código em data/items.json) e o conjunto de cada uma (equipableItemSetHash)
const SETS = { 111: ['Promised', 'S', 'A'], 222: ['Seventh Seraph', 'A', 'S'], 333: ['Iron Battalion', 'S', 'S'], 444: ['AION Renewal', 'E', 'E'] };
const SETP = [['20603181', 111, 'v'], ['11926187', 111, 'v'], ['34846448', 111, 'v'], ['7338415', 111, 'eq'], ['26544805', 222, 'v'], ['13586765', 222, 2], ['9767416', 222, 'v'], ['10307688', 222, 'v'], ['72827962', 333, 'v'], ['40512774', 444, 'v']];
const ARMB = [3448274439, 3551918588, 14239492, 20886954, 1585787867], ITC = JSON.parse(readFileSync(new URL('../data/items.json', import.meta.url)));
function withSets(pr) { SETP.forEach(([h, , w], i) => { const sl = Math.floor(ITC[h] / 100) - 3, it = { itemHash: +h, itemInstanceId: '88' + i, bucketHash: w === 'v' ? 138197802 : ARMB[sl], quantity: 1, state: 0 };
  if (w === 'v') pr.profileInventory.data.items.push(it); else if (w === 'eq') pr.characterEquipment.data[C[2]].items.push(it); else pr.characterInventories.data[C[w]].items.push(it); }); return pr; }
function profile() {
  const ch = Object.fromEntries(C.map((c, i) => [c, { characterId: c, classType: i, raceType: 0, genderType: 0, light: 500 + i, emblemPath: '/x.png', emblemBackgroundPath: '/x.png', dateLastPlayed: iso(now - i * 864e5), stats: {} }]));
  const per = v => Object.fromEntries(C.map(c => [c, v()]));
  return {
    responseMintedTimestamp: iso(now),
    profile: { data: { userInfo: { membershipId: '4611686018400000001', membershipType: 3, displayName: 'Teste', bungieGlobalDisplayName: 'Teste', bungieGlobalDisplayNameCode: 1234 }, characterIds: C, dateLastPlayed: iso(now) } },
    characters: { data: ch },
    characterEquipment: { data: per(() => ({ items: [] })) }, characterInventories: { data: per(() => ({ items: [] })) },
    characterProgressions: { data: per(() => ({ progressions: {}, factions: {}, milestones: {}, quests: [], uninstancedItemObjectives: {}, checklists: {}, seasonalArtifact: {} })) },
    characterRecords: { data: per(() => ({ records: {}, featuredRecordHashes: [] })) }, characterCollectibles: { data: per(() => ({ collectibles: {} })) },
    characterLoadouts: { data: per(() => ({ loadouts: [] })) }, characterActivities: { data: per(() => ({ availableActivities: [] })) },
    profileInventory: { data: { items: [] } }, profileCurrencies: { data: { items: [] } }, profileProgression: { data: { checklists: {}, seasonalArtifact: {} } },
    profileRecords: { data: { score: 0, activeScore: 0, records: {}, recordCategoriesRootNodeHash: 0, recordSealsRootNodeHash: 0 } }, profileCollectibles: { data: { collectibles: {} } },
    profileStringVariables: { data: { integerValuesByHash: {} } }, characterStringVariables: { data: per(() => ({ integerValuesByHash: {} })) }, metrics: { data: { metrics: {} } },
    itemComponents: { instances: { data: {} }, sockets: { data: {} }, stats: { data: {} }, objectives: { data: {} }, perks: { data: {} } },
  };
}
const GRADES = [{ id: 1, name: 'Queda do Rei: Normal', g: null, ci: null, desc: '**Atenção**\n\nSó quem já fez.', cap: 6, rk: 0, s: iso(now + 864e5), by: 'Peter', url: null, mine: null, creator: false, p: [{ n: 'Peter', c: 'titular', r: 0 }] }, { id: 2, name: 'Fim de Crota: Normal', g: null, ci: null, desc: 'Inscrita', cap: 6, rk: 0, s: iso(now + 2 * 864e5).replace('T', ' ').slice(0, 19), by: 'Nipanga', url: 'https://discord.com/channels/1/2/3', mine: 'titular', creator: true, p: [{ n: 'Nipanga', c: 'titular', r: 0 }] }];

async function runOne(name, { path = '/', auth = true, ls = {}, orla = 200, admin = false, xsave = false, expectSub = null, expired = false, mobile = false, clicks = true, steps = null, expectText = '', arm = false, owner = false, vc = '', noSub = null, expectBar = false, orlaClan = false, full = false, ld = false, lang2 = false, pk = false, vf = false, sets = false }) {
  const b = await browser(), ctx = await b.newContext(mobile ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage(), errs = [], seen = { refresh: 0 };
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|favicon/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  await ctx.route('**/*', async r => {
    const u = new URL(r.request().url()), j = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.origin === ORIGIN) {
      if (u.pathname === '/api/config') { if (process.env.LAT) await new Promise(z => setTimeout(z, 600)); seen.cfg = (seen.cfg || 0) + 1; } if (u.pathname === '/api/config') return j({ apiKey: 'k', clientId: '1', configured: true });
      if (u.pathname === '/api/refresh') { seen.refresh++; await new Promise(z => setTimeout(z, process.env.LAT ? 850 : 300)); return j({ access_token: 'novo', access_expires: now + 36e5, refresh_token: 'r2', refresh_expires: now + 90 * 864e5 }); }
      const f = rewrite(u.pathname) || u.pathname, file = join(ROOT, f);
      if (existsSync(file) && !f.endsWith('/')) return r.fulfill({ status: 200, contentType: MIME[extname(f)] || 'application/octet-stream', body: readFileSync(file) });
      return r.fulfill({ status: 404, body: 'nf' });
    }
    if (u.hostname === 'www.bungie.net' && u.pathname.startsWith('/Platform')) { if (process.env.LAT && /Profile/.test(u.pathname)) await new Promise(z => setTimeout(z, 2000));
      const p = u.pathname.replace('/Platform', '');
      if (p.startsWith('/User/GetMembershipsForCurrentUser')) return j({ ErrorCode: 1, Response: { destinyMemberships: [{ membershipId: '4611686018400000001', membershipType: 3, displayName: 'Teste', bungieGlobalDisplayName: 'Teste', bungieGlobalDisplayNameCode: 1234 }], primaryMembershipId: '4611686018400000001', bungieNetUser: { membershipId: '99', uniqueName: 'Teste#1234' } } });
      if (pk && /\/Item\/(\d+)\//.test(p)) { const id = p.match(/\/Item\/(\d+)\//)[1], pr = arsenal(profile(), full); return j({ ErrorCode: 1, Response: { sockets: { data: pr.itemComponents.sockets.data[id] }, reusablePlugs: { data: pr.itemComponents.reusablePlugs.data[id] || { plugs: {} } }, stats: { data: { stats: {} } }, instance: { data: pr.itemComponents.instances.data[id] } } }); }
      if (sets) { let m; if ((m = p.match(/DestinyInventoryItemDefinition\/(\d+)\//))) { const e = SETP.find(x => x[0] === m[1]); return j({ ErrorCode: 1, Response: { equippingBlock: { ammoType: 0, equipableItemSetHash: e ? e[1] : 0 }, collectibleHash: 0 } }); }
        if ((m = p.match(/DestinyEquipableItemSetDefinition\/(\d+)\//))) { const h = +m[1]; return j({ ErrorCode: 1, Response: { displayProperties: { name: SETS[h]?.[0] || '' }, setPerks: [{ requiredSetCount: 2, sandboxPerkHash: h * 10 + 2 }, { requiredSetCount: 4, sandboxPerkHash: h * 10 + 4 }] } }); }
        if ((m = p.match(/DestinySandboxPerkDefinition\/(\d+)\//))) return j({ ErrorCode: 1, Response: { displayProperties: { name: 'Bônus ' + m[1], description: 'Faz algo com ' + (m[1] % 10) + ' peças.' } } }); }
      if (/\/Profile\/\d+\/\?/.test(p + '?') && !/Item\//.test(p)) { const pr0 = arm ? arsenal(profile(), full) : profile(), pr = sets ? withSets(pr0) : pr0; if (vf) for (let i = 0; i < 1200; i++) pr.profileInventory.data.items.push({ itemHash: 1, itemInstanceId: '77' + i, bucketHash: 138197802, quantity: 1, state: 0 }); if (ld) { const hm = (h, i) => ({ itemHash: h, itemInstanceId: i, bucketHash: 138197802, quantity: 1, state: 0 }); pr.profileInventory.data.items.push(hm(26254737, '801'), hm(64566999, '802'), hm(96550318, '803')); const st = v => ({ stats: Object.fromEntries([392767087, 1735777505, 1943323491, 2996146975, 144602215, 4244567218].map((h, k) => [h, { statHash: h, value: v[k] }])) }); pr.itemComponents.stats.data = { 801: st([10, 20, 5, 0, 30, 2]), 802: st([30, 2, 10, 20, 0, 5]), 803: st([5, 5, 5, 5, 5, 5]) }; pr.itemComponents.sockets.data[801] = { sockets: [] };
          pr.characterLoadouts.data[C[0]].loadouts = [{ colorHash: 1, iconHash: 2, nameHash: 3, items: [{ itemInstanceId: '0', plugItemHashes: [] }, { itemInstanceId: '691', plugItemHashes: [] }, { itemInstanceId: '694', plugItemHashes: [] }, { itemInstanceId: '0', plugItemHashes: [] }, { itemInstanceId: '801', plugItemHashes: [] }, { itemInstanceId: '0', plugItemHashes: [] }, { itemInstanceId: '999999', plugItemHashes: [] }] }]; } return j({ ErrorCode: 1, Response: pr }); }
      if (p.startsWith('/GroupV2/User/')) return j({ ErrorCode: 1, Response: { results: [{ group: { groupId: orlaClan ? '5280120' : '4886893', name: 'Clã Teste', clanInfo: { clanCallsign: 'TST' } }, member: { memberType: admin ? 3 : 2 } }] } });
      if (/\/GroupV2\/\d+\/Members/.test(p)) return j({ ErrorCode: 1, Response: { results: [{ memberType: admin ? 3 : 2, isOnline: true, destinyUserInfo: { membershipId: xsave ? '4611686018499999999' : '4611686018400000001', membershipType: xsave ? 1 : 3, bungieGlobalDisplayName: 'Teste', bungieGlobalDisplayNameCode: 1234 } }] } });
      return j({ ErrorCode: 1, Response: {} });
    }
    if (u.hostname === 'dni-api.dni-site.workers.dev') {
      if (u.pathname === '/err' && r.request().method() === 'POST') { seen.rep = (seen.rep || []).concat(String(r.request().postData() || '').slice(0, 200)); return j({ ok: true }); }
      if (u.pathname === '/defs') { if (pk) { const q = JSON.parse(r.request().postData() || '{}'), PC = { 1001: 'barrels', 1002: 'magazines', 1003: 'frames', 2003: 'frames', 1004: 'frames', 2004: 'frames', 2000: 'intrinsics' }; return j({ d: Object.fromEntries((q.h || []).map(h => [h, { n: 'Perk ' + h, d: '', ql: '', il: [], b: 0, it: 3, tl: '', su: '', ob: [], lh: 0, lr: null, ic: '/x.png', tt: 5, pc: PC[h] || '', pd: 'faz algo ' + h }])) }); } if (!ld && !lang2) return j({}); const q = JSON.parse(r.request().postData() || '{}'); return j({ d: Object.fromEntries((q.h || []).map(h => [h, { n: (lang2 ? (q.lc === 'pt' ? 'PT ' : 'EN ') : 'Item ') + h, d: '', ql: '', il: [], b: 0, it: 3, tl: 'Arma', su: '', ob: [], lh: 0, lr: null, ic: '/x.png', tt: h === WPN.X ? 6 : 5, pc: '' }])) }); }
      if (u.pathname === '/pat') return j({ v: 'x', l: [[9001, 'Arma Forjável', 'Fuzil de Pulso', 'Fonte: Incursão', '', 9101, 0, 5, 1], [9002, 'Outra Forjável', 'Arco', '', '', 9102, 0, 5, 2]] });
      if (u.pathname === '/twins') return j({ g: [[WPN.A, WPN.T]], f: { '13:5000': [WPN.A, WPN.F] } });
      if (u.pathname === '/videos') return j({ list: [] }); if (u.pathname === '/guias') return j({ m: {} }); if (u.pathname === '/whoami') return j({ owner, uid: owner ? 'u1' : undefined });
      return j({});
    }
    if (u.hostname === 'orla-bot.dni-site.workers.dev') {
      if (orla !== 200) return j({ error: orla === 403 ? 'clan' : 'auth' }, orla);
      if (u.pathname === '/me') return j({ bungieName: 'Teste#1234', linked: true, discord: { id: '1', name: 'teste' } });
      if (u.pathname === '/grades') return j({ guild: '1', grades: GRADES });
      return j({});
    }
    if (/\.(png|jpe?g|webp|gif|svg)$/i.test(u.pathname) || u.hostname.endsWith('bungie.net')) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG });
    if (u.hostname.includes('fonts.g')) return r.fulfill({ status: 200, contentType: 'text/css', body: '' });
    if (u.hostname === 'raw.githubusercontent.com') return r.fulfill({ status: 200, contentType: 'text/plain', body: arm ? VOLT : 'title:x\n' });
    return r.fulfill({ status: 200, body: '' });
  });
  const A = { access_token: 'a', access_expires: expired ? now - 1000 : now + 36e5, refresh_token: 'r', refresh_expires: now + 90 * 864e5, membership_id: '99' };
  await page.addInitScript(([a, ls, vc]) => { try { if (a) localStorage.setItem('dc-auth', JSON.stringify(a)); localStorage.setItem('dc-authv', '2'); if (!sessionStorage.getItem('__ls')) { for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, JSON.stringify(v)); sessionStorage.setItem('__ls', '1'); } /* só na primeira carga: recarregar (trocar idioma) mantém o que o site gravou */ if (vc) sessionStorage.setItem('dc-vc', vc); } catch {} }, [auth ? A : null, ls, vc]);
  const fail = [];
  await page.goto(ORIGIN + path); await page.waitForTimeout(2500);
  const blank = async where => {
    for (let t = 0; t < 24; t++) { if (await page.evaluate(() => { const w = document.querySelector('.wrap'); return (document.getElementById('list')?.textContent || '').trim().length >= 5 && !(w && getComputedStyle(w).visibility === 'hidden'); })) break; await page.waitForTimeout(500); }
    const st = await page.evaluate(() => { const l = document.getElementById('list'), w = document.querySelector('.wrap'); return { n: (l?.textContent || '').trim().length && l.getBoundingClientRect().height > 20 ? (l?.textContent || '').trim().length : 0, hidden: w ? getComputedStyle(w).visibility === 'hidden' : false, html: (l?.innerHTML || '').slice(0, 200) + ' n=' + (l?.textContent || '').trim().length + ' hid=' + (w ? getComputedStyle(w).visibility : '') }; });
    if (st.n < 5 || st.hidden) fail.push(`${where}: tela em branco${process.env.DBG ? ' · ' + st.html : ''}`);
  };
  await blank(path);
  if (clicks && auth && (path === '/' || path === '/beta')) {
    const groups = await page.$$eval('#tabs .tab', t => t.map(x => x.dataset.group));
    for (const g of groups) {
      await page.evaluate(g => document.querySelector(`#tabs .tab[data-group="${g}"]`)?.click(), g); await page.waitForTimeout(600); await blank('aba ' + g);
      const subs = await page.$$eval('#subtabs .sub', t => t.map(x => x.dataset.sub));
      for (const s of subs) { await page.evaluate(s => document.querySelector(`#subtabs .sub[data-sub="${s}"]`)?.click(), s); await page.waitForTimeout(500); await blank(`aba ${g} › ${s}`); }
    }
  }
  if (expectSub) { const [g, sub] = expectSub; await page.evaluate(g => document.querySelector(`#tabs .tab[data-group="${g}"]`)?.click(), g); for (let t = 0; t < 10; t++) { if (await page.$(`#subtabs .sub[data-sub="${sub}"]`)) break; await page.waitForTimeout(500); } if (!(await page.$(`#subtabs .sub[data-sub="${sub}"]`))) fail.push(`subaba ${sub} não apareceu`); }
  if (noSub) { const [g, sub] = noSub; await page.evaluate(g => document.querySelector(`#tabs .tab[data-group="${g}"]`)?.click(), g); await page.waitForTimeout(1500); if (await page.$(`#subtabs .sub[data-sub="${sub}"]`)) fail.push(`subaba ${sub} apareceu e não devia`); }
  if (expectBar && !(await page.$('#vcbar'))) fail.push('barra "ver como" não apareceu');
  if (!owner && await page.$('#vcbar')) fail.push('barra "ver como" apareceu para quem não é dono');
  if (process.env.SHOTS) { await page.waitForTimeout(3000); await page.screenshot({ path: `${process.env.SHOTDIR}/${process.env.SHOTS}.png`, fullPage: true }); }
  if (arm && !steps) {
    await page.evaluate(() => document.querySelector('[data-rap]')?.click());
    for (let t = 0; t < 30; t++) { if (await page.$('.gm-sum') && await page.$('.vl-tiles .rl-t')) break; await page.waitForTimeout(500); }
    if (!(await page.$('.gm-sum'))) fail.push('gerenciamento: avaliação ligada não mostrou o resumo');
    const st = await page.evaluate(() => ({ url: location.pathname, up: [...document.querySelectorAll('.iv-up')].map(e => e.textContent), tiers: [...document.querySelectorAll('.vl-tiles .rl-t')].map(e => e.textContent).sort().join('') }));
    if (st.url !== '/gerenciamento') fail.push('avaliar: devia ir para /gerenciamento, foi ' + st.url);
    if (!st.up.includes('→B')) fail.push('avaliar: arma A (sem as principais ativas) devia ter selo →B · ' + JSON.stringify(st));
    if (!/S/.test(st.tiers)) fail.push('avaliar: gêmea por nome devia ter nota S · ' + JSON.stringify(st));
    await page.evaluate(() => document.querySelector('.gm-mode [data-gm="up"]')?.click()); await page.waitForTimeout(400);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.gm-r')].map(r => r.querySelector('.gm-tt')?.textContent));
    if (rows.length !== 1 || rows[0] !== 'C→B') fail.push('só com upgrade: esperava 1 linha C→B · ' + JSON.stringify(rows));
    await page.evaluate(() => document.querySelector('[data-gmall]')?.click()); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-gmgo]')?.click()); await page.waitForTimeout(300);
    if (!(await page.$('.gm-conf [data-apgo]'))) fail.push('melhorar selecionadas: faltou a confirmação com as trocas');
    await page.evaluate(() => document.querySelector('[data-apgo]')?.click());
    for (let t = 0; t < 40; t++) { if (await page.$('[data-apbx]') && !(await page.$('[data-apbstop]'))) break; await page.waitForTimeout(500); }
    const dn = await page.evaluate(() => document.querySelector('.gm-conf')?.textContent || ''); if (!/1 arma melhorada|1 improved/.test(dn)) fail.push('melhorar selecionadas não terminou · ' + dn.slice(0, 80));
    await page.evaluate(() => document.querySelector('[data-apbx]')?.click()); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('.gm-mode [data-gm="all"]')?.click()); await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-lkb]')?.click()); await page.waitForTimeout(300);
    if (!(await page.$('[data-lkbgo]'))) fail.push('travar S e A: faltou a confirmação');
    await page.evaluate(() => document.querySelector('[data-lkbgo]')?.click());
    for (let t = 0; t < 30; t++) { if (await page.$('[data-lkbx]')) break; await page.waitForTimeout(300); }
    const lk = await page.evaluate(() => document.querySelector('.lkb')?.textContent || ''); if (!/\d (travadas|locked)/.test(lk)) fail.push('travar S e A: ' + lk.slice(0, 80));
    await page.evaluate(() => document.querySelector('[data-lkbx]')?.click());
    await page.evaluate(() => document.querySelector('.gm-mode [data-gm="dup"]')?.click()); await page.waitForTimeout(300); await blank('repetidas');
    await page.evaluate(() => document.querySelector('[data-vw="v"]')?.click()); await page.waitForTimeout(300); await blank('onde: cofre');
    await page.evaluate(() => document.querySelector('[data-rap]')?.click()); await page.waitForTimeout(500); if (await page.$('.gm-sum')) fail.push('avaliar: botão não desligou');
    await blank('avaliar desligado');
  }
  if (steps) { await page.evaluate(() => { window.__noReload = 1; }); try { await steps(page, fail); } catch (e) { fail.push('passo do teste quebrou: ' + String(e.message || e).split('\n')[0]); } }
  if (expectText) { let ok = false; for (let t = 0; t < 20 && !ok; t++) { ok = (await page.evaluate(() => document.getElementById('list')?.innerText || '')).includes(expectText); if (!ok) await page.waitForTimeout(500); } if (!ok) fail.push(`faltou o texto "${expectText}" na tela`); }
  if (seen.rep?.length) fail.push('o site relatou erro ao montar a tela: ' + seen.rep[0]);
  if (expired && (seen.refresh < 1 || seen.refresh > (steps ? 2 : 1))) fail.push(`login vencido: renovou ${seen.refresh} vezes (devia ser 1)`);
  await ctx.close();
  const all = [...fail, ...errs];
  return { ok: all.length === 0, msg: `${all.length ? '✗' : '✓'} ${name}${all.length ? '\n    ' + [...new Set(all)].slice(0, 8).join('\n    ') : ''}` };
}
/* testes em paralelo (P=4 por padrão; P=1 = um por vez), um navegador só para todos; o resultado sai na ordem em que os testes aparecem */
let BR = null; const browser = () => (BR ??= chromium.launch());
const PAR = Math.max(1, Number(process.env.P) || 4); let busy = 0; const waitq = [];
const slot = () => busy < PAR ? (busy++, Promise.resolve()) : new Promise(r => waitq.push(r));
const free = () => { const n = waitq.shift(); if (n) n(); else busy--; };
function run(name, o) {
  if (process.env.F && !name.includes(process.env.F)) return Promise.resolve({ ok: true, msg: '' }); // F=trecho: roda só os testes com esse nome
  return slot().then(() => runOne(name, o).catch(e => ({ ok: false, msg: `✗ ${name}\n    o teste quebrou: ${String(e.message || e).split('\n')[0]}` }))).finally(free);
}

const R = [];
if (process.env.ONLY) { R.push(run(process.env.ONLY, { path: process.env.OPATH || '/beta', arm: !process.env.SHOTS, clicks: false, ls: { 'dc-tab': process.env.SHOTS || 'inv', ...(process.env.SHOTLS ? JSON.parse(process.env.SHOTLS) : {}) } })); const r0 = await R[0]; console.log(r0.msg); console.log(r0.ok ? 'ok' : 'falhou'); process.exit(r0.ok ? 0 : 1); }
R.push(run('sem login: página inicial', { auth: false }));
R.push(run('membro comum: todas as abas', {}));
R.push(run('admin do clã: todas as abas', { admin: true }));
R.push(run('celular: todas as abas', { mobile: true }));
R.push(run('login vencido: renova uma vez só', { expired: true, clicks: false, ls: { 'dc-member': { type: 3, id: '4611686018400000001', name: 'Teste#1234' } } }));
R.push(run('admin do clã por outra plataforma (cross-save)', { admin: true, xsave: true, clicks: false, expectSub: ['clan', 'gcla'] }));
R.push(run('aba de admin guardada, sem ser admin', { ls: { 'dc-tab': 'gcla' }, clicks: false }));
R.push(run('aba que não existe mais', { ls: { 'dc-tab': 'xyz' }, clicks: false }));
R.push(run('/grade: membro do clã', { path: '/grade', clicks: false }));
R.push(run('/grade: inglês', { path: '/grade', ls: { 'dc-lang': 'en' }, clicks: false }));
R.push(run('/beta ver como: membro comum (admin real)', { path: '/beta', owner: true, admin: true, vc: 'm', ls: { 'dc-ownchk': { o: true, t: Date.now() } }, noSub: ['clan', 'gcla'], expectBar: true }));
R.push(run('/beta ver como: sem clã', { path: '/beta', owner: true, vc: 'n', ls: { 'dc-ownchk': { o: true, t: Date.now() } }, expectBar: true }));
R.push(run('/beta ver como: agenda recusada', { path: '/beta', owner: true, vc: 'a', ls: { 'dc-ownchk': { o: true, t: Date.now() }, 'dc-tab': 'gcl' }, clicks: false, expectBar: true }));
R.push(run('gerenciamento: avaliação, só com upgrade, melhorar em massa, trancar, repetidas', { path: '/', arm: true, clicks: false, ls: { 'dc-tab': 'inv' } }));
R.push(run('/grade: bot recusa a sessão (401) mostra aviso', { path: '/grade', auth: true, orla: 401, clicks: false, ls: { 'dc-lang': 'pt' }, expectText: 'Entrar de novo' }));
R.push(run('/grade: fora do clã (403) mostra aviso', { path: '/grade', auth: true, orla: 403, clicks: false, ls: { 'dc-lang': 'pt' }, expectText: 'Orla Emaranhada' }));
R.push(run('/grade: bot fora do ar (503) mostra aviso', { path: '/grade', auth: true, orla: 503, clicks: false, ls: { 'dc-lang': 'pt' }, expectText: 'Tentar de novo' }));
R.push(run('/grade ver como: fora do clã', { path: '/grade', owner: true, vc: 'gc', clicks: false, ls: { 'dc-lang': 'pt', 'dc-ownchk': { o: true, t: Date.now() } }, expectText: 'Orla Emaranhada', expectBar: true }));

// ---------- navegação por endereço (abas com endereço próprio, Voltar/Avançar, /grade sem recarregar, permissões) ----------
const url = p => p.evaluate(() => location.pathname + location.search), act = p => p.evaluate(() => document.querySelector('#subtabs .sub.on, #subtabs .sub[aria-selected="true"], #subtabs .sub[aria-current]')?.dataset.sub || document.querySelector('#subtabs .on')?.dataset.sub || '');
const same = async (p, fail, w) => { if (!(await p.evaluate(() => window.__noReload === 1))) fail.push(`${w}: a página recarregou (devia trocar sem recarregar)`); };
const clickSub = async (p, g, sub) => { if (!(await p.$(`#subtabs .sub[data-sub="${sub}"]`))) { await p.evaluate(g => document.querySelector(`#tabs .tab[data-group="${g}"]`)?.click(), g); await p.waitForTimeout(400); } await p.evaluate(sub => document.querySelector(`#subtabs .sub[data-sub="${sub}"]`)?.click(), sub); };
const kidClick = (p, k) => p.evaluate(k => document.querySelector(`[data-kid="${k}"]`)?.click(), k);
R.push(run('endereço: /cofre (antigo) abre o Gerenciamento', { path: '/cofre', clicks: false, steps: async (p, fail) => { await p.waitForTimeout(1500); if (!(await p.$('.vl-wrap, .iv-wrap'))) fail.push('/cofre não abriu o cofre'); if (await url(p) !== '/gerenciamento') fail.push('endereço mudou: ' + await url(p)); } }));
R.push(run('endereço: "/" retoma a última aba e mostra o endereço dela', { path: '/', clicks: false, ls: { 'dc-tab': 'vend' }, steps: async (p, fail) => { await p.waitForTimeout(800); if (await url(p) !== '/vendedores') fail.push('esperava /vendedores, veio ' + await url(p)); } }));
R.push(run('endereço: trocar de aba muda o endereço e Voltar/Avançar funcionam', { path: '/hoje', clicks: false, steps: async (p, fail) => {
  await clickSub(p, 'drops', 'vend'); await p.waitForTimeout(600); if (await url(p) !== '/vendedores') fail.push('clique em Vendedores: endereço ' + await url(p));
  await clickSub(p, 'gd', 'gst'); await p.waitForTimeout(600); if (await url(p) !== '/estatisticas') fail.push('clique em Estatísticas: endereço ' + await url(p));
  await p.goBack(); await p.waitForTimeout(800); if (await url(p) !== '/vendedores') fail.push('Voltar: esperava /vendedores, veio ' + await url(p));
  if (!(await p.evaluate(() => (document.getElementById('list')?.textContent || '').trim().length > 5))) fail.push('Voltar: tela vazia');
  await p.goBack(); await p.waitForTimeout(800); if (await url(p) !== '/hoje') fail.push('Voltar 2x: esperava /hoje, veio ' + await url(p));
  await p.goForward(); await p.waitForTimeout(800); if (await url(p) !== '/vendedores') fail.push('Avançar: esperava /vendedores, veio ' + await url(p));
  await same(p, fail, 'Voltar/Avançar'); } }));
R.push(run('endereço: Hoje → Grade → Arsenal → Voltar (sem recarregar)', { path: '/hoje', clicks: false, ls: { 'dc-lang': 'pt' }, steps: async (p, fail) => {
  await p.evaluate(() => { const b = document.getElementById('gradebtn'); if (b) { b.hidden = false; b.click(); } }); await p.waitForTimeout(1500);
  if (await url(p) !== '/grade') fail.push('botão Grade: endereço ' + await url(p));
  if (!(await p.evaluate(() => document.documentElement.classList.contains('grade')))) fail.push('Grade: faltou o visual da página da grade');
  if (!(await p.evaluate(() => /Grades do clã|Clan rosters/.test(document.title)))) fail.push('Grade: título da aba não mudou');
  if (!(await p.evaluate(() => (document.getElementById('list')?.innerText || '').includes('Agenda')))) fail.push('Grade: agenda não apareceu');
  await clickSub(p, 'drops', 'vend'); await p.waitForTimeout(800);
  if (await url(p) !== '/vendedores') fail.push('saindo da Grade: endereço ' + await url(p));
  if (await p.evaluate(() => document.documentElement.classList.contains('grade'))) fail.push('saindo da Grade: visual da grade ficou');
  if (await p.evaluate(() => /Grades do clã/.test(document.title))) fail.push('saindo da Grade: título ficou "Grades do clã"');
  await p.goBack(); await p.waitForTimeout(1200); if (await url(p) !== '/grade') fail.push('Voltar para a Grade: endereço ' + await url(p));
  if (!(await p.evaluate(() => (document.getElementById('list')?.innerText || '').includes('Agenda')))) fail.push('Voltar para a Grade: agenda sumiu');
  await same(p, fail, 'Grade ida e volta'); } }));
R.push(run('endereço: /grade → clicar em aba vai sem recarregar', { path: '/grade', clicks: false, steps: async (p, fail) => {
  await clickSub(p, 'gd', 'gd'); await p.waitForTimeout(1000); if (await url(p) !== '/builds') fail.push('da grade para Builds: ' + await url(p)); await same(p, fail, 'grade → builds'); } }));
R.push(run('grade: Editar na agenda de Membros abre a edição na /grade', { path: '/membros', orlaClan: true, clicks: false, ls: { 'dc-lang': 'pt' }, steps: async (p, fail) => {
  await p.waitForSelector('[data-obedit]', { timeout: 8000 }).catch(() => fail.push('botão Editar não apareceu em Membros'));
  if (fail.length) return; await p.click('[data-obedit]'); await p.waitForTimeout(900);
  if (await url(p) !== '/grade') fail.push('Editar não levou para /grade: ' + await url(p));
  const tx = await p.evaluate(() => document.getElementById('obform')?.textContent || ''); if (!/Editar grade|Edit roster/.test(tx) || !/Fim de Crota/.test(await p.evaluate(() => [...document.querySelectorAll('#obform input')].map(i => i.value).join(' ')))) fail.push('formulário de edição não veio preenchido');
} }));
R.push(run('celular: atalhos no Hoje, Como usar, deslizar entre subabas', { path: '/hoje', mobile: true, clicks: false, ls: { 'dc-lang': 'pt' }, steps: async (p, fail) => {
  await p.waitForTimeout(1500); if (await p.$('.pins')) fail.push('atalhos vazios não deviam aparecer no Hoje');
  await p.evaluate(() => document.getElementById('menubtn')?.click()); await p.waitForTimeout(400); await p.click('[data-navpins]').catch(() => fail.push('menu sem Fixar atalhos'));
  await p.waitForSelector('[data-pintog="vend"]', { timeout: 5000 }).catch(() => fail.push('edição de atalhos não abriu')); if (fail.length) return;
  await p.click('[data-pintog="vend"]'); await p.waitForTimeout(200); await p.click('[data-pinedit]'); await p.waitForTimeout(300);
  if (!(await p.$('[data-pingo="vend"]'))) fail.push('atalho Vendedores não ficou fixo');
  else { await p.click('[data-pingo="vend"]'); await p.waitForTimeout(800); if (await url(p) !== '/vendedores') fail.push('atalho não abriu Vendedores: ' + await url(p)); }
  await p.evaluate(() => document.getElementById('menubtn')?.click()); await p.waitForTimeout(400);
  if (!(await p.$('[data-navhelp]'))) fail.push('menu sem Como usar'); else { await p.click('[data-navhelp]'); await p.waitForTimeout(300); const h = await p.evaluate(() => document.getElementById('helpdlg')?.open && document.getElementById('helpdlg').textContent); if (!h || !/Arsenal/.test(h)) fail.push('Como usar não abriu na aba certa'); await p.keyboard.press('Escape'); }
  await p.goto('http://dpi.test/hoje'); await p.waitForTimeout(1500);
  const sw = async (x0, x1) => p.evaluate(([a, b]) => { const el = document.querySelector('#list .panel') || document.getElementById('list'), mk = x => new Touch({ identifier: 1, target: el, clientX: x, clientY: 400 }); el.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(a)], changedTouches: [mk(a)], bubbles: true })); el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [mk(b)], bubbles: true })); }, [x0, x1]);
  await sw(320, 60); await p.waitForTimeout(800); if (await url(p) !== '/desafios') fail.push('deslizar para a esquerda não foi para Desafios: ' + await url(p));
  await sw(60, 320); await p.waitForTimeout(800); if (await url(p) !== '/hoje') fail.push('deslizar para a direita não voltou: ' + await url(p));
} }));
R.push(run('Padrões: lista e filtros', { path: '/padroes', clicks: false, ls: { 'dc-lang': 'pt' }, steps: async (p, fail) => {
  await p.waitForSelector('.pat-r', { timeout: 10000 }).catch(() => fail.push('lista de padrões não apareceu')); if (fail.length) return;
  const n = await p.$$eval('.pat-r', l => l.length); if (n !== 2) fail.push('esperava 2 padrões, veio ' + n);
  await p.fill('[data-patq]', 'outra'); await p.waitForTimeout(600); const m = await p.$$eval('.pat-r', l => l.length); if (m !== 1) fail.push('busca não filtrou: ' + m);
} }));
R.push(run('rolagem: Voltar devolve a posição; aba nova sobe para a lista', { path: '/hoje', clicks: false, steps: async (p, fail) => {
  await p.evaluate(() => { document.body.style.minHeight = '5000px'; scrollTo(0, 1500); }); await p.waitForTimeout(300);
  await clickSub(p, 'obj', 'prog'); await p.waitForTimeout(900); const y1 = await p.evaluate(() => scrollY); if (y1 > 1200) fail.push('aba nova não subiu (' + y1 + ')');
  await p.goBack(); await p.waitForTimeout(1200); const y2 = await p.evaluate(() => scrollY); if (Math.abs(y2 - 1500) > 60) fail.push('Voltar não devolveu a rolagem (' + y2 + ')'); } }));
R.push(run('teclado: trocar de aba pelo teclado leva o foco ao conteúdo', { path: '/hoje', clicks: false, steps: async (p, fail) => {
  await p.focus('#tabs .tab[data-group="drops"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(900);
  if (!(await p.evaluate(() => document.activeElement?.id === 'list'))) fail.push('foco não foi para o conteúdo: ' + await p.evaluate(() => document.activeElement?.className || document.activeElement?.tagName)); } }));
R.push(run('tempo: abrir de novo mostra a última visita antes da Bungie responder', { path: '/hoje', expired: true, clicks: false, steps: async (p, fail) => {
  await p.waitForTimeout(process.env.LAT ? 6000 : 2500); await p.reload(); const t0 = Date.now();
  let ms = -1; for (let t = 0; t < 120; t++) { if (await p.evaluate(() => (document.getElementById('list')?.textContent || '').length > 300 && !!document.querySelector('#tabs .tab'))) { ms = Date.now() - t0; break; } await p.waitForTimeout(50); }
  let live = -1; for (let t = 0; t < 160; t++) { if (await p.evaluate(() => /Atualizado às|Updated at/.test(document.body.innerText) && !/cópia|copy|salv/i.test(document.getElementById('updated')?.textContent || ''))) { live = Date.now() - t0; break; } await p.waitForTimeout(50); }
  console.log('    ⏱ dados novos da Bungie em', live, 'ms');
  console.log('    ⏱ conteúdo na tela em', ms, 'ms' + (process.env.LAT ? ' (com atrasos reais simulados: config 0,6 s, login 0,85 s, Bungie 2 s)' : ''));
  if (ms < 0 || (process.env.LAT && ms > 1500)) fail.push('conteúdo demorou: ' + ms + ' ms'); } }));
// ---------- tabela de telas (SCREENS no app.js): toda tela tem endereço na Vercel e abre (ou é recusada) conforme "who" ----------
const SCREENS = new Function('return ' + readFileSync(new URL('../app.js', import.meta.url), 'utf8').match(/const SCREENS = (\[[\s\S]*?\n\]);/)[1])();
{ const miss = SCREENS.filter(x => !REWRITE['/' + x.r]); const ok = !miss.length; console.log((ok ? '✓' : '✗') + ' tabela de telas: todo endereço tem rewrite no vercel.json' + (ok ? '' : '\n    faltam: ' + miss.map(x => '/' + x.r).join(', '))); R.push(ok); }
for (const x of SCREENS) {
  const who = x.who || 'all', want = who === 'all' ? '/' + x.r : who === 'admin' || x.g === 'clan' ? '/membros' : '/hoje'; // tela escondida cai na primeira da aba (Clã → Membros) ou em Hoje
  R.push(run(`tela ${x.id} (/${x.r}) como membro comum`, { path: '/' + x.r, clicks: false, steps: async (p, fail) => {
    await p.waitForTimeout(x.id === 'gclo' ? 2000 : 1200); const u = await url(p); if (u !== want) fail.push(`esperava ${want} (who=${who}), veio ${u}`);
    if (who === 'all' && x.id !== 'gclo' && x.g && !(await p.evaluate(g => !!document.querySelector(`#tabs .tab[data-group="${g}"][aria-current="true"]`), x.g))) fail.push('aba do grupo ' + x.g + ' não ficou ativa');
    const ovShown = await p.evaluate(() => !document.getElementById('overall')?.hidden); if (who === 'all' && x.id !== 'gclo' && ovShown !== !!x.ov) fail.push(`barra "x de y feitos": ${ovShown ? 'apareceu' : 'sumiu'} (tabela diz ov=${!!x.ov})`); } }));
}
for (const x of SCREENS.filter(x => x.who === 'admin')) R.push(run(`tela ${x.id} (/${x.r}) como admin`, { path: '/' + x.r, admin: true, clicks: false, steps: async (p, fail) => { await p.waitForTimeout(1500); if (await url(p) !== '/' + x.r) fail.push('admin não abriu: ' + await url(p)); } }));
for (const x of SCREENS.filter(x => x.who === 'beta')) R.push(run(`tela ${x.id} (/beta/${x.r}) no /beta`, { path: '/beta/' + x.r, owner: true, clicks: false, ls: { 'dc-ownchk': { o: true, t: Date.now() } }, steps: async (p, fail) => { await p.waitForTimeout(1500); if (await url(p) !== '/beta/' + x.r) fail.push('/beta não abriu: ' + await url(p)); } }));
R.push(run('permissão: /administracao sem ser admin cai em Membros', { path: '/administracao', clicks: false, steps: async (p, fail) => {
  await p.waitForTimeout(1500); if (await url(p) !== '/membros') fail.push('esperava /membros, veio ' + await url(p)); if (await p.$('#subtabs .sub[data-sub="gcla"]')) fail.push('aba Administração apareceu para não-admin'); } }));
R.push(run('permissão: /administracao como admin abre', { path: '/administracao', admin: true, clicks: false, steps: async (p, fail) => {
  await p.waitForTimeout(1500); if (await url(p) !== '/administracao') fail.push('admin: esperava /administracao, veio ' + await url(p)); } }));
R.push(run('endereço: sem login em /gerenciamento mostra a entrada e guarda a volta', { path: '/gerenciamento', auth: false, clicks: false, steps: async (p, fail) => {
  await p.waitForTimeout(800); if (await url(p) !== '/gerenciamento') fail.push('sem login: endereço mudou para ' + await url(p));
  await p.route('https://www.bungie.net/**/OAuth/**', r => r.abort());
  await p.evaluate(() => { setTimeout(() => document.getElementById('loginbtn')?.click(), 0); }); await p.waitForTimeout(1200);
  const st = await p.context().storageState(), ls2 = st.origins.find(o => o.origin === 'http://dpi.test')?.localStorage || [], r = (() => { try { return JSON.parse(ls2.find(x => x.name === 'dc-ret2')?.value || 'null')?.r; } catch { return null; } })(); if (r !== '/gerenciamento') fail.push('entrar: não guardou a volta para /gerenciamento (' + r + ')'); } }));
R.push(run('endereço: /beta/gerenciamento (dono) mantém o /beta', { path: '/beta/gerenciamento', owner: true, clicks: false, ls: { 'dc-ownchk': { o: true, t: Date.now() } }, steps: async (p, fail) => {
  await p.waitForTimeout(1200); if (await url(p) !== '/beta/gerenciamento') fail.push('beta: endereço ' + await url(p)); await clickSub(p, 'drops', 'vend'); await p.waitForTimeout(600); if (await url(p) !== '/beta/vendedores') fail.push('beta: aba nova foi para ' + await url(p)); } }));
R.push(run('endereço: link "Marcar grade" (/grade?a=) abre a Grade sem recarregar', { path: '/hoje', clicks: false, steps: async (p, fail) => {
  await p.evaluate(() => { const a = document.createElement('a'); a.href = '/grade?a=teste'; a.id = 'tlink'; document.body.append(a); a.click(); }); await p.waitForTimeout(1500);
  if (!(await url(p)).startsWith('/grade')) fail.push('link Marcar grade: ' + await url(p)); await same(p, fail, 'Marcar grade'); } }));
R.push(run('armaduras: meus conjuntos (espaços diferentes, outra classe, 1 peça)', { path: '/beta/armaduras', owner: true, sets: true, clicks: false, ls: { 'dc-lang': 'pt', 'dc-ownchk': { o: true, t: Date.now() } }, steps: async (p, fail) => {
  await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('[data-arm="v:my"]')?.click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-arm="mc:2"]')?.click());
  let tx = ''; for (let t = 0; t < 40; t++) { tx = await p.evaluate(() => document.querySelector('.mcj-list')?.innerText || ''); if (/Promised/.test(tx) && /Seventh Seraph/.test(tx) && /Iron Battalion/.test(tx)) break; await p.waitForTimeout(300); }
  const rowOf = n => p.evaluate(n => [...document.querySelectorAll('.mcj-row')].find(r => r.querySelector('h3')?.textContent === n)?.innerText || '', n);
  const pr = await rowOf('Promised'); if (!/Bônus de 4 ✓/.test(pr) || !/Equipada/.test(pr)) fail.push('Promised (4 espaços, 1 equipada) devia ter o bônus de 4 · ' + pr.replace(/\s+/g, ' ').slice(0, 160));
  const se = await rowOf('Seventh Seraph'); if (!/Bônus de 2 ✓/.test(se) || !/falta 1 para o de 4/.test(se) || !/só no Titã/.test(se)) fail.push('Seventh Seraph (3 espaços + peitoral do Titã) errado · ' + se.replace(/\s+/g, ' ').slice(0, 200));
  const ib = await rowOf('Iron Battalion'); if (!/falta 1 para o de 2/.test(ib)) fail.push('Iron Battalion (1 peça, nota S) devia aparecer com "falta 1 para o de 2"');
  if (await rowOf('AION Renewal')) fail.push('AION Renewal (1 peça, nota E) devia ficar escondido'); if (!/1 conjunto com só 1 peça/.test(tx)) fail.push('faltou o "+ 1 conjunto com só 1 peça"');
  const sum = await p.evaluate(() => [...document.querySelectorAll('.mcj-kp>b')].map(b => b.textContent).join(',')); if (sum !== '1,1,3') fail.push('resumo devia ser 1,1,3 · veio ' + sum);
  await p.evaluate(() => document.querySelector('[data-arm="mc:0"]')?.click()); await p.waitForTimeout(300); const ti = await p.evaluate(() => document.querySelector('.mcj-list')?.innerText || ''); if (!/Seventh Seraph/.test(ti) || /Promised/.test(ti)) fail.push('Titã devia ter só o Seventh Seraph');
  if (process.env.SHOTS) { await p.evaluate(() => document.querySelector('[data-arm="mc:2"]')?.click()); await p.waitForTimeout(400); await p.screenshot({ path: process.env.SHOTDIR + '/mcj.png', fullPage: true }); }
  await p.evaluate(() => document.querySelector('[data-arm="mc:2"]')?.click()); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-armmont]')?.click()); await p.waitForTimeout(800);
  if (!(await p.evaluate(() => document.getElementById('lbdlg')?.open))) fail.push('Montar não abriu o otimizador');
  await p.keyboard.press('Escape'); await p.goto('http://dpi.test/beta/personagens'); for (let t = 0; t < 30; t++) { if (await p.$('[data-iv="884"] .iv-set')) break; await p.waitForTimeout(300); }
  const seal = await p.evaluate(() => document.querySelector('[data-iv="884"] .iv-set')?.textContent || ''); if (seal !== 'SEVENTH') fail.push('selo do conjunto no inventário: ' + (seal || 'não apareceu'));
  await p.fill('#ivq', 'conjunto:seraph'); await p.waitForTimeout(900);
  const dim = await p.evaluate(() => ['884', '880', '887'].map(i => document.querySelector(`[data-iv="${i}"]`)?.classList.contains('dim'))); if (JSON.stringify(dim) !== '[false,true,false]') fail.push('busca conjunto:seraph · apagadas ' + JSON.stringify(dim));
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTDIR + '/mcj-inv.png', fullPage: true });
} }));
R.push(run('inventário: abrir espaço sozinho, lote na busca e atalhos', { path: '/', arm: true, full: true, clicks: false, ls: { 'dc-tab': 'inv', 'dc-lang': 'pt' }, steps: async (p, fail) => {
  for (let t = 0; t < 30; t++) { if (await p.$('[data-iv="694"]')) break; await p.waitForTimeout(400); }
  await p.evaluate(() => document.querySelector('[data-iv="694"]')?.click()); await p.waitForTimeout(400);
  const to = await p.evaluate(() => [...document.querySelectorAll('#ivdlg .ivc-ch')].find(r => /Tit/.test(r.querySelector('b')?.textContent || ''))?.querySelector('[data-ivdo]:not([data-iveq="1"])')?.dataset.ivdo);
  if (process.env.SHOT3) await (await p.$('#ivdlg .ivd-side')).screenshot({ path: process.env.SHOT3 });
  if (!to) { fail.push('sem botão de mover para o Titã'); return; }
  await p.evaluate(t => document.querySelector(`#ivdlg [data-ivdo="${t}"]:not([data-iveq="1"])`)?.click(), to);
  let msg = ''; for (let t = 0; t < 30; t++) { msg = await p.evaluate(() => document.querySelector('#ivdlg .iv-msg')?.textContent || ''); if (/Para caber|Sem espaço|recusou/.test(msg)) break; await p.waitForTimeout(300); }
  if (!/Para caber: .*cofre/.test(msg)) fail.push('mover com o personagem cheio devia abrir espaço · ' + msg.slice(0, 120));
  if (!(await p.$('#ivdlg [data-ivundo]'))) fail.push('faltou o Desfazer');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.keyboard.press('?'); await p.waitForTimeout(300);
  if (!(await p.evaluate(() => document.getElementById('kbdlg')?.open && /Atalhos/.test(document.getElementById('kbdlg').textContent)))) fail.push('? não abriu os atalhos');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('[data-ivf="dup"]')?.click()); await p.waitForTimeout(400);
  const bar = await p.evaluate(() => document.querySelector('.ivb')?.textContent || '');
  if (!/Com os 10 da busca/.test(bar)) { fail.push('barra de lote: ' + bar.slice(0, 80)); return; }
  await p.evaluate(() => document.querySelector('[data-ivbk="mv"]')?.click()); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('[data-ivbk="mv:v"]')?.click()); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('[data-ivgo="mv:v"]')?.click());
  let end = ''; for (let t = 0; t < 40; t++) { end = await p.evaluate(() => document.querySelector('.ivj-end')?.textContent || ''); if (end) break; await p.waitForTimeout(300); }
  if (!/Pronto: 10 de 10/.test(end)) fail.push('lote para o cofre: ' + (end || await p.evaluate(() => document.querySelector('.ivj')?.textContent.slice(0, 200) || 'sem painel')));
} }));
R.push(run('itens novos: lista, etiqueta, triagem e comparar', { path: '/itens-novos', arm: true, clicks: false, ls: { 'dc-lang': 'pt', 'dc-newbase': '0' }, steps: async (p, fail) => {
  for (let t = 0; t < 30; t++) { if (await p.$('.nv-r')) break; await p.waitForTimeout(400); }
  const n = (await p.$$('.nv-r')).length; if (n !== 4) { fail.push('itens novos: esperava 4 linhas, veio ' + n); return; }
  await p.evaluate(() => document.querySelector('[data-nvt="691:junk"]')?.click()); await p.waitForTimeout(400);
  if ((await p.$$('.nv-r')).length !== 3) fail.push('etiquetar devia tirar o item da lista');
  await p.evaluate(() => document.querySelector('.nv-r [data-iv]')?.click()); await p.waitForTimeout(600);
  const tri = await p.evaluate(() => document.querySelector('#ivdlg .ivd-tri')?.textContent || ''); if (!/Em loadouts do jogo/.test(tri)) fail.push('triagem não apareceu · ' + tri.slice(0, 80));
  const cmp = await p.$('#ivdlg [data-ivmv]'); if (cmp) { await cmp.click(); for (let t = 0; t < 20; t++) { if (await p.$('#ivdlg .mcmp')) break; await p.waitForTimeout(300); } if (!(await p.$('#ivdlg .mcmp'))) fail.push('comparar lado a lado não abriu'); }
  if (!(await p.evaluate(() => document.querySelector('#ivdlg .ivd-fuel') || document.querySelector('#ivdlg .mcmp')))) fail.push('faltou combustível de infusão');
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('[data-nvm="s"]')?.click()); await p.waitForTimeout(300);
  if (!(await p.$('[data-nvm="s"][aria-pressed="true"]'))) fail.push('troca para Sessão de jogo não funcionou');
} }));
R.push(run('cofre: grupos, repetidas juntas, tabela e vendedores', { path: '/cofre', arm: true, full: true, clicks: false, ls: { 'dc-lang': 'pt' }, steps: async (p, fail) => {
  for (let t = 0; t < 30; t++) { if (await p.$('[data-vlg]')) break; await p.waitForTimeout(400); }
  await p.evaluate(() => document.querySelector('[data-vlg]')?.click()); await p.waitForTimeout(300);
  if (!(await p.$('.vl-g.shut'))) fail.push('grupo não recolheu');
  await p.evaluate(() => document.querySelector('[data-vlvt="t"]')?.click()); await p.waitForTimeout(400);
  const rows = (await p.$$('.vt tbody tr')).length; if (!rows) fail.push('tabela sem linhas');
  await p.evaluate(() => document.querySelector('[data-vlpickall]')?.click()); await p.waitForTimeout(300);
  if (!(await p.$('.vt-bulk'))) fail.push('marcar todos não mostrou as ações');
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 2) fail.push('tabela estourou a largura da página: ' + ov + 'px');
} }));
R.push(run('grade: sugestão de loadout no cartão em que estou inscrito', { path: '/grade', arm: true, clicks: false, ls: { 'dc-lang': 'pt' }, steps: async (p, fail) => {
  for (let t = 0; t < 30; t++) { if (await p.$('.ls [data-lseq]')) break; await p.waitForTimeout(400); }
  const st = await p.evaluate(() => ({ n: document.querySelectorAll('.ls').length, txt: document.querySelector('.ls')?.innerText || '', eq: !!document.querySelector('.ls [data-lseq]:not([disabled])') }));
  if (st.n !== 1) fail.push('esperava 1 sugestão (só na grade em que estou), veio ' + st.n);
  if (!/Sugestão de loadout/.test(st.txt) || !/Nada muda na sua conta/.test(st.txt)) fail.push('texto da sugestão: ' + st.txt.slice(0, 120));
  if (!st.eq) fail.push('botão Equipar sugestão desligado');
  if (process.env.SHOT2) { await p.evaluate(() => document.querySelector('.ls')?.scrollIntoView()); await (await p.$('.ls')).screenshot({ path: process.env.SHOT2 }); }
  await p.evaluate(() => document.querySelector('.ls [data-lsalt]')?.click()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('.ls [data-lseq]')?.click()); await p.waitForTimeout(1500);
  if (!(await p.evaluate(() => document.getElementById('wrdlg')?.open))) fail.push('Equipar não abriu a confirmação'); } }));
R.push(run('loadouts do jogo: editar a build do espaço (beta)', { path: '/beta/loadouts', arm: true, ld: true, owner: true, clicks: false, ls: { 'dc-lang': 'pt' }, steps: async (p, fail) => {
  for (let t = 0; t < 30; t++) { if (await p.$('[data-lded]')) break; await p.waitForTimeout(400); }
  await p.evaluate(() => document.querySelector('[data-lded]')?.click()); await p.waitForTimeout(600);
  if (!(await p.evaluate(() => document.getElementById('ledlg')?.open))) { fail.push('Editar não abriu o editor da build' + (process.env.DBG ? ' · ' + await p.evaluate(() => location.pathname + ' | ' + (document.querySelector('.ld-wrap')?.innerHTML || document.getElementById('list')?.innerText || '').slice(0, 900)) : '')); return; }
  const n = (await p.$$('#ledlg .le-ln')).length; if (n < 2) fail.push('editor: esperava 2 armas, veio ' + n);
  if (!(await p.$('#ledlg [data-lesave][disabled]'))) fail.push('Gravar devia começar desligado (sem mudanças)');
  await p.evaluate(() => document.querySelector('#ledlg [data-lep]')?.click()); await p.waitForTimeout(400);
  const ops = await p.$$eval('#ledlg [data-leo]', l => l.map(x => x.dataset.leo)); if (ops.length < 2) { fail.push('trocar: esperava opções, veio ' + ops.length + (process.env.DBG ? ' · ' + await p.evaluate(() => document.getElementById('ledlg').innerText.slice(0, 600)) : '')); return; }
  await p.evaluate(id => document.querySelector(`#ledlg [data-leo="${id}"]`)?.click(), ops.find(x => x !== '691' && x !== '694')); await p.waitForTimeout(400);
  if (!(await p.$('#ledlg .le-ln.ch')) || await p.$('#ledlg [data-lesave][disabled]')) fail.push('troca não marcou a mudança / Gravar não ligou');
  await p.evaluate(() => [...document.querySelectorAll('#ledlg [data-lep]')].filter(b => !b.closest('.le-emp')).pop()?.click()); for (let t = 0; t < 10; t++) { if (await p.$('#ledlg .le-ar[data-leo]')) break; await p.waitForTimeout(300); }
  const ar = (await p.$$('#ledlg .le-ar[data-leo]')).length; if (ar !== 3) fail.push('armadura: esperava lista com 3 peças, veio ' + ar);
  if (!(await p.$('#ledlg .le-st b'))) fail.push('editor: faltaram os atributos da build');
  if (!(await p.$('#ledlg .le-emp.gone'))) fail.push('editor: peça sumida do loadout não apareceu como espaço vazio');
  const r = await p.evaluate(() => { const e = document.querySelector('#ledlg .le-ar[data-letip]').getBoundingClientRect(); return [e.left + 20, e.top + 10]; }); await p.mouse.move(r[0], r[1]); await p.waitForTimeout(500);
  if (!(await p.evaluate(() => { const t = document.getElementById('letip'); return t && !t.hidden; }))) fail.push('cartão de descrição não abriu ao parar o mouse');
  if (process.env.SHOT2) await (await p.$('#ledlg .le-box')).screenshot({ path: process.env.SHOT2 });
  await p.evaluate(() => document.querySelector('#ledlg [data-lex]')?.click()); } }));
R.push(run('trocar idioma: nenhum nome fica no idioma antigo', { path: '/beta', arm: true, ld: true, lang2: true, owner: true, clicks: false, ls: { 'dc-lang': 'en' }, steps: async (p, fail) => {
  const old = /\bEN \d{4,}/g, scan = async where => { await p.waitForTimeout(900); const t = await p.evaluate(() => document.getElementById('list')?.innerText || ''); const m = t.match(/\bEN \d{4,}/g); if (m) fail.push(`${where}: ${m.length} nome(s) em inglês depois de trocar para português (${[...new Set(m)].slice(0, 3).join(', ')})`); };
  const tour = async (pre, check) => { const groups = await p.$$eval('#tabs .tab', t => t.map(x => x.dataset.group)); for (const g of groups) { await p.evaluate(g => document.querySelector(`#tabs .tab[data-group="${g}"]`)?.click(), g); await p.waitForTimeout(500); const subs = await p.$$eval('#subtabs .sub', t => t.map(x => x.dataset.sub)); for (const s of subs) { await p.evaluate(s => document.querySelector(`#subtabs .sub[data-sub="${s}"]`)?.click(), s); if (check) await scan(`${pre} ${g} › ${s}`); else await p.waitForTimeout(700); } } };
  await p.waitForTimeout(1500); if (!/EN \d{4,}/.test(await p.evaluate(() => document.body.innerText))) { await tour('en', false); } await p.evaluate(() => document.getElementById('langbtn')?.click()); await p.waitForTimeout(2500); if (await p.evaluate(() => document.documentElement.lang || '') === 'en') fail.push('idioma não trocou'); await tour('pt', true); void old; } }));
R.push(run('tela da arma: escolher várias vantagens e aplicar de uma vez', { path: '/personagens', arm: true, pk: true, clicks: false, ls: { 'dc-lang': 'pt' }, steps: async (p, fail) => {
  for (let t = 0; t < 30; t++) { if (await p.$('[data-iv="691"]')) break; await p.waitForTimeout(400); }
  await p.evaluate(() => document.querySelector('[data-iv="691"]')?.click()); for (let t = 0; t < 20; t++) { if (await p.$('#ivdlg .ivg-p')) break; await p.waitForTimeout(300); }
  if (!(await p.$('#ivdlg .ivg-p[data-ivperk="1003"]'))) { fail.push('grade de vantagens não apareceu'); return; }
  await p.evaluate(() => document.querySelector('#ivdlg .ivg-p[data-ivperk="1003"]')?.click()); await p.waitForTimeout(300);
  const bar = await p.evaluate(() => document.querySelector('#ivdlg .ivg-bar')?.textContent || ''); if (!/1 troca escolhida/.test(bar) || !/Aplicar troca/.test(bar)) fail.push('barra de aplicar não apareceu · ' + bar.slice(0, 120));
  if (!(await p.$('#ivdlg .ivg-p.sel[data-ivperk="1003"]')) || !(await p.$('#ivdlg .ivg-p.out[data-ivperk="2003"]'))) fail.push('escolhida/que sai não ficaram marcadas');
  if (process.env.SHOT4) await (await p.$('#ivdlg .ivd-main')).screenshot({ path: process.env.SHOT4 });
  await p.evaluate(() => document.querySelector('#ivdlg [data-ivpclr]')?.click()); await p.waitForTimeout(300); if (await p.$('#ivdlg .ivg-bar')) fail.push('Limpar não tirou a barra'); } }));
R.push(run('Hoje: aviso de cofre quase cheio e esconder por 7 dias', { path: '/hoje', arm: true, vf: true, clicks: false, ls: { 'dc-lang': 'pt' }, steps: async (p, fail) => {
  for (let t = 0; t < 30; t++) { if (await p.$('.vf')) break; await p.waitForTimeout(400); }
  const tx = await p.evaluate(() => document.querySelector('.vf')?.innerText || ''); if (!/Cofre quase cheio/.test(tx) || !/\/ 1300/.test(tx)) { fail.push('aviso de cofre cheio não apareceu · ' + tx.slice(0, 80)); return; }
  await p.evaluate(() => document.querySelector('[data-vfoff]')?.click()); await p.waitForTimeout(400); if (await p.$('.vf')) fail.push('esconder por 7 dias não tirou o aviso'); } }));
R.push(run('Gerenciamento › Armaduras (beta): repetidas, lista e grade', { path: '/beta/gerenciamento', arm: true, ld: true, owner: true, clicks: false, ls: { 'dc-lang': 'pt', 'dc-vc': 'a0' }, steps: async (p, fail) => {
  for (let t = 0; t < 30; t++) { if (await p.$('[data-amf="all"]')) break; await p.waitForTimeout(400); }
  await p.evaluate(() => document.querySelector('[data-amf="all"]')?.click()); await p.waitForTimeout(600);
  const n = (await p.$$('.am .am-r[data-iv]')).length; if (n < 2) { fail.push('lista de armaduras não apareceu · ' + n + ' · ' + (await p.evaluate(() => document.querySelector('.tr-main')?.innerText || '')).slice(0, 160)); return; }
  if (process.env.SHOT5) await (await p.$('.tr-main')).screenshot({ path: process.env.SHOT5 });
  await p.evaluate(() => document.querySelector('[data-amv="grid"]')?.click()); await p.waitForTimeout(500);
  if (!(await p.$('.am-tl'))) fail.push('visão Grade não apareceu');
  await p.evaluate(() => document.querySelector('[data-amby="b2"]')?.click()); await p.waitForTimeout(400); if (!(await p.$('[data-amby="b2"][aria-pressed="true"]'))) fail.push('troca para bônus de 2 peças não marcou');
  await p.evaluate(() => document.querySelector('[data-amall="1"]')?.click()); await p.waitForTimeout(700);
  const c = await p.$('.am-c[data-letip]'); if (!c) fail.push('Grade com Todos não mostrou conjuntos'); else { await c.hover(); await p.waitForTimeout(900); const tt = await p.evaluate(() => { const t = document.getElementById('letip'); return t && !t.hidden ? t.innerText : ''; }); if (!/2 peças/i.test(tt) || !/4 peças/i.test(tt)) fail.push('mouse em cima do conjunto não mostrou os bônus · ' + tt.slice(0, 80));  if (process.env.SHOT8) await p.screenshot({ path: process.env.SHOT8 }); }
  if (process.env.SHOT7) await (await p.$('.tr-main')).screenshot({ path: process.env.SHOT7 });
  await p.evaluate(() => document.querySelector('.gm-kind [data-vc="w"]')?.click()); await p.waitForTimeout(500); if (await p.$('.am')) fail.push('botão Gerenciamento de armas não saiu das armaduras');
  if (!(await p.$('.gm-kind [data-vc^="a"]'))) fail.push('sem botão Gerenciamento de armaduras no topo');
  if (process.env.SHOT6) await (await p.$('.tr-main')).screenshot({ path: process.env.SHOT6 }); } }));
R.push(run('/grade: sem login', { path: '/grade', auth: false, clicks: false }));
const RES = await Promise.all(R.map(x => typeof x === 'boolean' ? { ok: x, msg: '' } : x));
for (const x of RES) if (x.msg) console.log(x.msg);
await (await BR)?.close?.();
const bad = RES.filter(x => !x.ok).length;
console.log((bad ? `\n${bad} teste(s) falharam.` : '\nTudo certo.') + ` (${PAR} em paralelo)`);
process.exit(bad ? 1 : 0);
