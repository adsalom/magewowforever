import './styles.css';
import { DUNGEONS, KEY_SPELLS } from './data/guideData.js';
import {
  analyzeProgress,
  decodeCodeString,
  getSavedSyncId,
  loadManualChecks,
  loadSavedState,
  saveSnapshot,
  toggleManualCheck
} from './engine.js';

// Polyfills progresivos recomendados por Modern Web Guidance
if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
  import('https://unpkg.com/@oddbird/popover-polyfill@latest/dist/popover.min.js').catch(() => {});
}
if (!('interestForElement' in HTMLButtonElement.prototype)) {
  import('https://unpkg.com/interestfor@latest').catch(() => {});
}

// Fallback para Safari cuando popover="hint" no está soportado nativamente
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

let currentTab = 'now';
let snapshot = loadSavedState();
let manualChecks = loadManualChecks();
let syncStatusBanner = '';

// Si la URL viene con #c=CLW1:... desde /clow guia, decodificar automáticamente
function checkUrlCode() {
  const hash = window.location.hash || '';
  if (hash.includes('c=')) {
    try {
      const decoded = decodeCodeString(hash);
      snapshot = decoded;
      saveSnapshot(decoded);
      syncStatusBanner = `Sincronizado desde código portátil (${decoded.n}, Nv ${decoded.lv}).`;
      history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (err) {
      syncStatusBanner = `No se pudo leer el código de la URL: ${err.message}`;
    }
  } else if (window.location.search.includes('id=')) {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id) {
      fetchFromCloudflare(id, true);
    }
  }
}

async function fetchFromCloudflare(syncId, silent = false) {
  const cleanId = (syncId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!cleanId) return;
  try {
    const res = await fetch(`/api/state/${encodeURIComponent(cleanId)}`);
    if (!res.ok) {
      if (!silent) throw new Error('Aún no hay datos subidos para ese ID.');
      return;
    }
    const payload = await res.json();
    if (payload && typeof payload.lv === 'number') {
      payload.source = 'cloudflare-kv';
      snapshot = payload;
      saveSnapshot(payload);
      syncStatusBanner = `Actualizado desde Cloudflare (${payload.n}, Nv ${payload.lv}).`;
      render();
    }
  } catch (err) {
    if (!silent) {
      alert(err.message);
    }
  }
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

function renderGearButton(item, uid) {
  const tipId = `tip-${uid}`;
  return `
    <button type="button" class="gear-pill" interestfor="${tipId}" popovertarget="${tipId}" popovertargetaction="show" aria-label="${escapeHtml(item.name)}">
      <img class="wow-icon wow-icon-sm ${qualityClass(item.quality)}" src="/icons/${escapeHtml(item.icon)}.jpg" alt="" />
      <span>
        <strong class="${qualityTextClass(item.quality)}" style="display:block;font-size:0.82rem;">${escapeHtml(item.name)}</strong>
        <small style="color:var(--text-muted);font-size:0.74rem;">${escapeHtml(item.slot)}</small>
      </span>
    </button>
    <div id="${tipId}" popover="hint" role="tooltip" class="wow-tooltip">
      <strong class="${qualityTextClass(item.quality)}">${escapeHtml(item.name)}</strong><br />
      <small style="color:var(--sky-bright)">${escapeHtml(item.slot)}</small>
      <p style="margin:6px 0 0;color:var(--text-main);">${escapeHtml(item.note)}</p>
    </div>
  `;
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

function renderNowTab(analysis) {
  const { currentStep, nowActions, missingSpells, recommendedDungeons, activeLog, specialStatus } = analysis;
  const sleepingBag = specialStatus.find((c) => c.id === 'sleeping-bag');

  return `
    <div class="grid-two">
      <section class="panel">
        <h2 class="panel-title">
          <img class="wow-icon q-3" src="/icons/spell_arcane_arcane04.jpg" alt="" />
          Qué hacer AHORA MISMO
        </h2>
        <div class="action-list">
          ${nowActions
            .map(
              (a) => `
            <article class="action-item ${a.priority}">
              <img class="wow-icon" src="/icons/${escapeHtml(a.icon)}.jpg" alt="" />
              <div>
                <h4>${escapeHtml(a.title)}</h4>
                <p>${escapeHtml(a.detail)}</p>
              </div>
            </article>
          `
            )
            .join('')}
        </div>
        <div class="tip-box" style="margin-block-start:12px;">
          <strong>Viaje del tramo actual:</strong> ${escapeHtml(currentStep.travel)}
        </div>
      </section>

      <section class="panel">
        <h2 class="panel-title">
          <img class="wow-icon q-3" src="/icons/${escapeHtml(currentStep.icon)}.jpg" alt="" />
          Tramo actual: Nivel ${currentStep.minLevel}–${currentStep.maxLevel} (${escapeHtml(currentStep.zone)})
        </h2>
        <div class="action-list">
          ${analysis.stepsEvaluated
            .find((s) => s.isCurrent)
            .objectives.map(
              (obj) => `
            <label class="check-row ${obj.checked ? 'done' : ''}">
              <input type="checkbox" data-check-id="${escapeHtml(obj.id)}" ${obj.checked ? 'checked' : ''} />
              <span>${escapeHtml(obj.text)}</span>
            </label>
          `
            )
            .join('')}
        </div>
        <div class="tip-box">
          <strong>Línea Ley Skyborne:</strong> ${escapeHtml(currentStep.leylineTip)}
        </div>
        ${
          currentStep.gear?.length
            ? `<div class="gear-row">${currentStep.gear.map((g, idx) => renderGearButton(g, `cur-${idx}`)).join('')}</div>`
            : ''
        }
      </section>
    </div>

    <div class="section-head">
      <h2>Mazmorras y Cadenas en tu rango (Nv ${analysis.lv})</h2>
    </div>

    <div class="grid-two">
      <section class="panel">
        <h2 class="panel-title">
          <img class="wow-icon q-2" src="/icons/inv_misc_bag_08.jpg" alt="" />
          Cadenas Obligatorias
        </h2>
        <div class="action-list">
          ${specialStatus
            .map(
              (c) => `
            <div class="action-item ${c.allDone ? '' : c.availableNow ? 'media' : ''}">
              <img class="wow-icon" src="/icons/${escapeHtml(c.icon)}.jpg" alt="" />
              <div>
                <h4>${escapeHtml(c.name)} ${c.allDone ? '<span class="badge badge-ok">Hecha</span>' : c.availableNow ? '<span class="badge badge-gold">Disponible</span>' : `<span class="badge">Nv ${c.minLevel}+</span>`}</h4>
                <p>${escapeHtml(c.allDone ? `Completada (${c.reward})` : c.nextStep ? `Siguiente: ${c.nextStep.label}` : c.summary)}</p>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>

      <section class="panel">
        <h2 class="panel-title">
          <img class="wow-icon q-3" src="/icons/inv_misc_key_03.jpg" alt="" />
          Mazmorras para tu nivel (${recommendedDungeons.length})
        </h2>
        <div class="action-list">
          ${
            recommendedDungeons.length
              ? recommendedDungeons
                  .map(
                    (d) => `
              <div class="action-item">
                <img class="wow-icon" src="/icons/${escapeHtml(d.icon)}.jpg" alt="" />
                <div>
                  <h4>${escapeHtml(d.name)} <span class="badge badge-sky">Nv ${d.minLevel}–${d.maxLevel}</span></h4>
                  <p>${escapeHtml(d.location)} · Faltan <strong>${d.pendingCount}</strong> de ${d.quests.length} misiones${d.activeCount ? ` (${d.activeCount} en tu registro)` : ''}.</p>
                </div>
              </div>
            `
                  )
                  .join('')
              : '<p style="color:var(--text-muted)">Sigue subiendo misiones de mundo abierto en tu zona actual.</p>'
          }
        </div>
      </section>
    </div>

    ${
      activeLog.length
        ? `
      <div class="section-head">
        <h2>En tu registro de misiones (${activeLog.length})</h2>
      </div>
      <section class="panel">
        <div class="char-badges">
          ${activeLog
            .map(
              (q) =>
                `<span class="badge ${q.dungeonName ? 'badge-sky' : ''}">${escapeHtml(q.title)}${q.dungeonName ? ` · <em>${escapeHtml(q.dungeonName)}</em>` : ''}</span>`
            )
            .join('')}
        </div>
      </section>
    `
        : ''
    }
  `;
}

function renderRouteTab(analysis) {
  return `
    <div class="section-head">
      <h2>Ruta Completa Mago Skyborne Alianza (1–60)</h2>
      <span class="badge badge-gold">${analysis.lv} / 60</span>
    </div>
    ${analysis.stepsEvaluated
      .map(
        (step) => `
      <article class="step-card ${step.isCurrent ? 'current' : ''}">
        <div class="step-header">
          <img class="wow-icon ${step.isCurrent ? 'q-3' : ''}" src="/icons/${escapeHtml(step.icon)}.jpg" alt="" />
          <div class="step-meta">
            <h3>${step.order}. ${escapeHtml(step.title)}</h3>
            <p>Nivel ${step.minLevel}–${step.maxLevel} · ${escapeHtml(step.zone)}</p>
          </div>
          <span class="badge ${step.isCurrent ? 'badge-gold' : step.isPast ? 'badge-ok' : ''}">
            ${step.isCurrent ? 'Actual' : `${step.completedCount}/${step.totalCount}`}
          </span>
        </div>

        <div class="action-list">
          ${step.objectives
            .map(
              (obj) => `
            <label class="check-row ${obj.checked ? 'done' : ''}">
              <input type="checkbox" data-check-id="${escapeHtml(obj.id)}" ${obj.checked ? 'checked' : ''} />
              <span>${escapeHtml(obj.text)}</span>
            </label>
          `
            )
            .join('')}
        </div>

        <div class="tip-box">
          <strong>Cómo llegar:</strong> ${escapeHtml(step.travel)}<br />
          <strong>Línea Ley:</strong> ${escapeHtml(step.leylineTip)}
        </div>

        ${
          step.gear?.length
            ? `<div class="gear-row">${step.gear.map((g, idx) => renderGearButton(g, `${step.id}-g-${idx}`)).join('')}</div>`
            : ''
        }
      </article>
    `
      )
      .join('')}
  `;
}

function renderDungeonsTab(analysis) {
  const doneSet = new Set(snapshot?.d || []);
  const activeSet = new Set(snapshot?.q || []);

  return `
    <div class="section-head">
      <h2>Mazmorras WoW Forever (Alianza 13–60)</h2>
    </div>
    <div class="cards-grid">
      ${DUNGEONS.map((d, dIdx) => {
        const inRange = analysis.lv >= d.minLevel - 2 && analysis.lv <= d.maxLevel + 2;
        return `
          <article class="panel" style="${inRange ? 'border-color:var(--gold);' : ''}">
            <div class="step-header">
              <img class="wow-icon q-3" src="/icons/${escapeHtml(d.icon)}.jpg" alt="" />
              <div class="step-meta">
                <h3>${escapeHtml(d.name)}</h3>
                <p>Nv ${d.minLevel}–${d.maxLevel} · ${escapeHtml(d.location)}</p>
              </div>
              ${d.isCustom ? '<span class="badge badge-sky">Forever</span>' : ''}
            </div>

            <div class="action-list">
              ${d.quests
                .map((q) => {
                  const isDone = doneSet.has(q.id);
                  const isActive = activeSet.has(q.id);
                  return `
                    <div class="action-item" style="padding:8px 10px;">
                      <div>
                        <h4 style="font-size:0.84rem;${isDone ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">
                          ${isDone ? '✅' : isActive ? '🟡' : '⬜'} ${escapeHtml(q.name)}
                        </h4>
                        <p style="font-size:0.76rem;">Coger en: ${escapeHtml(q.pickup)}</p>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>

            ${
              d.loot?.length
                ? `<div class="gear-row">${d.loot.map((l, lIdx) => renderGearButton(l, `dg-${dIdx}-${lIdx}`)).join('')}</div>`
                : ''
            }
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function renderGearTab(analysis) {
  const spellSet = new Set(snapshot?.s || []);
  const allGear = DUNGEONS.flatMap((d) =>
    (d.loot || []).map((l) => ({ ...l, source: `${d.name} (Nv ${d.minLevel}–${d.maxLevel})` }))
  );

  return `
    <div class="section-head">
      <h2>Hechizos Clave de Mago (1–60)</h2>
    </div>
    <div class="cards-grid">
      ${KEY_SPELLS.map((sp) => {
        const learned = spellSet.has(sp.key);
        const unlocked = analysis.lv >= sp.level;
        return `
          <article class="panel" style="${unlocked && !learned && snapshot?.source !== 'snapshot-local' ? 'border-color:var(--danger);' : ''}">
            <div class="step-header" style="margin-block-end:6px;">
              <img class="wow-icon ${learned ? 'q-2' : 'q-3'}" src="/icons/${escapeHtml(sp.icon)}.jpg" alt="" />
              <div class="step-meta">
                <h3>${escapeHtml(sp.name)}</h3>
                <p>Nivel ${sp.level} · ${escapeHtml(sp.type)}</p>
              </div>
              <span class="badge ${learned ? 'badge-ok' : unlocked ? 'badge-gold' : ''}">
                ${learned ? 'Aprendido' : unlocked ? 'Disponible' : `Nv ${sp.level}`}
              </span>
            </div>
            <p style="margin:0;font-size:0.83rem;color:var(--text-muted);">${escapeHtml(sp.note)}</p>
          </article>
        `;
      }).join('')}
    </div>

    <div class="section-head">
      <h2>Armas, Varitas y Equipo Destacado</h2>
    </div>
    <div class="panel">
      <div class="gear-row">
        ${allGear
          .map((item, idx) =>
            renderGearButton({ ...item, note: `${item.source} — ${item.note}` }, `allgear-${idx}`)
          )
          .join('')}
      </div>
    </div>
  `;
}

function render() {
  const analysis = analyzeProgress(snapshot, manualChecks);
  const app = document.getElementById('app');

  app.innerHTML = `
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand">
          <img class="brand-crest" src="/skyborne-crest.svg" alt="Emblema Skyborne" />
          <div>
            <h1 class="brand-title">Clow · Grimorio Skyborne</h1>
            <p class="brand-sub">Mago Alianza 1–60 · WoW Forever</p>
          </div>
        </div>
        <div class="topbar-actions">
          <button type="button" class="btn" id="btn-refresh-kv" title="Sincronizar desde Cloudflare">
            Actualizar Sync
          </button>
          <button type="button" class="btn btn-primary" command="show-modal" commandfor="sync-dialog" id="btn-open-sync">
            Pegar Código /clow
          </button>
        </div>
      </div>
    </header>

    <main class="app-shell">
      ${syncStatusBanner ? `<div class="tip-box" style="margin-block-start:12px;">${escapeHtml(syncStatusBanner)}</div>` : ''}

      <section class="hero-card">
        <div class="hero-top">
          <div style="display:flex;align-items:center;gap:14px;">
            <img class="wow-icon q-3" style="inline-size:54px;block-size:54px;" src="/icons/classicon_mage.jpg" alt="Mago" />
            <div>
              <h2 style="margin:0;font-size:1.3rem;color:var(--text-gold);">
                ${escapeHtml(snapshot?.n || 'Albureos Ironwill')} · Nivel ${analysis.lv}
              </h2>
              <div class="char-badges">
                <span class="badge badge-sky">${escapeHtml(snapshot?.r || 'Skyborne')} · ${escapeHtml(snapshot?.z || 'Azeroth')}</span>
                <span class="badge ${snapshot?.ley ? 'badge-ok' : 'badge-warn'}">${snapshot?.ley ? 'Línea Ley Activa' : 'Sin Línea Ley'}</span>
                <span class="badge badge-gold">Paso ${analysis.currentStep.order}/10</span>
                <span class="badge">Foto: ${escapeHtml(formatDate(snapshot?.t))}</span>
              </div>
            </div>
          </div>
          <div style="text-align:right;">
            <strong style="font-size:1.2rem;color:var(--sky-bright);">${analysis.overallPercent}%</strong>
            <div style="font-size:0.76rem;color:var(--text-muted);">Camino al 60</div>
          </div>
        </div>
        <div class="xp-track" aria-label="Progreso al nivel 60">
          <div class="xp-fill" style="inline-size:${analysis.overallPercent}%;"></div>
        </div>
      </section>

      <div id="tab-content">
        ${
          currentTab === 'now'
            ? renderNowTab(analysis)
            : currentTab === 'route'
              ? renderRouteTab(analysis)
              : currentTab === 'dungeons'
                ? renderDungeonsTab(analysis)
                : renderGearTab(analysis)
        }
      </div>
    </main>

    <nav class="bottom-nav" aria-label="Navegación principal">
      <div class="bottom-nav-inner" role="tablist">
        <button type="button" class="nav-tab" role="tab" data-tab="now" aria-selected="${currentTab === 'now'}">
          <img src="/icons/spell_arcane_arcane04.jpg" alt="" />
          <span>Ahora</span>
        </button>
        <button type="button" class="nav-tab" role="tab" data-tab="route" aria-selected="${currentTab === 'route'}">
          <img src="/icons/inv_misc_map_01.jpg" alt="" />
          <span>Ruta 1–60</span>
        </button>
        <button type="button" class="nav-tab" role="tab" data-tab="dungeons" aria-selected="${currentTab === 'dungeons'}">
          <img src="/icons/inv_misc_key_03.jpg" alt="" />
          <span>Mazmorras</span>
        </button>
        <button type="button" class="nav-tab" role="tab" data-tab="gear" aria-selected="${currentTab === 'gear'}">
          <img src="/icons/inv_wand_07.jpg" alt="" />
          <span>Equipo</span>
        </button>
      </div>
    </nav>

    <dialog id="sync-dialog" class="wow-modal" closedby="any" aria-labelledby="sync-dialog-title">
      <div class="modal-header">
        <h1 id="sync-dialog-title">Sincronizar desde WoW</h1>
        <form method="dialog">
          <button type="submit" class="btn" value="close">Cerrar</button>
        </form>
      </div>
      <p style="margin:0 0 8px;font-size:0.86rem;color:var(--text-muted);">
        En WoW escribe <code style="color:var(--text-gold)">/clow guia</code>, copia el código (<code>CLW1:...</code> o el enlace completo) y pégalo aquí.
      </p>
      <label class="field-label" for="code-input">Código portátil o enlace de /clow guia</label>
      <textarea id="code-input" class="input-box" rows="4" placeholder="CLW1:eyJ2Ijox..." autofocus></textarea>
      <div style="display:flex;gap:8px;margin-block-start:10px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" id="btn-apply-code">Cargar Código</button>
        <button type="button" class="btn" id="btn-paste-clipboard">Pegar del Portapapeles</button>
      </div>

      <hr style="border:0;border-block-start:1px solid var(--border-subtle);margin-block:16px;" />

      <label class="field-label" for="sync-id-input">O sincronización automática (Cloudflare KV tras /reload)</label>
      <div style="display:flex;gap:8px;">
        <input id="sync-id-input" class="input-box" type="text" value="${escapeHtml(getSavedSyncId())}" placeholder="albureos" />
        <button type="button" class="btn btn-gold" id="btn-load-kv">Traer</button>
      </div>
      <p id="sync-modal-status" class="status-msg"></p>
    </dialog>
  `;

  wireInteractions();
}

function wireInteractions() {
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  document.querySelectorAll('input[data-check-id]').forEach((cb) => {
    cb.addEventListener('change', () => {
      manualChecks = toggleManualCheck(cb.dataset.checkId);
      render();
    });
  });

  const dialog = document.getElementById('sync-dialog');
  const openBtn = document.getElementById('btn-open-sync');
  if (openBtn && dialog && !('commandForElement' in HTMLButtonElement.prototype)) {
    openBtn.addEventListener('click', () => dialog.showModal());
  }

  // Fallback light-dismiss en Safari iOS para <dialog closedby="any">
  if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    });
  }

  document.getElementById('btn-apply-code')?.addEventListener('click', () => {
    const raw = document.getElementById('code-input')?.value || '';
    const msg = document.getElementById('sync-modal-status');
    try {
      const parsed = decodeCodeString(raw);
      snapshot = parsed;
      saveSnapshot(parsed);
      syncStatusBanner = `Cargado ${parsed.n} (Nivel ${parsed.lv}) desde código portátil.`;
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
      if (msg) msg.textContent = 'Safari pidió permiso: toca dentro del recuadro y pulsa Pegar.';
    }
  });

  document.getElementById('btn-load-kv')?.addEventListener('click', () => {
    const val = document.getElementById('sync-id-input')?.value || 'albureos';
    dialog.close();
    fetchFromCloudflare(val, false);
  });

  document.getElementById('btn-refresh-kv')?.addEventListener('click', () => {
    fetchFromCloudflare(snapshot?.k || getSavedSyncId(), false);
  });
}

// Sincronización de aria-expanded en toggletips (captura obligatoria porque toggle no burbujea)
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

checkUrlCode();
render();
