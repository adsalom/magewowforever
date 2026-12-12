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
// ICONOS OFICIALES DE WOW FOREVER (PNG EXTRAÍDOS DEL CLIENTE, CERO SVG ROTOS)
// =========================================================================
const MARKER_FILES = {
  'bang-gold': '/markers/bang-gold.png',
  'bang-blue': '/markers/bang-blue.png',
  'turnin-gold': '/markers/turnin-gold.png',
  'turnin-silver': '/markers/turnin-silver.png',
  'turnin-blue': '/markers/turnin-blue.png',
  travel: '/markers/travel.png',
  combat: '/markers/in-progress.png'
};

function wowMarker(type, sizeClass = '') {
  const cls = `wow-marker ${sizeClass}`.trim();
  const src = MARKER_FILES[type] || MARKER_FILES.combat;
  return `<img class="${cls}" src="${src}" alt="" decoding="async" />`;
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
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
  if (c === 0) return 'Eastern Kingdoms';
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
        if (!silent) toastMsg = `Synced: ${payload.n} (Level ${payload.lv}).`;
      }
    } else if (!silent) {
      throw new Error('No saved data found for that character yet.');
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
      toastMsg = `Synced ${decoded.n} (Level ${decoded.lv}).`;
      history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (err) {
      toastMsg = `Error reading code: ${err.message}`;
    }
  } else {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id') || snapshot?.k || getSavedSyncId();
    loadCloudData(id, true);
  }
}

function renderLootButton(item, uid) {
  const tipId = `tip-${uid}`;
  const t = item.tip || {};
  return `
    <button type="button" class="gear-pill" data-tip-id="${tipId}" aria-describedby="${tipId}" aria-label="${escapeHtml(item.name)}">
      <img class="wow-icon wow-icon-sm ${qualityClass(item.quality)}" src="/icons/${escapeHtml(item.icon)}.jpg" alt="" />
      <span>
        <strong class="${qualityTextClass(item.quality)}" style="display:block;font-size:0.83rem;">${escapeHtml(item.name)}</strong>
        <small style="color:var(--text-muted);font-size:0.72rem;">${escapeHtml(item.slot)}${t.ilvl ? ` · iLvl ${t.ilvl}` : ''}</small>
      </span>
    </button>
    <div id="${tipId}" popover="manual" role="tooltip" class="wow-tooltip">
      <div class="tt-name ${qualityTextClass(item.quality)}">${escapeHtml(item.name)}</div>
      ${t.ilvl ? `<div class="tt-gold">Item Level ${t.ilvl}</div>` : ''}
      ${t.bind ? `<div class="tt-white">${escapeHtml(t.bind)}</div>` : ''}
      <div class="tt-split"><span>${escapeHtml(item.slot)}</span></div>
      ${t.armor ? `<div class="tt-white">${escapeHtml(t.armor)}</div>` : ''}
      ${
        t.dmg
          ? `<div class="tt-split"><span>${escapeHtml(t.dmg)}</span>${t.spd ? `<span>${escapeHtml(t.spd)}</span>` : ''}</div>`
          : ''
      }
      ${t.dps ? `<div class="tt-white">${escapeHtml(t.dps)}</div>` : ''}
      ${(t.stats || []).map((st) => `<div class="tt-white">${escapeHtml(st)}</div>`).join('')}
      ${t.reqLv ? `<div class="tt-white" style="margin-block-start:4px;">Requires Level ${t.reqLv}</div>` : ''}
      ${(t.effects || []).map((ef) => `<div class="tt-green">${escapeHtml(ef)}</div>`).join('')}
      ${t.drop ? `<div class="tt-drop">Dropped by: ${escapeHtml(t.drop)}</div>` : ''}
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
      ? '<span class="badge badge-gold">READY TO TURN IN</span>'
      : status === 'in-log'
        ? '<span class="badge badge-sky">IN QUEST LOG</span>'
        : '<span class="badge">PICK UP</span>';

  return `
    <article class="rt-quest">
      <div class="rt-quest-head">
        ${wowMarker(icon)}
        <div class="rt-quest-name">
          <span class="diff-${q.diff}">[${q.lv}]</span> ${escapeHtml(q.n)}
        </div>
        <span class="queue-xp">+${q.est ? '~' : ''}${fmtNum(q.effXp)} XP</span>
      </div>

      <div class="rt-quest-meta">
        ${
          status === 'to-pickup'
            ? `<span>Pick up: <strong>${escapeHtml(q.g || 'NPC')}</strong> <span class="coord-chip" style="padding:2px 7px;font-size:0.78rem;">${q.x}, ${q.y}</span></span>`
            : ''
        }
        ${
          status !== 'ready' && q.ox
            ? `<span>Objective: <span class="coord-chip" style="padding:2px 7px;font-size:0.78rem;">${q.ox}, ${q.oy}</span></span>`
            : ''
        }
        ${
          q.t && !q.isRemoteTurnin
            ? `<span>Turn in: <strong>${escapeHtml(q.t)}</strong> <span class="coord-chip" style="padding:2px 7px;font-size:0.78rem;">${q.tx}, ${q.ty}</span></span>`
            : ''
        }
      </div>

      ${
        q.isRemoteTurnin
          ? `<div class="no-fly-chip">${wowMarker('turnin-silver', 'wow-marker-sm')} <span>Don't fly just for this — save it for when you visit <strong>${escapeHtml(q.remoteZoneName)}</strong> (${escapeHtml(q.t)} · ${q.tx}, ${q.ty}).</span></div>`
          : ''
      }

      ${note ? `<div class="note-banner" style="margin:2px 0;"><img class="wow-icon-xs" src="/icons/inv_misc_note_01.jpg" alt="" /><span>${escapeHtml(note)}</span></div>` : ''}

      <div class="rt-quest-foot">
        <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
          ${statusPill}
          <span style="font-size:0.76rem;color:var(--text-muted);">${q.pctOfLevel}% of level</span>
          ${q.chainXp > q.effXp ? `<span class="badge badge-gold">Chain +${fmtNum(q.chainXp)}</span>` : ''}
        </div>
        <div style="display:flex;gap:4px;">
          <button type="button" class="btn-ghost" data-note-qid="${q.id}" aria-label="Add note"><img class="wow-icon-xs" src="/icons/inv_misc_note_01.jpg" alt="" /> Note</button>
          ${status === 'to-pickup' ? `<button type="button" class="btn-ghost" data-skip-qid="${q.id}">Skip</button>` : ''}
        </div>
      </div>
    </article>
  `;
}

function renderGpsTab(opt) {
  if (!opt.chosenZone) {
    return `
      <section class="state-block">
        <h2 class="state-title">No pending quests at this level</h2>
        <p class="state-sub">Type <strong>/reload</strong> in WoW and tap <strong>Sync</strong> above.</p>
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
          <span class="coach-mobs">~${coach.mobsEstimate <= 1 ? '1–2' : fmtNum(coach.mobsEstimate)} mobs (${coach.baseMobXP} XP/mob)</span>
        </div>
        <h2 class="coach-headline">${escapeHtml(coach.headline)}</h2>
        <p class="coach-action">${wowMarker(coach.tone === 'ready' ? 'turnin-gold' : coach.tone === 'pickup' ? 'bang-gold' : 'travel', 'wow-marker-sm')}<span>${escapeHtml(coach.action)}</span></p>
        <div class="coach-reload"><img class="wow-icon-xs" src="/icons/spell_nature_timestop.jpg" alt="" /><span>${escapeHtml(coach.reloadTip)}</span></div>
      </section>
    `
        : ''
    }

    <section class="zone-banner">
      <div class="zone-banner-left">
        <img class="wow-marker" src="/ui/map-icon.png" alt="" style="inline-size:32px;block-size:32px;" />
        <div>
          <h2>Target Zone: ${escapeHtml(opt.chosenZone.zoneName)}</h2>
          <p>
            ${escapeHtml(continentLabel(opt.chosenZone.continent))}
            ${travel ? ` · ${escapeHtml(travel.badge)}` : ' · You are here'}
            · Covers <strong>${opt.coveragePct}%</strong> to Lv ${opt.lv + 1}
          </p>
        </div>
      </div>
      <button type="button" class="btn-zone-switch" command="show-modal" commandfor="zone-dialog" id="btn-open-zones">
        Switch Zone ▾
      </button>
    </section>

    ${
      opt.zoneReadyTurnin.length
        ? `
      <section class="state-block ready">
        <div class="state-header">
          <h3 class="state-title">${wowMarker('turnin-gold')} Ready to Turn In (${opt.zoneReadyTurnin.length})</h3>
          <span class="badge badge-gold">+${fmtNum(opt.zoneReadyTurnin.reduce((s, q) => s + q.effXp, 0))} XP</span>
        </div>
        <p class="state-sub">Already completed in WoW — go claim your XP (they clear automatically after you turn in and /reload).</p>
        <div class="queue-list">
          ${opt.zoneReadyTurnin.map((q) => renderRealTimeQuestRow(q, 'ready')).join('')}
        </div>
      </section>
    `
        : ''
    }

    <section class="state-block in-log">
      <div class="state-header">
        <h3 class="state-title">${wowMarker('combat')} In Your Quest Log (${opt.zoneInProgress.length})</h3>
        <span class="badge badge-sky">+${fmtNum(opt.zoneInProgress.reduce((s, q) => s + q.effXp, 0))} XP</span>
      </div>
      ${
        opt.zoneInProgress.length
          ? `
        <p class="state-sub">These quests are <strong>already accepted in your WoW Quest Log</strong>. Complete and turn them in.</p>
        <div class="queue-list">
          ${opt.zoneInProgress.map((q) => renderRealTimeQuestRow(q, 'in-log')).join('')}
        </div>
      `
          : `<p class="state-sub" style="margin-block-end:0;">No quests from ${escapeHtml(opt.chosenZone.zoneName)} in your log yet. Pick up the ones below first.</p>`
      }
    </section>

    <section class="state-block to-pickup">
      <div class="state-header">
        <h3 class="state-title">${wowMarker('bang-gold')} Still to Pick Up Here (${opt.zoneToPickup.length})</h3>
        <span class="badge badge-gold">+${fmtNum(opt.zoneToPickup.reduce((s, q) => s + q.effXp, 0))} XP</span>
      </div>
      ${
        opt.zoneToPickup.length
          ? `
        <p class="state-sub">You <strong>don't have these yet</strong>. Pick them up grouped by hub before heading out.</p>
        ${opt.pickupGroups
          .map(
            (grp, gIdx) => `
          <div class="hub-cluster-label">
            ${grp.quests.length > 1 ? `Hub #${gIdx + 1} (around ${grp.x}, ${grp.y} · grab all ${grp.quests.length} together)` : `Solo NPC (${grp.x}, ${grp.y})`}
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
          ${opt.coach?.almostDing ? `With only ${fmtNum(opt.remainingXP)} XP left to Level ${opt.lv + 1}, you don't need to pick up extra quests here yet.` : 'Everything needed in this zone is covered! Turn in and /reload to refresh automatically.'}
        </p>
        ${
          opt.deferredQuests.length
            ? `
          <details class="clean-fold">
            <summary>Show ${opt.deferredQuests.length} extra quests here (for Level ${opt.lv + 1})</summary>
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

    <div class="legend-strip" aria-label="Marker legend">
      <span class="legend-item">${wowMarker('turnin-gold', 'wow-marker-sm')} Ready to turn in</span>
      <span class="legend-item">${wowMarker('combat', 'wow-marker-sm')} In your Quest Log</span>
      <span class="legend-item">${wowMarker('bang-gold', 'wow-marker-sm')} Pick up</span>
      <span class="legend-item">${wowMarker('turnin-silver', 'wow-marker-sm')} Save (don't fly yet)</span>
      <span class="legend-item">${wowMarker('bang-blue', 'wow-marker-sm')} Dungeon / Special</span>
    </div>

    <div class="summary-foot">
      <strong>Auto-syncs from WoW:</strong> no manual clicking required. Play normally and type <strong>/reload</strong> whenever you accept, complete, or turn in quests — your Mac uploads automatically and you just tap <strong>↻ Sync</strong> on iPad.
    </div>
  `;
}

function renderDungeonQuestItem(q) {
  const statusMap = {
    'missing-outside': { icon: 'bang-blue', pill: '<span class="dg-pill pill-missing">GRAB OUTSIDE</span>' },
    'chain-locked': { icon: 'bang-blue', pill: '<span class="dg-pill pill-chain">CHAIN LOCKED</span>' },
    turnin: { icon: 'turnin-gold', pill: '<span class="dg-pill pill-ready">TURN IN</span>' },
    'in-log': { icon: 'combat', pill: '<span class="dg-pill pill-inlog">IN LOG · READY</span>' },
    inside: { icon: 'bang-gold', pill: '<span class="dg-pill pill-inside">INSIDE DUNGEON</span>' },
    'too-low': { icon: 'turnin-silver', pill: `<span class="dg-pill pill-done">REQUIRES LV ${q.rl}</span>` },
    done: { icon: 'turnin-gold', pill: '<span class="dg-pill pill-done">COMPLETED</span>' }
  };
  const cfg = statusMap[q.status] || statusMap['missing-outside'];

  const locChip = q.zone
    ? `<span class="dg-loc">Pick up: <strong>${escapeHtml(q.npc || 'NPC')}</strong> · ${escapeHtml(q.zone)} <span class="coord-chip">${q.x}, ${q.y}</span></span>`
    : q.pickup
      ? `<span class="dg-loc">${q.isInside ? 'Inside dungeon: ' : 'Pick up: '}${escapeHtml(q.pickup)}</span>`
      : '';

  const nextPr = q.nextPrereq;
  const chainBox =
    q.status === 'chain-locked' && q.prereqs?.length
      ? `
      <div class="dg-chain-box">
        <div class="dg-chain-start">
          <strong>Start here (Step ${nextPr.stepNum}/${q.prereqs.length}):</strong>
          ${escapeHtml(nextPr.name)}
          ${
            nextPr.zone
              ? ` · <strong>${escapeHtml(nextPr.npc || 'NPC')}</strong> (${escapeHtml(nextPr.zone)} <span class="coord-chip">${nextPr.x}, ${nextPr.y}</span>)`
              : ''
          }
        </div>
        ${
          q.prereqs.length > 1
            ? `
          <details class="dg-chain-fold">
            <summary>Full chain (${q.prereqs.filter((p) => p.done).length}/${q.prereqs.length} done)</summary>
            <ol class="dg-chain-list">
              ${q.prereqs
                .map(
                  (p) => `
                <li class="${p.done ? 'chain-done' : p.id === nextPr.id ? 'chain-next' : ''}">
                  <span>${escapeHtml(p.name)}</span>
                  ${p.zone ? `<small> — ${escapeHtml(p.npc || 'NPC')}, ${escapeHtml(p.zone)} (${p.x}, ${p.y})</small>` : ''}
                  ${p.done ? ' <em>(Done)</em>' : p.active ? ' <em>(In Log)</em>' : ''}
                </li>
              `
                )
                .join('')}
            </ol>
          </details>
        `
            : ''
        }
      </div>
    `
      : '';

  return `
    <div class="dg-q-row status-${q.status}">
      <div class="dg-q-top">
        <strong class="dg-q-title">
          ${wowMarker(cfg.icon, 'wow-marker-sm')}
          <span>[${q.lv}] ${escapeHtml(q.name)}</span>
        </strong>
        <span class="queue-xp">+${fmtNum(q.effXp)}</span>
      </div>
      <div class="dg-q-meta">
        ${cfg.pill}
        ${q.status !== 'done' && q.status !== 'in-log' && q.status !== 'turnin' ? locChip : ''}
        ${q.status === 'in-log' ? '<span class="dg-loc">Already accepted in WoW — ready for the run.</span>' : ''}
      </div>
      ${chainBox}
    </div>
  `;
}

// =========================================================================
// VISTA 2: MAZMORRAS (PRE-DUNGEON READINESS CHECKLIST + FOREVER DUNGEON JOURNAL)
// =========================================================================
function renderDungeonsTab(opt) {
  const list = showAllDungeons ? opt.dungeonsEvaluated : opt.recommendedDungeons;
  return `
    <div class="section-head" style="margin-block-start:16px;">
      <h2 style="display:flex;align-items:center;gap:6px;">${wowMarker('bang-blue', 'wow-marker-sm')} Dungeons for Level ${opt.lv}</h2>
      <button type="button" class="btn-ghost" id="btn-toggle-all-dg">
        ${showAllDungeons ? `My level only (${opt.recommendedDungeons.length})` : `Show all (${opt.dungeonsEvaluated.length})`}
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
              <p>Lv ${d.minLevel}–${d.maxLevel} · ${escapeHtml(d.location)}</p>
            </div>
            ${d.isCustom ? '<span class="badge badge-sky">Forever</span>' : ''}
          </div>

          <div class="dg-readiness rd-${d.readiness.status}">
            <strong>${escapeHtml(d.readiness.label)}</strong>
            <span>${escapeHtml(d.readiness.detail)}</span>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <span class="badge badge-gold">+${fmtNum(d.totalPendingXP)} Quest XP (${d.levelPct}% level)</span>
            <span class="badge">${d.pendingCount} pending</span>
          </div>

          <button type="button" class="btn ${d.pinned ? 'btn-gold' : 'btn-primary'}" data-pin-dg="${escapeHtml(d.id)}">
            ${d.pinned ? 'Counted for this level (tap to remove)' : '+ Count this Dungeon (fewer world quests)'}
          </button>

          <details class="clean-fold">
            <summary>Pre-Dungeon Quest Checklist (${d.quests.length} quests)</summary>
            <div class="dg-checklist">
              ${d.quests.map((q) => renderDungeonQuestItem(q)).join('')}
            </div>
          </details>

          ${
            d.loot?.length
              ? `
            <details class="clean-fold">
              <summary>View Mage Loot (${d.loot.length})</summary>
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
      <h2 style="display:flex;align-items:center;gap:6px;">${wowMarker('bang-blue', 'wow-marker-sm')} Must-Do Chains</h2>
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
              <p>From Lv ${c.minLevel} · ${escapeHtml(c.reward)}</p>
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
      <h2>Key Mage Spells by Level</h2>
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
                <p>Level ${sp.level} · ${escapeHtml(sp.type)}</p>
              </div>
              <span class="badge ${learned ? 'badge-ok' : unlocked ? 'badge-gold' : ''}">
                ${learned ? 'Learned' : unlocked ? 'Train Now' : `Lv ${sp.level}`}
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
  const skippedList = (prefs.skipped || []).map((id) => QUEST_BY_ID.get(Number(id)) || { id, n: `Quest #${id}`, lv: '?' });
  const manualList = (prefs.manualDone || []).map((id) => QUEST_BY_ID.get(Number(id)) || { id, n: `Quest #${id}`, lv: '?' });

  return `
    <div class="section-head" style="margin-block-start:16px;">
      <h2>Your WoW Quest Log (${opt.activeWorldQuests.length + opt.activeDungeonQuests.length})</h2>
    </div>
    <div class="cards-grid">
      <section class="panel">
        <h3 style="margin:0 0 10px;color:var(--text-gold);font-size:0.95rem;">Open World (${opt.activeWorldQuests.length})</h3>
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
              : '<small style="color:var(--text-muted);">No open-world quests in log.</small>'
          }
        </div>
      </section>

      <section class="panel">
        <h3 style="margin:0 0 10px;color:var(--sky-bright);font-size:0.95rem;">Dungeon Quests (save for group · ${opt.activeDungeonQuests.length})</h3>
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
              : '<small style="color:var(--text-muted);">No dungeon quests in log.</small>'
          }
        </div>
      </section>
    </div>

    <div class="section-head" style="margin-block-start:20px;">
      <h2>Manual Overrides (Cloudflare KV)</h2>
    </div>
    <div class="cards-grid">
      <section class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-block-end:8px;">
          <strong style="color:var(--danger);font-size:0.9rem;">Skipped (${skippedList.length})</strong>
          ${skippedList.length ? '<button type="button" class="btn-ghost" id="btn-clear-skipped">Restore all</button>' : ''}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${skippedList.length ? skippedList.map((q) => `<button type="button" class="btn" style="min-block-size:32px;font-size:0.78rem;" data-unskip-qid="${q.id}">↩ ${escapeHtml(q.n)}</button>`).join('') : '<small style="color:var(--text-muted);">None.</small>'}
        </div>
      </section>

      <section class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-block-end:8px;">
          <strong style="color:var(--ok-soft);font-size:0.9rem;">Marked Done on iPad (${manualList.length})</strong>
          ${manualList.length ? '<button type="button" class="btn-ghost" id="btn-clear-manual">Clear</button>' : ''}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${manualList.length ? manualList.map((q) => `<button type="button" class="btn" style="min-block-size:32px;font-size:0.78rem;" data-unmanual-qid="${q.id}">↩ ${escapeHtml(q.n)}</button>`).join('') : '<small style="color:var(--text-muted);">None.</small>'}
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
          <img class="wow-icon q-3" src="/icons/classicon_mage.jpg" alt="Mage" />
          <div class="char-strip-info">
            <div class="char-strip-row">
              <h1 class="char-name">${escapeHtml(snapshot?.n || 'Albureos')} · Lv ${opt.lv}</h1>
              <span class="char-xp-text">${fmtNum(opt.remainingXP)} XP left</span>
            </div>
            <div class="mini-xp-track" aria-label="XP progress to next level">
              <div class="xp-seg-curr" style="inline-size:${currPct.toFixed(1)}%;"></div>
              <div class="xp-seg-dg" style="inline-size:${dgPct.toFixed(1)}%;"></div>
              <div class="xp-seg-world" style="inline-size:${worldPct.toFixed(1)}%;"></div>
            </div>
          </div>
        </div>
        <button type="button" class="btn btn-primary" command="show-modal" commandfor="sync-dialog" id="btn-open-sync">
          Sync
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

    <nav class="bottom-nav" aria-label="Primary navigation">
      <div class="bottom-nav-inner" role="tablist">
        <button type="button" class="nav-tab" role="tab" data-tab="gps" aria-selected="${currentTab === 'gps'}">
          <img src="/ui/journal-icon.png" alt="" />
          <span>Guide</span>
        </button>
        <button type="button" class="nav-tab" role="tab" data-tab="dungeons" aria-selected="${currentTab === 'dungeons'}">
          <img src="/icons/inv_misc_key_03.jpg" alt="" />
          <span>Dungeons</span>
        </button>
        <button type="button" class="nav-tab" role="tab" data-tab="special" aria-selected="${currentTab === 'special'}">
          <img src="/icons/inv_misc_bag_bigbagofenchantments.jpg" alt="" />
          <span>Specials</span>
        </button>
        <button type="button" class="nav-tab" role="tab" data-tab="log" aria-selected="${currentTab === 'log'}">
          <img src="/icons/inv_misc_map_01.jpg" alt="" />
          <span>Character</span>
        </button>
      </div>
    </nav>

    <dialog id="zone-dialog" class="wow-modal" closedby="any" aria-labelledby="zone-dialog-title">
      <div class="modal-header">
        <h1 id="zone-dialog-title">Choose Zone for Level ${opt.lv}</h1>
        <form method="dialog"><button type="submit" class="btn-ghost" value="close">Close</button></form>
      </div>
      <p style="margin:0 0 12px;font-size:0.83rem;color:var(--text-muted);">
        Prioritizing <strong>${escapeHtml(continentLabel(curCont))}</strong> (your current continent) to minimize unnecessary flights and boats:
      </p>
      ${opt.zoneRankings
        .map(
          (z, idx) => `
        <button type="button" class="zone-option" data-select-zone="${z.mapId}" aria-current="${opt.chosenZone?.mapId === z.mapId}">
          <span>
            <strong style="display:block;color:var(--text-gold);">#${idx + 1} ${escapeHtml(z.zoneName)}</strong>
            <small style="color:var(--text-muted);">
              ${escapeHtml(continentLabel(z.continent))} · ${z.questCount} quests · ${z.travelAdvice ? escapeHtml(z.travelAdvice.badge) : 'You are here'}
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
        <h1 id="sync-dialog-title">Sync Character</h1>
        <form method="dialog"><button type="submit" class="btn-ghost" value="close">Close</button></form>
      </div>
      <button type="button" class="btn btn-gold" style="inline-size:100%;min-block-size:46px;" id="btn-load-kv">
        ↻ Pull Latest Snapshot from Cloudflare (after /reload)
      </button>

      <label class="field-label" for="sync-id-input">Character ID</label>
      <input id="sync-id-input" class="input-box" type="text" value="${escapeHtml(getSavedSyncId())}" placeholder="albureos" />

      <hr style="border:0;border-block-start:1px solid var(--border-subtle);margin-block:16px;" />

      <label class="field-label" for="code-input">Or paste /clow guia code (CLW2:...)</label>
      <textarea id="code-input" class="input-box" rows="3" placeholder="CLW2:..."></textarea>
      <div style="display:flex;gap:8px;margin-block-start:10px;">
        <button type="button" class="btn btn-primary" style="flex:1;" id="btn-apply-code">Load Code</button>
        <button type="button" class="btn" id="btn-paste-clipboard">Paste</button>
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

let activeTooltipEl = null;

function closeAllTooltips(except = null) {
  document.querySelectorAll('.wow-tooltip:popover-open').forEach((el) => {
    if (el !== except) {
      try { el.hidePopover(); } catch {}
    }
  });
  if (except === null) activeTooltipEl = null;
}

function positionTooltipNear(tip, trigger) {
  if (!tip || !trigger) return;
  const r = trigger.getBoundingClientRect();
  const margin = 10;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const tw = tip.offsetWidth || 280;
  const th = tip.offsetHeight || 160;

  // Preferir a la derecha del ítem en escritorio; si no cabe, arriba o abajo centrado
  let left = r.right + 10;
  let top = r.top;

  if (left + tw + margin > vw) {
    // Probar a la izquierda
    if (r.left - tw - 10 >= margin) {
      left = r.left - tw - 10;
    } else {
      // Móvil / iPad estrecho: centrar horizontalmente encima o debajo del ítem
      left = Math.max(margin, Math.min(vw - tw - margin, r.left));
      top = r.bottom + 8;
      if (top + th + margin > vh && r.top - th - 8 >= margin) {
        top = r.top - th - 8;
      }
    }
  }

  top = Math.max(margin, Math.min(vh - th - margin, top));
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
}

function wireTooltips() {
  document.querySelectorAll('.gear-pill[data-tip-id]').forEach((btn) => {
    const tip = document.getElementById(btn.dataset.tipId);
    if (!tip) return;

    const showTip = () => {
      closeAllTooltips(tip);
      try {
        if (!tip.matches(':popover-open')) tip.showPopover();
      } catch {}
      positionTooltipNear(tip, btn);
      activeTooltipEl = tip;
    };

    const hideTip = () => {
      try {
        if (tip.matches(':popover-open')) tip.hidePopover();
      } catch {}
      if (activeTooltipEl === tip) activeTooltipEl = null;
    };

    // Ratón en escritorio (hover instantáneo)
    btn.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') showTip();
    });
    btn.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') hideTip();
    });
    btn.addEventListener('focus', showTip);
    btn.addEventListener('blur', hideTip);

    // Toque en iPad o clic explícito
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (tip.matches(':popover-open')) hideTip();
      else showTip();
    });
  });
}

function wireEvents() {
  wireTooltips();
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
      toastMsg = 'Zone switched — route recalculated.';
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
      toastMsg = '✓ Step completed.';
      render();
    });
  });

  document.querySelectorAll('[data-done-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.doneQid);
      if (!prefs.manualDone.includes(qid)) prefs.manualDone.push(qid);
      focusedStepId = null;
      toastMsg = '✓ Quest marked done.';
      persistPrefs();
      render();
    });
  });

  document.querySelectorAll('[data-skip-qid]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = Number(btn.dataset.skipQid);
      if (!prefs.skipped.includes(qid)) prefs.skipped.push(qid);
      focusedStepId = null;
      toastMsg = 'Quest skipped.';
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
      const next = prompt('Note for this quest (leave empty to delete):', prev);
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
        toastMsg = 'Dungeon removed from level budget.';
      } else {
        prefs.pinnedDungeons.push(id);
        toastMsg = 'Dungeon counted — XP subtracted from world route.';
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
      toastMsg = `Updated ${parsed.n} (Level ${parsed.lv}).`;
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
      if (msg) msg.textContent = 'Tap inside the box and press Paste.';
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

document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.gear-pill[data-tip-id]')) {
    closeAllTooltips();
  }
});
window.addEventListener('scroll', () => closeAllTooltips(), { passive: true });

initFromUrl();
render();
