// ═══════════════════════════════════════════════════════════
// systems.js — Fuel, Supply, Heat, Momentum/Combo,
//              Screen effects, Building synergies, Artifacts
// ═══════════════════════════════════════════════════════════

// ── FUEL ───────────────────────────────────────────────────
function consumeFuel(baseAmt) {
  const amt = baseAmt * (G.fuelConsumeMult || 1);
  G.fuel = Math.max(0, G.fuel - amt);
  return G.fuel >= 0;
}

function updateFuelDisplay() {
  document.getElementById('fuel-val').textContent = Math.floor(G.fuel);
  document.getElementById('fuel-cap').textContent = G.fuelCap;
  document.getElementById('fuel-bar').style.width = (G.fuel / G.fuelCap * 100) + '%';
}

// ── SUPPLY ─────────────────────────────────────────────────
function getSupplyMult() {
  const pct = G.supply / G.supplyCap;
  if (pct > 0.7) return 1.0;
  if (pct > 0.4) return 0.85;
  if (pct > 0.2) return 0.65;
  if (pct > 0.05) return 0.4;
  return 0.15; // starving — severe penalty
}

function updateSupplyDisplay() {
  const pct = G.supply / G.supplyCap;
  document.getElementById('supply-val').textContent = Math.floor(G.supply);
  document.getElementById('supply-cap').textContent = G.supplyCap;
  document.getElementById('supply-bar').style.width = (pct * 100) + '%';
  document.getElementById('supply-bar').style.background =
    pct > 0.4 ? 'var(--supply)' : pct > 0.2 ? 'var(--accent)' : 'var(--red)';
}

// ── HEAT ───────────────────────────────────────────────────
function addHeat(amt) {
  const issp = G.crew.filter(c => c.race === 'issp').length;
  const resist = (G.tech.find(t => t.id === 'cloak')?.done ? 0.3 : 0) + (issp * 0.05);
  G.heat = Math.min(100, G.heat + amt * (1 - resist));
  updateHeatDisplay();
}

function getHeatRank() { return Math.min(4, Math.floor(G.heat / 20)); }

function getHeatEventMult() { return 1 + (G.heat / 100) * 1.8; }

function getHeatYieldMult() { return 1 + (G.heat / 100) * 0.6; }

// Heat penalties: passive WPS reduction at high heat
function getHeatWpsPenalty() {
  if (G.heat < 60) return 1.0;
  if (G.heat < 80) return 0.9;  // -10% passive
  if (G.heat < 95) return 0.75; // -25% passive
  return 0.55; // CRITICAL: -45% passive + events incoming
}

function doLayLow() {
  if (G.supply < 5) { addLog('No supplies to lie low with.', 'bad'); return; }
  G.supply = Math.max(0, G.supply - 8);
  const reduction = 8 + G.crew.length * 1.5;
  G.heat = Math.max(0, G.heat - reduction);
  addLog('Laying low. Heat -' + Math.floor(reduction) + '.', 'warn');
  updateHeatDisplay(); updateSupplyDisplay(); renderStatsList();
}

function updateHeatDisplay() {
  document.getElementById('heat-val').textContent = Math.floor(G.heat);
  document.getElementById('heat-bar').style.width = G.heat + '%';
  const rank = HEAT_RANKS[getHeatRank()];
  document.getElementById('heat-rank').textContent = rank;
  // Vignette
  const vig = document.getElementById('heat-vignette');
  if (G.heat >= 80) {
    vig.style.display = 'block';
    vig.style.opacity = Math.min(1, (G.heat - 80) / 20 * 0.7);
  } else {
    vig.style.display = 'none';
  }
  // Top bar
  const warn = document.getElementById('heat-warning');
  if (G.heat >= 80) warn.classList.add('show'); else warn.classList.remove('show');
}

// ── MOMENTUM / COMBO ───────────────────────────────────────
let momentum = 0, combo = 0, comboTimer = 0, lastAction = 0;
let COMBO_WINDOW_EXTRA = 0;
const BASE_COMBO_WIN = 3.2;

function getComboWindow() { return BASE_COMBO_WIN + COMBO_WINDOW_EXTRA; }

function addMomentum(baseAmt) {
  const now = G.tick;
  if (now - lastAction < getComboWindow()) {
    combo++;
    comboTimer = getComboWindow();
    if (combo >= 3) {
      // Bonus grows with combo depth: combo 3=15%, 4=22%, 5=30%, etc.
      const bonusPct = 0.12 + (combo - 3) * 0.08;
      const bonus = Math.floor(baseAmt * combo * bonusPct);
      if (bonus > 0) {
        earn(bonus, 'COMBO ×' + combo + ' bonus:');
        showComboFlash('×' + combo + ' COMBO');
      }
    }
  } else {
    combo = 1;
  }
  lastAction = now;
  momentum = Math.min(100, momentum + 8 + combo * 2);
}

function showComboFlash(txt) {
  const el = document.getElementById('combo-flash');
  el.textContent = txt;
  el.className = 'show';
  setTimeout(() => el.className = '', 900);
}

const M_LABELS = ['—', 'DRIFTING', 'RUNNING', 'HUNTING', 'BLAZING', 'CRITICAL'];

function tickMomentum(dt) {
  momentum = Math.max(0, momentum - dt * 3.5);
  if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) combo = 0; }
  const idx = Math.min(5, Math.floor(momentum / 20));
  const el = document.getElementById('hdr-momentum');
  el.textContent = M_LABELS[idx];
  el.style.color = idx >= 4 ? 'var(--red)' : idx >= 3 ? 'var(--orange)' : idx >= 2 ? 'var(--accent)' : 'var(--text2)';
  document.getElementById('header-momentum-bar').style.width = momentum + '%';
  document.getElementById('combo-disp').textContent = combo >= 2 ? 'COMBO ×' + combo : '';
}

// ── SCREEN EFFECTS ─────────────────────────────────────────
function screenShake() {
  document.body.classList.remove('shake');
  void document.body.offsetWidth;
  document.body.classList.add('shake');
  setTimeout(() => document.body.classList.remove('shake'), 200);
}
function screenFlash() {
  const el = document.getElementById('screen-flash');
  el.classList.remove('flashing');
  void el.offsetWidth;
  el.classList.add('flashing');
}
function huntEffect() { screenShake(); screenFlash(); }

// ── FLOATING TEXT ──────────────────────────────────────────
function floatText(x, y, text, color) {
  const el = document.createElement('div');
  el.className = 'float-text';
  el.textContent = text;
  el.style.cssText = `left:${x}px;top:${y}px;color:${color};`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function floatAtButton(btnId, text, color) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  const r = btn.getBoundingClientRect();
  floatText(r.left + r.width / 2, r.top, text, color);
}

// ── BUILDING SYNERGIES ─────────────────────────────────────
function checkSynergies() {
  const owned = (id) => BUILDING_DEFS.find(b => b.id === id)?.owned || 0;
  let synergyMsgs = [];

  // Synergy 1: 3× Fuel Depot + 3× Crew Quarters → fuel consumption -20%
  if (owned('fuel_depot') >= 3 && owned('hangar') >= 3) {
    if (!G.synergy_fuel_crew) {
      G.synergy_fuel_crew = true;
      G.fuelConsumeMult = (G.fuelConsumeMult || 1) * 0.8;
      synergyMsgs.push('SYNERGY: Fuel Depot × Crew Quarters — fuel cost -20%');
    }
  }
  // Synergy 2: 4× Supply Cache + Armory → crew take 0 supply damage in events
  if (owned('supply_bay') >= 4 && owned('armory') >= 1) {
    if (!G.synergy_supply_armory) {
      G.synergy_supply_armory = true;
      G.supplyCombatLoss = 0;
      synergyMsgs.push('SYNERGY: Supply Cache × Armory — crew supply protected');
    }
  }
  // Synergy 3: 3× Black Market + 4× Trading Post → trade+salvage ×1.5
  if (owned('black_mkt') >= 3 && owned('trading_post') >= 4) {
    if (!G.synergy_trade_salvage) {
      G.synergy_trade_salvage = true;
      G.tradeMult *= 1.5;
      G.salvageMult *= 1.5;
      synergyMsgs.push('SYNERGY: Black Market × Trading Post — trade+salvage ×1.5');
    }
  }
  // Synergy 4: 5× Signal Tower + 3× Armory → auto-hunt sometimes crits (×3)
  if (owned('signal') >= 5 && owned('armory') >= 3) {
    if (!G.synergy_hunt_crit) {
      G.synergy_hunt_crit = true;
      synergyMsgs.push('SYNERGY: Signal Tower × Armory — auto-hunt crits enabled');
    }
  }
  // Synergy 5: 3× Medical Bay + 3× Crew Quarters → crew never fully die
  if (owned('med_bay') >= 3 && owned('hangar') >= 3) {
    if (!G.synergy_medic_crew) {
      G.synergy_medic_crew = true;
      G.crewDeathFloor = 1;
      synergyMsgs.push('SYNERGY: Medical Bay × Crew Quarters — crew survive at 1 HP');
    }
  }
  // Synergy 6: 3× Heat Dissipator → auto lay-low at 90+ heat
  if (owned('shield') >= 3) {
    if (!G.synergy_auto_lowlow) {
      G.synergy_auto_lowlow = true;
      synergyMsgs.push('SYNERGY: Heat Dissipator × 3 — auto lay-low at critical heat');
    }
  }

  synergyMsgs.forEach(msg => {
    addLog(msg, 'good');
    notify('SYNERGY ACTIVE', 'good');
  });
}

// ── ARTIFACTS ──────────────────────────────────────────────
function tryDropArtifact() {
  // 15% chance per prestige
  if (Math.random() > 0.15) return;
  const unowned = ARTIFACT_POOL.filter(a => !G.artifacts.find(x => x.id === a.id));
  if (!unowned.length) return;
  const art = unowned[Math.floor(Math.random() * unowned.length)];
  G.artifacts.push({ id: art.id });
  art.apply();
  addLog('ARTIFACT FOUND: ' + art.name, 'prestige');
  addLog(art.effect, 'prestige');
  notify('ARTIFACT: ' + art.name, 'good');
  renderArtifacts();
}

function applyArtifacts() {
  G.artifacts.forEach(a => {
    const def = ARTIFACT_POOL.find(x => x.id === a.id);
    if (def) def.apply();
  });
}

function renderArtifacts() {
  const el = document.getElementById('artifact-list');
  if (!el) return;
  if (!G.artifacts.length) {
    el.innerHTML = '<div style="font-size:11px;color:var(--text2);padding:4px 0;">No artifacts. Scatter to find relics.</div>';
    return;
  }
  el.innerHTML = G.artifacts.map(a => {
    const def = ARTIFACT_POOL.find(x => x.id === a.id);
    if (!def) return '';
    const rarityColor = { rare: 'var(--blue)', epic: 'var(--purple)', uncommon: 'var(--accent)' }[def.rarity] || 'var(--text1)';
    return `<div style="border:0.5px solid var(--border);border-radius:4px;padding:6px;margin-bottom:3px;background:var(--bg2);">
      <div style="font-size:11px;font-weight:bold;color:${rarityColor};">${def.name} <span style="font-size:8px;opacity:0.6;">[${def.rarity}]</span></div>
      <div style="font-size:9px;color:var(--text2);margin-top:1px;">${def.desc}</div>
      <div style="font-size:10px;color:var(--green);margin-top:3px;">✓ ${def.effect}</div>
    </div>`;
  }).join('');
}

// ── STORY TICKER ───────────────────────────────────────────
let storyT = 0;
function tickStory(dt) {
  storyT += dt;
  if (storyT > 85 + Math.random() * 110) {
    storyT = 0;
    addLog(STORY_LINES[Math.floor(Math.random() * STORY_LINES.length)], 'story');
  }
}

// ── ACTION YIELD ESTIMATOR ─────────────────────────────────
// Returns human-readable estimate string shown next to buttons
function estimateHuntYield() {
  const p = ap();
  const supMult = getSupplyMult();
  const heatMult = getHeatYieldMult();
  const base = (10 + G.crew.length * 5) * p.danger * 0.55 * 0.85 * G.huntMult * supMult * heatMult;
  const lo = Math.floor(base * 0.7);
  const hi = Math.floor(base * 1.35);
  return '~' + fmt(lo) + '–' + fmt(hi) + '₩';
}

function estimateTradeYield() {
  if (G.fuel < 8) return 'need 8 fuel';
  const p = ap();
  const supMult = getSupplyMult();
  const base = 35 * p.trade * (1 + G.tradeBonus) * G.tradeMult * 0.9 * supMult;
  const lo = Math.floor(base * 0.6);
  const hi = Math.floor(base * 1.45);
  return '~' + fmt(lo) + '–' + fmt(hi) + '₩';
}

function estimateSalvageYield() {
  if (G.fuel < 4) return 'need 4 fuel';
  const base = 22 * (1 + G.salvageBonus) * G.salvageMult * 0.9;
  const lo = Math.floor(base * 0.4);
  const hi = Math.floor(base * 1.5);
  return '~' + fmt(lo) + '–' + fmt(hi) + '₩';
}

function estimateNegotiateYield() {
  return '~350–1050₩';
}

function updateActionYields() {
  const hLbl = document.getElementById('hunt-yield-lbl');
  const tLbl = document.getElementById('trade-yield-lbl');
  const sLbl = document.getElementById('salvage-yield-lbl');
  const nLbl = document.getElementById('negotiate-yield-lbl');
  if (hLbl) hLbl.textContent = estimateHuntYield();
  if (tLbl) tLbl.textContent = estimateTradeYield();
  if (sLbl) sLbl.textContent = estimateSalvageYield();
  if (nLbl) nLbl.textContent = estimateNegotiateYield();
}

// ── EVENT SCALE ────────────────────────────────────────────
function getEventScale() {
  // Scales event payouts with progression
  if (G.totalEarned < 1000) return 1;
  if (G.totalEarned < 10000) return 2;
  if (G.totalEarned < 100000) return 4;
  if (G.totalEarned < 1000000) return 10;
  if (G.totalEarned < 10000000) return 30;
  return 80;
}

// ── MISC HELPERS ───────────────────────────────────────────
function fmt(n) {
  if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T';
  if (n >= 1e9)  return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6)  return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3)  return (n / 1e3).toFixed(1) + 'K';
  return Math.floor(n) + '';
}
function ft(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sc = Math.floor(s % 60);
  return h > 0 ? h + 'h' + String(m).padStart(2, '0') + 'm' : String(m).padStart(2, '0') + ':' + String(sc).padStart(2, '0');
}
function earn(a, m) {
  G.woolong += a; G.totalEarned += a;
  if (m) addLog(m + ' +' + fmt(a) + '₩', 'good');
}
function addLog(m, c) {
  const log = document.getElementById('log');
  const d = document.createElement('div');
  d.innerHTML = `<span class="log-time">[${ft(G.tick)}]</span><span class="${c ? 'log-' + c : ''}">${m}</span>`;
  log.prepend(d);
  while (log.children.length > 70) log.removeChild(log.lastChild);
}
function notify(m, type) {
  const el = document.getElementById('notif');
  const d = document.createElement('div');
  d.className = 'notif-item' + (type ? ' ' + type : '');
  d.textContent = m;
  el.appendChild(d);
  setTimeout(() => d.remove(), 3300);
}
function ap() { return G.planets.find(p => p.id === G.activePlanetId) || G.planets[0]; }
