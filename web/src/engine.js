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
  z: 'Hillsbrad Foothills',
  sz: 'Hillsbrad Fields',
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
  if (!cleaned) throw new Error('Sync code is empty.');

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
    throw new Error('Invalid sync code format.');
  }
  parsed.source = 'portable-code';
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

// Continente por uiMapID: 0 = Reinos del Este, 1 = Kalimdor, 2 = Zephras Isle
export const MAP_CONTINENT = {
  1416: 0, 1417: 0, 1418: 0, 1419: 0, 1420: 0, 1421: 0, 1422: 0, 1423: 0,
  1424: 0, 1425: 0, 1426: 0, 1427: 0, 1428: 0, 1429: 0, 1430: 0, 1431: 0,
  1432: 0, 1433: 0, 1434: 0, 1435: 0, 1436: 0, 1437: 0, 1453: 0, 1455: 0,
  1458: 0, 2548: 0,
  1411: 1, 1412: 1, 1413: 1, 1438: 1, 1439: 1, 1440: 1, 1441: 1, 1442: 1,
  1443: 1, 1444: 1, 1445: 1, 1446: 1, 1447: 1, 1448: 1, 1449: 1, 1450: 1,
  1451: 1, 1452: 1, 1454: 1, 1456: 1, 1457: 1, 2482: 1, 2652: 1,
  2521: 2
};

// Vecinos conectados a pie (extraído de ZoneTransitions.lua)
const ADJACENT_MAPS = {
  1429: [1453, 1436, 1433, 1431],
  1436: [1429, 1431],
  1431: [1436, 1429, 1433, 1434, 1430],
  1433: [1429, 1431, 1428],
  1426: [1455, 1432],
  1432: [1426, 1437, 1418],
  1437: [1432, 1417],
  1417: [1437, 1424],
  1424: [1417, 1416, 1425, 1421],
  1416: [1424, 1422],
  1425: [1424, 1422],
  1418: [1432, 1427],
  1427: [1418, 1428],
  1428: [1427, 1433],
  1434: [1431],
  1435: [1430, 1419],
  1419: [1435],
  1422: [1416, 1425, 1420, 1423],
  1423: [1422],
  1439: [1440],
  1440: [1439, 1442, 1448, 1447, 1413],
  1442: [1440, 1443, 1413],
  1443: [1442, 1444],
  1444: [1443, 1441],
  1445: [1413],
  1446: [1441, 1449],
  1448: [1440, 1450, 1452],
  1449: [1446, 1451],
  1451: [1449],
  1452: [1448, 1450]
};

export function getTravelAdvice(fromMap, toMap) {
  const f = Number(fromMap || 0);
  const t = Number(toMap || 0);
  if (!t || f === t) return null;

  const fromCont = MAP_CONTINENT[f];
  const toCont = MAP_CONTINENT[t];
  const toName = ZONES[String(t)] || `Map ${t}`;

  if ((ADJACENT_MAPS[f] || []).includes(t)) {
    return { mode: 'walk', badge: 'Walk (Adjacent)', text: `Walk straight into ${toName} — no flight needed.` };
  }
  if (t === 2548) {
    return { mode: 'boat', badge: 'Forever Boat / Flight', text: `Take the boat from Steamwheedle Port (Tanaris) → Powderfuse Port, or fly to Farholde Keep.` };
  }
  if (fromCont === 2) {
    return { mode: 'boat', badge: 'Airship', text: `Take the airship from Valanaar Skydocks to Dalaran, head down to Southshore → boat to Menethil Harbor.` };
  }
  if (fromCont !== undefined && toCont !== undefined && fromCont !== toCont) {
    if (toCont === 1) {
      return { mode: 'boat', badge: 'Boat to Kalimdor', text: `Take the boat from Stormwind or Menethil → Auberdine (or Menethil → Theramore) to reach ${toName}.` };
    }
    return { mode: 'boat', badge: 'Boat to Eastern Kingdoms', text: `Take the boat from Auberdine → Stormwind/Menethil (or cast Teleport: Stormwind/Ironforge) toward ${toName}.` };
  }
  if (f === 1424 && (t === 1437 || t === 1432 || t === 1436 || t === 1433 || t === 1431)) {
    return { mode: 'boat', badge: 'Direct Boat', text: `From Southshore (Hillsbrad), take the direct boat to Menethil Harbor (Wetlands) and head toward ${toName}.` };
  }
  return { mode: 'flight', badge: '1 Flight', text: `Fly once to ${toName} and stay there until the entire batch is done.` };
}

// Construye un circuito limpio sin idas y vueltas:
// 1) Recoge juntas las quests del mismo pueblo (!)
// 2) Haz el bucle caminando por cercanía (⚔️)
// 3) Entrega juntas en el pueblo (?) y deja aparte las de otro mapa (🦅 no volar por 1 quest)
function buildCircuitSteps(planQuests, snapshot, chosenZone) {
  const steps = [];
  if (!chosenZone || planQuests.length === 0) return steps;

  const travel = getTravelAdvice(snapshot?.m, chosenZone.mapId);
  if (travel) {
    steps.push({
      kind: 'travel',
      id: `travel-${chosenZone.mapId}`,
      title: `Travel to ${chosenZone.zoneName}`,
      badge: travel.badge,
      mode: travel.mode,
      detail: travel.text
    });
  }

  // Agrupar misiones por clúster de NPC de recogida (radio <= 14 unidades en el mapa)
  const notInLog = planQuests.filter((q) => !q.inLog);
  const clusters = [];
  for (const q of notInLog) {
    let found = null;
    for (const c of clusters) {
      if (Math.hypot((q.x || 50) - c.x, (q.y || 50) - c.y) <= 14) {
        found = c;
        break;
      }
    }
    if (found) {
      found.quests.push(q);
      found.x = found.quests.reduce((s, i) => s + (i.x || 50), 0) / found.quests.length;
      found.y = found.quests.reduce((s, i) => s + (i.y || 50), 0) / found.quests.length;
    } else {
      clusters.push({ x: q.x || 50, y: q.y || 50, quests: [q] });
    }
  }

  // Ordenar clústeres: primero el pueblo con más misiones (hub principal)
  clusters.sort((a, b) => b.quests.length - a.quests.length);

  // Fase de recogida en el hub principal si hay >= 2 misiones en el mismo pueblo
  const batchedIds = new Set();
  for (let ci = 0; ci < clusters.length; ci++) {
    const c = clusters[ci];
    if (c.quests.length >= 2) {
      c.quests.forEach((q) => batchedIds.add(q.id));
      steps.push({
        kind: 'pickup-batch',
        id: `pickup-${chosenZone.mapId}-${ci}`,
        title: `Pick up ${c.quests.length} quests together in the same hub`,
        zoneName: chosenZone.zoneName,
        x: Math.round(c.x * 10) / 10,
        y: Math.round(c.y * 10) / 10,
        quests: c.quests,
        totalXp: c.quests.reduce((s, q) => s + q.effXp, 0)
      });
    }
  }

  // Fase de ejecución (una por una en orden óptimo de coordenadas)
  for (const q of planQuests) {
    const isRemoteTurnin = q.tm && q.tm !== chosenZone.mapId;
    steps.push({
      kind: 'quest',
      id: `q-${q.id}`,
      quest: q,
      alreadyBatchedPickup: batchedIds.has(q.id),
      isRemoteTurnin,
      remoteZoneName: isRemoteTurnin ? ZONES[String(q.tm)] || `Map ${q.tm}` : null
    });
  }

  // Fase de entrega masiva local al final del bucle (solo las que entregan en esta misma zona)
  const localTurnins = planQuests.filter((q) => q.t && (!q.tm || q.tm === chosenZone.mapId));
  if (localTurnins.length >= 2) {
    steps.push({
      kind: 'turnin-batch',
      id: `turnin-${chosenZone.mapId}`,
      title: `Turn in all ${localTurnins.length} quests together in ${chosenZone.zoneName}`,
      zoneName: chosenZone.zoneName,
      quests: localTurnins,
      totalXp: localTurnins.reduce((s, q) => s + q.effXp, 0)
    });
  }

  return steps;
}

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
  const readySet = new Set((snapshot?.qc || []).map(Number));
  const skippedSet = new Set((prefs?.skipped || []).map(Number));
  const pinnedDgSet = new Set(prefs?.pinnedDungeons || []);
  const spellSet = new Set(snapshot?.s || []);

  // 1. Evaluar TODAS las mazmorras de ForeverDungeonJournal con Checklist Pre-Dungeon
  const DG_STATUS_ORDER = {
    'missing-outside': 0,
    'chain-locked': 1,
    turnin: 2,
    'in-log': 3,
    inside: 4,
    'too-low': 5,
    done: 6
  };

  const dungeonsEvaluated = DUNGEONS.map((d) => {
    const quests = d.quests.map((dq) => {
      const done = doneSet.has(dq.id);
      const active = activeSet.has(dq.id);
      const isReadyTurnin = active && readySet.has(dq.id);
      const effXp = effectiveXP(lv, dq.lv, dq.xp);
      const factor = xpPenaltyFactor(lv, dq.lv);
      const prereqs = (dq.prereqs || []).map((pr, idx) => ({
        ...pr,
        stepNum: idx + 1,
        done: doneSet.has(pr.id),
        active: activeSet.has(pr.id)
      }));
      const missingPrereqs = prereqs.filter((p) => !p.done);
      const nextPrereq = missingPrereqs[0] || null;
      const isInside = Boolean(dq.inside);

      let status = 'missing-outside';
      if (done) status = 'done';
      else if (isReadyTurnin) status = 'turnin';
      else if (active) status = 'in-log';
      else if (dq.rl > lv) status = 'too-low';
      else if (isInside) status = 'inside';
      else if (missingPrereqs.length > 0) status = 'chain-locked';

      return {
        ...dq,
        done,
        active,
        isReadyTurnin,
        isInside,
        status,
        effXp,
        factor,
        prereqs,
        missingPrereqs,
        nextPrereq
      };
    });

    quests.sort((a, b) => (DG_STATUS_ORDER[a.status] ?? 9) - (DG_STATUS_ORDER[b.status] ?? 9));

    const pendingQuests = quests.filter((q) => !q.done && q.rl <= lv);
    const missingOutside = pendingQuests.filter((q) => q.status === 'missing-outside');
    const chainLocked = pendingQuests.filter((q) => q.status === 'chain-locked');
    const inLogQuests = pendingQuests.filter((q) => q.status === 'in-log' || q.status === 'turnin');
    const insideQuests = pendingQuests.filter((q) => q.status === 'inside');
    const outsideTodoCount = missingOutside.length + chainLocked.length;

    const totalPendingXP = pendingQuests.reduce((acc, q) => acc + q.effXp, 0);
    const levelPct = maxXP > 0 ? Math.round((totalPendingXP / maxXP) * 1000) / 10 : 0;
    const inRange = lv >= d.minLevel - 3 && lv <= d.maxLevel + 3;
    const pinned = pinnedDgSet.has(d.id);

    let readiness = { status: 'ready', label: 'READY TO ENTER', detail: 'No outside prep needed' };
    if (d.quests.length > 0 && pendingQuests.length === 0 && quests.every((q) => q.done || q.rl > lv)) {
      const lockedByLevel = quests.filter((q) => !q.done && q.rl > lv).length;
      readiness = lockedByLevel > 0
        ? { status: 'prep-needed', label: `UNLOCKS AT HIGHER LV`, detail: `${lockedByLevel} quest${lockedByLevel > 1 ? 's' : ''} require higher level` }
        : { status: 'all-done', label: 'ALL QUESTS COMPLETED', detail: `${d.quests.length}/${d.quests.length} quests finished` };
    } else if (outsideTodoCount > 0) {
      const parts = [];
      if (missingOutside.length) parts.push(`${missingOutside.length} outside`);
      if (chainLocked.length) parts.push(`${chainLocked.length} chain${chainLocked.length > 1 ? 's' : ''}`);
      if (inLogQuests.length) parts.push(`${inLogQuests.length} in log`);
      if (insideQuests.length) parts.push(`${insideQuests.length} inside`);
      readiness = {
        status: 'prep-needed',
        label: `MISSING ${outsideTodoCount} BEFORE ENTERING`,
        detail: parts.join(' · ')
      };
    } else if (pendingQuests.length > 0) {
      const parts = [];
      if (inLogQuests.length) parts.push(`${inLogQuests.length} ready in Quest Log`);
      if (insideQuests.length) parts.push(`${insideQuests.length} picked up inside`);
      readiness = {
        status: 'ready',
        label: 'READY TO ENTER',
        detail: parts.join(' · ')
      };
    }

    return {
      ...d,
      quests,
      pendingCount: pendingQuests.length,
      activeCount: inLogQuests.length,
      outsideTodoCount,
      insideCount: insideQuests.length,
      chainLockedCount: chainLocked.length,
      readiness,
      totalPendingXP,
      levelPct,
      inRange,
      pinned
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
      zoneName: ZONES[String(q.m)] || `Map ${q.m}`,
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

  const liveTitles = snapshot?.qt && typeof snapshot.qt === 'object' ? snapshot.qt : {};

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
      zoneName: ZONES[String(q.m)] || `Map ${q.m}`,
      inLog: activeSet.has(q.id),
      isReadyTurnin: readySet.has(q.id),
      isRemoteTurnin: Boolean(q.tm && q.tm !== q.m),
      remoteZoneName: q.tm && q.tm !== q.m ? ZONES[String(q.tm)] || `Map ${q.tm}` : null,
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
    const curMap = Number(snapshot?.m || 0);
    const curCont = MAP_CONTINENT[curMap];
    const zoneCont = MAP_CONTINENT[mapId];
    const isCurrent = mapId === curMap;
    const isNeighbor = (ADJACENT_MAPS[curMap] || []).includes(mapId);
    const sameContinent = curCont !== undefined && zoneCont !== undefined && curCont === zoneCont;

    // Regla anti-vuelos: premia fuertemente quedarte en tu continente / zona vecina sin cruzar océanos
    const travelMultiplier = isCurrent
      ? 1.38
      : isNeighbor
        ? 1.26
        : sameContinent
          ? 1.18
          : 0.72;

    const factionPenalty = HORDE_TERRITORY_MAPS.has(mapId) ? 0.35 : 1.0;
    const logBonus = 1 + inLogCount * 0.08;
    const score = Math.round((coverageXp * levelFit * travelMultiplier * logBonus + avgXp * 2.5) * factionPenalty);

    zoneRankings.push({
      mapId,
      zoneName: ZONES[String(mapId)] || `Map ${mapId}`,
      continent: zoneCont,
      sameContinent,
      isNeighbor,
      travelAdvice: getTravelAdvice(curMap, mapId),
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
  const circuitSteps = buildCircuitSteps(planQuests, snapshot, chosenZoneObj);

  // Separar el plan de la zona en 3 estados 100% reales de WoW (cero confusión):
  // 1) Listas para entregar (? amarillo)
  // 2) Ya las tienes en tu registro en progreso (⚔️)
  // 3) Te faltan por coger en esta zona (! amarillo)
  const zoneReadyTurnin = planQuests.filter((q) => q.inLog && q.isReadyTurnin);
  const zoneInProgress = planQuests.filter((q) => q.inLog && !q.isReadyTurnin);
  const zoneToPickup = planQuests.filter((q) => !q.inLog);

  // Agrupar las "Por coger" por pueblo cercano (<= 14 coords) para cogerlas juntas
  const pickupGroups = [];
  for (const q of zoneToPickup) {
    let grp = pickupGroups.find((g) => Math.hypot((q.x || 50) - g.x, (q.y || 50) - g.y) <= 14);
    if (grp) {
      grp.quests.push(q);
      grp.x = Math.round((grp.quests.reduce((s, i) => s + (i.x || 50), 0) / grp.quests.length) * 10) / 10;
      grp.y = Math.round((grp.quests.reduce((s, i) => s + (i.y || 50), 0) / grp.quests.length) * 10) / 10;
    } else {
      pickupGroups.push({ x: q.x || 50, y: q.y || 50, quests: [q] });
    }
  }
  pickupGroups.sort((a, b) => b.quests.length - a.quests.length);

  // Cálculo de bichos de tu nivel equivalentes para subir (fórmula Classic/Forever: 45 + 5 * lv)
  const baseMobXP = 45 + 5 * lv;
  const restedBonusUsed = Math.min(restedXP, Math.floor(remainingXP / 2));
  const mobsWithRested = remainingXP > 0 ? Math.max(1, Math.ceil((remainingXP - restedBonusUsed) / baseMobXP)) : 0;
  const mobsNoRested = remainingXP > 0 ? Math.max(1, Math.ceil(remainingXP / baseMobXP)) : 0;
  const mobsEstimate = restedXP > 0 ? mobsWithRested : mobsNoRested;

  // Coach situacional en tiempo real basado en DÓNDE ESTÁS ahora mismo (en inglés nativo)
  const curMapId = Number(snapshot?.m || 0);
  const currentZoneName = ZONES[String(curMapId)] || snapshot?.z || 'your current zone';
  const isInChosenZone = Boolean(chosenZoneObj && curMapId === chosenZoneObj.mapId);
  const almostDing = remainingXP > 0 && (mobsEstimate <= 6 || remainingXP <= maxXP * 0.08);
  const fmtXp = (n) => Math.round(n || 0).toLocaleString('en-US');
  const mobsPhrase =
    mobsEstimate <= 1
      ? '1–2 same-level mobs'
      : `~${mobsEstimate} same-level mobs`;

  let coach = null;
  if (chosenZoneObj) {
    const readyXp = zoneReadyTurnin.reduce((s, q) => s + q.effXp, 0);
    const inProgXp = zoneInProgress.reduce((s, q) => s + q.effXp, 0);
    const pickupXp = zoneToPickup.reduce((s, q) => s + q.effXp, 0);
    const travel = chosenZoneObj.travelAdvice;

    if (almostDing) {
      coach = {
        tone: 'ding',
        tag: `ALMOST LEVEL ${lv + 1}`,
        where: currentZoneName,
        headline: `You're in ${currentZoneName} — only ${fmtXp(remainingXP)} XP left to Level ${lv + 1}`,
        action: `No need to travel yet: kill ${mobsPhrase} right here${restedXP > 0 ? ' (rested XP makes it instant)' : ''} to ding Level ${lv + 1}${zoneInProgress.length ? `, or turn in ${zoneInProgress[0].n} (+${fmtXp(zoneInProgress[0].effXp)} XP)` : ''}.`,
        reloadTip: `As soon as you hit Level ${lv + 1}, type /reload in WoW and tap Sync to load your full Level ${lv + 1} route.`,
        mobsEstimate,
        baseMobXP,
        almostDing: true,
        isInChosenZone
      };
    } else if (isInChosenZone && zoneReadyTurnin.length > 0) {
      coach = {
        tone: 'ready',
        tag: 'READY TO TURN IN',
        where: chosenZoneObj.zoneName,
        headline: `You're in ${chosenZoneObj.zoneName} · ${zoneReadyTurnin.length} quest${zoneReadyTurnin.length > 1 ? 's' : ''} ready to turn in (+${fmtXp(readyXp)} XP)`,
        action: `Head straight to the ? NPC below to claim that XP (${fmtXp(remainingXP)} XP left to Level ${lv + 1}, equal to ${mobsPhrase}).`,
        reloadTip: 'After turning them in, type /reload in WoW to update your next step.',
        mobsEstimate,
        baseMobXP,
        almostDing: false,
        isInChosenZone: true
      };
    } else if (isInChosenZone && zoneToPickup.length > 0) {
      coach = {
        tone: 'pickup',
        tag: 'PICK UP QUESTS',
        where: chosenZoneObj.zoneName,
        headline: `You're in ${chosenZoneObj.zoneName} · ${fmtXp(remainingXP)} XP left to Level ${lv + 1}`,
        action: `Run to town and grab the ${zoneToPickup.length} ! quests below (+${fmtXp(pickupXp)} XP — saves grinding ${mobsPhrase}).`,
        reloadTip: 'Once you pick them up (or complete them), type /reload in WoW to refresh your list.',
        mobsEstimate,
        baseMobXP,
        almostDing: false,
        isInChosenZone: true
      };
    } else if (isInChosenZone && zoneInProgress.length > 0) {
      coach = {
        tone: 'progress',
        tag: 'QUESTING IN ZONE',
        where: chosenZoneObj.zoneName,
        headline: `You're in ${chosenZoneObj.zoneName} · all quests picked up (+${fmtXp(inProgXp)} XP in log)`,
        action: `Complete the ${zoneInProgress.length} quest${zoneInProgress.length > 1 ? 's' : ''} in your log below to cover the ${fmtXp(remainingXP)} XP left (or grind ${mobsPhrase}).`,
        reloadTip: 'Once you finish or turn them in, type /reload in WoW to update your next step.',
        mobsEstimate,
        baseMobXP,
        almostDing: false,
        isInChosenZone: true
      };
    } else {
      const questSummary =
        zoneToPickup.length > 0
          ? `pick up ${zoneToPickup.length} quests (+${fmtXp(pickupXp)} XP)`
          : zoneInProgress.length > 0
            ? `finish & turn in ${zoneInProgress.length} quest${zoneInProgress.length > 1 ? 's' : ''} already in your log (+${fmtXp(inProgXp)} XP)`
            : 'check the available quests below';
      coach = {
        tone: 'travel',
        tag: 'TRAVEL TO ZONE',
        where: currentZoneName,
        headline: `You're in ${currentZoneName} · ${fmtXp(remainingXP)} XP left to Level ${lv + 1} (${mobsPhrase})`,
        action: `${travel ? `${travel.text} ` : `Head to ${chosenZoneObj.zoneName}. `}Once there, ${questSummary}.`,
        reloadTip: `When you arrive in ${chosenZoneObj.zoneName} and grab/turn in your quests, type /reload in WoW.`,
        mobsEstimate,
        baseMobXP,
        almostDing: false,
        isInChosenZone: false
      };
    }
  }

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
    zoneReadyTurnin,
    zoneInProgress,
    zoneToPickup,
    pickupGroups,
    coach,
    mobsEstimate,
    baseMobXP,
    circuitSteps,
    deferredQuests,
    activeWorldQuests,
    activeDungeonQuests,
    dungeonsEvaluated,
    recommendedDungeons: dungeonsEvaluated.filter((d) => d.inRange),
    specialStatus,
    missingSpells
  };
}
