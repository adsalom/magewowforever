import {
  DEFAULT_ALBUREOS_SNAPSHOT,
  DUNGEONS,
  KEY_SPELLS,
  QUEST_TITLES,
  ROUTE_STEPS,
  SPECIAL_CHAINS
} from './data/guideData.js';

const STORAGE_SNAPSHOT_KEY = 'clow_skyborne_snapshot_v1';
const STORAGE_MANUAL_KEY = 'clow_skyborne_manual_checks_v1';
const STORAGE_SYNC_KEY = 'clow_skyborne_sync_id_v1';

export function decodeCodeString(raw) {
  const cleaned = (raw || '').trim();
  if (!cleaned) throw new Error('El código está vacío.');

  // Acepta URL completa (#c=CLW1:...) o código directo CLW1:...
  let token = cleaned;
  const hashMatch = cleaned.match(/[#&?]c=([^&\s]+)/i);
  if (hashMatch) {
    token = decodeURIComponent(hashMatch[1]);
  }
  if (token.startsWith('CLW1:')) {
    token = token.slice(5);
  }

  // Base64URL -> UTF-8 JSON
  const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const jsonText = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || typeof parsed.lv !== 'number') {
    throw new Error('Formato de código inválido.');
  }
  parsed.source = 'codigo-portatil';
  return parsed;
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

export function loadManualChecks() {
  try {
    const raw = localStorage.getItem(STORAGE_MANUAL_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function toggleManualCheck(id) {
  const current = loadManualChecks();
  current[id] = !current[id];
  try {
    localStorage.setItem(STORAGE_MANUAL_KEY, JSON.stringify(current));
  } catch {}
  return current;
}

export function analyzeProgress(snapshot, manualChecks = {}) {
  const lv = Number(snapshot?.lv || 1);
  const doneSet = new Set(snapshot?.d || []);
  const activeSet = new Set(snapshot?.q || []);
  const spellSet = new Set(snapshot?.s || []);

  // Paso activo según nivel (y avance)
  let currentStep =
    ROUTE_STEPS.find((s) => lv >= s.minLevel && lv < s.maxLevel) ||
    (lv >= 60 ? ROUTE_STEPS[ROUTE_STEPS.length - 1] : ROUTE_STEPS[0]);

  // Calcular progreso de cada paso
  const stepsEvaluated = ROUTE_STEPS.map((step) => {
    const objectives = step.objectives.map((obj) => {
      let autoDone = false;
      if (lv > step.maxLevel + 1) autoDone = true;
      if (obj.questId && doneSet.has(obj.questId)) autoDone = true;
      if (obj.spellKey && spellSet.has(obj.spellKey)) autoDone = true;
      const isActive = obj.questId ? activeSet.has(obj.questId) : false;
      const checked = Boolean(autoDone || manualChecks[obj.id]);
      return { ...obj, autoDone, isActive, checked };
    });

    const completedCount = objectives.filter((o) => o.checked).length;
    const isPast = lv >= step.maxLevel;
    const isCurrent = step.id === currentStep.id;

    return {
      ...step,
      objectives,
      completedCount,
      totalCount: objectives.length,
      isPast,
      isCurrent
    };
  });

  // Qué hechizos faltan para su nivel actual (solo mostramos los relevantes >= 20 o el próximo hito)
  const missingSpells = KEY_SPELLS.filter((sp) => lv >= sp.level && !spellSet.has(sp.key));
  const upcomingSpell = KEY_SPELLS.find((sp) => sp.level > lv);

  // Estado de cadenas especiales
  const specialStatus = SPECIAL_CHAINS.map((chain) => {
    const steps = chain.steps.map((st) => ({
      ...st,
      done: doneSet.has(st.questId),
      active: activeSet.has(st.questId)
    }));
    const allDone = steps.every((s) => s.done);
    const nextStep = steps.find((s) => !s.done) || null;
    const availableNow = lv >= chain.minLevel;
    return { ...chain, steps, allDone, nextStep, availableNow };
  });

  // Mazmorras recomendadas ahora (rango cercano al nivel actual)
  const recommendedDungeons = DUNGEONS.filter(
    (d) => lv >= d.minLevel - 2 && lv <= d.maxLevel + 2
  ).map((d) => {
    const quests = d.quests.map((q) => ({
      ...q,
      done: doneSet.has(q.id),
      active: activeSet.has(q.id)
    }));
    const pendingCount = quests.filter((q) => !q.done).length;
    const activeCount = quests.filter((q) => q.active).length;
    return { ...d, quests, pendingCount, activeCount };
  });

  // Misiones activas en registro con nombre legible
  const activeLog = (snapshot?.q || []).map((qid) => {
    const dungeonMatch = DUNGEONS.find((d) => d.quests.some((dq) => dq.id === qid));
    return {
      id: qid,
      title: QUEST_TITLES[qid] || `Misión #${qid}`,
      dungeonName: dungeonMatch ? dungeonMatch.name : null
    };
  });

  // Construir lista de prioridades "Qué hacer AHORA MISMO"
  const nowActions = [];

  if (lv >= 19 && lv < 20) {
    nowActions.push({
      priority: 'alta',
      icon: 'spell_frost_frostbolt02',
      title: 'Sube 1 nivel al 20 y cambia a Escarcha',
      detail:
        'Al llegar al 20 ve al instructor: entrena Blink, Blizzard, Evocation y Teleport: Stormwind/Ironforge, y pon tus talentos en Frost.'
    });
  } else if (missingSpells.length > 0 && snapshot?.source !== 'snapshot-local') {
    nowActions.push({
      priority: 'alta',
      icon: missingSpells[0].icon,
      title: `Faltan ${missingSpells.length} hechizo(s) clave de tu nivel`,
      detail: `Pasa por el instructor de Mago para entrenar: ${missingSpells.map((s) => s.name).join(', ')}.`
    });
  }

  const sleepingBag = specialStatus.find((c) => c.id === 'sleeping-bag');
  if (sleepingBag && sleepingBag.availableNow && !sleepingBag.allDone) {
    nowActions.push({
      priority: 'media',
      icon: sleepingBag.icon,
      title: 'Consigue el Cozy Sleeping Bag (+3% XP)',
      detail: `Siguiente paso: ${sleepingBag.nextStep?.label}. Usa ForeverDungeonJournal dentro de WoW para seguir su flecha.`
    });
  }

  const camping = specialStatus.find((c) => c.id === 'camping');
  if (camping && camping.availableNow && !camping.allDone && lv <= 15) {
    nowActions.push({
      priority: 'media',
      icon: camping.icon,
      title: 'Desbloquea Camping antes de salir de Zephras',
      detail: camping.nextStep?.label || camping.summary
    });
  }

  if (!snapshot?.ley) {
    nowActions.push({
      priority: 'tip',
      icon: 'spell_arcane_arcane04',
      title: 'Activa tu Línea Ley (+100% regen por 1h)',
      detail:
        'Busca el icono azul de Línea Ley en el mapa de OneForAll en tu zona actual y usa Read Leyline para beber casi cero.'
    });
  }

  const nextCheck = stepsEvaluated
    .find((s) => s.isCurrent)
    ?.objectives.find((o) => !o.checked);
  if (nextCheck) {
    nowActions.push({
      priority: 'ruta',
      icon: currentStep.icon,
      title: `Objetivo de ruta (${currentStep.zone})`,
      detail: nextCheck.text
    });
  }

  const overallPercent = Math.min(100, Math.round(((lv - 1) / 59) * 100));

  return {
    lv,
    overallPercent,
    currentStep,
    stepsEvaluated,
    missingSpells,
    upcomingSpell,
    specialStatus,
    recommendedDungeons,
    activeLog,
    nowActions
  };
}
