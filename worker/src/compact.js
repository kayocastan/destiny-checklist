/* Formato resumido das definições da Bungie, igual ao que o site guarda no navegador.
   Usado pelo servidor (buscas sob demanda) e pela rotina que pré-carrega o manifesto. */
// perk(hash) (opcional) devolve a DestinySandboxPerkDefinition: o texto do que mods, aspectos e vantagens fazem fica lá, não no item
export function compact(type, d, perk) {
  const v = { n: d.displayProperties?.name || d.name || '', d: d.displayProperties?.description || '', ql: d.setData?.questLineName || '', il: (d.setData?.itemList || []).map(x => x.itemHash), b: d.inventory?.bucketTypeHash || 0, it: d.itemType || 0, tl: d.itemTypeDisplayName || '', su: d.inventory?.stackUniqueLabel || '', ob: d.objectives?.objectiveHashes || [], lh: d.locationHash || 0, lr: (d.locationReleases || []).map(r => [r.destinationHash || 0, r.activityHash || 0]).slice(-1)[0] || null, ic: d.displayProperties?.icon || '', tt: d.inventory?.tierType || 0, dt: d.talentGrid?.hudDamageType || 0 };
  if (type === 'DestinyInventoryItemDefinition') Object.assign(v, { pc: d.plug?.plugCategoryIdentifier || '', q: d.inventory?.tierType || 0, st: d.itemSubType || 0, tr: (d.traitIds || []).includes('item.plug.aspect') ? 'a' : (d.traitIds || []).includes('item.plug.fragment') ? 'f' : '', x: { a: d.equippingBlock?.ammoType || 0, s: d.equippingBlock?.equipableItemSetHash || 0, c: d.collectibleHash || 0 } });
  if (type === 'DestinyInventoryItemDefinition' && d.itemType === 3) {
    v.bk = d.breakerType || 0;
    // armação (intrínseca): categoria de encaixe "Intrinsic Traits"; desde a 9.7.0 ela define o campeão da arma
    const ci = (d.sockets?.socketCategories || []).find(c => c.socketCategoryHash === 3956125808)?.socketIndexes?.[0], fr = ci != null ? d.sockets?.socketEntries?.[ci]?.singleInitialItemHash : 0; v.fr = fr || 0;
  } // campeão: 1 antibarreira, 2 sobrecarga, 3 imparável (próprio da arma)
  if (type === 'DestinyInventoryItemDefinition' && d.plug) {
    const own = d.displayProperties?.description || '', pk = (d.perks || []).filter(p => p.perkVisibility === 0 || p.perkVisibility == null).slice(0, 4).map(p => perk?.(p.perkHash)).filter(sp => sp && sp.isDisplayable !== false).map(sp => sp.displayProperties?.description || '');
    v.pd = [...new Set([own, ...pk, ...(d.tooltipNotifications || []).map(t => t.displayString)].map(t => (t || '').trim()).filter(Boolean))].join('\n');
    const e = d.plug.energyCost?.energyCost || 0; if (e) v.e = e;
    const iv = Object.fromEntries((d.investmentStats || []).filter(x => x.value).map(x => [x.statTypeHash >>> 0, x.value])); if (Object.keys(iv).length) v.iv = iv;
  }
  return v;
}

// conjunto de armadura já com os bônus resolvidos; perk(hash) devolve a definição do bônus (DestinySandboxPerkDefinition)
export function compactSet(d, perk) {
  return { n: d.displayProperties?.name || '', perks: (d.setPerks || []).map(p => { const sp = perk(p.sandboxPerkHash); return sp ? { c: p.requiredSetCount, n: sp.displayProperties?.name || '', d: sp.displayProperties?.description || '', ic: sp.displayProperties?.icon || '' } : null; }).filter(Boolean).sort((a, b) => a.c - b.c) };
}
