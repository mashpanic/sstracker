// app.js — tracker logic + UI config.
//
// Owns all behavior and the tracker's own UI configuration (run-map node
// options, turn order, encounter display names). Depends on game data loaded
// by gamedata.js and gamefacts.js, which MUST be included before this file:
//
//   <script src="gamedata.js"></script>
//   <script src="gamefacts.js"></script>
//   <script src="app.js"></script>
//
// All three are classic scripts (not modules), so the consts those files
// declare are visible here by their bare names.

// ---- Central Node selector options (edit here) ----
// The 16 possible central node picks, shared by every central-node dropdown.
// Each select also gets a "?" option for "not yet chosen", added automatically.
const CENTRAL_NODE_OPTIONS = [
    'Arms',    'Arms+',
    'Boons',   'Boons+',
    'Forge',   'Forge+',
    'Hoard',   'Hoard+',
    'Magic',   'Magic+',
    'Remains', 'Remains+',
    'Steel',   'Steel+',
    'Trinkets','Trinkets+'
];

function populateCentralNodeSelects() {
    const optionsHtml = '<option value="?">?</option>' +
        CENTRAL_NODE_OPTIONS.map(name => `<option value="${name}">${name}</option>`).join('');

    document.querySelectorAll('.central-node-select').forEach(sel => {
        sel.innerHTML = optionsHtml;
    });
}

// Variant options live in gamefacts.js (VARIANT_OPTIONS).
//
// The 4 region-boss variants + Lifemother's variant additionally get a
// single-keystroke shortcut (see "Quick-fill: boss + Lifemother variant
// keystrokes" below) so a fresh run's 5 story-critical picks can be filled
// from the keyboard. Letter = first letter of the variant's last word,
// except Maera's Eldest Scion (bumped to its first word "Eldest" since
// Scion's last-word letter collides with Stern Sister's). Keyed by select
// id → { letter: variant name }; the reverse lookup (name → letter) is used
// below to suffix each option's visible label, e.g. "Stern Sister — S", so
// the shortcut is discoverable straight from the dropdown.
const BOSS_FILL_LETTERS = {
    'maera-boss-variant':    { s: 'Stern Sister', h: 'Sibling Hierarchy', e: 'Eldest Scion' },
    'thaddeus-boss-variant': { c: 'Train Chomper', s: 'Thick Skinned', i: 'Insatiable' },
    'tivi-boss-variant':     { d: 'Duplicitous', c: 'Mischevious Child', p: 'Prankster' },
    'lylith-boss-variant':   { p: 'Plaguebringer', v: 'Energy Vampire', i: 'Innoculation' },
    'lifemother-variant':    { c: 'Corpseflower', s: 'Swarmhost', b: 'Undying Bloom' }
};

function populateVariantSelects() {
    document.querySelectorAll('.variant-select').forEach(sel => {
        const names = VARIANT_OPTIONS[sel.id] || [];
        const letters = BOSS_FILL_LETTERS[sel.id];
        sel.innerHTML = '<option value="">-- Select Variant --</option>' +
            names.map(name => {
                const letter = letters && Object.keys(letters).find(k => letters[k] === name);
                const label = letter ? `${name} — ${letter.toUpperCase()}` : name;
                return `<option value="${name}">${label}</option>`;
            }).join('');
    });
}

// Wave set options live in gamefacts.js (WAVE_SET_OPTIONS).
// Regions with a single wave set (Thaddeus, Lylith) get a locked, non-
// interactive dropdown: the value is filled automatically when the battle
// variant is chosen (see handleVariantChange) and the user can't change or
// clear it by hand.
function populateWaveSetSelects() {
    document.querySelectorAll('.wave-set-select').forEach(sel => {
        const region = sel.id.replace(/-wave-set$/, '');
        const names = WAVE_SET_OPTIONS[region] || [];
        sel.innerHTML = '<option value="">-- Select Wave Set --</option>' +
            names.map(name => `<option value="${name}">${name}</option>`).join('');
        const locked = names.length === 1;
        sel.disabled = locked;
        sel.parentElement.classList.toggle('locked', locked);
    });
}

// ---- Order selector options (edit here) ----
// The possible turn-order picks (1st through 4th) shared by every region's order dropdown.
// Each select also gets a "?" option for "not yet chosen", added automatically.
const ORDER_OPTIONS = [1, 2, 3, 4];

function populateOrderSelects() {
    const optionsHtml = '<option value="?">?</option>' +
        ORDER_OPTIONS.map(n => `<option value="${n}">${n}</option>`).join('');

    document.querySelectorAll('.order-select').forEach(sel => {
        sel.innerHTML = optionsHtml;
    });
}

// ---- Encounter names & row info (edit here) ----
// Single source of truth for each encounter's display name. The row label
// in the table (the <td class="encounter-label"> cell) and the info box's
// default "[name] information" text are both generated from "name" below,
// so it only has to be typed once. "groupClass" applies the colored left
// border that visually pairs Battle/Boss rows for the same region. Each
// encounter's variant <select> id is always "<key>-variant", so it's
// derived where needed rather than stored here.
const encounterInfo = {
    'astrael':          { name: 'Astrael',          groupClass: ''               },
    'maera-battle':     { name: 'Maera Battle',     groupClass: 'group-maera'    },
    'maera-boss':       { name: 'Maera Boss',       groupClass: 'group-maera'    },
    'thaddeus-battle':  { name: 'Thaddeus Battle',  groupClass: 'group-thaddeus' },
    'thaddeus-boss':    { name: 'Thaddeus Boss',    groupClass: 'group-thaddeus' },
    'tivi-battle':      { name: 'Tivi Battle',      groupClass: 'group-tivi'     },
    'tivi-boss':        { name: 'Tivi Boss',        groupClass: 'group-tivi'     },
    'lylith-battle':    { name: 'Lylith Battle',    groupClass: 'group-lylith'   },
    'lylith-boss':      { name: 'Lylith Boss',      groupClass: 'group-lylith'   },
    'lifemother':       { name: 'Lifemother',       groupClass: ''               }
};

// Fills in each row's name label (and group-color border) from encounterInfo,
// so the display name only needs to be defined in one place.
function populateEncounterLabels() {
    document.querySelectorAll('.encounter-label').forEach(td => {
        const info = encounterInfo[td.dataset.key];
        if (!info) return;
        td.innerHTML = `<strong>${info.name}</strong>`;
        if (info.groupClass) td.classList.add(info.groupClass);
    });
}

function updateNodeDisplay(selectEl) {
    // Any real change to a control OUTSIDE the 5 boss/Lifemother boxes means
    // the user isn't doing the guided start-of-run fill (e.g. a one-off wave
    // check mid-session) — drop quick-fill mode immediately rather than
    // leaving the green header / restricted Tab ring stuck on. Every value
    // change (native or synthetic) funnels through here, so this one check
    // covers mouse picks, native keyboard selection, and letter shortcuts
    // (central nodes) alike. Ring-box changes themselves never cancel; their
    // own completion check lives in checkQuickFillExit (see handleVariantChange).
    if (quickFillActive && !BOSS_FILL_RING_IDS.includes(selectEl.id)) {
        setQuickFillActive(false);
    }

    const slotEl = selectEl.parentElement;
    const labelEl = slotEl.querySelector('.label');

    // Central Node, Variant, and Wave Set selectors all display their full
    // option name (e.g. "Trinkets+", "Sibling Hierarchy") rather than a short
    // code, truncated with an ellipsis by the .full-name-slot styling if it's
    // too long to fit.
    const showsFullName = selectEl.classList.contains('central-node-select')
        || selectEl.classList.contains('variant-select')
        || selectEl.classList.contains('wave-set-select');

    const isUnselected = selectEl.value === '?' || selectEl.value === '';

    if (showsFullName) {
        // Use the option's value, not its label text: the 5 boss/Lifemother
        // variant options carry a " — <letter>" keystroke-hint suffix in their
        // label (see BOSS_FILL_LETTERS), but the value stays the plain variant
        // name, so reading value keeps that hint out of the collapsed box and
        // its tooltip.
        const fullText = selectEl.value;
        // Variant placeholder text ("-- Select Variant --") is too long for the
        // box, so show a plain "?" until a real variant is chosen.
        labelEl.textContent = isUnselected ? '?' : fullText;
        // tip shows the untruncated name, and only when the box actually cuts it off
        if (isUnselected) { slotEl.removeAttribute('data-tip'); slotEl.removeAttribute('data-tip-ifcut'); }
        else { slotEl.setAttribute('data-tip', fullText); slotEl.setAttribute('data-tip-ifcut', ''); }
    } else {
        labelEl.textContent = selectEl.value;
    }

    if (!isUnselected) {
        slotEl.classList.add('selected');
        slotEl.classList.remove('needs-flash'); // set → stop the "needed" pulse
    } else {
        slotEl.classList.remove('selected');
    }
}

// ---- Temporary ("provisional") order ----
// While contemplating which region to enter next, selecting a mid-region row
// whose turn isn't assigned yet auto-previews it at the next unused order (the
// old "set the Order to the next number, look, set it back to ?" dance). It's a
// VIRTUAL overlay: the underlying `${region}-order` select value stays "?", so
// it's never persisted (saveState), never reserves the number away from other
// regions (refreshOrderOptions), and never re-sorts rows (reorderGroups). Only
// effectiveOrder() below and the Order box's own display reflect it. At most one
// region is provisional at a time (only one row-pair is ever active).
let tempOrder = null; // { region, value } | null

// The order (1-4) in effect for a mid-region: its real pick if assigned, else
// the provisional value if this region is the one being contemplated, else null.
function effectiveOrder(region) {
    const el = document.getElementById(`${region}-order`);
    const raw = el ? el.value : '?';
    if (raw && raw !== '?') {
        const n = parseInt(raw, 10);
        if (!Number.isNaN(n)) return n;
    }
    if (tempOrder && tempOrder.region === region) return tempOrder.value;
    return null;
}

// Resolve a string | [O1,O2,O3,O4,O5] value to one string using the row's order
// selector. Fixed (string) values ignore order; arrays index by order-1.
// Used for BOSS_STATS, WAVE_SET_DESCRIPTIONS and BOSS_WAVE_DESCRIPTIONS.
function pickByOrder(entry, region) {
    if (entry == null) return null;
    if (typeof entry === 'string') return entry;
    const order = effectiveOrder(region);
    return order != null ? entry[order - 1] : null;
}

// Soul Savior difficulty. The top-level tables (ENEMY_STATS, BOSS_STATS, ENEMY_NOTES in
// gamefacts.js; WAVE_SET_DESCRIPTIONS, BOSS_WAVE_DESCRIPTIONS in gamedata.js) are Overgrowth;
// Bloom and Tangle have the same five tables in DIFFICULTY_TABLES (gamedata.js). A difficulty
// is a name or the game's tier number (regionRunDifficultyTier: 1 Bloom, 2 Tangle, 3 Overgrowth);
// anything else, or none, means Overgrowth.
const DIFFICULTY_NAMES = ['Bloom', 'Tangle', 'Overgrowth'];
function difficultyName(d) {
    if (typeof d === 'number') return DIFFICULTY_NAMES[d - 1] || 'Overgrowth';
    return DIFFICULTY_NAMES.includes(d) ? d : 'Overgrowth';
}
// The web tracker's own choice (the Difficulty button; the desktop app reads the game's).
const DIFFICULTY_KEY = 'mt2-difficulty-v1';
function selectedDifficulty() {
    try { return difficultyName(localStorage.getItem(DIFFICULTY_KEY)); } catch (e) { return 'Overgrowth'; }
}
function updateDifficultyButton() {
    const b = document.getElementById('difficulty-btn');
    if (b) b.textContent = selectedDifficulty();
}
function cycleDifficulty() {
    const next = DIFFICULTY_NAMES[(DIFFICULTY_NAMES.indexOf(selectedDifficulty()) + 1) % DIFFICULTY_NAMES.length];
    try { localStorage.setItem(DIFFICULTY_KEY, next); } catch (e) { /* private mode: not remembered */ }
    updateDifficultyButton();
    if (typeof refreshSelectedInfo === 'function') refreshSelectedInfo();
}
function tablesFor(d) {
    const name = difficultyName(d);
    const t = name !== 'Overgrowth' && typeof DIFFICULTY_TABLES !== 'undefined' ? DIFFICULTY_TABLES[name] : null;
    return t || {
        ENEMY_STATS, BOSS_STATS,
        ENEMY_NOTES: typeof ENEMY_NOTES !== 'undefined' ? ENEMY_NOTES : {},
        WAVE_SET_DESCRIPTIONS, BOSS_WAVE_DESCRIPTIONS,
    };
}

// Regex matching any known enemy display name, longest-first so multi-word
// names ("Mother's Glutmass") win over a contained shorter one ("Glutmass").
// Static — the tables are fixed at load; every difficulty's names are included.
const ENEMY_NAME_RE = new RegExp(
    [...new Set([ENEMY_STATS].concat(typeof DIFFICULTY_TABLES !== 'undefined'
        ? Object.values(DIFFICULTY_TABLES).map(t => t.ENEMY_STATS) : []).flatMap(Object.keys))]
        .sort((a, b) => b.length - a.length)
        .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('|'),
    'g'
);

// The visit order (1-5) used to look up an enemy's stats for a row.
// astrael is always first (O1); lifemother always last (O5 — its own scaling
// tier beyond the four mid-run rings). Mid-run regions use their Order dropdown
// (O1-O4); null until one is picked.
function encounterOrder(key) {
    if (key === 'astrael') return 1;
    if (key === 'lifemother') return 5;
    return effectiveOrder(key.split('-')[0]);
}

// Resolve an ENEMY_NOTES value (string | [O1..O5]) to the note for a given order.
// A string is order-invariant; an array indexes by order-1 (null when that order
// has no recorded note). Returns null when there's no note to show.
function noteForOrder(key, order, difficulty) {
    const e = tablesFor(difficulty).ENEMY_NOTES[key];
    if (e == null) return null;
    if (typeof e === 'string') return e;
    return order ? (e[order - 1] || null) : null;
}

// Render one combatant as: abbreviated name + inline "(atk/hp)" (muted).
// Missing/unparseable stat → "(?)" in the amber unrecorded style. Used for both
// trash enemies and the boss (no special emphasis on the boss — it reads like
// any other unit). `noteKey` (defaults to `name`) keys ENEMY_NOTES for the
// ability-text popover; a boss passes its variant key since the wave-list name
// (e.g. "Maera the Dutiful") differs from the note key (e.g. "Sibling Hierarchy").
// `order` resolves per-order notes (Athane Rage 1→2→3). When a note exists for
// this order the span gets the resolved data-note/data-full-name (read by the
// popover handlers); with no note, the full name shows in the same styled popover (a tip with
// just a title), so every enemy name behaves the same on hover.
function enemySpan(name, statStr, noteKey, order, difficulty) {
    const m = statStr && statStr.match(/(\d+)\D+(\d+)/);
    const num = m ? `(${m[1]}/${m[2]})` : '(?)';
    const cls = m ? 'enemy-stat' : 'enemy-stat unrecorded';
    const disp = name.replace("Mother's ", "M. ");
    const note = noteForOrder(noteKey || name, order, difficulty);
    const attrs = note
        ? ` data-note="${escapeAttr(note)}" data-full-name="${escapeAttr(name)}"`
        : ` data-tip-title="${escapeAttr(name)}"`;
    return `<span class="${cls}"${attrs}>${disp}<span class="es-num">&nbsp;${num}</span></span>`;
}

// Minimal HTML-attribute escaper for names/keys placed in double-quoted attrs.
function escapeAttr(s) {
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
                    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Resource symbols in text (💰 for gold, ...) can be drawn as small pictures: TEXT_ICONS maps
// a symbol to a picture's URL. It starts empty, so the symbols stay as they are unless a
// host page fills it. `withTextIcons` takes escaped HTML; `applyTextIcons` redraws the
// elements marked data-text-icons from their stored text, for pictures that arrive later.
const TEXT_ICONS = {};
function withTextIcons(html) {
    const syms = Object.keys(TEXT_ICONS).filter(k => TEXT_ICONS[k]).sort((a, b) => b.length - a.length);
    if (!syms.length) return html;
    // one pass, longest symbol first, so a symbol with its emoji selector is taken whole
    const re = new RegExp(syms.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gu');
    return html.replace(re, sym => '<img class="text-icon" src="' + escapeAttr(TEXT_ICONS[sym]) + '" alt="' + sym + '">');
}
function applyTextIcons(root) {
    (root || document).querySelectorAll('[data-text-icons]').forEach(el => {
        el.innerHTML = withTextIcons(escapeAttr(el.dataset.textIcons));
    });
}

// Wrap combatant names in a wave-list string with inline ATK/HP so wave
// strength reads at a glance. Trash enemies use ENEMY_STATS at the given order.
// The boss appears under its in-game name (not in ENEMY_STATS), so pass it
// explicitly (bossName + its BOSS_STATS value) to get the same inline treatment.
function wrapEnemyStats(html, order, bossName, bossStat, bossNoteKey, difficulty) {
    const stats = tablesFor(difficulty).ENEMY_STATS;
    let out = html.replace(ENEMY_NAME_RE, name => {
        const v = order && stats[name] ? stats[name][order - 1] : null;
        return enemySpan(name, v, undefined, order, difficulty);
    });
    if (bossName && out.includes(bossName)) {
        // The boss's note is keyed by its variant (bossNoteKey), not its
        // wave-list display name — pass it so the popover resolves.
        out = out.split(bossName).join(enemySpan(bossName, bossStat, bossNoteKey, order, difficulty));
    }
    return out;
}

// In-game display name of each region's boss as it appears in BossBattle wave
// lists (differs from the variant names — Stern Sister, etc.).
const REGION_BOSS_DISPLAY = {
    maera: 'Maera the Dutiful',
    thaddeus: 'Thaddeus the Indulgent',
    tivi: 'Tivi the Unruly',
    lylith: 'Lylith the Spurned',
};

// A battle row's wave-set description names one of the region's minor bosses,
// but the minor boss is chosen independently of the wave set (any of a
// region's minor bosses can front any of its wave sets, and Quoto/Ajax reuse
// Elebor's/Qel's sets). So replace the named boss in the wave string with the
// actually-selected battle variant.
function swapBattleBoss(waves, region, selected) {
    if (!selected) return waves;
    (VARIANT_OPTIONS[`${region}-battle-variant`] || []).forEach(name => {
        if (name !== selected) waves = waves.split(name).join(selected);
    });
    return waves;
}

// When no boss variant is chosen yet, a battle's wave text still names a
// default minor boss — remove it (and whichever
// one adjacent comma joins it to the rest of that wave; the boss's position
// within a wave varies — front, middle, or back — so try both the trailing-
// comma and leading-comma form) so getDisplayText can show a generic wave
// list with a placeholder appended instead (see appendBossPlaceholder).
function stripBattleBoss(waves, region) {
    (VARIANT_OPTIONS[`${region}-battle-variant`] || []).forEach(name => {
        if (!waves.includes(name)) return;
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        waves = waves.replace(new RegExp(`(?:${escaped}, )|(?:, ${escaped})`), '');
    });
    return waves;
}

// Append a placeholder "Boss" token to the end of the LAST wave (waves are
// '<br>'-joined) once the real boss name has been stripped out. Not
// positionally accurate (we don't know where the eventual boss will actually
// stand), but the last wave is always where the region's minor boss appears,
// so that's close enough; hovering explains why it's a placeholder.
function appendBossPlaceholder(waves) {
    const parts = waves.split('<br>');
    const last = parts.length - 1;
    parts[last] += ', <span class="enemy-stat" data-tip="Select a boss for more information">Select Boss Variant</span>';
    return parts.join('<br>');
}

// The default info-box prompt for an encounter that is missing one or more of
// its required selections. Astrael/Lifemother (standalone, no order dropdown)
// need only a Variant; region battle rows need Order + Wave set (their boss
// Variant is optional — see getDisplayText's placeholder path); region boss
// rows need Order + Variant. Rendered in the default white text so it reads
// as a plain instruction (no amber warning styling).
function requirementPrompt(key) {
    if (key.endsWith('-battle')) return 'Select an Order and Wave set for information';
    if (key.endsWith('-boss')) return 'Select an Order and Variant for information';
    return 'Select a Variant for information';
}

// True once every selection required to render an encounter's full info is set.
// If any required selection is later cleared this returns false, so the prompt
// returns automatically.
function hasRequiredSelections(key) {
    return selectionsComplete(key, currentSelections(key));
}

// The same test on given selections ({variant, waveSet, order}; order null =
// none), with no DOM. Battles show a (possibly generic) wave list from Order +
// Wave Set alone; the boss Variant is optional (see waveText). Bosses need
// Order + Variant; astrael/lifemother a Variant only.
function selectionsComplete(key, sel) {
    if (key.endsWith('-battle')) return sel.order != null && !!sel.waveSet;
    if (!sel.variant) return false;
    if (!key.includes('-')) return true; // astrael/lifemother: variant only
    return sel.order != null;
}

// What the grid has selected for an encounter: {variant, waveSet, order}.
// order is encounterOrder (the Order box, or the provisional preview order;
// fixed 1/5 for astrael/lifemother). Missing boxes read as ''.
function currentSelections(key) {
    const region = key.includes('-') ? key.split('-')[0] : key;
    const val = id => { const el = document.getElementById(id); return el ? el.value : ''; };
    return {
        variant: val(`${key}-variant`),
        waveSet: key.endsWith('-battle') ? val(`${region}-wave-set`) : '',
        order: encounterOrder(key),
        difficulty: selectedDifficulty(),
    };
}

// Resolve a string | [O1..O5] value at an explicit order (pickByOrder without the DOM).
function pickAt(entry, order) {
    if (entry == null) return null;
    if (typeof entry === 'string') return entry;
    return order != null ? entry[order - 1] : null;
}

// Returns the info-box HTML for an encounter (assigned via innerHTML — safe:
// every interpolated value is author-controlled data). The box shows only the
// wave list; the boss's name + ATK/HP and its hand-authored description used
// to lead it, but that first line was dropped — the boss now reads inline in
// its own wave (hover for stats/notes) and via the grid hover. bossStat gives
// the in-wave boss its inline ATK/HP; BOSS_STATS is a fixed string
// (Astrael/Lifemother) or an [O1..O4] array (the four regions). The defeat
// mutator is shown via the mutator box hover on each row, not here.
function getDisplayText(key) {
    return waveText(key, currentSelections(key));
}

// The wave text for an encounter from explicit selections, no DOM:
// sel = {variant, waveSet, order, difficulty} (order 1-5 or null; astrael/lifemother
// default to 1/5 when omitted; difficulty as tablesFor, default Overgrowth). Used by
// getDisplayText and by hosts that draw the tracker without the grid.
function waveText(key, sel) {
    sel = Object.assign({ variant: '', waveSet: '', order: null, difficulty: null }, sel || {});
    const T = tablesFor(sel.difficulty);
    const diff = difficultyName(sel.difficulty);
    if (sel.order == null && key === 'astrael') sel.order = 1;
    if (sel.order == null && key === 'lifemother') sel.order = 5;
    if (!selectionsComplete(key, sel)) return requirementPrompt(key);
    const variant = sel.variant || '';
    const region = key.includes('-') ? key.split('-')[0] : key;
    const order = sel.order;
    const bossStat = pickAt(T.BOSS_STATS[variant], order);

    // Battle row: the minor boss is the selected variant (swapBattleBoss puts
    // it in the wave string); it gets inline stats like any enemy. With no
    // boss chosen yet, show the wave list generically instead (stripped of
    // the baked candidate name, with a placeholder appended — see
    // stripBattleBoss/appendBossPlaceholder). The wave set is guaranteed set
    // by selectionsComplete above.
    if (key.endsWith('-battle')) {
        const waves = pickAt(T.WAVE_SET_DESCRIPTIONS[sel.waveSet], order);
        if (!waves) return '';
        if (!variant) return appendBossPlaceholder(wrapEnemyStats(stripBattleBoss(waves, region), order, null, null, null, diff));
        return wrapEnemyStats(swapBattleBoss(waves, region, variant), order, variant, bossStat, variant, diff);
    }

    // Boss/standalone row: the boss appears under its in-game name — region
    // boss (REGION_BOSS_DISPLAY), Astrael, or the Lifemother variant.
    const bossWaves = pickAt(T.BOSS_WAVE_DESCRIPTIONS[variant], order);
    if (!bossWaves) return '';
    const bossName = key.endsWith('-boss') ? REGION_BOSS_DISPLAY[region]
        : (key === 'astrael' ? 'Astrael the First Reborn' : variant);
    // Note key: region bosses fight under their region display name but their
    // note is keyed by variant (Sibling Hierarchy, …); Astrael/Lifemother
    // fight under a name that IS the note key.
    const bossNoteKey = key.endsWith('-boss') ? variant : bossName;
    return wrapEnemyStats(bossWaves, order, bossName, bossStat, bossNoteKey, diff);
}

function selectEncounter(row, key) {
    document.querySelectorAll('.selected-row').forEach(r => {
        r.classList.remove('selected-row');
    });

    row.classList.add('selected-row');
    row.dataset.encounterKey = key;
    updateTempOrderForSelection(key);
    document.getElementById('encounter-info').innerHTML = getDisplayText(key);
    saveState();
}

// Re-render the info box for the currently selected row (no-op when none) —
// called after a change that affects what the box shows (order, wave set, …).
function refreshSelectedInfo() {
    const row = document.querySelector('.selected-row');
    if (row && row.dataset.encounterKey) {
        document.getElementById('encounter-info').innerHTML = getDisplayText(row.dataset.encounterKey);
    }
}

function refreshMutatorBox(variantSelectEl) {
    const row = variantSelectEl.closest('tr');
    if (!row) return;
    const box = row.querySelector('.mutator-box');
    if (!box) return;
    const mutator = MUTATORS[variantSelectEl.value];
    if (mutator) {
        // Box shows the terse effect gist (wraps to 2 lines if long); the
        // flavor name + full effect appear in the red hover popover (keyed by
        // the variant value via data-curse-key — see setupPopovers).
        box.textContent = mutator.short || mutator.name;
        box.dataset.curseKey = variantSelectEl.value;
        box.classList.add('has-mutator');
    } else {
        box.textContent = '—';
        delete box.dataset.curseKey;
        box.classList.remove('has-mutator');
    }
}

function handleVariantChange(selectEl) {
    checkQuickFillExit(); // native (mouse) picks can also complete quick-fill mode

    const row = selectEl.closest('tr');
    if (!row) return;

    refreshMutatorBox(selectEl);

    // Note: a battle's wave set used to be synced to its boss variant here
    // (auto-filled for locked Thaddeus/Lylith, cleared when the variant was
    // cleared). Both are unnecessary now that a battle's wave list can show
    // generically without a boss (see getDisplayText/stripBattleBoss): locked
    // regions are filled by fillLockedWaveSets() instead (once quick-fill mode
    // isn't in the way), and a manually-picked wave set (Maera/Tivi) stays
    // meaningful on its own, so clearing the boss no longer clears it.

    // Picking a variant should select its row automatically (as if the
    // user had clicked it), so the info box updates without an extra click.
    if (!row.classList.contains('selected-row')) {
        const labelCell = row.querySelector('.encounter-label');
        const key = labelCell ? labelCell.dataset.key : row.dataset.encounterKey;
        if (key) {
            selectEncounter(row, key);
        }
        return;
    }

    refreshSelectedInfo();
}

// ---- Persistence (localStorage) ----
// The whole grid state — every dropdown value and the currently selected
// row — is saved on every change and restored on load, so a run survives
// refreshes and reopening the page.
const STORAGE_KEY = 'mt2-soul-savior-state-v1';
const DEFAULT_INFO = 'Select a battle or boss to see information.';

function saveState() {
    const selects = {};
    document.querySelectorAll('#encounter-table select').forEach(sel => {
        selects[sel.id] = sel.value;
    });
    const selectedRow = document.querySelector('.selected-row');
    const state = {
        selects,
        selectedKey: selectedRow ? (selectedRow.dataset.encounterKey || null) : null
    };
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* storage unavailable (private mode, etc.) — ignore */ }
}

function restoreState() {
    let state;
    try {
        state = JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (e) { return; }
    if (!state) return;

    if (state.selects) {
        Object.entries(state.selects).forEach(([id, value]) => {
            const sel = document.getElementById(id);
            if (!sel) return;
            sel.value = value;
            updateNodeDisplay(sel); // refresh the slot label / selected styling
        });
    }
    if (state.selectedKey) {
        const label = document.querySelector(`.encounter-label[data-key="${state.selectedKey}"]`);
        if (label) selectEncounter(label.closest('tr'), state.selectedKey);
    }
}

// Dark-themed replacement for window.confirm(): builds an overlay + modal and
// resolves true/false when a button is clicked (or false on Escape/backdrop).
function confirmModal(message, { confirmText = 'OK', cancelText = 'Cancel' } = {}) {
    return new Promise(resolve => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal" role="dialog" aria-modal="true">
                <p class="modal-message"></p>
                <div class="modal-buttons">
                    <button type="button" class="modal-cancel"></button>
                    <button type="button" class="modal-confirm"></button>
                </div>
            </div>`;
        overlay.querySelector('.modal-message').textContent = message;
        overlay.querySelector('.modal-cancel').textContent = cancelText;
        overlay.querySelector('.modal-confirm').textContent = confirmText;

        function close(result) {
            document.removeEventListener('keydown', onKey);
            overlay.remove();
            resolve(result);
        }
        function onKey(e) {
            if (e.key === 'Escape') close(false);
            else if (e.key === 'Enter') close(true);
        }
        overlay.querySelector('.modal-cancel').addEventListener('click', () => close(false));
        overlay.querySelector('.modal-confirm').addEventListener('click', () => close(true));
        overlay.addEventListener('click', e => { if (e.target === overlay) close(false); });
        document.addEventListener('keydown', onKey);

        document.body.appendChild(overlay);
        overlay.querySelector('.modal-confirm').focus();
    });
}

async function resetGrid() {
    if (!await confirmModal(
        'Reset the whole grid? This clears every selection for the current run.',
        { confirmText: 'Reset', cancelText: 'Cancel' }
    )) return;
    document.querySelectorAll('#encounter-table select').forEach(sel => {
        sel.selectedIndex = 0; // first option is the "?" / "-- Select Variant --" placeholder
        updateNodeDisplay(sel);
    });
    document.querySelectorAll('.selected-row').forEach(r => {
        r.classList.remove('selected-row');
        delete r.dataset.encounterKey;
    });
    // Clear the mutator indicator boxes too — resetting the variant selects
    // above doesn't fire 'change', so the boxes keep their last text otherwise.
    document.querySelectorAll('.variant-select').forEach(sel => refreshMutatorBox(sel));
    document.getElementById('encounter-info').innerHTML = DEFAULT_INFO;
    clearSelectionPulses(); // nothing stays selected, so nothing keeps pulsing either
    refreshOrderOptions(); // re-enable every order number
    reorderGroups();       // restore the default group order
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch (e) { /* ignore */ }
    enterQuickFillMode(); // fresh run → arm the boss/Lifemother quick-fill tab ring
}

// ---- Turn order: disable taken numbers & re-sort the four groups ----
// Each region's Order dropdown picks its turn (1-4). A number picked by
// one region is disabled in the others so it can't be chosen twice, and
// the four Battle/Boss groups are re-sorted in the table to match. Regions
// with no number yet keep their default relative order, after the numbered
// ones. The astrael and lifemother rows never move.
function refreshOrderOptions() {
    const taken = new Set();
    REGION_KEYS.forEach(region => {
        const v = document.getElementById(`${region}-order`).value;
        if (v !== '?') taken.add(v);
    });
    REGION_KEYS.forEach(region => {
        const sel = document.getElementById(`${region}-order`);
        Array.from(sel.options).forEach(opt => {
            if (opt.value === '?') return;
            // Grey out a number taken by some OTHER region; keep this
            // select's own current pick selectable.
            opt.disabled = taken.has(opt.value) && opt.value !== sel.value;
        });
    });
}

function reorderGroups() {
    const tbody = document.getElementById('encounter-tbody');
    const anchor = document.querySelector('.encounter-label[data-key="lifemother"]').closest('tr');
    const rowOf = key => document.querySelector(`.encounter-label[data-key="${key}"]`).closest('tr');

    const sorted = REGION_KEYS.map((region, idx) => {
        const n = parseInt(document.getElementById(`${region}-order`).value, 10);
        return { region, idx, order: Number.isNaN(n) ? Infinity : n };
    }).sort((a, b) => (a.order - b.order) || (a.idx - b.idx));

    // Re-insert each group's Battle then Boss row just above lifemother,
    // in sorted order, so the groups end up ordered between astrael and
    // lifemother without disturbing those two fixed rows.
    sorted.forEach(({ region }) => {
        tbody.insertBefore(rowOf(`${region}-battle`), anchor);
        tbody.insertBefore(rowOf(`${region}-boss`), anchor);
    });
}

// ---- Temporary-order apply/clear (see the tempOrder block near the top) ----
// Smallest turn number (1-4) not assigned to any region. Gap-aware, so with
// O3 already picked and O1/O2 open it returns 1 (not max+1). null if all taken.
function nextUnusedOrder() {
    const taken = new Set();
    REGION_KEYS.forEach(region => {
        const v = document.getElementById(`${region}-order`).value;
        if (v !== '?') taken.add(parseInt(v, 10));
    });
    for (let n = 1; n <= 4; n++) if (!taken.has(n)) return n;
    return null; // all four assigned (can't happen for an unset region)
}

// Preview `region` at the next unused order: set tempOrder and paint the Order
// box amber with an entry flash. Leaves the select value at "?" (see tempOrder).
function applyTempOrder(region) {
    const value = nextUnusedOrder();
    if (value == null) return;
    tempOrder = { region, value };
    const sel = document.getElementById(`${region}-order`);
    if (!sel) return;
    const slot = sel.parentElement;
    const label = slot.querySelector('.label');
    if (label) label.textContent = String(value);
    slot.classList.add('order-temp'); // pulses (CSS) until cleared
    slot.setAttribute('data-tip', 'Provisional order — pick a number to keep it');
}

// Drop the current provisional order and restore the Order box to its real
// (still "?") display.
function clearTempOrder() {
    if (!tempOrder) return;
    const { region } = tempOrder;
    tempOrder = null;
    const sel = document.getElementById(`${region}-order`);
    if (!sel) return;
    const slot = sel.parentElement;
    slot.classList.remove('order-temp');
    slot.removeAttribute('data-tip');
    updateNodeDisplay(sel); // repaint label from the real value ("?")
}

// Amber-pulse the selected row's still-empty boxes that are needed to reveal
// its waves: its Variant always, plus its Wave Set for battle rows whose region
// offers a manual choice (Maera/Tivi — Thaddeus/Lylith auto-fill, so their
// locked wave-set box is skipped). Called on temp-mode entry alongside the Order
// pulse, but unlike the order it is NOT dropped when temp mode is exited — the
// pulse persists until each box is actually set (updateNodeDisplay clears it).
function flagNeededBoxes(key) {
    const ids = [`${key}-variant`];
    if (key.endsWith('-battle')) {
        const ws = document.getElementById(`${key.split('-')[0]}-wave-set`);
        if (ws && !ws.disabled) ids.push(ws.id);
    }
    ids.forEach(id => {
        const sel = document.getElementById(id);
        if (sel && !sel.value) sel.parentElement.classList.add('needs-flash');
    });
}

// Drop every pulse that belongs to a row selection: the provisional Order box and the
// "needed" Variant / Wave-set flashes. Used when the selection itself is cleared (reset).
function clearSelectionPulses() {
    clearTempOrder();
    document.querySelectorAll('.node-slot.needs-flash').forEach(slot => slot.classList.remove('needs-flash'));
}

// Called whenever a row becomes selected: contemplate the newly selected
// mid-region (if its turn is unset) and drop any provisional order left on a
// different region / Astrael / Lifemother.
function updateTempOrderForSelection(key) {
    const region = key.includes('-') ? key.split('-')[0] : null;
    const isMid = region && REGION_KEYS.includes(region);

    // The "needed" pulse follows the selected row: clear it from every OTHER
    // row so switching encounters back and forth doesn't accumulate stuck
    // pulses. Only a real re-selection runs this — neutral outside-clicks (info
    // box, blank space) don't re-select, so they leave the current row's pulses
    // alone (that's the "don't clear on temp-mode exit" behavior).
    const selRow = document.querySelector('.selected-row');
    document.querySelectorAll('.node-slot.needs-flash').forEach(slot => {
        if (!selRow || !selRow.contains(slot)) slot.classList.remove('needs-flash');
    });

    if (tempOrder && (!isMid || tempOrder.region !== region)) clearTempOrder();
    if (isMid) {
        const sel = document.getElementById(`${region}-order`);
        const orderUnset = sel && sel.value === '?';
        // The Order-box preview pulse is a distraction during quick-fill mode
        // (it'd otherwise fire on every boss keystroke, since picking a variant
        // auto-selects its row) — skip it there; it resumes once quick-fill exits.
        if (orderUnset && (!tempOrder || tempOrder.region !== region) && !quickFillActive) {
            applyTempOrder(region);
        }
        if (orderUnset) flagNeededBoxes(key); // temp mode → flag its needed boxes
    }
}

// ---- Table row generation (edit layout here) ----
// The encounter table body is generated from this layout rather than
// hand-written, so each row type is defined once. 'astrael' and
// 'lifemother' are standalone intro/final rows; each of the four mid-run
// regions renders a paired Battle + Boss row that share a single Order
// cell (rowspan=2). All element ids match the keys used by encounterInfo,
// VARIANT_OPTIONS, and the populate* helpers, so those stay untouched.
const TOP_ROWS = ['astrael'];
const REGION_KEYS = ['maera', 'thaddeus', 'tivi', 'lylith'];
const BOTTOM_ROWS = ['lifemother'];

// The dropdowns are visually represented by styled boxes with the actual
// <select> sitting invisibly on top, so each one carries an aria-label to
// stay usable for screen readers. labelFor turns a key like "maera-boss"
// into a readable "Maera Boss".
const labelFor = key => key.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

function slot(id, selectClass, { full = true, variant = false, variantHandler = false, aria = '' } = {}) {
    const classes = ['node-slot'];
    if (full) classes.push('full-name-slot');
    if (variant) classes.push('variant-slot');
    const onchange = variantHandler
        ? 'updateNodeDisplay(this); handleVariantChange(this)'
        : 'updateNodeDisplay(this)';
    const ariaAttr = aria ? ` aria-label="${aria}"` : '';
    return `<div class="${classes.join(' ')}"><span class="label">?</span>`
         + `<select id="${id}" class="${selectClass}"${ariaAttr} onchange="${onchange}"></select></div>`;
}

const container = (...slots) => `<div class="node-container">${slots.join('')}</div>`;
const cell = inner => `<td>${inner}</td>`;
const variantCell = id => {
    const key = id.replace(/-variant$/, '');
    return cell(container(slot(id, 'variant-select', { variant: true, variantHandler: true, aria: `${labelFor(key)} variant` })));
};

// Boss rows get a mutator indicator box alongside the variant selector.
const bossVariantCell = (bossKey) => {
    return cell(container(
        slot(`${bossKey}-variant`, 'variant-select', { variant: true, variantHandler: true, aria: `${labelFor(bossKey)} variant` }),
        `<div class="mutator-box" id="${bossKey}-mutator-box">—</div>`
    ));
};

// Battle rows get a second slot for the wave set alongside the boss variant.
const battleVariantCell = (region, battleKey) => {
    return cell(container(
        slot(`${battleKey}-variant`, 'variant-select', { variant: true, variantHandler: true, aria: `${labelFor(battleKey)} boss` }),
        slot(`${region}-wave-set`, 'wave-set-select', { variant: true, aria: `${labelFor(region)} wave set` })
    ));
};
// Standalone row (astrael / lifemother): no Order cell, variant only,
// remaining columns disabled.
function singleRowHtml(key) {
    return `<tr class="selectable-row" onclick="selectEncounter(this, '${key}')">`
         + `<td class="disabled-cell order-cell">—</td>`
         + `<td class="encounter-label" data-key="${key}"></td>`
         + variantCell(`${key}-variant`)
         + `<td class="disabled-cell">—</td>`
         + `</tr>`;
}

// Region pair: Battle row owns the rowspan'd Order cell and one central
// node; Boss row has two central nodes and inherits the Order cell.
function regionRowsHtml(region) {
    const battleKey = `${region}-battle`;
    const bossKey = `${region}-boss`;

    const battle = `<tr class="selectable-row" onclick="selectEncounter(this, '${battleKey}')">`
        + `<td class="order-cell" rowspan="2" onclick="event.stopPropagation()">`
        + container(slot(`${region}-order`, 'order-select', { full: false, aria: `${labelFor(region)} turn order` }))
        + `</td>`
        + `<td class="encounter-label" data-key="${battleKey}"></td>`
        + battleVariantCell(region, battleKey)
        + cell(container(slot(`${region}-n1`, 'central-node-select', { aria: `${labelFor(battleKey)} central node` })))
        + `</tr>`;

    const boss = `<tr class="selectable-row" onclick="selectEncounter(this, '${bossKey}')">`
        + `<td class="encounter-label" data-key="${bossKey}"></td>`
        + bossVariantCell(bossKey)
        + cell(container(
            slot(`${region}-n2`, 'central-node-select', { aria: `${labelFor(bossKey)} central node 1` }),
            slot(`${region}-n3`, 'central-node-select', { aria: `${labelFor(bossKey)} central node 2` })
          ))
        + `</tr>`;

    return battle + boss;
}

function renderEncounterTable() {
    const rows = [
        ...TOP_ROWS.map(singleRowHtml),
        ...REGION_KEYS.map(regionRowsHtml),
        ...BOTTOM_ROWS.map(singleRowHtml)
    ];
    document.getElementById('encounter-tbody').innerHTML = rows.join('');
}

renderEncounterTable();
populateEncounterLabels();
populateCentralNodeSelects();
populateVariantSelects();
populateWaveSetSelects();
populateOrderSelects();

// Persist any dropdown change (selects fire 'change' which bubbles to the
// table); row clicks call saveState directly.
// An Order pick additionally re-syncs disabled numbers and re-sorts groups.
document.getElementById('encounter-table').addEventListener('change', (e) => {
    const t = e.target;
    if (t.classList.contains('order-select')) {
        clearTempOrder(); // a real pick supersedes any provisional order
        refreshOrderOptions();
        // reorderGroups() moves the row's DOM node, which blurs whatever was
        // focused; the node itself survives the move, so re-focus the changed
        // Order select afterward to keep focus on the control the user just set.
        reorderGroups();
        t.focus();
    }
    // An Order pick changes the order-scaled stats; a wave-set pick changes the
    // wave list — both need the info box re-rendered immediately.
    if (t.classList.contains('order-select') || t.classList.contains('wave-set-select')) {
        refreshSelectedInfo();
    }
    saveState();
});

// ---- Central-node keyboard entry ----
// Fast keyboard entry for the 12 central-node dropdowns. Click a box to focus
// it (the native popup is suppressed — on macOS an open popup swallows keys),
// then press a base's first letter to set it (all 8 base first letters are
// unique); press the same letter again to toggle base <-> the "+" upgrade.
// Backspace/Delete (or "/"/"?") clears back to "?". Tab/Shift+Tab are owned by
// the global tab ring below (central nodes are its final segment).
// The full option list stays reachable via Enter / Space / ArrowDown.
const CENTRAL_LETTER_MAP = (() => {
    const map = {};
    CENTRAL_NODE_OPTIONS.forEach(name => {
        if (name.endsWith('+')) return;            // map base names only
        const letter = name[0].toLowerCase();
        if (!(letter in map)) map[letter] = name;  // first base wins on collision
    });
    return map;
})();

function setCentralNode(sel, value) {
    sel.value = value;
    updateNodeDisplay(sel);   // programmatic value change doesn't fire 'change'
    saveState();
}

function handleCentralNodeKeydown(e) {
    const sel = e.target;
    if (!sel.classList || !sel.classList.contains('central-node-select')) return;

    // Backspace / Delete / "/" / "?": clear back to unset ("/" is the easy
    // one-key alternative to the shifted "?" the box shows when unset).
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '/' || e.key === '?') {
        e.preventDefault();
        setCentralNode(sel, '?');
        return;
    }

    // Single letter (no modifiers, so Cmd+R etc. still work): set the matching
    // base, or toggle base <-> "+". Space/Enter/Arrows fall through to native.
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const base = CENTRAL_LETTER_MAP[e.key.toLowerCase()];
        if (!base) return;
        e.preventDefault();
        setCentralNode(sel, sel.value === base ? base + '+' : base);
    }
}

// First click on a box focuses it without opening the native popup, so the
// letter/Tab flow can take over (preventing mousedown default also suppresses
// focus, so focus explicitly). A second click on the already-focused node
// falls through to the native default, opening the menu (like pressing Enter).
// The row's click still fires either way, keeping encounter selection.
function handleCentralNodeMousedown(e) {
    const sel = e.target;
    if (!sel.classList || !sel.classList.contains('central-node-select')) return;
    if (document.activeElement === sel) return;  // already focused → let it open
    e.preventDefault();
    sel.focus();
}

// ---- Quick-fill mode: boss + Lifemother variant keystrokes ----
// The 5 story-critical variant picks (the 4 region bosses + Lifemother) can
// be set by a single keystroke — see BOSS_FILL_LETTERS above for the letter
// map and rationale. The shortcut itself is always live (like the central-
// node letters), but right after a run starts (a Reset, or true first use)
// we additionally narrow the Tab ring to just these 5 boxes, so Tab/Shift+Tab
// walks through them in order (top to bottom) for quick correction, until
// all 5 hold a real value — then we drop back to the normal full tab ring.
const BOSS_FILL_RING_IDS = Object.keys(BOSS_FILL_LETTERS);

let quickFillActive = false;

function allBossVariantsFilled() {
    return BOSS_FILL_RING_IDS.every(id => document.getElementById(id)?.value);
}

// Also flips the "Variant" column header the same green as a filled variant
// box (.node-slot.selected), as a subtle reminder the keystroke shortcuts are
// live and Tab is scoped to just the 5 boss/Lifemother boxes.
function setQuickFillActive(active) {
    quickFillActive = active;
    document.getElementById('variant-col-header')?.classList.toggle('quick-fill-indicator', active);
    if (!active) {
        // Leaving quick-fill mode (however it ends) is the cue to fill in any
        // still-blank locked wave sets — see fillLockedWaveSets.
        fillLockedWaveSets();
        // The Order-box preview was suppressed while quick-fill mode was
        // active (see updateTempOrderForSelection), even though the row got
        // selected — e.g. picking a battle's wave set both selects the row
        // AND cancels quick-fill mode in the same action, but by then
        // updateTempOrderForSelection has already run once (skipped) and
        // nothing re-triggers it. Re-evaluate it now for whichever row is
        // currently selected so the preview appears without an extra click.
        const row = document.querySelector('.selected-row');
        const key = row && row.dataset.encounterKey;
        if (key) updateTempOrderForSelection(key);
        refreshSelectedInfo();
    }
}

// Thaddeus/Lylith have exactly one possible wave set, so a battle row can show
// it immediately — but not while quick-fill mode is active: a new user
// working through the 5 boss keystrokes doesn't need Thaddeus/Lylith's wave
// boxes also changing on their own in the background. Called once at startup
// and every time quick-fill mode ends (setQuickFillActive).
function fillLockedWaveSets() {
    if (quickFillActive) return;
    document.querySelectorAll('.wave-set-select').forEach(sel => {
        if (sel.value) return;
        const region = sel.id.replace(/-wave-set$/, '');
        const names = WAVE_SET_OPTIONS[region] || [];
        if (names.length === 1) {
            sel.value = names[0];
            updateNodeDisplay(sel);
        }
    });
}

function enterQuickFillMode() {
    setQuickFillActive(!allBossVariantsFilled());
    // Jump straight to the first box so keystrokes work immediately. On first
    // use the Run Tracker screen isn't visible yet (Help shows instead), so
    // focus() is a no-op here; showScreen('tracker') retries it once the
    // screen actually becomes visible.
    if (quickFillActive) document.getElementById(BOSS_FILL_RING_IDS[0])?.focus();
}

function checkQuickFillExit() {
    if (quickFillActive && allBossVariantsFilled()) setQuickFillActive(false);
}

function setBossVariant(sel, value) {
    sel.value = value;
    updateNodeDisplay(sel);   // programmatic value change doesn't fire 'change'
    handleVariantChange(sel);
    saveState();
}

function handleBossVariantKeydown(e) {
    const sel = e.target;
    if (!sel.classList || !sel.classList.contains('variant-select')) return;
    const letters = BOSS_FILL_LETTERS[sel.id];
    if (!letters) return;

    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const name = letters[e.key.toLowerCase()];
        if (!name) return;
        e.preventDefault();
        setBossVariant(sel, name);
    }
}

// ---- Global keyboard tab ring ----
// A curated, closed Tab order over the form's primary inputs, following the
// visual top-to-bottom layout (which tracks turn-order sorting). Order:
//   Astrael variant
//   → per region (visual order): Order, Battle variant, Battle wave set,
//     Boss variant, Boss curse (mutator box)
//   → Lifemother variant
//   → every central node, top-to-bottom
//   → wrap back to Astrael variant.
// The mutator "curse" boxes are made focusable so Tab can land on them (they
// show the curse popover on focus — see setupPopovers).

// Region keys in current visual (top-to-bottom) order: the Order selects live
// in the battle rows, which reorderGroups() physically reorders, so their DOM
// order is the visual order.
const visualRegionOrder = () =>
    Array.from(document.querySelectorAll('.order-select')).map(s => s.id.replace(/-order$/, ''));

function buildTabRing() {
    const byId = id => document.getElementById(id);
    const ring = [];
    const push = el => { if (el && !el.disabled) ring.push(el); };  // skip locked wave-set selects
    const regions = visualRegionOrder();
    push(byId('astrael-variant'));
    regions.forEach(r => {
        push(byId(`${r}-order`));
        push(byId(`${r}-battle-variant`));
        push(byId(`${r}-wave-set`));
        push(byId(`${r}-boss-variant`));
        push(byId(`${r}-boss-mutator-box`));
    });
    push(byId('lifemother-variant'));
    regions.forEach(r => { push(byId(`${r}-n1`)); push(byId(`${r}-n2`)); push(byId(`${r}-n3`)); });
    return ring;
}

function handleTabRing(e) {
    if (e.key !== 'Tab') return;
    // While quick-fill mode is active, Tab is scoped to just the 5 boss/
    // Lifemother variant boxes instead of the full form.
    const ring = quickFillActive
        ? BOSS_FILL_RING_IDS.map(id => document.getElementById(id)).filter(Boolean)
        : buildTabRing();
    const i = ring.indexOf(document.activeElement);
    if (i === -1) return;   // focus off the ring (e.g. a mouse-focused track) → native
    e.preventDefault();
    const n = ring.length;
    const next = e.shiftKey ? (i - 1 + n) % n : (i + 1) % n;
    ring[next].focus();
}

// Highlight a region's Battle + Boss rows (both share the rowspan'd Order
// cell). Rows are found by data-key, so it survives reorderGroups() moves.
function highlightRegionRows(region, on) {
    ['battle', 'boss'].forEach(part => {
        const lbl = document.querySelector(`.encounter-label[data-key="${region}-${part}"]`);
        const tr = lbl && lbl.closest('tr');
        if (tr) tr.classList.toggle('order-focus-row', on);
    });
}

(() => {
    const encTable = document.getElementById('encounter-table');
    encTable.addEventListener('keydown', handleCentralNodeKeydown);
    encTable.addEventListener('keydown', handleBossVariantKeydown);
    encTable.addEventListener('keydown', handleTabRing);
    encTable.addEventListener('mousedown', handleCentralNodeMousedown);
    // While an Order box is focused, highlight both of its region's rows;
    // and make the row selection (green highlight + info box) follow keyboard
    // focus into a row, so tabbing into a row selects it like a click would.
    encTable.addEventListener('focusin', e => {
        const t = e.target;
        if (t.classList && t.classList.contains('order-select')) {
            highlightRegionRows(t.id.replace(/-order$/, ''), true);
        }
        const row = t.closest && t.closest('tr.selectable-row');
        if (row && !row.classList.contains('selected-row')) {
            const key = row.querySelector('.encounter-label')?.dataset.key;
            if (key) selectEncounter(row, key);
        }
    });
    encTable.addEventListener('focusout', e => {
        if (e.target.classList && e.target.classList.contains('order-select')) {
            highlightRegionRows(e.target.id.replace(/-order$/, ''), false);
        }
    });
    // Take the mutator "curse" boxes out of the Tab flow (the ring is the
    // keyboard path); the ring itself makes them focusable when needed.
    encTable.querySelectorAll('.mutator-box')
        .forEach(el => { el.tabIndex = -1; });
})();

// Restore the saved run last, after every select has its options, then
// apply the saved turn order (disabled numbers + group sort).
let isFirstUse = false;
try { isFirstUse = localStorage.getItem(STORAGE_KEY) === null; } catch (e) { /* ignore */ }
restoreState();
updateDifficultyButton();
refreshOrderOptions();
reorderGroups();
if (isFirstUse) enterQuickFillMode(); // no saved run at all → arm the quick-fill tab ring
fillLockedWaveSets(); // returning users (quick-fill never armed): fill immediately; no-op otherwise

// Refresh mutator boxes after state is restored.
document.querySelectorAll('.variant-select').forEach(sel => refreshMutatorBox(sel));

// Clicking outside the contemplated region's two rows drops its provisional
// order (the info box, blank space, reset button, etc.). Clicks inside the pair
// — including its central-node slots — keep it; selecting another region's row
// is handled by updateTempOrderForSelection, which runs first (the row's
// onclick fires before this bubbles to document), so by here tempOrder already
// points at whichever region was just clicked.
document.addEventListener('click', (e) => {
    if (!tempOrder) return;
    const region = tempOrder.region;
    const inPair = ['battle', 'boss'].some(part => {
        const lbl = document.querySelector(`.encounter-label[data-key="${region}-${part}"]`);
        const tr = lbl && lbl.closest('tr');
        return tr && tr.contains(e.target);
    });
    if (!inPair) clearTempOrder();
});

// ----- Floating popover (hover) -----
// One shared element serves two uses: enemy/boss ability notes in the info-box
// wave lists (green) and boss defeat-mutator "curses" on the encounter rows
// (red, via .note-popover--curse). Both show instantly on hover (no native-
// title delay) and hide on mouse-out; an info-box rebuild also clears it.
(function setupPopovers() {
    const infoBox = document.getElementById('encounter-info');
    const table = document.getElementById('encounter-table');
    const pop = document.createElement('div');
    pop.className = 'note-popover';
    pop.style.display = 'none';
    document.body.appendChild(pop);

    // Track where the current popover came from: 'info' (an info-box wave-list
    // note) vs 'table' (a row's boss-select / curse box). The info-box rebuild
    // observer below hides only 'info' popovers, so a boss-select popover shown
    // on focus survives the selection rebuild that a forward Tab triggers.
    let popSource = null;
    function showAt(el, html, curse, source) {
        popSource = source || 'table';
        pop.className = 'note-popover' + (curse ? ' note-popover--curse' : '');
        pop.innerHTML = html;
        pop.style.display = 'block';
        // Position under the target, clamped to the viewport horizontally.
        const r = el.getBoundingClientRect();
        const maxLeft = window.scrollX + document.documentElement.clientWidth - pop.offsetWidth - 8;
        const left = Math.min(window.scrollX + r.left, Math.max(window.scrollX + 8, maxLeft));
        pop.style.top = (window.scrollY + r.bottom + 6) + 'px';
        pop.style.left = left + 'px';
    }
    function hide() { popSource = null; pop.style.display = 'none'; }

    // Enemy/boss ability notes (green). Note text may contain <br> → innerHTML.
    if (infoBox) {
        infoBox.addEventListener('mouseover', e => {
            const span = e.target.closest('.enemy-stat[data-note]');
            if (!span) return;
            const note = span.dataset.note;
            if (note) showAt(span, `<strong>${escapeAttr(span.dataset.fullName || '')}</strong><br>${note}`, false, 'info');
        });
        infoBox.addEventListener('mouseout', e => {
            const span = e.target.closest('.enemy-stat[data-note]');
            if (span && !span.contains(e.relatedTarget)) hide();
        });
        // Rebuild of the info box stales an info-box hover popover → hide it, but
        // leave a 'table' popover (e.g. a boss-select shown on focus) alone.
        new MutationObserver(() => { if (popSource === 'info') hide(); }).observe(infoBox, { childList: true });
    }

    // Boss-selection dropdown (green note popover, with ATK/HP appended in
    // parens here — the stats aren't shown on the select otherwise). Astrael's
    // variant is a featured-enemy label, so name/note key on Astrael itself.
    function showBossSelect(sel) {
        const variant = sel.value;
        const BS = tablesFor(selectedDifficulty()).BOSS_STATS;
        if (!variant || !(variant in BS)) return;
        const key = sel.id.replace(/-variant$/, '');
        const region = key.includes('-') ? key.split('-')[0] : key;
        const name = key === 'astrael' ? 'Astrael the First Reborn' : variant;
        const order = encounterOrder(key);
        // Order-dependent boss (an [O1..O4] array) with no Order picked yet: the
        // stats/note can't resolve, so prompt for an Order rather than show "(?)".
        if (Array.isArray(BS[variant]) && order === null) {
            showAt(sel, `<strong>${escapeAttr(name)}</strong><br>Select an Order to see stats`, false);
            return;
        }
        const statStr = pickByOrder(BS[variant], region);
        const m = statStr && statStr.match(/(\d+)\D+(\d+)/);
        const parens = m ? ` (${m[1]}/${m[2]})` : ' (?)';
        const note = noteForOrder(name, order, selectedDifficulty()) || '';
        showAt(sel, `<strong>${escapeAttr(name)}</strong>${parens}${note ? '<br>' + note : ''}`, false);
    }

    // Encounter-table: boss defeat-mutator "curse" boxes (red) and boss-variant
    // selects (green note + appended ATK/HP). Shown on hover AND on focus, so
    // the same info surfaces when Tab-ringing through with the keyboard.
    function showForTarget(target) {
        const box = target.closest('.mutator-box[data-curse-key]');
        if (box) {
            const m = typeof MUTATORS !== 'undefined' && MUTATORS[box.dataset.curseKey];
            if (m) showAt(box, `<strong>${escapeAttr(m.name)}</strong><br>${escapeAttr(m.effect)}`, true);
            return;
        }
        const sel = target.closest('.variant-select');
        if (sel) showBossSelect(sel);
    }
    if (table) {
        table.addEventListener('mouseover', e => showForTarget(e.target));
        table.addEventListener('mouseout', e => {
            const t = e.target.closest('.mutator-box[data-curse-key], .variant-select');
            if (t && !t.contains(e.relatedTarget)) hide();
        });
        table.addEventListener('focusin', e => showForTarget(e.target));
        table.addEventListener('focusout', hide);
    }

    // Touch / no-hover devices (iPad): variant slots "arm on first tap" instead
    // of opening the native picker immediately. CSS keeps a variant <select>
    // inert until its slot has .armed, so the first tap lands on the box — the
    // row's onclick selects it and here we show the stat/note popover (the
    // hover equivalent; a no-op for empty variants → "no change") and mark the
    // slot armed. A second tap now lands on the live <select> and opens the
    // native picker (we don't — can't reliably — open it from script on iOS).
    // Only one slot is armed at a time; tapping another variant re-arms, and a
    // tap anywhere else disarms and returns to reveal-first. Desktop keeps its
    // one-click-opens-picker behavior (this branch is hover:none only).
    if (table && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
        let armed = null;
        // The slot for an event target, but only if it owns an armable <select>:
        // a variant, or an editable wave-set (locked single-wave-set regions are
        // disabled — leave those alone). Both are also .variant-slot, so we key
        // on the select's class, not the slot's.
        const armableSlotOf = el => {
            const slot = el.closest && el.closest('.node-slot');
            if (!slot) return null;
            const sel = slot.querySelector('select.variant-select, select.wave-set-select');
            return sel && !sel.disabled ? slot : null;
        };
        const disarm = () => {
            if (!armed) return;
            armed.classList.remove('armed');
            armed = null;
            hide();
        };
        // Capture so we arm before the row/select handlers, and so re-arming a
        // different slot runs before this same click bubbles to the document.
        table.addEventListener('click', e => {
            const slot = armableSlotOf(e.target);
            if (!slot) { disarm(); return; }
            if (slot === armed) return;   // second tap → live <select> opens picker
            disarm();
            armed = slot;
            slot.classList.add('armed');
            // Variant slots preview their stat/note popover; wave-set slots have
            // no popover, so arming just selects the row + shows the outline.
            const sel = slot.querySelector('select.variant-select');
            if (sel) showBossSelect(sel);
        }, true);
        // A tap outside any armable slot returns to reveal-first.
        document.addEventListener('click', e => {
            if (!armableSlotOf(e.target)) disarm();
        });
    }
})();

// ---- Champion win/loss record (Win-Loss screen) ----
// A per-champion Win/Loss tally, fully independent of the run grid: its own
// localStorage key and Reset button (resetGrid never touches it, and vice
// versa). Rendered as a fixed 6x4 grid of card-art tiles (#champion-grid) in
// the game's log-book order (CHAMPION_LOG_ORDER, gamefacts.js). One champion is
// always selected; the bottom bar edits it. A separate "streak" marks the
// champions in the current run of play (green border), independent of W/L.
let CHAMPION_STORAGE_KEY = 'mt2-champion-records-v1';
const CHAMPION_DEFAULT_SELECTED = 'Fel';

const CHAMPION_ALIAS = Object.fromEntries(
    CHAMPION_CLANS.flatMap(c => c.champions.map(ch => [ch.name, ch.alias])));
const CHAMPION_BY_NAME = Object.fromEntries(CHAMPION_LOG_ORDER.map(c => [c.name, c]));

// In-memory state: records { name: {win, loss} }, the selected champion's name,
// and the set of champions in the current streak. Saved on every change as
// { records, selected, streak }. (Older saves also carried a row order and a
// per-champion lap arrow; the lap's wins/losses are already part of the
// win/loss totals.) The tile order is the player's own: dragging a tile moves
// it, and the order is saved with the rest ({ records, selected, streak, order }).
let championRecords = {};
let championOrder = CHAMPION_LOG_ORDER.map(c => c.name);
let selectedChamp = CHAMPION_DEFAULT_SELECTED;
let streakChamps = new Set();

function loadChampionState() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(CHAMPION_STORAGE_KEY)); } catch (e) { /* ignore */ }
    championRecords = {};
    CHAMPION_LOG_ORDER.forEach(c => { championRecords[c.name] = { win: 0, loss: 0 }; });
    if (saved && saved.records) {
        Object.entries(saved.records).forEach(([name, rec]) => {
            if (!championRecords[name]) return; // dropped from the game since saved
            championRecords[name].win = Math.max(0, parseInt(rec.win, 10) || 0);
            championRecords[name].loss = Math.max(0, parseInt(rec.loss, 10) || 0);
        });
    }
    selectedChamp = (saved && CHAMPION_BY_NAME[saved.selected]) ? saved.selected : CHAMPION_DEFAULT_SELECTED;
    streakChamps = new Set(saved && Array.isArray(saved.streak) ? saved.streak.filter(n => CHAMPION_BY_NAME[n]) : []);
    // saved order first (ignoring unknown or repeated names), then any champion it lacks in log-book order
    const seen = new Set();
    championOrder = ((saved && Array.isArray(saved.order)) ? saved.order : []).filter(n => CHAMPION_BY_NAME[n] && !seen.has(n) && seen.add(n));
    CHAMPION_LOG_ORDER.forEach(c => { if (!seen.has(c.name)) championOrder.push(c.name); });
}

function saveChampionState() {
    try {
        localStorage.setItem(CHAMPION_STORAGE_KEY, JSON.stringify(
            { records: championRecords, selected: selectedChamp, streak: [...streakChamps], order: championOrder }));
    } catch (e) { /* storage unavailable — ignore */ }
}

// Sync every tile (score, streak border, selection) and the bottom bar to state.
function updateChampUI() {
    document.querySelectorAll('#champion-grid .champion-tile').forEach(t => {
        const name = t.dataset.champ, r = championRecords[name];
        t.classList.toggle('champ-selected', name === selectedChamp);
        t.classList.toggle('in-streak', streakChamps.has(name));
        t.querySelector('.rec-w').textContent = r.win;
        t.querySelector('.rec-l').textContent = r.loss;
    });
    const r = championRecords[selectedChamp];
    document.getElementById('streak-n').textContent = streakChamps.size;
    document.getElementById('champ-editor-name').textContent = selectedChamp;
    document.getElementById('champ-editor-score').innerHTML =
        `<span class="rec-w">${r.win}</span>-<span class="rec-l">${r.loss}</span>`;
    const tog = document.getElementById('champ-streak-toggle');
    const inStreak = streakChamps.has(selectedChamp);
    tog.classList.toggle('in-streak', inStreak);
    tog.textContent = inStreak ? 'In streak ✓' : 'Add to streak';
}

function setSelectedChamp(name) {
    selectedChamp = name;
    updateChampUI();
    saveChampionState();
}

function toggleStreak() {
    if (!streakChamps.delete(selectedChamp)) streakChamps.add(selectedChamp);
    updateChampUI();
    saveChampionState();
}

async function resetStreak() {
    if (!await confirmModal(
        'Reset the streak? This clears the green borders. Win/loss counts are kept.',
        { confirmText: 'Reset streak', cancelText: 'Cancel' }
    )) return;
    streakChamps.clear();
    updateChampUI();
    saveChampionState();
}

// Put the tiles in championOrder's order.
function applyChampionOrder() {
    const grid = document.getElementById('champion-grid');
    const byName = Object.fromEntries([...grid.children].map(t => [t.dataset.champ, t]));
    championOrder.forEach(n => grid.appendChild(byName[n]));
}

async function resetChampionOrder() {
    if (!await confirmModal(
        'Put the champions back in the game\'s log-book order? Records and the streak are kept.',
        { confirmText: 'Reset order', cancelText: 'Cancel' }
    )) return;
    championOrder = CHAMPION_LOG_ORDER.map(c => c.name);
    applyChampionOrder();
    saveChampionState();
}

async function resetChampions() {
    if (!await confirmModal(
        'Reset the champion record? This clears every win/loss count. The streak is kept.',
        { confirmText: 'Reset', cancelText: 'Cancel' }
    )) return;
    CHAMPION_LOG_ORDER.forEach(c => { championRecords[c.name].win = 0; championRecords[c.name].loss = 0; });
    updateChampUI();
    saveChampionState();
}

(function initChampions() {
    const grid = document.getElementById('champion-grid');
    if (!grid) return;
    loadChampionState();
    championOrder.forEach(n => {
        const c = CHAMPION_BY_NAME[n];
        const tile = document.createElement('div');
        tile.className = 'champion-tile';
        tile.dataset.champ = c.name;
        tile.innerHTML = `<img src="${c.art}" alt="${c.name}">` +
            `<span class="champ-record"><span class="rec-w"></span><i>–</i><span class="rec-l"></span></span>`;
        grid.appendChild(tile);
    });
    grid.addEventListener('click', e => {
        const tile = e.target.closest('.champion-tile');
        if (tile) setSelectedChamp(tile.dataset.champ);
    });
    // Drag a tile to change the order: once the pointer has moved a few pixels the tile
    // follows it, taking the place of each tile it passes over; the order is saved on release.
    // A plain click (no movement) still just selects.
    let drag = null;
    grid.addEventListener('pointerdown', e => {
        const tile = e.target.closest('.champion-tile');
        if (!tile || (e.button || 0) !== 0) return;
        drag = { tile, x: e.clientX, y: e.clientY, active: false };
    });
    document.addEventListener('pointermove', e => {
        if (!drag) return;
        if (!drag.active) {
            if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
            drag.active = true;
            drag.tile.classList.add('champ-dragging');
            grid.classList.add('champ-reordering');
        }
        const under = document.elementFromPoint ? document.elementFromPoint(e.clientX, e.clientY) : e.target;
        const over = under && under.closest ? under.closest('.champion-tile') : null;
        if (!over || over === drag.tile || !grid.contains(over)) return;
        const from = championOrder.indexOf(drag.tile.dataset.champ), to = championOrder.indexOf(over.dataset.champ);
        championOrder.splice(from, 1);
        championOrder.splice(to, 0, drag.tile.dataset.champ);
        applyChampionOrder();
    });
    const endDrag = () => {
        if (!drag) return;
        const was = drag;
        drag = null;
        if (!was.active) return;
        was.tile.classList.remove('champ-dragging');
        grid.classList.remove('champ-reordering');
        saveChampionState();
        // the release also fires a click on the tile: swallow that one
        const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); };
        grid.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => grid.removeEventListener('click', swallow, true), 0);
    };
    document.addEventListener('pointerup', endDrag);
    document.addEventListener('pointercancel', endDrag);
    // W+/W−/L+/L− act on the selected champion (counts clamp at 0).
    document.getElementById('champ-editor').querySelectorAll('.btn-group button').forEach(btn => {
        btn.addEventListener('click', () => {
            const rec = championRecords[selectedChamp];
            rec[btn.dataset.stat] = Math.max(0, rec[btn.dataset.stat] + parseInt(btn.dataset.delta, 10));
            updateChampUI();
            saveChampionState();
        });
    });
    updateChampUI();
})();

// ---- Export / Import app state ----
// A plain-text (JSON) backup of the Win-Loss record. Rather than listing
// individual fields, it snapshots every localStorage entry under the app's
// `mt2-` prefix EXCEPT the excluded keys, so any future feature that persists
// under a new `mt2-…` key is carried automatically, with no change here. Each
// store already versions its own schema inside its key name (…-records-v1); the
// envelope adds a separate `formatVersion` for the wrapper.
//
// The run tracker (`mt2-soul-savior-state-v1`) is deliberately EXCLUDED from
// both export and import: it's single-run, throwaway state that isn't worth
// transferring, and excluding it on import means restoring a backup can never
// clobber an in-progress run. Exclusion is applied in both directions so an
// older full export (which still contains the run key) also leaves it alone.
const APP_STATE_PREFIX = 'mt2-';
const EXPORT_APP_ID = 'mt2-soul-savior-tracker';
const EXPORT_FORMAT_VERSION = 1;
const EXPORT_EXCLUDE_KEYS = new Set(['mt2-soul-savior-state-v1']); // run tracker — not transferred

// True for the app-owned, transferable localStorage keys (mt2- prefix, minus
// the excluded run-tracker key). Used by both export and import.
function isTransferableKey(key) {
    return !!key && key.startsWith(APP_STATE_PREFIX) && !EXPORT_EXCLUDE_KEYS.has(key);
}

// Gather { key: parsedValue } for every transferable localStorage entry. Values
// are stored parsed (not as escaped strings) so the export stays human-readable.
function collectAppState() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!isTransferableKey(key)) continue;
        const raw = localStorage.getItem(key);
        try { data[key] = JSON.parse(raw); } catch (e) { data[key] = raw; }
    }
    return data;
}

function buildExportEnvelope() {
    return {
        app: EXPORT_APP_ID,
        type: 'app-state-export',
        formatVersion: EXPORT_FORMAT_VERSION,
        exportedAt: new Date().toISOString(),
        data: collectAppState()
    };
}

// Validate an export envelope and write its stores to localStorage. Per-key
// REPLACE: only keys present in the file are overwritten; every other store the
// browser holds is left untouched (so importing an old export that predates a
// screen won't wipe that screen). Foreign (non-mt2-) and excluded keys — e.g. a
// run tracker section in an older export — are ignored. Returns the written
// keys, or throws with a user-facing message. Does not reload.
function applyImport(text) {
    let env;
    try { env = JSON.parse(text); } catch (e) { throw new Error('That isn’t valid JSON.'); }
    if (!env || env.app !== EXPORT_APP_ID || typeof env.data !== 'object' || env.data === null) {
        throw new Error('This doesn’t look like a Soul Savior Tracker export.');
    }
    const written = [];
    Object.entries(env.data).forEach(([key, value]) => {
        if (!isTransferableKey(key)) return; // ignore foreign/excluded keys
        try { localStorage.setItem(key, JSON.stringify(value)); written.push(key); }
        catch (e) { /* storage unavailable/full — skip this key */ }
    });
    if (!written.length) throw new Error('The file contained no tracker data to import.');
    return written;
}

// Bare-bones modal builder shared by the export/import dialogs: wraps the given
// inner HTML in the standard overlay, wires Escape + backdrop to close, and
// hands back the elements. Buttons are wired by the caller.
function dataModal(innerHTML) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal modal-data" role="dialog" aria-modal="true">${innerHTML}</div>`;
    function close() { document.removeEventListener('keydown', onKey); overlay.remove(); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    return { overlay, close };
}

function exportState() {
    const json = JSON.stringify(buildExportEnvelope(), null, 2);
    const { overlay, close } = dataModal(`
        <p class="modal-message">Your Win-Loss record as JSON — copy it or download it as a file, then Import it in another browser.</p>
        <textarea readonly spellcheck="false"></textarea>
        <div class="modal-buttons">
            <span class="modal-error"></span>
            <button type="button" class="modal-cancel">Close</button>
            <button type="button" class="modal-neutral modal-copy">Copy</button>
            <button type="button" class="modal-neutral modal-download">Download .json</button>
        </div>`);
    const ta = overlay.querySelector('textarea');
    const err = overlay.querySelector('.modal-error');
    ta.value = json;
    overlay.querySelector('.modal-cancel').addEventListener('click', close);
    overlay.querySelector('.modal-copy').addEventListener('click', async () => {
        try {
            ta.focus(); ta.select();
            if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(json);
            else document.execCommand('copy');
            err.style.color = '#04d361'; err.textContent = 'Copied.';
        } catch (e) { err.style.color = '#ef4444'; err.textContent = 'Copy failed — select the text and copy it manually.'; }
    });
    overlay.querySelector('.modal-download').addEventListener('click', () => {
        try {
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `soul-savior-tracker-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (e) { err.style.color = '#ef4444'; err.textContent = 'Download failed — use Copy instead.'; }
    });
    ta.focus(); ta.select();
}

function importState() {
    const { overlay, close } = dataModal(`
        <p class="modal-message">Paste exported JSON below, or choose a file. Importing replaces your Win-Loss record, then reloads the page.</p>
        <textarea spellcheck="false" placeholder="Paste exported JSON here…"></textarea>
        <label class="modal-file">Or load a file:
            <input type="file" accept="application/json,.json,text/plain">
        </label>
        <div class="modal-buttons">
            <span class="modal-error"></span>
            <button type="button" class="modal-cancel">Cancel</button>
            <button type="button" class="modal-confirm">Import</button>
        </div>`);
    const ta = overlay.querySelector('textarea');
    const err = overlay.querySelector('.modal-error');
    overlay.querySelector('.modal-cancel').addEventListener('click', close);
    overlay.querySelector('input[type=file]').addEventListener('change', function () {
        const f = this.files && this.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => { ta.value = reader.result; err.textContent = ''; };
        reader.onerror = () => { err.style.color = '#ef4444'; err.textContent = 'Could not read that file.'; };
        reader.readAsText(f);
    });
    overlay.querySelector('.modal-confirm').addEventListener('click', () => {
        try { applyImport(ta.value.trim()); }
        catch (e) { err.style.color = '#ef4444'; err.textContent = e.message; return; }
        location.reload(); // re-read every store (incl. any not known to this build)
    });
    ta.focus();
}

// ---- Screens ----
// Four screens, one visible at a time: 'tracker' (Run Tracker), 'champions'
// (Win-Loss), 'help' (Help), 'souls' (Souls). The buttons at the bottom of each
// screen switch between them. Help and Souls are read-only pages opened on top
// of whichever main screen you were on; their Close buttons return there.
const SCREEN_NAMES = ['tracker', 'champions', 'help', 'souls'];
let lastMainScreen = 'tracker'; // where "Close Help" / "Close Souls" returns to
function showScreen(name) {
    if (name !== 'help' && name !== 'souls') lastMainScreen = name; // remember the pre-Help/Souls screen
    SCREEN_NAMES.forEach(n => {
        document.getElementById('screen-' + n).classList.toggle('active', n === name);
    });
    if (name === 'souls') window.scrollTo(0, 0); // always open the long list at its top
    // Quick-fill mode may have been armed while the tracker was hidden (e.g.
    // first use lands on Help first) — focus couldn't land then, so retry now
    // that the screen is actually visible.
    if (name === 'tracker' && quickFillActive) {
        document.getElementById(BOSS_FILL_RING_IDS[0])?.focus();
    }
}

// "Close Help" / "Close Souls" return to whichever main screen was showing
// before the page opened.
function closeHelp() { showScreen(lastMainScreen); }
function closeSouls() { showScreen(lastMainScreen); }

// ---- Souls list ----
// Builds the Souls screen's list once from SOULS (gamefacts.js): icon, name and
// in-game text per soul, in the order the game's Soul screen shows them.
(function renderSouls() {
    const list = document.getElementById('souls-list');
    if (!list || typeof SOULS === 'undefined') return;
    SOULS.forEach(soul => {
        const li = document.createElement('li');
        li.className = 'soul';

        const iconBox = document.createElement('div');
        iconBox.className = 'soul-icon';
        const img = document.createElement('img');
        img.src = soul.icon;
        img.alt = soul.name + ' icon';
        img.loading = 'lazy';
        iconBox.appendChild(img);

        const textBox = document.createElement('div');
        textBox.className = 'soul-text';
        const name = document.createElement('h3');
        name.className = 'soul-name';
        name.textContent = soul.name;
        const desc = document.createElement('p');
        desc.className = 'soul-desc';
        desc.dataset.textIcons = soul.text;
        desc.innerHTML = withTextIcons(escapeAttr(soul.text));
        textBox.append(name, desc);

        li.append(iconBox, textBox);
        list.appendChild(li);
    });
})();

// First-time visitors (nothing saved in localStorage) land on Help; returning
// visitors keep the default Run Tracker. State is only written once the user
// interacts, so Help shows exactly once — before any interaction.
(function pickInitialScreen() {
    if (!document.getElementById('screen-help')) return;
    let hasSaved = false;
    try {
        hasSaved = localStorage.getItem(STORAGE_KEY) !== null
                || localStorage.getItem(CHAMPION_STORAGE_KEY) !== null;
    } catch (e) { /* storage unavailable — treat as first visit */ }
    if (!hasSaved) showScreen('help');
})();

// Wiki button: the Soul Savior page on the Monster Train 2 wiki, in a new tab.
const WIKI_URL = 'https://monstertrain2.miraheze.org/wiki/Soul_Savior';
function openWiki() {
    window.open(WIKI_URL, '_blank', 'noopener,noreferrer');
}

// ----- Hover tips (data-tip) -----
// Any element can opt in with data-tip="text" and/or data-tip-title="Title" (and
// data-tip-kind="curse" for the red variant; data-tip-ifcut when the tip merely repeats
// the element's own text and is only worth showing if that text is truncated). The tip shows instantly in the same
// floating style as the grid's notes and replaces the browser's native title
// tooltip, which looks different and lags. Delegated, so elements added later
// (rows built later, rebuilt boxes) need no wiring. Never use a title attribute.
(function setupTips() {
    const pop = document.createElement('div');
    pop.className = 'note-popover';
    pop.style.display = 'none';
    document.body.appendChild(pop);
    let cur = null;
    const tipOf = t => {
        const el = t && t.closest ? t.closest('[data-tip],[data-tip-title]') : null;
        if (!el || !(el.getAttribute('data-tip') || el.getAttribute('data-tip-title'))) return null;
        // data-tip-ifcut: the tip only repeats the element's own text, so show it only when
        // that text is cut off with an ellipsis (a box too narrow for a long name).
        if (el.hasAttribute('data-tip-ifcut') && el.scrollWidth <= el.clientWidth) return null;
        return el;
    };
    function hide() { cur = null; pop.style.display = 'none'; }
    // Some elements have a richer popover of their own (boss variants, curse boxes, enemy
    // notes), shown by an ancestor handler before this one runs. Defer to it rather than
    // stack a second box on top.
    const otherShown = () => [...document.querySelectorAll('.note-popover')].some(p => p !== pop && p.style.display === 'block');
    function show(el) {
        cur = el;
        const title = el.getAttribute('data-tip-title');
        const text = el.getAttribute('data-tip');
        pop.className = 'note-popover' + (el.getAttribute('data-tip-kind') === 'curse' ? ' note-popover--curse' : '');
        pop.innerHTML = withTextIcons((title ? `<strong>${escapeAttr(title)}</strong>` + (text ? '<br>' : '') : '') + escapeAttr(text || ''));
        pop.style.display = 'block';
        const r = el.getBoundingClientRect();
        const maxLeft = window.scrollX + document.documentElement.clientWidth - pop.offsetWidth - 8;
        // below the element, or above it when the window's bottom edge would cut it off
        const fitsBelow = r.bottom + 6 + pop.offsetHeight <= document.documentElement.clientHeight;
        const top = fitsBelow || r.top - 6 - pop.offsetHeight < 0 ? r.bottom + 6 : r.top - 6 - pop.offsetHeight;
        pop.style.top = (window.scrollY + top) + 'px';
        pop.style.left = Math.min(window.scrollX + r.left, Math.max(window.scrollX + 8, maxLeft)) + 'px';
    }
    document.addEventListener('mouseover', e => {
        if (cur && !cur.isConnected) hide();   // its element was rebuilt under the mouse
        const el = tipOf(e.target);
        if (el && !otherShown()) { if (el !== cur) show(el); } else if (cur) hide();
    });
    document.addEventListener('mouseout', e => { if (cur && !cur.contains(e.relatedTarget)) hide(); });
    // keyboard: a button reached with Tab shows its tip too
    document.addEventListener('focusin', e => { const el = tipOf(e.target); if (el && el.matches('button') && !otherShown()) show(el); });
    document.addEventListener('focusout', () => { if (cur) hide(); });
    for (const n of ['click', 'keydown', 'scroll']) document.addEventListener(n, () => { if (cur) hide(); }, true);
})();
