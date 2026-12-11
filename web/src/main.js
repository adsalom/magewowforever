import './styles.css';
import {
  KEY_SPELLS,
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
let focusedQuestId = null;
let showAllDungeons = false;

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
// VISTA 1: GPS PASO A PASO (IMPOSIBLE PERDERSE)
// =========================================================================
function renderGpsTab(opt) {
  const list = opt.planQuests;

  if (!opt.chosenZone || list.length === 0) {
    return `
      <section class="gps-card">
        <div class="gps-topbar">
          <span class="step-counter">OBJETIVO DE NIVEL CUMPLIDO</span>
          <button type="button" class="btn-zone-switch" command="show-modal" commandfor="zone-dialog" id="btn-open-zones">Cambiar zona ▾</button>
        </div>
        <h2 class="gps-title">¡Ya cubriste el 100% del Nivel ${opt.lv}!</h2>
        <p class="gps-subtitle">
          ${opt.pinnedDungeons.length ? `Tus mazmorras planeadas (${opt.pinnedDungeons.map((d) => d.name).join(', ')}) ya te dan +${fmtNum(opt.pinnedDungeonXP)} XP para subir a Nivel ${opt.lv + 1}.` : 'Cuando subas de nivel, tira /reload en WoW y pulsa Sincronizar arriba.'}
        </p>
      </section>
    `;
  }

  // Elegir paso activo (el primero de la lista o el que tocó el usuario)
  let activeIdx = list.findIndex((q) => q.id === focusedQuestId);
  if (activeIdx < 0) activeIdx = 0;
  const activeQ = list[activeIdx];
  const note = prefs.notes?.[String(activeQ.id)] || '';
  const upcoming = list.filter((_, i) => i !== activeIdx);

  return `
    <section class="gps-card">
      <div class="gps-topbar">
        <span class="step-counter">PASO ${activeIdx + 1} DE ${list.length} · HAZ ESTO AHORA</span>
        <button type="button" class="btn-zone-switch" command="show-modal" commandfor="zone-dialog" id="btn-open-zones">
          📍 ${escapeHtml(opt.chosenZone.zoneName)} ▾
        </button>
      </div>

      <div class="action-pill ${activeQ.inLog ? 'turnin' : 'accept'}">
        ${activeQ.inLog ? '⚔️ YA LA TIENES · COMPLÉTALA Y ENTRÉGALA' : '🟡 ACEPTA Y HAZ ESTA MISIÓN'}
      </div>

      <h2 class="gps-title">
        <span class="diff-${activeQ.diff}">[${activeQ.lv}]</span> ${escapeHtml(activeQ.n)}
      </h2>
      ${activeQ.en ? `<p class="gps-subtitle">${escapeHtml(activeQ.en)}</p>` : ''}

      <div class="gps-directions">
        ${
          !activeQ.inLog
            ? `
          <div class="gps-step-line">
            <div class="gps-step-badge">!</div>
            <div>
              <strong>Cógela con ${escapeHtml(activeQ.g || 'NPC')}</strong>
              <small>En ${escapeHtml(activeQ.zoneName)}</small>
            </div>
            <span class="coord-chip">${activeQ.x}, ${activeQ.y}</span>
          </div>
        `
            : ''
        }

        ${
          activeQ.ox
            ? `
          <div class="gps-step-line">
            <div class="gps-step-badge">⚔</div>
            <div>
              <strong>Zona donde se completa</strong>
              <small>${escapeHtml(ZONES[String(activeQ.om)] || activeQ.zoneName)}</small>
            </div>
            <span class="coord-chip">${activeQ.ox}, ${activeQ.oy}</span>
          </div>
        `
            : ''
        }

        ${
          activeQ.t
            ? `
          <div class="gps-step-line">
            <div class="gps-step-badge">?</div>
            <div>
              <strong>Entrégala a ${escapeHtml(activeQ.t)}</strong>
              <small>${escapeHtml(ZONES[String(activeQ.tm)] || activeQ.zoneName)}</small>
            </div>
            <span class="coord-chip">${activeQ.tx}, ${activeQ.ty}</span>
          </div>
        `
            : ''
        }
      </div>

      <div class="gps-xp-row">
        <span class="badge badge-sky">+${activeQ.est ? '~' : ''}${fmtNum(activeQ.effXp)} XP (${activeQ.pctOfLevel}% del nivel)</span>
        ${activeQ.chainXp > activeQ.effXp ? `<span class="badge badge-gold">Abre cadena: +${fmtNum(activeQ.chainXp)} XP</span>` : ''}
        ${opt.pinnedDungeonXP > 0 ? `<span class="badge badge-ok">DG incluida: +${fmtNum(opt.pinnedDungeonXP)} XP</span>` : ''}
      </div>

      ${note ? `<div class="note-banner">📝 ${escapeHtml(note)}</div>` : ''}

      <button type="button" class="btn-hero-done" data-done-qid="${activeQ.id}">
        ✓ LISTO, SIGUIENTE PASO →
      </button>

      <div class="gps-secondary">
        <button type="button" class="btn-ghost" data-skip-qid="${activeQ.id}">No quiero hacer esta (Saltar)</button>
        <button type="button" class="btn-ghost" data-note-qid="${activeQ.id}">📝 ${note ? 'Editar nota' : 'Añadir nota'}</button>
      </div>
    </section>

    <section class="queue-section">
      <div class="section-head">
        <h2>Próximos pasos (${upcoming.length}) — toca cualquiera para hacerlo antes</h2>
      </div>
      <div class="queue-list">
        ${upcoming
          .map(
            (q, i) => `
          <button type="button" class="queue-row" data-focus-qid="${q.id}">
            <span class="queue-num">${i + 2}</span>
            <span class="queue-main">
              <div class="queue-title">
                <span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}
              </div>
              <div class="queue-sub">
                ${q.inLog ? 'En registro · ' : `${escapeHtml(q.g || 'NPC')} (${q.x}, ${q.y})`}
                ${q.t ? ` → ${escapeHtml(q.t)} (${q.tx}, ${q.ty})` : ''}
              </div>
            </span>
            <span class="queue-xp">+${fmtNum(q.effXp)}</span>
          </button>
        `
          )
          .join('')}
      </div>

      <div class="summary-foot">
        <strong>Resumen matemático:</strong> haciendo estas <strong>${list.length} misiones</strong>${opt.pinnedDungeonXP > 0 ? ' + tus DGs marcadas' : ''} sumas <strong>+${fmtNum(opt.plannedWorldXP + opt.pinnedDungeonXP)} XP</strong> (${opt.coveragePct}% de lo que falta para <strong>Nivel ${opt.lv + 1}</strong>).
        ${opt.shortfallXP > 0 && opt.bridgeZone ? ` Al terminar, salta a <strong>${escapeHtml(opt.bridgeZone.zoneName)}</strong> por los últimos +${fmtNum(opt.shortfallXP)} XP.` : ''}
      </div>
    </section>
  `;
}

// =========================================================================
// VISTA 2: MAZMORRAS (FOREVER DUNGEON JOURNAL)
// =========================================================================
function renderDungeonsTab(opt) {
  const list = showAllDungeons ? opt.dungeonsEvaluated : opt.recommendedDungeons;
  return `
    <div class="section-head" style="margin-block-start:16px;">
      <h2>Mazmorras para Nivel ${opt.lv}</h2>
      <button type="button" class="btn-ghost" id="btn-toggle-all-dg">
        ${showAllDungeons ? `Ver solo mi nivel (${opt.recommendedDungeons.length})` : `Ver todas (${opt.dungeonsEvaluated.length})`}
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
            <span class="badge">${d.pendingCount} misiones pendientes</span>
          </div>

          <button type="button" class="btn ${d.pinned ? 'btn-gold' : 'btn-primary'}" data-pin-dg="${escapeHtml(d.id)}">
            ${d.pinned ? '★ Incluida en mi Nivel (toca para quitar)' : 'Planeo hacer esta mazmorra (restar XP)'}
          </button>

          <details class="clean-fold">
            <summary>Ver ${d.quests.length} misiones y dónde cogerlas</summary>
            <div style="display:flex;flex-direction:column;gap:8px;margin-block-start:10px;">
              ${d.quests
                .map(
                  (q) => `
                <div style="font-size:0.82rem;padding-block-end:6px;border-block-end:1px solid rgba(255,255,255,0.06);">
                  <div style="display:flex;justify-content:space-between;gap:8px;">
                    <strong style="${q.done ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">
                      ${q.done ? '✅' : q.active ? '🟡' : '⬜'} [${q.lv}] ${escapeHtml(q.name)}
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
// VISTA 3: IMPRESCINDIBLES (COZY BAG, CAMPING, HECHIZOS)
// =========================================================================
function renderSpecialTab(opt) {
  const spellSet = new Set(snapshot?.s || []);
  return `
    <div class="section-head" style="margin-block-start:16px;">
      <h2>Cadenas obligatorias que no debes olvidar</h2>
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
              <div style="font-size:0.82rem;color:${st.done ? 'var(--text-muted)' : 'var(--text-main)'};${st.done ? 'text-decoration:line-through;' : ''}">
                ${st.done ? '✅' : st.active ? '🟡' : '⬜'} ${escapeHtml(st.label)}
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
      <h2>Tus cambios manuales (guardados en Cloudflare)</h2>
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
      <p style="margin:0 0 12px;font-size:0.84rem;color:var(--text-muted);">
        Ordenadas de mayor a menor rentabilidad matemática (descartando las ${opt.discardedLowXpCount} misiones grises/bajas):
      </p>
      ${opt.zoneRankings
        .map(
          (z, idx) => `
        <button type="button" class="zone-option" data-select-zone="${z.mapId}" aria-current="${opt.chosenZone?.mapId === z.mapId}">
          <span>
            <strong style="display:block;color:var(--text-gold);">#${idx + 1} ${escapeHtml(z.zoneName)}</strong>
            <small style="color:var(--text-muted);">${z.questCount} misiones válidas · nivel promedio ${z.avgLv}</small>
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
      focusedQuestId = null;
      toastMsg = 'Zona cambiada y pasos recalculados.';
      zoneDialog?.close();
      persistPrefs();
      render();
    });
  });

  document.querySelectorAll('[data-focus-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      focusedQuestId = Number(btn.dataset.focusQid);
      toastMsg = '';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('[data-done-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.doneQid);
      if (!prefs.manualDone.includes(qid)) prefs.manualDone.push(qid);
      focusedQuestId = null;
      toastMsg = '✓ Paso completado. Pasando al siguiente...';
      persistPrefs();
      render();
    });
  });

  document.querySelectorAll('[data-skip-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.skipQid);
      if (!prefs.skipped.includes(qid)) prefs.skipped.push(qid);
      focusedQuestId = null;
      toastMsg = 'Misión saltada. Siguiente mejor misión lista.';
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
        toastMsg = 'Mazmorra quitada de tu plan de nivel.';
      } else {
        prefs.pinnedDungeons.push(id);
        toastMsg = 'Mazmorra incluida: su XP se descontó de tu guía.';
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
      focusedQuestId = null;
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
