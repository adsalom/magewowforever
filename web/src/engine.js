import questDb from './data/quests-skyborne.json' with { type: 'json' };
import fdjDb from './data/dungeons-fdj.json' with { type: 'json' };

const STORAGE_SNAPSHOT_KEY = 'clow_skyborne_snapshot_v2';
const STORAGE_PREFS_KEY = 'clow_skyborne_prefs_v2';
const STORAGE_SYNC_KEY = 'clow_skyborne_sync_id_v1';

export const ZONES = questDb.zones;
export const LEVEL_XP = questDb.levelXp;
export const QUEST_INDEX = questDb.questIndex;
export const ALL_QUESTS = questDb.quests;
export const QUEST_BY_ID = new Map(ALL_QUESTS.map((q) => [q.id, q]));

export const DUNGEONS = fdjDb.dungeons;
export const KEY_SPELLS = fdjDb.spells;
export const SPECIAL_CHAINS = fdjDb.specialChains;

// Mapa de hijos en el grafo de cadenas (pre one-of / pre all-of)
const CHILDREN_MAP = new Map();
for (const q of ALL_QUESTS) {
  const parents = [...(q.po || []), ...(q.pa || [])];
  for (const pid of parents) {
    if (!CHILDREN_MAP.has(pid)) CHILDREN_MAP.set(pid, []);
    CHILDREN_MAP.get(pid).push(q.id);
  }
}

export const DEFAULT_ALBUREOS_SNAPSHOT = {
  v: 2,
  k: 'albureos',
  n: 'Albureos Ironwill',
  r: 'Skyborne',
  c: 'MAGE',
  f: 'Alliance',
  lv: 19,
  xc: 0,
  xm: 21300,
  xr: 0,
  xp: 0,
  g: 0,
  m: 1424,
  z: 'Laderas de Trabalomas',
  sz: 'Campos de Trabalomas',
  x: 39.61,
  y: 33.89,
  t: 1797018943,
  ley: false,
  q: [1198, 1275, 353, 391, 98197, 484, 470, 1921],
  b: '',
  d: [92461, 92481, 96646, 94946],
  s: [],
  source: 'snapshot-local'
};

export const DEFAULT_PREFS = {
  skipped: [],
  pinnedDungeons: [],
  manualDone: [],
  notes: {},
  selectedZone: null
};

// Curva oficial de penalización de XP por diferencia de nivel en Classic / WoW Forever
export function xpPenaltyFactor(playerLv, questLv) {
  const diff = playerLv - questLv;
  if (diff <= 5) return 1.0;
  if (diff === 6) return 0.8;
  if (diff === 7) return 0.6;
  if (diff === 8) return 0.4;
  if (diff === 9) return 0.2;
  return 0.1;
}

export function effectiveXP(playerLv, questLv, baseXP) {
  return Math.round((baseXP || 0) * xpPenaltyFactor(playerLv, questLv));
}

export function questDifficulty(playerLv, questLv) {
  const diff = questLv - playerLv;
  if (diff >= 5) return 'red';
  if (diff >= 3) return 'orange';
  if (diff >= -2) return 'yellow';
  if (playerLv - questLv <= 7) return 'green';
  return 'gray';
}

export function decodeBase64UrlToBytes(b64url) {
  if (!b64url) return new Uint8Array(0);
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export function decodeCodeString(raw) {
  const cleaned = (raw || '').trim();
  if (!cleaned) throw new Error('El código está vacío.');

  let token = cleaned;
  const hashMatch = cleaned.match(/[#&?]c=([^&\s]+)/i);
  if (hashMatch) {
    token = decodeURIComponent(hashMatch[1]);
  }
  if (token.startsWith('CLW2:') || token.startsWith('CLW1:')) {
    token = token.slice(5);
  }

  const bytes = decodeBase64UrlToBytes(token);
  const jsonText = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || typeof parsed.lv !== 'number') {
    throw new Error('Formato de código inválido.');
  }
  parsed.source = 'codigo-portatil';
  return parsed;
}

export function buildCompletedSet(snapshot, prefs) {
  const set = new Set();

  // v2 bitset compacto (cubre las 2,266 misiones Skyborne Alianza + FDJ)
  if (snapshot?.b && typeof snapshot.b === 'string') {
    try {
      const bytes = decodeBase64UrlToBytes(snapshot.b);
      for (let byteIdx = 0; byteIdx < bytes.length; byteIdx++) {
        const b = bytes[byteIdx];
        if (b === 0) continue;
        for (let bit = 0; bit < 8; bit++) {
          if (b & (1 << bit)) {
            const idx = byteIdx * 8 + bit;
            if (idx < QUEST_INDEX.length) {
              set.add(QUEST_INDEX[idx]);
            }
          }
        }
      }
    } catch {}
  }

  // Compatibilidad v1 (array d)
  if (Array.isArray(snapshot?.d)) {
    for (const id of snapshot.d) set.add(Number(id));
  }

  // Marcadas manualmente desde el iPad
  if (Array.isArray(prefs?.manualDone)) {
    for (const id of prefs.manualDone) set.add(Number(id));
  }

  return set;
}

export function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_SNAPSHOT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return DEFAULT_ALBUREOS_SNAPSHOT;
}

export function saveSnapshot(snap) {
  try {
    localStorage.setItem(STORAGE_SNAPSHOT_KEY, JSON.stringify(snap));
    if (snap?.k) localStorage.setItem(STORAGE_SYNC_KEY, snap.k);
  } catch {}
}

export function getSavedSyncId() {
  try {
    return localStorage.getItem(STORAGE_SYNC_KEY) || 'albureos';
  } catch {
    return 'albureos';
  }
}

export function loadLocalPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {}
  return { ...DEFAULT_PREFS };
}

export function saveLocalPrefs(prefs) {
  try {
    localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

function calcChainXP(qid, playerLv, doneSet, skippedSet, depth = 0, visited = new Set()) {
  if (depth > 3 || visited.has(qid)) return 0;
  visited.add(qid);
  const q = QUEST_BY_ID.get(qid);
  if (!q || doneSet.has(qid) || skippedSet.has(qid)) return 0;
  if (q.lv > playerLv + 4) return 0;
  const selfXp = effectiveXP(playerLv, q.lv, q.xp);
  let bestChild = 0;
  const children = CHILDREN_MAP.get(qid) || [];
  for (const cid of children) {
    const cq = QUEST_BY_ID.get(cid);
    if (!cq || cq.m !== q.m || cq.dg) continue;
    bestChild += calcChainXP(cid, playerLv, doneSet, skippedSet, depth + 1, new Set(visited));
  }
  return selfXp + Math.round(bestChild * 0.85);
}

function arePrereqsMet(q, doneSet, activeSet) {
  if (q.ex && q.ex.some((eid) => doneSet.has(eid) || activeSet.has(eid))) {
    return false;
  }
  if (q.pa && q.pa.length > 0) {
    for (const pid of q.pa) {
      if (!doneSet.has(pid)) return false;
    }
  }
  if (q.po && q.po.length > 0) {
    if (!q.po.some((pid) => doneSet.has(pid))) return false;
  }
  return true;
}

// Ciudades capitales y zonas nativas Horda penalizadas para el ranker Alianza
const CAPITAL_MAPS = new Set([1453, 1455, 1457, 1454, 1456, 1458]);
const HORDE_TERRITORY_MAPS = new Set([1411, 1412, 1413, 1420, 1421]);

export function runMathOptimizer(snapshot, prefs = DEFAULT_PREFS) {
  const lv = Math.max(1, Math.min(60, Number(snapshot?.lv || 1)));
  const maxXP = Number(snapshot?.xm) > 1 ? Number(snapshot.xm) : Number(LEVEL_XP[String(lv)] || 21300);
  const currXP =
    Number(snapshot?.xc) > 0
      ? Math.min(maxXP - 1, Number(snapshot.xc))
      : Math.round(((Number(snapshot?.xp) || 0) / 100) * maxXP);
  const restedXP = Number(snapshot?.xr || 0);
  const remainingXP = lv >= 60 ? 0 : Math.max(0, maxXP - currXP);

  const doneSet = buildCompletedSet(snapshot, prefs);
  const activeSet = new Set((snapshot?.q || []).map(Number));
  const skippedSet = new Set((prefs?.skipped || []).map(Number));
  const pinnedDgSet = new Set(prefs?.pinnedDungeons || []);
  const spellSet = new Set(snapshot?.s || []);

  // 1. Evaluar TODAS las mazmorras de ForeverDungeonJournal
  const dungeonsEvaluated = DUNGEONS.map((d) => {
    const quests = d.quests.map((dq) => {
      const done = doneSet.has(dq.id);
      const active = activeSet.has(dq.id);
      const effXp = effectiveXP(lv, dq.lv, dq.xp);
      const factor = xpPenaltyFactor(lv, dq.lv);
      const prereqs = (dq.prereqs || []).map((pr) => ({
        ...pr,
        done: doneSet.has(pr.id),
        active: activeSet.has(pr.id)
      }));
      const missingPrereqs = prereqs.filter((p) => !p.done);
      return { ...dq, done, active, effXp, factor, prereqs, missingPrereqs };
    });

    const pendingQuests = quests.filter((q) => !q.done && q.rl <= lv);
    const totalPendingXP = pendingQuests.reduce((acc, q) => acc + q.effXp, 0);
    const levelPct = maxXP > 0 ? Math.round((totalPendingXP / maxXP) * 1000) / 10 : 0;
    const inRange = lv >= d.minLevel - 3 && lv <= d.maxLevel + 3;
    const pinned = pinnedDgSet.has(d.id);

    let verdict = 'Opcional';
    let verdictTone = 'neutral';
    if (pendingQuests.length === 0 && d.quests.length > 0) {
      verdict = 'Quests completas';
      verdictTone = 'ok';
    } else if (lv > d.maxLevel + 3 || (d.quests.length > 0 && levelPct < 8 && lv > d.maxLevel)) {
      verdict = 'Omitir (XP baja)';
      verdictTone = 'low';
    } else if (levelPct >= 22) {
      verdict = `Alta rentabilidad (+${levelPct}% nivel)`;
      verdictTone = 'high';
    } else if (inRange && pendingQuests.length > 0) {
      verdict = `Rinde (+${levelPct}% nivel)`;
      verdictTone = 'good';
    }

    return {
      ...d,
      quests,
      pendingCount: pendingQuests.length,
      activeCount: quests.filter((q) => q.active).length,
      totalPendingXP,
      levelPct,
      inRange,
      pinned,
      verdict,
      verdictTone
    };
  });

  // XP reservada por mazmorras que el usuario activó con "Incluir en este nivel"
  const pinnedDungeons = dungeonsEvaluated.filter((d) => d.pinned);
  const pinnedDungeonXP = pinnedDungeons.reduce((acc, d) => acc + d.totalPendingXP, 0);

  // 2. Evaluar misiones ya en registro (no-DG) que aún dan buena XP
  const activeWorldQuests = [];
  const activeDungeonQuests = [];
  for (const qid of activeSet) {
    if (doneSet.has(qid)) continue;
    const q = QUEST_BY_ID.get(qid);
    if (!q) {
      activeWorldQuests.push({
        id: qid,
        n: `Misión #${qid}`,
        lv,
        xp: 0,
        effXp: 0,
        factor: 1,
        diff: 'yellow',
        m: snapshot?.m || 0,
        zoneName: ZONES[String(snapshot?.m)] || snapshot?.z || 'Desconocida',
        inLog: true
      });
      continue;
    }
    const effXp = effectiveXP(lv, q.lv, q.xp);
    const enriched = {
      ...q,
      effXp,
      factor: xpPenaltyFactor(lv, q.lv),
      diff: questDifficulty(lv, q.lv),
      zoneName: ZONES[String(q.m)] || `Mapa ${q.m}`,
      inLog: true
    };
    if (q.dg) {
      activeDungeonQuests.push(enriched);
    } else {
      activeWorldQuests.push(enriched);
    }
  }

  // 3. Filtrar las ~2,201 misiones Skyborne Alianza para el nivel EXACTO actual
  let discardedLowXpCount = 0;
  const eligibleByZone = new Map();

  for (const q of ALL_QUESTS) {
    if (q.dg) continue; // las de mazmorra viven en el módulo especial FDJ
    if (doneSet.has(q.id) || skippedSet.has(q.id)) continue;
    if (q.rl > lv) continue; // aún no cumple nivel mínimo
    if (q.lv > lv + 3) continue; // nunca sugerir misiones rojas como paso actual de solo-play

    const factor = xpPenaltyFactor(lv, q.lv);
    const effXp = effectiveXP(lv, q.lv, q.xp);
    // Descarta automáticamente grises/verdes bajas y quests demasiado por debajo de tu nivel (>4 niveles abajo en Nv 15+)
    const tooLowForLevel = lv >= 15 && q.lv <= lv - 5 && effXp < maxXP * 0.055;
    if ((factor < 0.7 || tooLowForLevel) && !activeSet.has(q.id)) {
      discardedLowXpCount++;
      continue;
    }

    if (!activeSet.has(q.id) && !arePrereqsMet(q, doneSet, activeSet)) {
      continue;
    }

    const chainXp = calcChainXP(q.id, lv, doneSet, skippedSet);
    const item = {
      ...q,
      effXp,
      chainXp,
      factor,
      diff: questDifficulty(lv, q.lv),
      zoneName: ZONES[String(q.m)] || `Mapa ${q.m}`,
      inLog: activeSet.has(q.id),
      pctOfLevel: maxXP > 0 ? Math.round((effXp / maxXP) * 1000) / 10 : 0
    };

    if (!eligibleByZone.has(q.m)) eligibleByZone.set(q.m, []);
    eligibleByZone.get(q.m).push(item);
  }

  // 4. Rankear las mejores zonas (Hubs) matemáticamente
  const zoneRankings = [];
  for (const [mapId, list] of eligibleByZone.entries()) {
    if (CAPITAL_MAPS.has(mapId)) continue;
    // Calcular centro geométrico del hub para ordenar por cercanía
    const cx = list.reduce((s, q) => s + (q.x || 50), 0) / list.length;
    const cy = list.reduce((s, q) => s + (q.y || 50), 0) / list.length;

    const totalXp = list.reduce((s, q) => s + q.effXp, 0);
    const avgXp = totalXp / list.length;
    const avgLv = list.reduce((s, q) => s + q.lv, 0) / list.length;
    const inLogCount = list.filter((q) => q.inLog).length;

    // Score matemático: prioriza zonas con suficiente XP para llenar el nivel, buena XP promedio por quest y afinidad de nivel
    const coverageXp = Math.min(totalXp, Math.max(remainingXP * 1.25, maxXP * 0.8));
    const levelFit = Math.max(0.35, 1 - Math.abs(avgLv - lv) * 0.14);
    const currentZoneBonus = mapId === Number(snapshot?.m) ? 1.08 : 1.0;
    const factionPenalty = HORDE_TERRITORY_MAPS.has(mapId) ? 0.35 : 1.0;
    const logBonus = 1 + inLogCount * 0.08;
    const score = Math.round((coverageXp * levelFit * currentZoneBonus * logBonus + avgXp * 2.5) * factionPenalty);

    zoneRankings.push({
      mapId,
      zoneName: ZONES[String(mapId)] || `Mapa ${mapId}`,
      questCount: list.length,
      totalXp,
      avgXp: Math.round(avgXp),
      avgLv: Math.round(avgLv * 10) / 10,
      inLogCount,
      coveragePct: remainingXP > 0 ? Math.min(999, Math.round((totalXp / remainingXP) * 100)) : 100,
      score,
      center: { x: cx, y: cy },
      quests: list
    });
  }

  zoneRankings.sort((a, b) => b.score - a.score);

  // Zona elegida por el usuario o la #1 matemática
  const chosenZoneObj =
    zoneRankings.find((z) => z.mapId === Number(prefs?.selectedZone)) ||
    zoneRankings[0] ||
    null;

  // 5. Ordenar quests dentro de la zona elegida (agrupadas por cercanía de NPC + valor de cadena)
  //    y cortar exactamente al 100% del presupuesto faltante
  const xpNeededFromWorld = Math.max(0, remainingXP - pinnedDungeonXP);
  let planQuests = [];
  let deferredQuests = [];
  let plannedWorldXP = 0;

  if (chosenZoneObj) {
    // Ordenar: 1) ya en registro, 2) agrupadas por NPC cercano, 3) mayor valor de cadena / XP efectiva
    const remainingPool = [...chosenZoneObj.quests].sort((a, b) => {
      if (a.inLog !== b.inLog) return a.inLog ? -1 : 1;
      if (b.chainXp !== a.chainXp) return b.chainXp - a.chainXp;
      return b.effXp - a.effXp;
    });

    // Barrido greedy por cercanía dentro de la zona para no dar vueltas tontas
    const ordered = [];
    let curX = chosenZoneObj.center.x;
    let curY = chosenZoneObj.center.y;
    while (remainingPool.length > 0) {
      let bestIdx = 0;
      let bestVal = -Infinity;
      for (let i = 0; i < remainingPool.length; i++) {
        const q = remainingPool[i];
        const dist = Math.hypot((q.x || curX) - curX, (q.y || curY) - curY);
        const val =
          (q.inLog ? 50000 : 0) +
          q.chainXp * 1.1 +
          q.effXp -
          dist * 18;
        if (val > bestVal) {
          bestVal = val;
          bestIdx = i;
        }
      }
      const [picked] = remainingPool.splice(bestIdx, 1);
      ordered.push(picked);
      curX = picked.x || curX;
      curY = picked.y || curY;
    }

    let acc = 0;
    for (const q of ordered) {
      if (acc < xpNeededFromWorld || (planQuests.length === 0 && remainingXP > 0)) {
        acc += q.effXp;
        planQuests.push({
          ...q,
          cumulativeXp: acc + pinnedDungeonXP,
          cumulativePct: remainingXP > 0 ? Math.min(100, Math.round(((acc + pinnedDungeonXP) / remainingXP) * 100)) : 100
        });
      } else {
        deferredQuests.push(q);
      }
    }
    plannedWorldXP = acc;
  }

  // Si 1 sola zona no cubre el 100% del nivel, indicar el puente a la zona #2
  const shortfallXP = Math.max(0, xpNeededFromWorld - plannedWorldXP);
  const bridgeZone =
    shortfallXP > 0
      ? zoneRankings.find((z) => z.mapId !== chosenZoneObj?.mapId) || null
      : null;

  // Cadenas especiales (Camping, Cozy Sleeping Bag, Mage Wand)
  const specialStatus = SPECIAL_CHAINS.map((chain) => {
    const steps = chain.steps.map((st) => ({
      ...st,
      done: doneSet.has(st.questId),
      active: activeSet.has(st.questId)
    }));
    const allDone = steps.every((s) => s.done);
    const nextStep = steps.find((s) => !s.done) || null;
    return {
      ...chain,
      steps,
      allDone,
      nextStep,
      availableNow: lv >= chain.minLevel
    };
  });

  // Hechizos clave faltantes para su nivel actual
  const missingSpells = KEY_SPELLS.filter((sp) => lv >= sp.level && !spellSet.has(sp.key));

  const levelBarPct = maxXP > 0 ? Math.min(100, Math.round((currXP / maxXP) * 1000) / 10) : 0;
  const totalCoveredXP = Math.min(remainingXP, pinnedDungeonXP + plannedWorldXP);
  const coveragePct = remainingXP > 0 ? Math.min(100, Math.round((totalCoveredXP / remainingXP) * 100)) : 100;

  return {
    lv,
    currXP,
    maxXP,
    restedXP,
    remainingXP,
    levelBarPct,
    doneTotal: doneSet.size,
    skippedCount: skippedSet.size,
    discardedLowXpCount,
    pinnedDungeons,
    pinnedDungeonXP,
    xpNeededFromWorld,
    plannedWorldXP,
    shortfallXP,
    coveragePct,
    zoneRankings: zoneRankings.slice(0, 6),
    chosenZone: chosenZoneObj,
    bridgeZone,
    planQuests,
    deferredQuests,
    activeWorldQuests,
    activeDungeonQuests,
    dungeonsEvaluated,
    recommendedDungeons: dungeonsEvaluated.filter((d) => d.inRange),
    specialStatus,
    missingSpells
  };
}
