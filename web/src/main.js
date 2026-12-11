import './styles.css';
import {
  KEY_SPELLS,
  MAP_CONTINENT,
  QUEST_BY_ID,
  ZONES,
  decodeCodeString,
  getSavedSyncId,
  loadLocalPrefs,
  loadSavedState,
  runMathOptimizer,
  saveLocalPrefs,
  saveSnapshot
} from './engine.js';

// Polyfills condicionales según Modern Web Guidance
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
}
if (!('interestForElement' in HTMLButtonElement.prototype)) {
  import('https://unpkg.com/interestfor@latest').catch(() => {});
}

// Fallback Safari iOS para popover="hint"
const probe = document.createElement('div');
probe.popover = 'hint';
if (probe.popover !== 'hint') {
  document.addEventListener(
    'beforetoggle',
    ({ target, newState }) => {
      const isToggletip =
        target.getAttribute('popover') === 'hint' &&
        document.querySelector(`[popovertarget="${CSS.escape(target.id)}"]`);
      if (newState === 'open' && isToggletip) {
        target.popover = 'auto';
      }
    },
    true
  );
}

let currentTab = 'gps';
let snapshot = loadSavedState();
let prefs = loadLocalPrefs();
let toastMsg = '';
let focusedStepId = null;
let ackSteps = new Set(); // pasos de viaje/recogida/entrega marcados como listos en esta sesión
let showAllDungeons = false;

// =========================================================================
// ICONOS VECTORIALES ESTILO WOW (! DORADO, ? DORADO, ! AZUL, ⚔ OBJETIVO, VIAJE)
// =========================================================================
function wowMarker(type, sizeClass = '') {
  const cls = `wow-marker ${sizeClass}`.trim();
  if (type === 'bang-gold') {
    return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="gY" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff07a"/><stop offset="55%" stop-color="#facc15"/><stop offset="100%" stop-color="#ca8a04"/></linearGradient></defs><path d="M12.2 3.5h7.6l-1.5 16.2h-4.6L12.2 3.5z" fill="url(#gY)" stroke="#111827" stroke-width="2.4" stroke-linejoin="round"/><circle cx="16" cy="25.8" r="3.4" fill="url(#gY)" stroke="#111827" stroke-width="2.4"/></svg>`;
  }
  if (type === 'bang-blue') {
    return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#bae6fd"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs><path d="M12.2 3.5h7.6l-1.5 16.2h-4.6L12.2 3.5z" fill="url(#gB)" stroke="#082f49" stroke-width="2.4" stroke-linejoin="round"/><circle cx="16" cy="25.8" r="3.4" fill="url(#gB)" stroke="#082f49" stroke-width="2.4"/></svg>`;
  }
  if (type === 'turnin-gold') {
    return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="gQ" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff07a"/><stop offset="55%" stop-color="#facc15"/><stop offset="100%" stop-color="#ca8a04"/></linearGradient></defs><path d="M9.2 10.5C9.2 6.2 12.1 3.5 16.3 3.5c4.3 0 7 2.4 7 6.1 0 3-1.6 4.7-3.8 6.1-1.4.9-1.8 1.6-1.8 3.2v.8h-4.4v-1.2c0-2.6 1-4.1 2.9-5.3 1.4-.9 2.2-1.7 2.2-3.2 0-1.5-1-2.4-2.4-2.4-1.6 0-2.5 1-2.6 2.9H9.2z" fill="url(#gQ)" stroke="#111827" stroke-width="2.2" stroke-linejoin="round"/><circle cx="15.6" cy="25.8" r="3.2" fill="url(#gQ)" stroke="#111827" stroke-width="2.2"/></svg>`;
  }
  if (type === 'turnin-silver') {
    return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><path d="M9.2 10.5C9.2 6.2 12.1 3.5 16.3 3.5c4.3 0 7 2.4 7 6.1 0 3-1.6 4.7-3.8 6.1-1.4.9-1.8 1.6-1.8 3.2v.8h-4.4v-1.2c0-2.6 1-4.1 2.9-5.3 1.4-.9 2.2-1.7 2.2-3.2 0-1.5-1-2.4-2.4-2.4-1.6 0-2.5 1-2.6 2.9H9.2z" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.2" stroke-linejoin="round"/><circle cx="15.6" cy="25.8" r="3.2" fill="#cbd5e1" stroke="#0f172a" stroke-width="2.2"/></svg>`;
  }
  if (type === 'travel') {
    return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#0c4a6e" stroke="#7dd3fc" stroke-width="2"/><path d="M9 18.5c3.5-5.5 7.5-7.8 14-8.5-1.2 6.2-3.8 10.2-9.2 13l-1.3-3.5L9 18.5z" fill="#fde047"/></svg>`;
  }
  // combat / objetivo
  return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 25l4-4m0 0l12-12 2-5-5 2-12 12m3 3l-2-2m12 6l-4-4m-4-4l-4-4" stroke="#f87171" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('es-ES');
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function qualityClass(q) {
  if (q === 4) return 'q-4';
  if (q === 3) return 'q-3';
  if (q === 2) return 'q-2';
  return '';
}

function qualityTextClass(q) {
  if (q === 4) return 'text-q4';
  if (q === 3) return 'text-q3';
  if (q === 2) return 'text-q2';
  return '';
}

function continentLabel(c) {
  if (c === 0) return 'Reinos del Este';
  if (c === 1) return 'Kalimdor';
  if (c === 2) return 'Zephras Isle';
  return 'Azeroth';
}

async function persistPrefs() {
  saveLocalPrefs(prefs);
  const key = snapshot?.k || getSavedSyncId();
  if (!key) return;
  try {
    await fetch(`/api/prefs/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(prefs)
    });
  } catch {}
}

async function loadCloudData(syncId, silent = true) {
  const cleanId = (syncId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!cleanId) return;
  try {
    const [stRes, prRes] = await Promise.all([
      fetch(`/api/state/${encodeURIComponent(cleanId)}`),
      fetch(`/api/prefs/${encodeURIComponent(cleanId)}`)
    ]);
    if (stRes.ok) {
      const payload = await stRes.json();
      if (payload && typeof payload.lv === 'number') {
        payload.source = 'cloudflare-kv';
        snapshot = payload;
        saveSnapshot(payload);
        if (!silent) toastMsg = `Actualizado: ${payload.n} (Nivel ${payload.lv}).`;
      }
    } else if (!silent) {
      throw new Error('Aún no hay datos guardados para ese personaje.');
    }
    if (prRes.ok) {
      const cloudPrefs = await prRes.json();
      if (cloudPrefs && typeof cloudPrefs === 'object') {
        prefs = { ...prefs, ...cloudPrefs };
        saveLocalPrefs(prefs);
      }
    }
    render();
  } catch (err) {
    if (!silent) alert(err.message);
  }
}

function initFromUrl() {
  const hash = window.location.hash || '';
  if (hash.includes('c=')) {
    try {
      const decoded = decodeCodeString(hash);
      snapshot = decoded;
      saveSnapshot(decoded);
      toastMsg = `Sincronizado ${decoded.n} (Nivel ${decoded.lv}).`;
      history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (err) {
      toastMsg = `Error leyendo código: ${err.message}`;
    }
  } else {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id') || snapshot?.k || getSavedSyncId();
    loadCloudData(id, true);
  }
}

function renderLootButton(item, uid) {
  const tipId = `tip-${uid}`;
  return `
    <button type="button" class="gear-pill" interestfor="${tipId}" popovertarget="${tipId}" popovertargetaction="show" aria-label="${escapeHtml(item.name)}">
      <img class="wow-icon wow-icon-sm ${qualityClass(item.quality)}" src="/icons/${escapeHtml(item.icon)}.jpg" alt="" />
      <span>
        <strong class="${qualityTextClass(item.quality)}" style="display:block;font-size:0.81rem;">${escapeHtml(item.name)}</strong>
        <small style="color:var(--text-muted);font-size:0.72rem;">${escapeHtml(item.slot)}</small>
      </span>
    </button>
    <div id="${tipId}" popover="hint" role="tooltip" class="wow-tooltip">
      <strong class="${qualityTextClass(item.quality)}">${escapeHtml(item.name)}</strong><br />
      <small style="color:var(--sky-bright)">${escapeHtml(item.slot)} · ID #${item.id || ''}</small>
    </div>
  `;
}

// =========================================================================
// VISTA 1: GPS POR CIRCUITO (SIN VUELOS INNECESARIOS + ICONOS ! / ? DE WOW)
// =========================================================================
function renderGpsTab(opt) {
  const rawSteps = opt.circuitSteps || [];
  const activeSteps = rawSteps.filter((st) => !ackSteps.has(st.id));

  if (!opt.chosenZone || activeSteps.length === 0) {
    return `
      <section class="gps-card">
        <div class="gps-topbar">
          <span class="step-counter">CIRCUITO COMPLETADO</span>
          <button type="button" class="btn-zone-switch" command="show-modal" commandfor="zone-dialog" id="btn-open-zones">Cambiar zona ▾</button>
        </div>
        <h2 class="gps-title">¡Listo con este bloque de Nivel ${opt.lv}!</h2>
        <p class="gps-subtitle">
          Cuando subas de nivel o entregues tus misiones, tira <strong>/reload</strong> en WoW y pulsa <strong>Sincronizar</strong> arriba para calcular el siguiente tramo.
        </p>
      </section>
    `;
  }

  let curIdx = activeSteps.findIndex((st) => st.id === focusedStepId);
  if (curIdx < 0) curIdx = 0;
  const step = activeSteps[curIdx];
  const upcoming = activeSteps.filter((_, i) => i !== curIdx);

  let heroInner = '';

  if (step.kind === 'travel') {
    heroInner = `
      <div class="action-pill turnin">${wowMarker('travel', 'wow-marker-sm')} TRASLADO ÚNICO (${escapeHtml(step.badge)})</div>
      <h2 class="gps-title">${escapeHtml(step.title)}</h2>
      <p class="gps-subtitle" style="margin-block:10px 18px;font-size:0.94rem;color:#e0f2fe;">
        ${escapeHtml(step.detail)}
      </p>
      <div class="gps-xp-row">
        <span class="badge badge-sky">Te quedarás aquí todo el bloque sin volver a volar</span>
        <span class="badge badge-gold">${opt.planQuests.length} misiones · +${fmtNum(opt.plannedWorldXP)} XP</span>
      </div>
      <button type="button" class="btn-hero-done" data-ack-step="${escapeHtml(step.id)}">
        ✓ YA ESTOY EN ${escapeHtml(opt.chosenZone.zoneName.toUpperCase())}, SIGUIENTE →
      </button>
    `;
  } else if (step.kind === 'pickup-batch') {
    heroInner = `
      <div class="action-pill accept">${wowMarker('bang-gold', 'wow-marker-sm')} RECOGE TODAS JUNTAS EN EL PUEBLO (SIN SALIR TODAVÍA)</div>
      <h2 class="gps-title">${escapeHtml(step.title)}</h2>
      <p class="gps-subtitle">Zona del pueblo alrededor de <strong>${step.x}, ${step.y}</strong> · Así sales a hacerlas todas en una sola vuelta.</p>

      <div class="batch-list">
        ${step.quests
          .map(
            (q) => `
          <div class="batch-item">
            ${wowMarker('bang-gold')}
            <div class="batch-item-main">
              <strong><span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}</strong>
              <small>Habla con <strong>${escapeHtml(q.g || 'NPC')}</strong> · +${fmtNum(q.effXp)} XP</small>
            </div>
            <span class="coord-chip">${q.x}, ${q.y}</span>
          </div>
        `
          )
          .join('')}
      </div>

      <button type="button" class="btn-hero-done" data-ack-step="${escapeHtml(step.id)}">
        ✓ YA LAS COGÍ TODAS, EMPEZAR RECORRIDO →
      </button>
    `;
  } else if (step.kind === 'turnin-batch') {
    heroInner = `
      <div class="action-pill accept">${wowMarker('turnin-gold', 'wow-marker-sm')} ENTREGA MASIVA EN EL PUEBLO</div>
      <h2 class="gps-title">${escapeHtml(step.title)}</h2>
      <p class="gps-subtitle">Todas se entregan aquí mismo en ${escapeHtml(step.zoneName)} (cero vuelos): <strong>+${fmtNum(step.totalXp)} XP de golpe</strong>.</p>

      <div class="batch-list">
        ${step.quests
          .map(
            (q) => `
          <div class="batch-item">
            ${wowMarker('turnin-gold')}
            <div class="batch-item-main">
              <strong>${escapeHtml(q.n)}</strong>
              <small>Entrega a <strong>${escapeHtml(q.t)}</strong> · +${fmtNum(q.effXp)} XP</small>
            </div>
            <span class="coord-chip">${q.tx}, ${q.ty}</span>
          </div>
        `
          )
          .join('')}
      </div>

      <button type="button" class="btn-hero-done" data-ack-step="${escapeHtml(step.id)}">
        ✓ TODAS ENTREGADAS →
      </button>
    `;
  } else {
    // Paso de misión individual
    const q = step.quest;
    const note = prefs.notes?.[String(q.id)] || '';
    const needPickup = !q.inLog && !step.alreadyBatchedPickup;

    heroInner = `
      <div class="action-pill ${needPickup ? 'accept' : 'turnin'}">
        ${needPickup ? `${wowMarker('bang-gold', 'wow-marker-sm')} COGE Y HAZ ESTA MISIÓN` : `${wowMarker('combat', 'wow-marker-sm')} COMPLETA EN EL RECORRIDO`}
      </div>

      <h2 class="gps-title">
        <span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}
      </h2>
      ${q.en ? `<p class="gps-subtitle">${escapeHtml(q.en)}</p>` : ''}

      <div class="gps-directions">
        ${
          needPickup
            ? `
          <div class="gps-step-line">
            <div class="gps-step-badge">${wowMarker('bang-gold')}</div>
            <div>
              <strong>Cógela con ${escapeHtml(q.g || 'NPC')}</strong>
              <small>${escapeHtml(q.zoneName)}</small>
            </div>
            <span class="coord-chip">${q.x}, ${q.y}</span>
          </div>
        `
            : ''
        }

        ${
          q.ox
            ? `
          <div class="gps-step-line">
            <div class="gps-step-badge">${wowMarker('combat')}</div>
            <div>
              <strong>Completa el objetivo aquí</strong>
              <small>${escapeHtml(ZONES[String(q.om)] || q.zoneName)}</small>
            </div>
            <span class="coord-chip">${q.ox}, ${q.oy}</span>
          </div>
        `
            : ''
        }

        ${
          q.t && !step.isRemoteTurnin
            ? `
          <div class="gps-step-line">
            <div class="gps-step-badge">${wowMarker('turnin-gold')}</div>
            <div>
              <strong>Entrégala al volver al pueblo a ${escapeHtml(q.t)}</strong>
              <small>En ${escapeHtml(q.zoneName)} (sin volar)</small>
            </div>
            <span class="coord-chip">${q.tx}, ${q.ty}</span>
          </div>
        `
            : ''
        }

        ${
          step.isRemoteTurnin
            ? `
          <div class="no-fly-chip">
            ${wowMarker('turnin-silver', 'wow-marker-sm')}
            <span><strong>No vueles solo por esta:</strong> guárdala lista y entrégala cuando vayas a <strong>${escapeHtml(step.remoteZoneName)}</strong> (${escapeHtml(q.t)} · ${q.tx}, ${q.ty}).</span>
          </div>
        `
            : ''
        }
      </div>

      <div class="gps-xp-row">
        <span class="badge badge-sky">+${q.est ? '~' : ''}${fmtNum(q.effXp)} XP (${q.pctOfLevel}% nivel)</span>
        ${q.chainXp > q.effXp ? `<span class="badge badge-gold">Abre cadena: +${fmtNum(q.chainXp)} XP</span>` : ''}
      </div>

      ${note ? `<div class="note-banner">📝 ${escapeHtml(note)}</div>` : ''}

      <button type="button" class="btn-hero-done" data-done-qid="${q.id}">
        ✓ LISTO, SIGUIENTE PASO →
      </button>

      <div class="gps-secondary">
        <button type="button" class="btn-ghost" data-skip-qid="${q.id}">Saltar esta misión</button>
        <button type="button" class="btn-ghost" data-note-qid="${q.id}">📝 ${note ? 'Editar nota' : 'Añadir nota'}</button>
      </div>
    `;
  }

  return `
    <section class="gps-card">
      <div class="gps-topbar">
        <span class="step-counter">PASO ${curIdx + 1} DE ${activeSteps.length} · ${escapeHtml(continentLabel(opt.chosenZone.continent))}</span>
        <button type="button" class="btn-zone-switch" command="show-modal" commandfor="zone-dialog" id="btn-open-zones">
          📍 ${escapeHtml(opt.chosenZone.zoneName)} ▾
        </button>
      </div>
      ${heroInner}
    </section>

    <section class="queue-section">
      <div class="section-head">
        <h2>Próximos pasos del circuito (${upcoming.length})</h2>
      </div>
      <div class="queue-list">
        ${upcoming
          .map((st, idx) => {
            if (st.kind === 'pickup-batch') {
              return `
                <button type="button" class="queue-row" data-focus-step="${escapeHtml(st.id)}">
                  ${wowMarker('bang-gold')}
                  <span class="queue-main">
                    <div class="queue-title">${escapeHtml(st.title)}</div>
                    <div class="queue-sub">Pueblo (${st.x}, ${st.y}) · Coger todas antes de salir</div>
                  </span>
                  <span class="queue-xp">+${fmtNum(st.totalXp)}</span>
                </button>
              `;
            }
            if (st.kind === 'turnin-batch') {
              return `
                <button type="button" class="queue-row" data-focus-step="${escapeHtml(st.id)}">
                  ${wowMarker('turnin-gold')}
                  <span class="queue-main">
                    <div class="queue-title">${escapeHtml(st.title)}</div>
                    <div class="queue-sub">Vuelve al pueblo y entrega todo junto</div>
                  </span>
                  <span class="queue-xp">+${fmtNum(st.totalXp)}</span>
                </button>
              `;
            }
            if (st.kind === 'travel') {
              return `
                <button type="button" class="queue-row" data-focus-step="${escapeHtml(st.id)}">
                  ${wowMarker('travel')}
                  <span class="queue-main">
                    <div class="queue-title">${escapeHtml(st.title)}</div>
                    <div class="queue-sub">${escapeHtml(st.badge)}</div>
                  </span>
                </button>
              `;
            }
            const q = st.quest;
            const iconType = q.inLog || st.alreadyBatchedPickup ? 'combat' : 'bang-gold';
            return `
              <button type="button" class="queue-row" data-focus-step="${escapeHtml(st.id)}">
                ${wowMarker(iconType)}
                <span class="queue-main">
                  <div class="queue-title"><span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}</div>
                  <div class="queue-sub">
                    ${q.ox ? `Objetivo (${q.ox}, ${q.oy})` : `${escapeHtml(q.g || 'NPC')} (${q.x}, ${q.y})`}
                    ${st.isRemoteTurnin ? ` · Entregar después en ${escapeHtml(st.remoteZoneName)}` : ''}
                  </div>
                </span>
                <span class="queue-xp">+${fmtNum(q.effXp)}</span>
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="legend-strip" aria-label="Significado de iconos">
        <span class="legend-item">${wowMarker('bang-gold', 'wow-marker-sm')} Coger misión</span>
        <span class="legend-item">${wowMarker('combat', 'wow-marker-sm')} Completar en zona</span>
        <span class="legend-item">${wowMarker('turnin-gold', 'wow-marker-sm')} Entregar aquí</span>
        <span class="legend-item">${wowMarker('turnin-silver', 'wow-marker-sm')} Guardar (no volar aún)</span>
        <span class="legend-item">${wowMarker('bang-blue', 'wow-marker-sm')} Mazmorra / Especial</span>
      </div>

      <div class="summary-foot">
        <strong>Por qué elegimos ${escapeHtml(opt.chosenZone.zoneName)}:</strong> está en tu mismo continente (<strong>${escapeHtml(continentLabel(opt.chosenZone.continent))}</strong>) para evitar vuelos innecesarios y sus <strong>${opt.planQuests.length} misiones</strong>${opt.pinnedDungeonXP > 0 ? ' + DGs' : ''} cubren el <strong>${opt.coveragePct}%</strong> de tu barra para <strong>Nivel ${opt.lv + 1}</strong>.
      </div>
    </section>
  `;
}

// =========================================================================
// VISTA 2: MAZMORRAS (! AZUL DE MAZMORRA + FOREVER DUNGEON JOURNAL)
// =========================================================================
function renderDungeonsTab(opt) {
  const list = showAllDungeons ? opt.dungeonsEvaluated : opt.recommendedDungeons;
  return `
    <div class="section-head" style="margin-block-start:16px;">
      <h2 style="display:flex;align-items:center;gap:6px;">${wowMarker('bang-blue', 'wow-marker-sm')} Mazmorras para Nivel ${opt.lv}</h2>
      <button type="button" class="btn-ghost" id="btn-toggle-all-dg">
        ${showAllDungeons ? `Solo mi nivel (${opt.recommendedDungeons.length})` : `Ver todas (${opt.dungeonsEvaluated.length})`}
      </button>
    </div>

    <div class="cards-grid">
      ${list
        .map(
          (d, dIdx) => `
        <article class="dg-card ${d.pinned ? 'pinned' : ''}">
          <div class="dg-head">
            <img class="wow-icon q-3" src="/icons/${escapeHtml(d.icon)}.jpg" alt="" />
            <div style="flex:1;min-inline-size:0;">
              <h3>${escapeHtml(d.name)}</h3>
              <p>Nv ${d.minLevel}–${d.maxLevel} · ${escapeHtml(d.location)}</p>
            </div>
            ${d.isCustom ? '<span class="badge badge-sky">Forever</span>' : ''}
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <span class="badge badge-gold">+${fmtNum(d.totalPendingXP)} XP en misiones (${d.levelPct}% nivel)</span>
            <span class="badge">${d.pendingCount} pendientes</span>
          </div>

          <button type="button" class="btn ${d.pinned ? 'btn-gold' : 'btn-primary'}" data-pin-dg="${escapeHtml(d.id)}">
            ${d.pinned ? '★ Contada para este nivel (toca para quitar)' : '+ Contar esta DG (menos quests de campo)'}
          </button>

          <details class="clean-fold">
            <summary>Ver ${d.quests.length} misiones y prerequisitos</summary>
            <div style="display:flex;flex-direction:column;gap:8px;margin-block-start:10px;">
              ${d.quests
                .map(
                  (q) => `
                <div style="font-size:0.82rem;padding-block-end:6px;border-block-end:1px solid rgba(255,255,255,0.06);">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <strong style="display:inline-flex;align-items:center;gap:5px;${q.done ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">
                      ${q.done ? wowMarker('turnin-gold', 'wow-marker-sm') : wowMarker('bang-blue', 'wow-marker-sm')}
                      [${q.lv}] ${escapeHtml(q.name)}
                    </strong>
                    <span style="color:var(--sky-bright);white-space:nowrap;">+${fmtNum(q.effXp)}</span>
                  </div>
                  <div style="color:var(--text-muted);font-size:0.75rem;">${escapeHtml(q.pickup || 'Dentro de la mazmorra')}</div>
                  ${
                    !q.done && q.missingPrereqs.length
                      ? `<div style="color:var(--text-gold);font-size:0.74rem;margin-block-start:2px;">Antes haz: ${q.missingPrereqs.map((p) => escapeHtml(p.name)).join(' → ')}</div>`
                      : ''
                  }
                </div>
              `
                )
                .join('')}
            </div>
          </details>

          ${
            d.loot?.length
              ? `
            <details class="clean-fold">
              <summary>Ver loot azul de Mago (${d.loot.length})</summary>
              <div class="gear-row">${d.loot.map((l, lIdx) => renderLootButton(l, `dg-${dIdx}-${lIdx}`)).join('')}</div>
            </details>
          `
              : ''
          }
        </article>
      `
        )
        .join('')}
    </div>
  `;
}

// =========================================================================
// VISTA 3: ESPECIALES (! AZUL: COZY BAG, CAMPING, HECHIZOS)
// =========================================================================
function renderSpecialTab(opt) {
  const spellSet = new Set(snapshot?.s || []);
  return `
    <div class="section-head" style="margin-block-start:16px;">
      <h2 style="display:flex;align-items:center;gap:6px;">${wowMarker('bang-blue', 'wow-marker-sm')} Cadenas obligatorias</h2>
    </div>
    <div class="cards-grid">
      ${opt.specialStatus
        .map(
          (c) => `
        <article class="panel" style="${!c.allDone && c.availableNow ? 'border-color:var(--border-gold);' : ''}">
          <div class="dg-head" style="margin-block-end:10px;">
            <img class="wow-icon ${qualityClass(c.quality || 3)}" src="/icons/${escapeHtml(c.icon)}.jpg" alt="" />
            <div>
              <h3>${escapeHtml(c.name)}</h3>
              <p>Desde Nv ${c.minLevel} · ${escapeHtml(c.reward)}</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${c.steps
              .map(
                (st) => `
              <div style="display:flex;align-items:center;gap:6px;font-size:0.82rem;color:${st.done ? 'var(--text-muted)' : 'var(--text-main)'};${st.done ? 'text-decoration:line-through;' : ''}">
                ${st.done ? wowMarker('turnin-gold', 'wow-marker-sm') : wowMarker('bang-blue', 'wow-marker-sm')}
                <span>${escapeHtml(st.label)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </article>
      `
        )
        .join('')}
    </div>

    <div class="section-head" style="margin-block-start:20px;">
      <h2>Hechizos clave de Mago por nivel</h2>
    </div>
    <div class="cards-grid">
      ${KEY_SPELLS.map((sp) => {
        const learned = spellSet.has(sp.key);
        const unlocked = opt.lv >= sp.level;
        return `
          <article class="panel">
            <div class="dg-head" style="margin-block-end:6px;">
              <img class="wow-icon ${learned ? 'q-2' : 'q-3'}" src="/icons/${escapeHtml(sp.icon)}.jpg" alt="" />
              <div style="flex:1;">
                <h3>${escapeHtml(sp.name)}</h3>
                <p>Nivel ${sp.level} · ${escapeHtml(sp.type)}</p>
              </div>
              <span class="badge ${learned ? 'badge-ok' : unlocked ? 'badge-gold' : ''}">
                ${learned ? 'Listo' : unlocked ? 'Entrenar' : `Nv ${sp.level}`}
              </span>
            </div>
            <p style="margin:0;font-size:0.82rem;color:var(--text-muted);">${escapeHtml(sp.note)}</p>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

// =========================================================================
// VISTA 4: MI PERSONAJE (REGISTRO + OMITIDAS)
// =========================================================================
function renderLogTab(opt) {
  const skippedList = (prefs.skipped || []).map((id) => QUEST_BY_ID.get(Number(id)) || { id, n: `Misión #${id}`, lv: '?' });
  const manualList = (prefs.manualDone || []).map((id) => QUEST_BY_ID.get(Number(id)) || { id, n: `Misión #${id}`, lv: '?' });

  return `
    <div class="section-head" style="margin-block-start:16px;">
      <h2>Misiones en tu Registro de WoW (${opt.activeWorldQuests.length + opt.activeDungeonQuests.length})</h2>
    </div>
    <div class="cards-grid">
      <section class="panel">
        <h3 style="margin:0 0 10px;color:var(--text-gold);font-size:0.95rem;">Mundo abierto (${opt.activeWorldQuests.length})</h3>
        <div class="queue-list">
          ${
            opt.activeWorldQuests.length
              ? opt.activeWorldQuests
                  .map(
                    (q) => `
                <div class="gps-step-line" style="padding:10px 12px;">
                  ${wowMarker('combat', 'wow-marker-sm')}
                  <div style="flex:1;">
                    <strong><span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}</strong>
                    <small>${escapeHtml(q.zoneName)}</small>
                  </div>
                  <span class="queue-xp">+${fmtNum(q.effXp)}</span>
                </div>
              `
                  )
                  .join('')
              : '<small style="color:var(--text-muted);">Sin misiones de mundo abiertas.</small>'
          }
        </div>
      </section>

      <section class="panel">
        <h3 style="margin:0 0 10px;color:var(--sky-bright);font-size:0.95rem;">De Mazmorra (guardar para grupo · ${opt.activeDungeonQuests.length})</h3>
        <div class="queue-list">
          ${
            opt.activeDungeonQuests.length
              ? opt.activeDungeonQuests
                  .map(
                    (q) => `
                <div class="gps-step-line" style="padding:10px 12px;">
                  ${wowMarker('bang-blue', 'wow-marker-sm')}
                  <div style="flex:1;">
                    <strong><span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}</strong>
                    <small>${escapeHtml(q.dg)}</small>
                  </div>
                  <span class="queue-xp">+${fmtNum(q.effXp)}</span>
                </div>
              `
                  )
                  .join('')
              : '<small style="color:var(--text-muted);">Sin misiones de mazmorra en el registro.</small>'
          }
        </div>
      </section>
    </div>

    <div class="section-head" style="margin-block-start:20px;">
      <h2>Tus cambios manuales (Cloudflare KV)</h2>
    </div>
    <div class="cards-grid">
      <section class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-block-end:8px;">
          <strong style="color:var(--danger);font-size:0.9rem;">Saltadas (${skippedList.length})</strong>
          ${skippedList.length ? '<button type="button" class="btn-ghost" id="btn-clear-skipped">Restaurar todas</button>' : ''}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${skippedList.length ? skippedList.map((q) => `<button type="button" class="btn" style="min-block-size:32px;font-size:0.78rem;" data-unskip-qid="${q.id}">↩ ${escapeHtml(q.n)}</button>`).join('') : '<small style="color:var(--text-muted);">Ninguna.</small>'}
        </div>
      </section>

      <section class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-block-end:8px;">
          <strong style="color:var(--ok-soft);font-size:0.9rem;">Marcadas hechas en iPad (${manualList.length})</strong>
          ${manualList.length ? '<button type="button" class="btn-ghost" id="btn-clear-manual">Limpiar</button>' : ''}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${manualList.length ? manualList.map((q) => `<button type="button" class="btn" style="min-block-size:32px;font-size:0.78rem;" data-unmanual-qid="${q.id}">↩ ${escapeHtml(q.n)}</button>`).join('') : '<small style="color:var(--text-muted);">Ninguna.</small>'}
        </div>
      </section>
    </div>
  `;
}

function render() {
  const opt = runMathOptimizer(snapshot, prefs);
  const currPct = opt.maxXP > 0 ? (opt.currXP / opt.maxXP) * 100 : 0;
  const dgPct = opt.maxXP > 0 ? Math.min(100 - currPct, (opt.pinnedDungeonXP / opt.maxXP) * 100) : 0;
  const worldPct = opt.maxXP > 0 ? Math.min(100 - currPct - dgPct, (opt.plannedWorldXP / opt.maxXP) * 100) : 0;
  const curCont = MAP_CONTINENT[Number(snapshot?.m || 0)];

  document.getElementById('app').innerHTML = `
    <header class="topbar">
      <div class="topbar-inner">
        <div class="char-strip">
          <img class="wow-icon q-3" src="/icons/classicon_mage.jpg" alt="Mago" />
          <div class="char-strip-info">
            <div class="char-strip-row">
              <h1 class="char-name">${escapeHtml(snapshot?.n || 'Albureos')} · Nv ${opt.lv}</h1>
              <span class="char-xp-text">Faltan ${fmtNum(opt.remainingXP)} XP</span>
            </div>
            <div class="mini-xp-track" aria-label="Barra de XP al siguiente nivel">
              <div class="xp-seg-curr" style="inline-size:${currPct.toFixed(1)}%;"></div>
              <div class="xp-seg-dg" style="inline-size:${dgPct.toFixed(1)}%;"></div>
              <div class="xp-seg-world" style="inline-size:${worldPct.toFixed(1)}%;"></div>
            </div>
          </div>
        </div>
        <button type="button" class="btn btn-primary" command="show-modal" commandfor="sync-dialog" id="btn-open-sync">
          ↻ Sincronizar
        </button>
      </div>
    </header>

    <main class="app-shell">
      ${toastMsg ? `<div class="toast-bar">${escapeHtml(toastMsg)}</div>` : ''}
      ${
        currentTab === 'gps'
          ? renderGpsTab(opt)
          : currentTab === 'dungeons'
            ? renderDungeonsTab(opt)
            : currentTab === 'special'
              ? renderSpecialTab(opt)
              : renderLogTab(opt)
      }
    </main>

    <nav class="bottom-nav" aria-label="Navegación principal">
      <div class="bottom-nav-inner" role="tablist">
        <button type="button" class="nav-tab" role="tab" data-tab="gps" aria-selected="${currentTab === 'gps'}">
          <img src="/icons/spell_arcane_arcane04.jpg" alt="" />
          <span>Guía</span>
        </button>
        <button type="button" class="nav-tab" role="tab" data-tab="dungeons" aria-selected="${currentTab === 'dungeons'}">
          <img src="/icons/inv_misc_key_03.jpg" alt="" />
          <span>Mazmorras</span>
        </button>
        <button type="button" class="nav-tab" role="tab" data-tab="special" aria-selected="${currentTab === 'special'}">
          <img src="/icons/inv_misc_bag_bigbagofenchantments.jpg" alt="" />
          <span>Especiales</span>
        </button>
        <button type="button" class="nav-tab" role="tab" data-tab="log" aria-selected="${currentTab === 'log'}">
          <img src="/icons/inv_misc_map_01.jpg" alt="" />
          <span>Personaje</span>
        </button>
      </div>
    </nav>

    <dialog id="zone-dialog" class="wow-modal" closedby="any" aria-labelledby="zone-dialog-title">
      <div class="modal-header">
        <h1 id="zone-dialog-title">Elegir zona para Nivel ${opt.lv}</h1>
        <form method="dialog"><button type="submit" class="btn-ghost" value="close">Cerrar</button></form>
      </div>
      <p style="margin:0 0 12px;font-size:0.83rem;color:var(--text-muted);">
        Priorizamos <strong>${escapeHtml(continentLabel(curCont))}</strong> (tu continente actual) para evitar vuelos y barcos innecesarios:
      </p>
      ${opt.zoneRankings
        .map(
          (z, idx) => `
        <button type="button" class="zone-option" data-select-zone="${z.mapId}" aria-current="${opt.chosenZone?.mapId === z.mapId}">
          <span>
            <strong style="display:block;color:var(--text-gold);">#${idx + 1} ${escapeHtml(z.zoneName)}</strong>
            <small style="color:var(--text-muted);">
              ${escapeHtml(continentLabel(z.continent))} · ${z.questCount} quests · ${z.travelAdvice ? escapeHtml(z.travelAdvice.badge) : 'Estás aquí'}
            </small>
          </span>
          <span class="badge badge-sky">+${fmtNum(z.totalXp)} XP</span>
        </button>
      `
        )
        .join('')}
    </dialog>

    <dialog id="sync-dialog" class="wow-modal" closedby="any" aria-labelledby="sync-dialog-title">
      <div class="modal-header">
        <h1 id="sync-dialog-title">Sincronizar personaje</h1>
        <form method="dialog"><button type="submit" class="btn-ghost" value="close">Cerrar</button></form>
      </div>
      <button type="button" class="btn btn-gold" style="inline-size:100%;min-block-size:46px;" id="btn-load-kv">
        ↻ Traer última foto de Cloudflare (tras /reload)
      </button>

      <label class="field-label" for="sync-id-input">ID del personaje</label>
      <input id="sync-id-input" class="input-box" type="text" value="${escapeHtml(getSavedSyncId())}" placeholder="albureos" />

      <hr style="border:0;border-block-start:1px solid var(--border-subtle);margin-block:16px;" />

      <label class="field-label" for="code-input">O pega el código de /clow guia (CLW2:...)</label>
      <textarea id="code-input" class="input-box" rows="3" placeholder="CLW2:..."></textarea>
      <div style="display:flex;gap:8px;margin-block-start:10px;">
        <button type="button" class="btn btn-primary" style="flex:1;" id="btn-apply-code">Cargar Código</button>
        <button type="button" class="btn" id="btn-paste-clipboard">Pegar</button>
      </div>
      <p id="sync-modal-status" style="color:var(--sky-bright);font-size:0.82rem;margin:8px 0 0;"></p>
    </dialog>
  `;

  wireEvents();
}

function wireDialogFallback(dialog, triggerBtn) {
  if (!dialog) return;
  if (triggerBtn && !('commandForElement' in HTMLButtonElement.prototype)) {
    triggerBtn.addEventListener('click', () => dialog.showModal());
  }
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && isOutside(e)) dialog.close(); });
  }
}

function wireEvents() {
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab;
      toastMsg = '';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  const syncDialog = document.getElementById('sync-dialog');
  const zoneDialog = document.getElementById('zone-dialog');
  wireDialogFallback(syncDialog, document.getElementById('btn-open-sync'));
  wireDialogFallback(zoneDialog, document.getElementById('btn-open-zones'));

  document.querySelectorAll('[data-select-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.selectedZone = Number(btn.dataset.selectZone);
      focusedStepId = null;
      ackSteps.clear();
      toastMsg = 'Zona cambiada y circuito recalculado.';
      zoneDialog?.close();
      persistPrefs();
      render();
    });
  });

  document.querySelectorAll('[data-focus-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      focusedStepId = btn.dataset.focusStep;
      toastMsg = '';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('[data-ack-step]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ackSteps.add(btn.dataset.ackStep);
      focusedStepId = null;
      toastMsg = '✓ Paso listo, continuamos el circuito.';
      render();
    });
  });

  document.querySelectorAll('[data-done-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.doneQid);
      if (!prefs.manualDone.includes(qid)) prefs.manualDone.push(qid);
      focusedStepId = null;
      toastMsg = '✓ Misión hecha. Pasando al siguiente paso...';
      persistPrefs();
      render();
    });
  });

  document.querySelectorAll('[data-skip-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.skipQid);
      if (!prefs.skipped.includes(qid)) prefs.skipped.push(qid);
      focusedStepId = null;
      toastMsg = 'Misión saltada.';
      persistPrefs();
      render();
    });
  });

  document.querySelectorAll('[data-unskip-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.unskipQid);
      prefs.skipped = prefs.skipped.filter((x) => Number(x) !== qid);
      persistPrefs();
      render();
    });
  });

  document.querySelectorAll('[data-unmanual-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.unmanualQid);
      prefs.manualDone = prefs.manualDone.filter((x) => Number(x) !== qid);
      persistPrefs();
      render();
    });
  });

  document.querySelectorAll('[data-note-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = String(btn.dataset.noteQid);
      const prev = prefs.notes?.[qid] || '';
      const next = prompt('Nota para esta misión (vacío para borrar):', prev);
      if (next === null) return;
      prefs.notes = prefs.notes || {};
      if (next.trim()) prefs.notes[qid] = next.trim();
      else delete prefs.notes[qid];
      persistPrefs();
      render();
    });
  });

  document.querySelectorAll('[data-pin-dg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pinDg;
      if (prefs.pinnedDungeons.includes(id)) {
        prefs.pinnedDungeons = prefs.pinnedDungeons.filter((x) => x !== id);
        toastMsg = 'Mazmorra quitada del presupuesto.';
      } else {
        prefs.pinnedDungeons.push(id);
        toastMsg = 'Mazmorra incluida: XP restada del circuito.';
      }
      persistPrefs();
      render();
    });
  });

  document.getElementById('btn-toggle-all-dg')?.addEventListener('click', () => {
    showAllDungeons = !showAllDungeons;
    render();
  });

  document.getElementById('btn-clear-skipped')?.addEventListener('click', () => {
    prefs.skipped = [];
    persistPrefs();
    render();
  });

  document.getElementById('btn-clear-manual')?.addEventListener('click', () => {
    prefs.manualDone = [];
    persistPrefs();
    render();
  });

  document.getElementById('btn-load-kv')?.addEventListener('click', () => {
    const val = document.getElementById('sync-id-input')?.value || 'albureos';
    syncDialog?.close();
    loadCloudData(val, false);
  });

  document.getElementById('btn-apply-code')?.addEventListener('click', () => {
    const raw = document.getElementById('code-input')?.value || '';
    const msg = document.getElementById('sync-modal-status');
    try {
      const parsed = decodeCodeString(raw);
      snapshot = parsed;
      saveSnapshot(parsed);
      focusedStepId = null;
      ackSteps.clear();
      toastMsg = `Actualizado ${parsed.n} (Nivel ${parsed.lv}).`;
      syncDialog?.close();
      render();
    } catch (err) {
      if (msg) msg.textContent = err.message;
    }
  });

  document.getElementById('btn-paste-clipboard')?.addEventListener('click', async () => {
    const msg = document.getElementById('sync-modal-status');
    try {
      const text = await navigator.clipboard.readText();
      const input = document.getElementById('code-input');
      if (input) input.value = text;
    } catch {
      if (msg) msg.textContent = 'Toca dentro del recuadro y pulsa Pegar.';
    }
  });
}

document.addEventListener(
  'toggle',
  (e) => {
    const pop = e.target;
    if (!pop?.id) return;
    const open = pop.matches(':popover-open');
    document.querySelectorAll(`[popovertarget="${CSS.escape(pop.id)}"]`).forEach((trg) => {
      trg.setAttribute('aria-expanded', String(open));
    });
  },
  true
);

initFromUrl();
render();
