import './styles.css';
import {
  KEY_SPELLS,
  QUEST_BY_ID,
  QUEST_INDEX,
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

let currentTab = 'plan';
let snapshot = loadSavedState();
let prefs = loadLocalPrefs();
let statusToast = '';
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

function formatDate(epoch) {
  if (!epoch) return 'Sin fecha';
  return new Date(epoch * 1000).toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

async function persistPrefsToCloud() {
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
        statusToast = `Sincronizado ${payload.n} (Nv ${payload.lv}) desde Cloudflare KV.`;
      }
    } else if (!silent) {
      throw new Error('No hay datos en Cloudflare para ese ID.');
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
      statusToast = `Código portátil cargado: ${decoded.n} (Nv ${decoded.lv}).`;
      history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (err) {
      statusToast = `Error en código: ${err.message}`;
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
      <p style="margin:6px 0 0;color:var(--text-main);">Icono y calidad verificados en WoW Forever (dataEnv=16).</p>
    </div>
  `;
}

function renderQuestCard(q, index, isDeferred = false) {
  const note = prefs.notes?.[String(q.id)] || '';
  const penaltyTag = q.factor < 1 ? ` · ${Math.round(q.factor * 100)}% XP` : '';
  const estTag = q.est ? '~' : '';
  const chainBonus = q.chainXp > q.effXp ? `<span class="badge badge-sky">Cadena: +${fmtNum(q.chainXp)} XP</span>` : '';

  return `
    <article class="quest-card ${q.inLog ? 'in-log' : ''}">
      <div class="quest-top">
        <div class="quest-name">
          ${!isDeferred ? `<span style="color:var(--text-muted);margin-inline-end:6px;">#${index + 1}</span>` : ''}
          <span class="diff-${q.diff}">[${q.lv}]</span>
          ${escapeHtml(q.n)}
          ${q.inLog ? '<span class="badge badge-gold" style="margin-inline-start:6px;">En registro</span>' : ''}
        </div>
        <div class="quest-xp">
          +${estTag}${fmtNum(q.effXp)} XP <small style="color:var(--text-muted);font-weight:500;">(${q.pctOfLevel}%${penaltyTag})</small>
        </div>
      </div>

      <div class="quest-coords">
        <span>Coger: <strong>${escapeHtml(q.g || 'NPC')}</strong> <code>${q.x}, ${q.y}</code></span>
        ${q.ox ? `<span>Objetivo: <code>${q.ox}, ${q.oy}</code></span>` : ''}
        ${q.t ? `<span>Entregar: <strong>${escapeHtml(q.t)}</strong> <code>${q.tx}, ${q.ty}</code>${q.tm && q.tm !== q.m ? ` (${escapeHtml(ZONES[String(q.tm)] || '')})` : ''}</span>` : ''}
      </div>

      ${note ? `<div class="quest-note">📝 ${escapeHtml(note)}</div>` : ''}

      <div class="quest-actions">
        ${chainBonus}
        ${!isDeferred ? `<span class="badge">Acumulado: ${q.cumulativePct}%</span>` : ''}
        <button type="button" class="btn btn-sm btn-ok" data-done-qid="${q.id}" style="margin-inline-start:auto;">✅ Hecha</button>
        <button type="button" class="btn btn-sm btn-danger" data-skip-qid="${q.id}">🚫 Omitir</button>
        <button type="button" class="btn btn-sm" data-note-qid="${q.id}">📝 Nota</button>
      </div>
    </article>
  `;
}

function renderPlanTab(opt) {
  const currPct = opt.maxXP > 0 ? (opt.currXP / opt.maxXP) * 100 : 0;
  const dgPct = opt.maxXP > 0 ? Math.min(100 - currPct, (opt.pinnedDungeonXP / opt.maxXP) * 100) : 0;
  const worldPct = opt.maxXP > 0 ? Math.min(100 - currPct - dgPct, (opt.plannedWorldXP / opt.maxXP) * 100) : 0;

  return `
    <section class="panel" style="margin-block-end:14px;">
      <div class="section-head" style="margin-block-start:0;">
        <h2>Presupuesto Matemático: Nivel ${opt.lv} → ${opt.lv + 1}</h2>
        <span class="badge ${opt.coveragePct >= 100 ? 'badge-ok' : 'badge-gold'}">
          Cobertura: ${opt.coveragePct}% (${fmtNum(opt.remainingXP)} XP faltantes)
        </span>
      </div>

      <div class="xp-track" aria-label="Cobertura matemática del nivel actual">
        <div class="xp-seg-curr" style="inline-size:${currPct.toFixed(1)}%;"></div>
        <div class="xp-seg-dg" style="inline-size:${dgPct.toFixed(1)}%;"></div>
        <div class="xp-seg-world" style="inline-size:${worldPct.toFixed(1)}%;"></div>
      </div>

      <div class="xp-legend">
        <span><i class="dot" style="background:#a855f7"></i>XP actual: <strong>${fmtNum(opt.currXP)}</strong> (${opt.levelBarPct}%)</span>
        ${opt.pinnedDungeonXP > 0 ? `<span><i class="dot" style="background:#fbbf24"></i>DGs planeadas (${opt.pinnedDungeons.length}): <strong>+${fmtNum(opt.pinnedDungeonXP)} XP</strong></span>` : ''}
        <span><i class="dot" style="background:#38bdf8"></i>Lista optimizada (${opt.planQuests.length} quests): <strong>+${fmtNum(opt.plannedWorldXP)} XP</strong></span>
        ${opt.restedXP > 0 ? `<span class="badge badge-sky">Descansada: +${fmtNum(opt.restedXP)} XP</span>` : ''}
      </div>

      <div class="tip-box" style="margin-block-end:0;">
        <strong>Filtro activo:</strong> Se descartaron automáticamente <strong>${opt.discardedLowXpCount}</strong> misiones de nivel bajo/gris (&lt;60% XP) para no hacerte perder tiempo.
        ${opt.pinnedDungeonXP > 0 ? ` Además se descontaron <strong>${fmtNum(opt.pinnedDungeonXP)} XP</strong> de tus mazmorras planeadas.` : ''}
      </div>
    </section>

    <div class="section-head">
      <h2>Top Hubs para Nivel ${opt.lv} (toca para cambiar)</h2>
      <span class="badge">${opt.zoneRankings.length} zonas óptimas</span>
    </div>

    <div class="zone-pills">
      ${opt.zoneRankings
        .map(
          (z, idx) => `
        <button type="button" class="zone-pill" data-select-zone="${z.mapId}" aria-pressed="${opt.chosenZone?.mapId === z.mapId}">
          <strong>#${idx + 1} ${escapeHtml(z.zoneName)}</strong>
          <small>${z.questCount} quests · +${fmtNum(z.totalXp)} XP (Nv ~${z.avgLv})</small>
        </button>
      `
        )
        .join('')}
    </div>

    ${
      opt.chosenZone
        ? `
      <div class="section-head">
        <h2>Lista exacta a hacer en ${escapeHtml(opt.chosenZone.zoneName)} (${opt.planQuests.length} quests)</h2>
        ${opt.shortfallXP > 0 && opt.bridgeZone ? `<span class="badge badge-gold">Luego salta a ${escapeHtml(opt.bridgeZone.zoneName)} (+${fmtNum(opt.shortfallXP)} XP)</span>` : '<span class="badge badge-ok">Llena 100% del nivel</span>'}
      </div>

      <div class="quest-list">
        ${
          opt.planQuests.length
            ? opt.planQuests.map((q, idx) => renderQuestCard(q, idx, false)).join('')
            : `<div class="panel"><p style="margin:0;color:var(--ok);">¡Tus mazmorras planeadas ya cubren el 100% de la XP para subir a Nivel ${opt.lv + 1}! No necesitas misiones de mundo abierto extra.</p></div>`
        }
      </div>

      ${
        opt.deferredQuests.length
          ? `
        <details class="deferred-box">
          <summary>Ver ${opt.deferredQuests.length} misiones omitidas automáticamente en ${escapeHtml(opt.chosenZone.zoneName)} (sobran porque ya llenaste el 100% del nivel)</summary>
          <div class="quest-list" style="margin-block-start:10px;">
            ${opt.deferredQuests.map((q, idx) => renderQuestCard(q, idx, true)).join('')}
          </div>
        </details>
      `
          : ''
      }
    `
        : '<div class="panel"><p>No se encontraron zonas con misiones válidas para este nivel.</p></div>'
    }
  `;
}

function renderDungeonsTab(opt) {
  const list = showAllDungeons ? opt.dungeonsEvaluated : opt.recommendedDungeons;

  return `
    <div class="section-head">
      <h2>Módulo Especial Mazmorras (ForeverDungeonJournal)</h2>
      <button type="button" class="btn btn-sm" id="btn-toggle-all-dg">
        ${showAllDungeons ? `Ver solo mi rango (${opt.recommendedDungeons.length})` : `Ver todas (${opt.dungeonsEvaluated.length})`}
      </button>
    </div>

    <div class="tip-box">
      Toca <strong>"Incluir en mi nivel"</strong> en cualquier mazmorra que planees hacer: su XP exacta de misiones se descontará al instante de tu barra de nivel y omitirá misiones de mundo abierto que ya no necesites.
    </div>

    <div class="cards-grid">
      ${list
        .map(
          (d, dIdx) => `
        <article class="dg-card ${d.pinned ? 'pinned' : ''}">
          <div class="dg-header">
            <img class="wow-icon q-3" src="/icons/${escapeHtml(d.icon)}.jpg" alt="" />
            <div class="dg-meta">
              <h3>${escapeHtml(d.name)}</h3>
              <p>Nv ${d.minLevel}–${d.maxLevel} · ${escapeHtml(d.location)}</p>
            </div>
            ${d.isCustom ? '<span class="badge badge-sky">Forever</span>' : ''}
          </div>

          <div class="char-badges">
            <span class="badge ${d.verdictTone === 'high' ? 'badge-gold' : d.verdictTone === 'ok' ? 'badge-ok' : d.verdictTone === 'low' ? 'badge-warn' : 'badge-sky'}">
              ${escapeHtml(d.verdict)}
            </span>
            <span class="badge">Entregas pendientes: +${fmtNum(d.totalPendingXP)} XP</span>
          </div>

          <button type="button" class="btn btn-sm ${d.pinned ? 'btn-gold' : 'btn-primary'}" data-pin-dg="${escapeHtml(d.id)}">
            ${d.pinned ? '★ Incluida en mi nivel (quitar)' : `+ Incluir en mi nivel (+${fmtNum(d.totalPendingXP)} XP)`}
          </button>

          <div class="quest-list" style="gap:6px;">
            ${d.quests
              .map(
                (q) => `
              <div class="quest-card ${q.active ? 'in-log' : ''}" style="padding:8px 10px;gap:4px;">
                <div class="quest-top">
                  <span style="font-size:0.83rem;font-weight:600;${q.done ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">
                    ${q.done ? '✅' : q.active ? '🟡' : '⬜'} [${q.lv}] ${escapeHtml(q.name)}
                  </span>
                  <span style="font-size:0.78rem;color:var(--sky-bright);font-weight:700;">+${fmtNum(q.effXp)} XP</span>
                </div>
                <small style="color:var(--text-muted);font-size:0.74rem;">Coger: ${escapeHtml(q.pickup || 'Dentro de la DG')}</small>
                ${
                  !q.done && q.missingPrereqs.length
                    ? `
                  <ul class="prereq-list">
                    ${q.missingPrereqs.map((p) => `<li>Prereq faltante: <strong>${escapeHtml(p.name)}</strong> (#${p.id})</li>`).join('')}
                  </ul>
                `
                    : ''
                }
              </div>
            `
              )
              .join('')}
          </div>

          ${
            d.loot?.length
              ? `<div><small style="color:var(--text-gold);font-weight:600;">Loot destacado de Mago (iconos exactos Forever):</small><div class="gear-row">${d.loot.map((l, lIdx) => renderLootButton(l, `dg-${dIdx}-${lIdx}`)).join('')}</div></div>`
              : ''
          }
        </article>
      `
        )
        .join('')}
    </div>
  `;
}

function renderSpecialTab(opt) {
  const spellSet = new Set(snapshot?.s || []);
  return `
    <div class="section-head">
      <h2>Cadenas Especiales Obligatorias (Iconos Exactos)</h2>
    </div>
    <div class="cards-grid">
      ${opt.specialStatus
        .map(
          (c) => `
        <article class="panel" style="${!c.allDone && c.availableNow ? 'border-color:var(--gold);' : ''}">
          <div class="dg-header" style="margin-block-end:10px;">
            <img class="wow-icon ${qualityClass(c.quality || 3)}" src="/icons/${escapeHtml(c.icon)}.jpg" alt="" />
            <div class="dg-meta">
              <h3>${escapeHtml(c.name)}</h3>
              <p>Desde Nv ${c.minLevel} · ${escapeHtml(c.reward)}</p>
            </div>
            <span class="badge ${c.allDone ? 'badge-ok' : c.availableNow ? 'badge-gold' : ''}">
              ${c.allDone ? 'Hecha' : c.availableNow ? 'Activa' : `Nv ${c.minLevel}+`}
            </span>
          </div>
          <div class="quest-list" style="gap:6px;">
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

    <div class="section-head">
      <h2>Hechizos Clave de Mago (Iconos Verificados por SpellID)</h2>
    </div>
    <div class="cards-grid">
      ${KEY_SPELLS.map((sp) => {
        const learned = spellSet.has(sp.key);
        const unlocked = opt.lv >= sp.level;
        return `
          <article class="panel" style="${unlocked && !learned && snapshot?.source !== 'snapshot-local' ? 'border-color:var(--danger);' : ''}">
            <div class="dg-header" style="margin-block-end:6px;">
              <img class="wow-icon ${learned ? 'q-2' : 'q-3'}" src="/icons/${escapeHtml(sp.icon)}.jpg" alt="" />
              <div class="dg-meta">
                <h3>${escapeHtml(sp.name)}</h3>
                <p>Nivel ${sp.level} · ${escapeHtml(sp.type)}</p>
              </div>
              <span class="badge ${learned ? 'badge-ok' : unlocked ? 'badge-gold' : ''}">
                ${learned ? 'Aprendido' : unlocked ? 'Entrenar' : `Nv ${sp.level}`}
              </span>
            </div>
            <p style="margin:0;font-size:0.82rem;color:var(--text-muted);">${escapeHtml(sp.note)}</p>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function renderLogTab(opt) {
  const skippedList = (prefs.skipped || []).map((id) => QUEST_BY_ID.get(Number(id)) || { id, n: `Misión #${id}`, lv: '?' });
  const manualDoneList = (prefs.manualDone || []).map((id) => QUEST_BY_ID.get(Number(id)) || { id, n: `Misión #${id}`, lv: '?' });

  return `
    <div class="grid-two">
      <section class="panel">
        <h2 class="panel-title">
          <img class="wow-icon q-3" src="/icons/inv_misc_map_01.jpg" alt="" />
          En tu Registro: Mundo (${opt.activeWorldQuests.length})
        </h2>
        <div class="quest-list">
          ${
            opt.activeWorldQuests.length
              ? opt.activeWorldQuests
                  .map(
                    (q) => `
                <div class="quest-card in-log">
                  <div class="quest-top">
                    <span class="quest-name"><span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}</span>
                    <span class="quest-xp">+${fmtNum(q.effXp)} XP</span>
                  </div>
                  <small style="color:var(--text-muted);">${escapeHtml(q.zoneName)} ${q.t ? `· Entregar a ${escapeHtml(q.t)} (${q.tx}, ${q.ty})` : ''}</small>
                </div>
              `
                  )
                  .join('')
              : '<p style="color:var(--text-muted);margin:0;">No hay misiones de mundo abiertas.</p>'
          }
        </div>
      </section>

      <section class="panel">
        <h2 class="panel-title">
          <img class="wow-icon q-3" src="/icons/inv_misc_key_03.jpg" alt="" />
          En tu Registro: Mazmorra (${opt.activeDungeonQuests.length})
        </h2>
        <div class="quest-list">
          ${
            opt.activeDungeonQuests.length
              ? opt.activeDungeonQuests
                  .map(
                    (q) => `
                <div class="quest-card in-log">
                  <div class="quest-top">
                    <span class="quest-name"><span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}</span>
                    <span class="quest-xp">+${fmtNum(q.effXp)} XP</span>
                  </div>
                  <small style="color:var(--sky-bright);">Mazmorra: ${escapeHtml(q.dg)}</small>
                </div>
              `
                  )
                  .join('')
              : '<p style="color:var(--text-muted);margin:0;">No tienes misiones de mazmorra en el registro.</p>'
          }
        </div>
      </section>
    </div>

    <div class="section-head">
      <h2>Tus Ajustes en Tiempo Real (Cloudflare KV)</h2>
    </div>
    <div class="grid-two">
      <section class="panel">
        <div class="section-head" style="margin-block-start:0;">
          <h3 style="margin:0;color:var(--danger);font-size:0.95rem;">Omitidas (${skippedList.length})</h3>
          ${skippedList.length ? '<button type="button" class="btn btn-sm" id="btn-clear-skipped">Restaurar todas</button>' : ''}
        </div>
        <div class="char-badges">
          ${
            skippedList.length
              ? skippedList.map((q) => `<button type="button" class="btn btn-sm" data-unskip-qid="${q.id}">↩ [${q.lv}] ${escapeHtml(q.n)}</button>`).join('')
              : '<small style="color:var(--text-muted);">Ninguna misión omitida manualmente.</small>'
          }
        </div>
      </section>

      <section class="panel">
        <div class="section-head" style="margin-block-start:0;">
          <h3 style="margin:0;color:var(--ok);font-size:0.95rem;">Marcadas hechas en iPad (${manualDoneList.length})</h3>
          ${manualDoneList.length ? '<button type="button" class="btn btn-sm" id="btn-clear-manual">Limpiar</button>' : ''}
        </div>
        <div class="char-badges">
          ${
            manualDoneList.length
              ? manualDoneList.map((q) => `<button type="button" class="btn btn-sm" data-unmanual-qid="${q.id}">↩ [${q.lv}] ${escapeHtml(q.n)}</button>`).join('')
              : '<small style="color:var(--text-muted);">Usa ✅ Hecha en cualquier quest si quieres tacharla antes de hacer /reload.</small>'
          }
        </div>
      </section>
    </div>
  `;
}

function render() {
  const opt = runMathOptimizer(snapshot, prefs);
  const app = document.getElementById('app');

  app.innerHTML = `
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand">
          <img class="brand-crest" src="/skyborne-crest.svg" alt="Skyborne" />
          <div>
            <h1 class="brand-title">Clow · Optimizador XP 1–60</h1>
            <p class="brand-sub">Mago Skyborne Alianza · ${QUEST_INDEX.length} quests indexadas</p>
          </div>
        </div>
        <div class="topbar-actions">
          <button type="button" class="btn" id="btn-refresh-kv">Recargar KV</button>
          <button type="button" class="btn btn-primary" command="show-modal" commandfor="sync-dialog" id="btn-open-sync">Código /clow</button>
        </div>
      </div>
    </header>

    <main class="app-shell">
      ${statusToast ? `<div class="tip-box" style="margin-block-start:12px;">${escapeHtml(statusToast)}</div>` : ''}

      <section class="hero-card">
        <div class="hero-top">
          <div style="display:flex;align-items:center;gap:14px;">
            <img class="wow-icon q-3" style="inline-size:52px;block-size:52px;" src="/icons/classicon_mage.jpg" alt="Mago" />
            <div>
              <h2 style="margin:0;font-size:1.25rem;color:var(--text-gold);">
                ${escapeHtml(snapshot?.n || 'Albureos Ironwill')} · Nivel ${opt.lv}
              </h2>
              <div class="char-badges">
                <span class="badge badge-sky">${escapeHtml(snapshot?.z || 'Azeroth')}</span>
                <span class="badge badge-gold">${fmtNum(opt.currXP)} / ${fmtNum(opt.maxXP)} XP (${opt.levelBarPct}%)</span>
                <span class="badge">Hechas: ${opt.doneTotal}</span>
                <span class="badge">Foto: ${escapeHtml(formatDate(snapshot?.t))}</span>
              </div>
            </div>
          </div>
          <div style="text-align:right;">
            <strong style="font-size:1.15rem;color:var(--sky-bright);">-${fmtNum(opt.remainingXP)} XP</strong>
            <div style="font-size:0.75rem;color:var(--text-muted);">para Nivel ${opt.lv + 1}</div>
          </div>
        </div>
      </section>

      <div id="tab-content">
        ${
          currentTab === 'plan'
            ? renderPlanTab(opt)
            : currentTab === 'dungeons'
              ? renderDungeonsTab(opt)
              : currentTab === 'special'
                ? renderSpecialTab(opt)
                : renderLogTab(opt)
        }
      </div>
    </main>

    <nav class="bottom-nav" aria-label="Navegación principal">
      <div class="bottom-nav-inner" role="tablist">
        <button type="button" class="nav-tab" role="tab" data-tab="plan" aria-selected="${currentTab === 'plan'}">
          <img src="/icons/spell_arcane_arcane04.jpg" alt="" />
          <span>Plan Nv ${opt.lv}</span>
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
          <span>Registro</span>
        </button>
      </div>
    </nav>

    <dialog id="sync-dialog" class="wow-modal" closedby="any" aria-labelledby="sync-dialog-title">
      <div class="modal-header">
        <h1 id="sync-dialog-title">Actualizar Personaje desde WoW</h1>
        <form method="dialog">
          <button type="submit" class="btn" value="close">Cerrar</button>
        </form>
      </div>
      <p style="margin:0 0 8px;font-size:0.85rem;color:var(--text-muted);">
        En WoW escribe <code style="color:var(--text-gold)">/clow guia</code> (genera <code>CLW2:...</code> con tu XP exacta y bitset de 2,266 misiones) o tira <code style="color:var(--text-gold)">/reload</code> para subirlo automático por Cloudflare KV.
      </p>
      <label class="field-label" for="code-input">Código portátil CLW2:... o enlace completo</label>
      <textarea id="code-input" class="input-box" rows="4" placeholder="CLW2:..." autofocus></textarea>
      <div style="display:flex;gap:8px;margin-block-start:10px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" id="btn-apply-code">Recalcular con Código</button>
        <button type="button" class="btn" id="btn-paste-clipboard">Pegar</button>
      </div>
      <hr style="border:0;border-block-start:1px solid var(--border-subtle);margin-block:14px;" />
      <label class="field-label" for="sync-id-input">Sincronización directa desde Cloudflare KV</label>
      <div style="display:flex;gap:8px;">
        <input id="sync-id-input" class="input-box" type="text" value="${escapeHtml(getSavedSyncId())}" placeholder="albureos" />
        <button type="button" class="btn btn-gold" id="btn-load-kv">Traer</button>
      </div>
      <p id="sync-modal-status" class="status-msg"></p>
    </dialog>
  `;

  wireEvents();
}

function wireEvents() {
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('[data-select-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.selectedZone = Number(btn.dataset.selectZone);
      persistPrefsToCloud();
      render();
    });
  });

  document.querySelectorAll('[data-skip-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.skipQid);
      if (!prefs.skipped.includes(qid)) prefs.skipped.push(qid);
      statusToast = 'Misión omitida y presupuesto recalculado.';
      persistPrefsToCloud();
      render();
    });
  });

  document.querySelectorAll('[data-unskip-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.unskipQid);
      prefs.skipped = prefs.skipped.filter((x) => Number(x) !== qid);
      persistPrefsToCloud();
      render();
    });
  });

  document.querySelectorAll('[data-done-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.doneQid);
      if (!prefs.manualDone.includes(qid)) prefs.manualDone.push(qid);
      statusToast = 'Marcada como hecha (se recalcula el presupuesto).';
      persistPrefsToCloud();
      render();
    });
  });

  document.querySelectorAll('[data-unmanual-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.unmanualQid);
      prefs.manualDone = prefs.manualDone.filter((x) => Number(x) !== qid);
      persistPrefsToCloud();
      render();
    });
  });

  document.querySelectorAll('[data-note-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = String(btn.dataset.noteQid);
      const prev = prefs.notes?.[qid] || '';
      const next = prompt('Nota rápida para esta misión (deja vacío para borrar):', prev);
      if (next === null) return;
      prefs.notes = prefs.notes || {};
      if (next.trim()) prefs.notes[qid] = next.trim();
      else delete prefs.notes[qid];
      persistPrefsToCloud();
      render();
    });
  });

  document.querySelectorAll('[data-pin-dg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.pinDg;
      if (prefs.pinnedDungeons.includes(id)) {
        prefs.pinnedDungeons = prefs.pinnedDungeons.filter((x) => x !== id);
        statusToast = 'Mazmorra quitada del presupuesto de nivel.';
      } else {
        prefs.pinnedDungeons.push(id);
        statusToast = 'Mazmorra incluida: su XP se restó del plan de mundo abierto.';
      }
      persistPrefsToCloud();
      render();
    });
  });

  document.getElementById('btn-toggle-all-dg')?.addEventListener('click', () => {
    showAllDungeons = !showAllDungeons;
    render();
  });

  document.getElementById('btn-clear-skipped')?.addEventListener('click', () => {
    prefs.skipped = [];
    persistPrefsToCloud();
    render();
  });

  document.getElementById('btn-clear-manual')?.addEventListener('click', () => {
    prefs.manualDone = [];
    persistPrefsToCloud();
    render();
  });

  const dialog = document.getElementById('sync-dialog');
  const openBtn = document.getElementById('btn-open-sync');
  if (openBtn && dialog && !('commandForElement' in HTMLButtonElement.prototype)) {
    openBtn.addEventListener('click', () => dialog.showModal());
  }

  if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && isOutside(e)) dialog.close(); });
  }

  document.getElementById('btn-apply-code')?.addEventListener('click', () => {
    const raw = document.getElementById('code-input')?.value || '';
    const msg = document.getElementById('sync-modal-status');
    try {
      const parsed = decodeCodeString(raw);
      snapshot = parsed;
      saveSnapshot(parsed);
      statusToast = `Recalculado para ${parsed.n} (Nv ${parsed.lv}).`;
      dialog.close();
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

  document.getElementById('btn-load-kv')?.addEventListener('click', () => {
    const val = document.getElementById('sync-id-input')?.value || 'albureos';
    dialog.close();
    loadCloudData(val, false);
  });

  document.getElementById('btn-refresh-kv')?.addEventListener('click', () => {
    loadCloudData(snapshot?.k || getSavedSyncId(), false);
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
