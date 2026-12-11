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
// VISTA 1: GUÍA EN TIEMPO REAL (3 LISTAS CLARAS: LISTAS / EN REGISTRO / POR COGER)
// =========================================================================
function renderRealTimeQuestRow(q, status) {
  const note = prefs.notes?.[String(q.id)] || '';
  const icon = status === 'ready' ? 'turnin-gold' : status === 'in-log' ? 'combat' : 'bang-gold';
  const statusPill =
    status === 'ready'
      ? '<span class="badge badge-gold">LISTA PARA ENTREGAR</span>'
      : status === 'in-log'
        ? '<span class="badge badge-sky">EN TU REGISTRO</span>'
        : '<span class="badge">POR COGER</span>';

  return `
    <article class="rt-quest">
      <div class="rt-quest-head">
        ${wowMarker(icon)}
        <div class="rt-quest-name">
          <span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}
          ${q.en ? `<small style="color:var(--text-muted);font-weight:500;"> (${escapeHtml(q.en)})</small>` : ''}
        </div>
        <span class="queue-xp">+${q.est ? '~' : ''}${fmtNum(q.effXp)} XP</span>
      </div>

      <div class="rt-quest-meta">
        ${
          status === 'to-pickup'
            ? `<span>Coger: <strong>${escapeHtml(q.g || 'NPC')}</strong> <span class="coord-chip" style="padding:2px 7px;font-size:0.78rem;">${q.x}, ${q.y}</span></span>`
            : ''
        }
        ${
          status !== 'ready' && q.ox
            ? `<span>Hacer en: <span class="coord-chip" style="padding:2px 7px;font-size:0.78rem;">${q.ox}, ${q.oy}</span></span>`
            : ''
        }
        ${
          q.t && !q.isRemoteTurnin
            ? `<span>Entregar: <strong>${escapeHtml(q.t)}</strong> <span class="coord-chip" style="padding:2px 7px;font-size:0.78rem;">${q.tx}, ${q.ty}</span></span>`
            : ''
        }
      </div>

      ${
        q.isRemoteTurnin
          ? `<div class="no-fly-chip">${wowMarker('turnin-silver', 'wow-marker-sm')} <span>No vueles solo por esta — guárdala y entrégala al pasar por <strong>${escapeHtml(q.remoteZoneName)}</strong> (${escapeHtml(q.t)} · ${q.tx}, ${q.ty}).</span></div>`
          : ''
      }

      ${note ? `<div class="note-banner" style="margin:2px 0;">📝 ${escapeHtml(note)}</div>` : ''}

      <div class="rt-quest-foot">
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          ${statusPill}
          <span style="font-size:0.76rem;color:var(--text-muted);">${q.pctOfLevel}% del nivel</span>
          ${q.chainXp > q.effXp ? `<span class="badge badge-gold">Cadena +${fmtNum(q.chainXp)}</span>` : ''}
        </div>
        <div style="display:flex;gap:4px;">
          <button type="button" class="btn-ghost" data-note-qid="${q.id}">📝</button>
          ${status === 'to-pickup' ? `<button type="button" class="btn-ghost" data-skip-qid="${q.id}">Omitir</button>` : ''}
        </div>
      </div>
    </article>
  `;
}

function renderGpsTab(opt) {
  if (!opt.chosenZone) {
    return `
      <section class="state-block">
        <h2 class="state-title">Sin misiones pendientes en este nivel</h2>
        <p class="state-sub">Tira <strong>/reload</strong> en WoW y pulsa <strong>Sincronizar</strong> arriba.</p>
      </section>
    `;
  }

  const travel = opt.chosenZone.travelAdvice;
  const coach = opt.coach;

  return `
    ${
      coach
        ? `
      <section class="coach-card tone-${escapeHtml(coach.tone)}">
        <div class="coach-top">
          <span class="coach-tag">${escapeHtml(coach.tag)}</span>
          <span class="coach-mobs">≈ ${coach.mobsEstimate <= 1 ? '1–2' : fmtNum(coach.mobsEstimate)} bichos (~${coach.baseMobXP} XP/bicho)</span>
        </div>
        <h2 class="coach-headline">${escapeHtml(coach.headline)}</h2>
        <p class="coach-action">👉 ${escapeHtml(coach.action)}</p>
        <div class="coach-reload">🔄 ${escapeHtml(coach.reloadTip)}</div>
      </section>
    `
        : ''
    }

    <section class="zone-banner">
      <div>
        <h2>📍 Zona objetivo: ${escapeHtml(opt.chosenZone.zoneName)}</h2>
        <p>
          ${escapeHtml(continentLabel(opt.chosenZone.continent))}
          ${travel ? ` · ${escapeHtml(travel.badge)}` : ' · Ya estás en esta zona'}
          · Cubre <strong>${opt.coveragePct}%</strong> para Nv ${opt.lv + 1}
        </p>
      </div>
      <button type="button" class="btn-zone-switch" command="show-modal" commandfor="zone-dialog" id="btn-open-zones">
        Cambiar zona ▾
      </button>
    </section>

    ${
      opt.zoneReadyTurnin.length
        ? `
      <section class="state-block ready">
        <div class="state-header">
          <h3 class="state-title">${wowMarker('turnin-gold')} Listas para entregar (${opt.zoneReadyTurnin.length})</h3>
          <span class="badge badge-gold">+${fmtNum(opt.zoneReadyTurnin.reduce((s, q) => s + q.effXp, 0))} XP</span>
        </div>
        <p class="state-sub">Ya las completaste en WoW — solo pasa a cobrar la XP (desaparecen solas al entregar y tirar /reload).</p>
        <div class="queue-list">
          ${opt.zoneReadyTurnin.map((q) => renderRealTimeQuestRow(q, 'ready')).join('')}
        </div>
      </section>
    `
        : ''
    }

    <section class="state-block in-log">
      <div class="state-header">
        <h3 class="state-title">${wowMarker('combat')} Ya las tienes en tu registro (${opt.zoneInProgress.length})</h3>
        <span class="badge badge-sky">+${fmtNum(opt.zoneInProgress.reduce((s, q) => s + q.effXp, 0))} XP</span>
      </div>
      ${
        opt.zoneInProgress.length
          ? `
        <p class="state-sub">Estas misiones <strong>ya están aceptadas en tu Quest Log de WoW</strong>. Solo complétalas y entrégalas.</p>
        <div class="queue-list">
          ${opt.zoneInProgress.map((q) => renderRealTimeQuestRow(q, 'in-log')).join('')}
        </div>
      `
          : `<p class="state-sub" style="margin-block-end:0;">No tienes misiones de ${escapeHtml(opt.chosenZone.zoneName)} aceptadas todavía. Recoge las de abajo primero.</p>`
      }
    </section>

    <section class="state-block to-pickup">
      <div class="state-header">
        <h3 class="state-title">${wowMarker('bang-gold')} Te faltan por coger aquí (${opt.zoneToPickup.length})</h3>
        <span class="badge badge-gold">+${fmtNum(opt.zoneToPickup.reduce((s, q) => s + q.effXp, 0))} XP</span>
      </div>
      ${
        opt.zoneToPickup.length
          ? `
        <p class="state-sub">Aún <strong>NO las tienes en tu registro</strong>. Recógelas agrupadas por pueblo antes de salir a matar bichos.</p>
        ${opt.pickupGroups
          .map(
            (grp, gIdx) => `
          <div class="hub-cluster-label">
            ${grp.quests.length > 1 ? `Pueblo / Hub #${gIdx + 1} (alrededor de ${grp.x}, ${grp.y} · coge estas ${grp.quests.length} juntas)` : `NPC suelto (${grp.x}, ${grp.y})`}
          </div>
          <div class="queue-list">
            ${grp.quests.map((q) => renderRealTimeQuestRow(q, 'to-pickup')).join('')}
          </div>
        `
          )
          .join('')}
      `
          : `
        <p class="state-sub" style="margin-block-end:${opt.deferredQuests.length ? '10px' : '0'};">
          ${opt.coach?.almostDing ? `Con los ${fmtNum(opt.remainingXP)} XP que te faltan para Nivel ${opt.lv + 1} no necesitas coger más misiones aquí todavía.` : '¡Ya tienes cubierto todo lo necesario en esta zona! Al entregar y hacer /reload se actualizará sola.'}
        </p>
        ${
          opt.deferredQuests.length
            ? `
          <details class="dg-details">
            <summary>Ver ${opt.deferredQuests.length} misiones extra disponibles aquí (para Nv ${opt.lv + 1})</summary>
            <div class="queue-list" style="margin-block-start:10px;">
              ${opt.deferredQuests.slice(0, 8).map((q) => renderRealTimeQuestRow(q, 'to-pickup')).join('')}
            </div>
          </details>
        `
            : ''
        }
      `
      }
    </section>

    <div class="legend-strip" aria-label="Significado de iconos">
      <span class="legend-item">${wowMarker('turnin-gold', 'wow-marker-sm')} Lista para entregar</span>
      <span class="legend-item">${wowMarker('combat', 'wow-marker-sm')} Ya la tienes en WoW</span>
      <span class="legend-item">${wowMarker('bang-gold', 'wow-marker-sm')} Te falta por coger</span>
      <span class="legend-item">${wowMarker('turnin-silver', 'wow-marker-sm')} Guardar (no volar aún)</span>
      <span class="legend-item">${wowMarker('bang-blue', 'wow-marker-sm')} Mazmorra / Especial</span>
    </div>

    <div class="summary-foot">
      <strong>Cómo se actualiza sola:</strong> no tienes que ir marcando nada a mano. Juega normal en WoW y cada vez que aceptes, completes o entregues misiones tira <strong>/reload</strong> — tu Mac lo sube automático y en el iPad tocas <strong>↻ Sincronizar</strong>.
    </div>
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
