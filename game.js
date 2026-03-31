// ═══════════════════════════════════════════════════════════
// game.js — Game state, actions, save/load/export/import,
//           crew, events, milestones, prestige, main loop
// ═══════════════════════════════════════════════════════════

// ── GAME STATE ─────────────────────────────────────────────
let G = {
  woolong: 0, wps: 0, tick: 0, totalEarned: 0,
  crew: [], hirePool: [], rerollCost: 50, totalHired: 0,
  crewCap: 3, crewRegen: 0, crewDmgReduce: 0, crewDeathFloor: 0,
  activeSystem: 'sol', activePlanetId: 'mars',
  tradeBonus: 0, salvageBonus: 0, tradeMult: 1, salvageMult: 1, huntMult: 1,
  fuelConsumeMult: 1,
  autohunt: false, autohuntTimer: 0, autohuntInterval: 10,
  aiSalvage: false, aiSalvageTimer: 0,
  negotiate: false,
  fuel: 50, fuelCap: 100, fuelRegen: 0.2,
  supply: 80, supplyCap: 100, supplyRegen: 0, supplyDecayMult: 1,
  heat: 0, heatDecayBonus: 0,
  prestigeCount: 0, prestigeData: {},
  pdHireCostMult: 1, pdFreeFirst: false, pdFreeBuild: false, pdAllSystemsUnlocked: false,
  isspBypass: false, offlineEnabled: false, artifactIntelDiscount: 0,
  // Synergy flags
  synergy_fuel_crew: false, synergy_supply_armory: false, synergy_trade_salvage: false,
  synergy_hunt_crit: false, synergy_medic_crew: false, synergy_auto_lowlow: false,
  // Collections
  events: [], eventTimer: 0, eventInterval: 40,
  artifacts: [],
  tech: [],
  // Will be populated from data.js
  planets: null, systems: null, races: null,
};
let dp = 0;
const seenMs = new Set();

// ── INIT STATE (deep clone from data.js) ──────────────────
function initState() {
  G.planets = JSON.parse(JSON.stringify(PLANETS_INIT));
  G.systems = JSON.parse(JSON.stringify(SYSTEMS_INIT));
  G.races   = JSON.parse(JSON.stringify(RACES_LIST));
}

// ── CREW ───────────────────────────────────────────────────
const CREW_NAMES = ['Spike','Jet','Faye','Edward','Gren','Vicious','Julia','Mao',
  'Electra','Vincent','Lin','Shin','Punch','Judy','Antonio','Carlos','Decker','Whitney','Ros','Laughing Bull'];

function makeRecruit(forceRace) {
  const avail = Object.keys(RACES).filter(r => {
    if (r === 'syndicate') return G.races.find(x => x.id === 'syndicate')?.known;
    if (r === 'issp')      return G.races.find(x => x.id === 'issp')?.known;
    if (r === 'trader')    return G.races.find(x => x.id === 'trader')?.known;
    if (r === 'unknown')   return G.races.find(x => x.id === 'unknown')?.known;
    return true;
  });
  const race = forceRace || avail[Math.floor(Math.random() * avail.length)];
  const def  = RACES[race];
  const skill = Math.floor(Math.random() * 4) + 1;
  const [wMin, wMax] = def.wpsBase;
  const wps  = +(wMin + skill * (wMax - wMin) / 4).toFixed(2);
  const name = CREW_NAMES[Math.floor(Math.random() * CREW_NAMES.length)] + '-' + (10 + Math.floor(Math.random() * 89));
  const flav = def.flavors[Math.floor(Math.random() * def.flavors.length)];
  // Parabolik cost: base × skill^1.8 × race modifier × escalator
  const raceMod = { human: 1, syndicate: 1.4, issp: 1.2, trader: 1.1, unknown: 2.2 }[race];
  const baseCost = Math.floor(80 * Math.pow(skill, 1.8) * raceMod);
  const escalate = 1 + G.crew.length * 0.35 + G.totalHired * 0.08;
  const cost = Math.floor(baseCost * escalate * (G.pdHireCostMult || 1));
  const hp   = def.hp + skill * 8;
  return { id: Date.now() + Math.random(), name, race, skill, wps, flav, cost, hp, maxHp: hp, currentHp: hp, bonuses: def.bonuses, wpsContrib: wps };
}

function buildHirePool() {
  G.hirePool = Array.from({ length: 3 }, () => makeRecruit());
}

function rerollRecruits() {
  const cost = G.rerollCost;
  if (G.woolong < cost) { addLog('Not enough woolong.', 'bad'); return; }
  G.woolong -= cost;
  G.rerollCost = Math.floor(G.rerollCost * 1.6);
  buildHirePool(); renderHireList(); renderStats();
}

function hireCrew(idx) {
  const r = G.hirePool[idx];
  if (!r) return;
  if (G.crew.length >= G.crewCap) { addLog('Crew quarters full. Build Crew Quarters.', 'bad'); return; }
  if (G.woolong < r.cost && !G.pdFreeFirst) { addLog('Not enough woolong.', 'bad'); return; }
  if (!G.pdFreeFirst) G.woolong -= r.cost;
  else { G.pdFreeFirst = false; addLog('Free hire used.', 'good'); }
  G.totalHired++;
  const c = { ...r };
  G.crew.push(c);
  G.wps += c.wpsContrib;
  const def = RACES[c.race];
  if (def.bonuses.tradeBonus)   G.tradeBonus += def.bonuses.tradeBonus;
  if (def.bonuses.salvageBonus) G.salvageBonus += def.bonuses.salvageBonus;
  if (def.bonuses.huntMult)     G.huntMult += def.bonuses.huntMult;
  if (def.bonuses.wpsMulti)     { const add = G.wps * def.bonuses.wpsMulti; G.wps += add; c.wpsContrib += add; }
  if (def.bonuses.fuelBonus)    G.fuelRegen += def.bonuses.fuelBonus * 2;
  if (def.bonuses.supplyBonus)  G.supplyRegen += def.bonuses.supplyBonus * 2;
  G.hirePool.splice(idx, 1);
  addLog(c.name + ' boards. ' + c.flav + '.', 'good');
  checkMilestones(); renderHireList(); renderCrewList(); renderStats(); updateCrewCapDots();
}

function crewHit(dmg, src) {
  if (!G.crew.length) return;
  const reduce = Math.min(0.95, G.crewDmgReduce || 0);
  const actual = Math.max(1, Math.floor(dmg * (1 - reduce)));
  const t = G.crew[Math.floor(Math.random() * G.crew.length)];
  t.currentHp = Math.max(G.crewDeathFloor || 0, t.currentHp - actual);
  addLog(t.name + ' hit: ' + actual + ' dmg (' + src + ').', 'bad');
  if (t.currentHp <= (G.crewDeathFloor || 0) && !G.crewDeathFloor) {
    addLog(t.name + ' is out of action.', 'bad');
    G.wps = Math.max(0, G.wps - t.wpsContrib);
    G.crew = G.crew.filter(c => c.id !== t.id);
    notify(t.name + ' lost', 'bad');
    updateCrewCapDots();
  }
  renderCrewList();
}

function loseW(amt, msg) {
  const lost = Math.min(G.woolong, amt);
  G.woolong = Math.max(0, G.woolong - lost);
  addLog(msg + fmt(lost) + '₩', 'bad');
  notify('-' + fmt(lost) + '₩', 'bad');
}

// ── BUILDINGS ──────────────────────────────────────────────
function buyBuilding(id) {
  const b = BUILDING_DEFS.find(x => x.id === id);
  if (!b || b.owned >= b.max) return;
  const cost = getBuildingCost(b);
  if (G.woolong < cost) { addLog('Not enough woolong.', 'bad'); return; }
  G.woolong -= cost;
  b.owned++;
  b.effect(b.owned);
  addLog(b.name + ' upgraded (lv' + b.owned + ').', 'good');
  notify(b.name + ' lv' + b.owned, 'good');
  checkSynergies();
  renderBuildings(); renderStats(); checkMilestones(); updateCrewCapDots();
}

// ── TECH ───────────────────────────────────────────────────
function buyTech(id) {
  const n = TECH_NODES.find(x => x.id === id);
  if (!n) return;
  let t = G.tech.find(x => x.id === id);
  if (!t) { t = { id, done: false }; G.tech.push(t); }
  if (t.done || G.woolong < n.cost) return;
  const reqOk = n.requires.length === 0 || n.requires.every(r => G.tech.find(t => t.id === r)?.done);
  if (!reqOk) { addLog('Prerequisite needed.', 'warn'); return; }
  G.woolong -= n.cost;
  t.done = true;
  n.effect();
  addLog('Research: ' + n.name + '.', 'good');
  notify(n.name + ' unlocked', 'good');
  renderTechTree(); renderStats(); checkMilestones();
}

// ── INTEL ──────────────────────────────────────────────────
function buyIntel(id) {
  const t = INTEL.find(x => x.id === id);
  if (!t || t.done) return;
  const discount = G.artifactIntelDiscount || 0;
  const cost = Math.floor(t.cost * (1 - discount));
  if (G.woolong < cost) return;
  G.woolong -= cost;
  t.done = true;
  t.eff();
  addLog('Intel: ' + t.name, 'good');
  renderIntel(); renderStats();
}

function buyFuel()   { if (G.woolong < 100) { addLog('Need 100₩.', 'bad'); return; } G.woolong -= 100; G.fuel = Math.min(G.fuelCap, G.fuel + 50); addLog('Fuel purchased.', 'fuel'); floatAtButton('btn-trade', '+50 ⛽', 'var(--fuel)'); updateFuelDisplay(); renderStats(); }
function buySupply() { if (G.woolong < 150) { addLog('Need 150₩.', 'bad'); return; } G.woolong -= 150; G.supply = Math.min(G.supplyCap, G.supply + 50); addLog('Supplies loaded.', 'good'); updateSupplyDisplay(); renderStats(); }

// ── ACTIONS ────────────────────────────────────────────────
function doHunt() {
  const p = ap();
  const supMult = getSupplyMult();
  const heatMult = getHeatYieldMult();
  const base = Math.floor((10 + G.crew.length * 5) * p.danger * 0.55 * (0.7 + Math.random() * 0.65) * G.huntMult * supMult * heatMult);
  earn(base, 'Bounty on ' + p.name + '.');
  floatAtButton('btn-hunt', '+' + fmt(base) + '₩', 'var(--accent)');
  addHeat(4 + Math.random() * 3);
  addMomentum(base * 0.01);
  huntEffect();
  document.getElementById('btn-hunt').classList.remove('pulse');
  renderStats(); checkMilestones(); updateActionYields();
}

function doTrade() {
  if (G.fuel < 8) { addLog('Need 8 fuel for trade run.', 'bad'); return; }
  const p = ap();
  const supMult = getSupplyMult();
  consumeFuel(8);
  const amt = Math.floor(35 * p.trade * (1 + G.tradeBonus) * G.tradeMult * (0.6 + Math.random() * 0.85) * supMult);
  earn(amt, 'Trade: ' + p.name + '.');
  floatAtButton('btn-trade', '+' + fmt(amt) + '₩', 'var(--green)');
  floatAtButton('btn-trade', '-8 ⛽', 'var(--fuel)');
  addMomentum(amt * 0.005);
  renderStats(); checkMilestones(); updateFuelDisplay(); updateActionYields();
}

function doSalvage() {
  if (G.fuel < 4) { addLog('Need 4 fuel for salvage.', 'bad'); return; }
  consumeFuel(4);
  const amt = Math.floor(22 * (1 + G.salvageBonus) * G.salvageMult * (0.4 + Math.random() * 1.2));
  earn(amt, 'Debris cleared.');
  floatAtButton('btn-salvage', '+' + fmt(amt) + '₩', 'var(--green)');
  floatAtButton('btn-salvage', '-4 ⛽', 'var(--fuel)');
  addMomentum(amt * 0.003);
  renderStats(); updateFuelDisplay(); updateActionYields();
}

function doNegotiate() {
  if (G.woolong < 60) { addLog('Need 60₩.', 'bad'); return; }
  G.woolong -= 60;
  const amt = Math.floor(350 + Math.random() * 700);
  earn(amt, 'Syndicate deal.');
  floatAtButton('btn-negotiate', '+' + fmt(amt) + '₩', 'var(--orange)');
  addHeat(8);
  addMomentum(amt * 0.002);
  renderStats();
}

// ── PLANETS ────────────────────────────────────────────────
function unlockPlanet(id) {
  const p = G.planets.find(x => x.id === id);
  if (!p || G.woolong < p.unlockCost) return;
  G.woolong -= p.unlockCost;
  p.unlocked = true;
  addLog(p.name + ' route established.', 'good');
  checkMilestones(); renderPlanets(); renderStats();
}

function selectPlanet(id) {
  const p = G.planets.find(x => x.id === id);
  if (!p || !p.unlocked) return;
  G.planets.forEach(x => x.active = false);
  p.active = true;
  G.activePlanetId = id;
  G.activeSystem = p.system;
  document.getElementById('active-planet-name').textContent = p.name;
  document.getElementById('hdr-system').textContent = G.systems[p.system].name.toUpperCase();
  addLog('Course set for ' + p.name + '.');
  renderPlanets(); updateActionYields();
}

function selectSystem(id) {
  const s = G.systems[id];
  if (!s.unlocked) { addLog(s.name + ' — not accessible.', 'warn'); return; }
  G.activeSystem = id;
  const first = G.planets.find(p => p.system === id && p.unlocked);
  if (first) selectPlanet(first.id);
  renderPlanets(); renderGalaxy();
}

// ── EVENTS ─────────────────────────────────────────────────
function evPool() {
  const scale = getEventScale();
  const heatRank = getHeatRank();
  return EVENT_POOL.filter(e => {
    if (e.requires === 'syndicate') return G.races.find(r => r.id === 'syndicate')?.known;
    if (e.heatThreshold) return G.heat >= e.heatThreshold;
    return true;
  });
}

function spawnEvent() {
  if (G.events.length >= 2) return;
  const pool = evPool().filter(e => !G.events.find(x => x.id === e.id));
  if (!pool.length) return;
  const heatRank = getHeatRank();
  const urgentPool = pool.filter(e => e.urgent);
  const pick = (heatRank >= 3 && urgentPool.length && Math.random() < 0.6)
    ? urgentPool[Math.floor(Math.random() * urgentPool.length)]
    : pool[Math.floor(Math.random() * pool.length)];
  const ev = { ...pick, choices: pick.choices.map(c => ({ ...c })) };
  if (ev.timeLimit) ev.timeLeft = ev.timeLimit * (1 - heatRank * 0.07);
  G.events.push(ev);
  if (ev.urgent) addLog('⚠ ' + ev.title, 'bad');
  renderEvents();
}

function resolveEvent(i, ci) {
  const ev = G.events[i];
  if (!ev) return;
  const scale = getEventScale();
  ev.choices[ci].fn(scale);
  G.events.splice(i, 1);
  renderEvents(); renderStats(); checkMilestones();
}

function tickEvents(dt) {
  let changed = false;
  G.events = G.events.filter(ev => {
    if (ev.timeLeft === undefined) return true;
    ev.timeLeft -= dt;
    if (ev.timeLeft <= 0) {
      addLog('⚠ ' + ev.title + ' — timed out.', 'bad');
      const scale = getEventScale();
      if (ev.id === 'ev_issp')   { loseW(Math.floor(G.woolong * 0.2), 'ISSP fine: '); addHeat(10); }
      if (ev.id === 'ev_lead')   { crewHit(45, 'Timeout'); }
      if (ev.id === 'ev_engine') { G.wps = Math.max(0, G.wps * 0.7); crewHit(40, 'Engine'); }
      if (ev.id === 'ev_heat_raid') { loseW(Math.floor(G.woolong * 0.35), 'Raid losses: '); crewHit(70, 'ISSP raid'); }
      changed = true;
      return false;
    }
    return true;
  });
  if (changed) renderEvents();
}

// Auto lay-low synergy
function tickAutoLayLow() {
  if (G.synergy_auto_lowlow && G.heat >= 90 && G.supply >= 8) {
    doLayLow();
  }
}

// ── MILESTONES ─────────────────────────────────────────────
function checkMilestones() {
  MS_DEFS.forEach(ms => {
    if (seenMs.has(ms.id) || !ms.check()) return;
    seenMs.add(ms.id);
    if (ms.bonus) ms.bonus();
    if (ms.story) addLog(ms.story, 'story');
    showMsToast(ms);
    renderStats();
  });
}

function showMsToast(ms) {
  const t = document.getElementById('ms-toast');
  const d = document.createElement('div');
  d.className = 'ms-toast-item';
  d.innerHTML = `▶ ${ms.label}<div class="ms-sub">${ms.reward || ''}</div>`;
  t.appendChild(d);
  setTimeout(() => d.remove(), 4400);
  notify('MILESTONE: ' + ms.label, 'good');
}

// ── PRESTIGE ───────────────────────────────────────────────
function calcDP() {
  let p = 1;
  if (G.totalEarned >= 5e7) p += 1;
  if (G.totalEarned >= 1e8) p += 2;
  if (G.crew.length >= 5)   p += 1;
  if (G.crew.length >= 8)   p += 1;
  if (BUILDING_DEFS.reduce((a, b) => a + b.owned, 0) >= 5) p += 1;
  if (Object.values(G.systems).filter(s => s.unlocked).length >= 3) p += 1;
  return p;
}

function openPrestige() {
  if (!seenMs.has('e10m') && G.totalEarned < 10000000) { addLog('Not ready yet.', 'warn'); return; }
  const gain = calcDP();
  document.getElementById('ps-gains').textContent = 'You will gain ' + gain + ' Drift Point' + (gain === 1 ? '' : 's') + '. Total: ' + (dp + gain);
  const filled = '★'.repeat(Math.min(G.prestigeCount + 1, 10));
  const empty  = '☆'.repeat(Math.max(0, 10 - G.prestigeCount - 1));
  document.getElementById('ps-stars').innerHTML = `<span style="color:var(--accent)">${filled}</span><span style="color:var(--text2)">${empty}</span>`;
  document.getElementById('prestige-screen').classList.add('show');
}

function closePrestige() { document.getElementById('prestige-screen').classList.remove('show'); }

function doPrestige() {
  const gain = calcDP();
  dp += gain;
  G.prestigeCount++;
  tryDropArtifact();
  const savedArtifacts = [...G.artifacts];
  const savedDpOwned   = PRESTIGE_UPS.map(p => p.owned);
  fullReset();
  G.artifacts = savedArtifacts;
  applyArtifacts();
  PRESTIGE_UPS.forEach((p, i) => { if (savedDpOwned[i]) { p.owned = true; p.eff(); } });
  closePrestige();
  addLog('Scattered. Run ' + G.prestigeCount + ' begins.', 'prestige');
  addLog('Drift Points: ' + dp, 'prestige');
  checkMilestones(); renderAll();
  if (G.prestigeCount > 0) {
    document.getElementById('hdr-run').style.display = '';
    document.getElementById('hdr-run').textContent = 'RUN ' + G.prestigeCount + ' · ' + dp + 'dp';
  }
}

function fullReset() {
  // Keep: dp, prestigeCount, artifacts, PRESTIGE_UPS.owned, seenMs
  G.woolong = 0; G.wps = 0; G.tick = 0; G.totalEarned = 0;
  G.crew = []; G.hirePool = []; G.rerollCost = 50; G.totalHired = 0;
  G.crewCap = 3; G.crewRegen = 0; G.crewDmgReduce = 0; G.crewDeathFloor = 0;
  G.tradeBonus = 0; G.salvageBonus = 0; G.tradeMult = 1; G.salvageMult = 1; G.huntMult = 1;
  G.fuelConsumeMult = 1;
  G.autohunt = false; G.autohuntTimer = 0; G.autohuntInterval = 10;
  G.aiSalvage = false; G.aiSalvageTimer = 0; G.negotiate = false;
  G.fuel = 50; G.fuelCap = 100; G.fuelRegen = 0.2;
  G.supply = 80; G.supplyCap = 100; G.supplyRegen = 0; G.supplyDecayMult = 1;
  G.heat = 0; G.heatDecayBonus = 0;
  G.pdHireCostMult = 1; G.pdFreeFirst = false; G.pdFreeBuild = false; G.pdAllSystemsUnlocked = false;
  G.isspBypass = false; G.artifactIntelDiscount = 0;
  G.synergy_fuel_crew = false; G.synergy_supply_armory = false; G.synergy_trade_salvage = false;
  G.synergy_hunt_crit = false; G.synergy_medic_crew = false; G.synergy_auto_lowlow = false;
  G.events = []; G.eventTimer = 0; G.tech = [];
  BUILDING_DEFS.forEach(b => { b.owned = 0; });
  INTEL.forEach(t => { t.done = false; });
  initState();
  seenMs.clear();
  momentum = 0; combo = 0; comboTimer = 0;
  document.getElementById('active-planet-name').textContent = 'Mars';
  document.getElementById('hdr-system').textContent = 'SOL SYSTEM';
  document.getElementById('btn-negotiate').style.display = 'none';
  document.getElementById('btn-prestige').style.display = 'none';
  buildHirePool();
}

function buyDrift(id) {
  const p = PRESTIGE_UPS.find(x => x.id === id);
  if (!p || p.owned || dp < p.cost) return;
  dp -= p.cost; p.owned = true; p.eff();
  addLog('Drift: ' + p.name, 'prestige');
  notify(p.name, 'good');
  renderPrestigeList(); renderStats();
}

// ── SAVE / LOAD ─────────────────────────────────────────────
function buildSaveObj() {
  return {
    woolong: G.woolong, totalEarned: G.totalEarned, tick: G.tick,
    crew: G.crew, hirePool: G.hirePool, rerollCost: G.rerollCost, totalHired: G.totalHired,
    crewCap: G.crewCap, crewRegen: G.crewRegen, crewDmgReduce: G.crewDmgReduce,
    activePlanetId: G.activePlanetId, activeSystem: G.activeSystem,
    tradeBonus: G.tradeBonus, salvageBonus: G.salvageBonus, tradeMult: G.tradeMult,
    salvageMult: G.salvageMult, huntMult: G.huntMult, fuelConsumeMult: G.fuelConsumeMult,
    autohunt: G.autohunt, negotiate: G.negotiate, wps: G.wps, aiSalvage: G.aiSalvage,
    autohuntInterval: G.autohuntInterval,
    fuel: G.fuel, fuelCap: G.fuelCap, fuelRegen: G.fuelRegen,
    supply: G.supply, supplyCap: G.supplyCap, supplyRegen: G.supplyRegen, supplyDecayMult: G.supplyDecayMult,
    heat: G.heat, heatDecayBonus: G.heatDecayBonus,
    prestigeCount: G.prestigeCount,
    pdHireCostMult: G.pdHireCostMult, isspBypass: G.isspBypass,
    offlineEnabled: G.offlineEnabled, artifactIntelDiscount: G.artifactIntelDiscount,
    synergy_fuel_crew: G.synergy_fuel_crew, synergy_supply_armory: G.synergy_supply_armory,
    synergy_trade_salvage: G.synergy_trade_salvage, synergy_hunt_crit: G.synergy_hunt_crit,
    synergy_medic_crew: G.synergy_medic_crew, synergy_auto_lowlow: G.synergy_auto_lowlow,
    planetUnlocked: G.planets.map(p => p.unlocked),
    planetActive:   G.planets.map(p => p.active),
    systemUnlocked: Object.keys(G.systems).map(k => G.systems[k].unlocked),
    raceKnown:      G.races.map(r => r.known),
    techDone:       TECH_NODES.map(n => G.tech.find(t => t.id === n.id)?.done || false),
    intelDone:      INTEL.map(t => t.done),
    buildingOwned:  BUILDING_DEFS.map(b => b.owned),
    seenMs:         [...seenMs],
    dp,
    dpOwned:        PRESTIGE_UPS.map(p => p.owned),
    artifacts:      G.artifacts,
  };
}

function applySaveObj(s) {
  const fields = ['woolong','totalEarned','tick','crew','hirePool','rerollCost','totalHired',
    'crewCap','crewRegen','crewDmgReduce','activePlanetId','activeSystem',
    'tradeBonus','salvageBonus','tradeMult','salvageMult','huntMult','fuelConsumeMult',
    'autohunt','negotiate','wps','aiSalvage','autohuntInterval',
    'fuel','fuelCap','fuelRegen','supply','supplyCap','supplyRegen','supplyDecayMult',
    'heat','heatDecayBonus','prestigeCount','pdHireCostMult','isspBypass',
    'offlineEnabled','artifactIntelDiscount',
    'synergy_fuel_crew','synergy_supply_armory','synergy_trade_salvage',
    'synergy_hunt_crit','synergy_medic_crew','synergy_auto_lowlow'];
  fields.forEach(k => { if (s[k] !== undefined) G[k] = s[k]; });
  if (s.planetUnlocked) s.planetUnlocked.forEach((v, i) => { if (G.planets[i]) G.planets[i].unlocked = v; });
  if (s.planetActive)   s.planetActive.forEach((v, i)   => { if (G.planets[i]) G.planets[i].active = v; });
  const sk = Object.keys(G.systems);
  if (s.systemUnlocked) s.systemUnlocked.forEach((v, i) => { if (sk[i]) G.systems[sk[i]].unlocked = v; });
  if (s.raceKnown)      s.raceKnown.forEach((v, i)      => { if (G.races[i]) G.races[i].known = v; });
  if (s.techDone)       s.techDone.forEach((v, i)        => { if (TECH_NODES[i]) { let t = G.tech.find(x => x.id === TECH_NODES[i].id); if (!t) { t = {id: TECH_NODES[i].id, done: false}; G.tech.push(t); } t.done = v; } });
  if (s.intelDone)      s.intelDone.forEach((v, i)       => { if (INTEL[i]) INTEL[i].done = v; });
  if (s.buildingOwned)  s.buildingOwned.forEach((v, i)   => { if (BUILDING_DEFS[i]) BUILDING_DEFS[i].owned = v; });
  if (s.seenMs)         s.seenMs.forEach(x => seenMs.add(x));
  if (s.dp !== undefined) dp = s.dp;
  if (s.dpOwned)        s.dpOwned.forEach((v, i) => { if (PRESTIGE_UPS[i]) PRESTIGE_UPS[i].owned = v; });
  if (s.artifacts)      G.artifacts = s.artifacts;
  // Restore UI state
  if (G.negotiate)          document.getElementById('btn-negotiate').style.display = '';
  if (seenMs.has('e10m'))   document.getElementById('btn-prestige').style.display = '';
  if (G.prestigeCount > 0) { document.getElementById('hdr-run').style.display = ''; document.getElementById('hdr-run').textContent = 'RUN ' + G.prestigeCount + ' · ' + dp + 'dp'; }
  const p = G.planets.find(x => x.id === G.activePlanetId);
  if (p) { document.getElementById('active-planet-name').textContent = p.name; document.getElementById('hdr-system').textContent = G.systems[G.activeSystem].name.toUpperCase(); }
  if (!G.hirePool || !G.hirePool.length) buildHirePool();
}

function saveGame() {
  try { localStorage.setItem('bebop_v4', JSON.stringify(buildSaveObj())); } catch (e) {}
}

function loadGame() {
  try {
    const raw = localStorage.getItem('bebop_v4');
    if (!raw) return;
    applySaveObj(JSON.parse(raw));
    addLog('Save restored.', 'good');
  } catch (e) { addLog('Save corrupt. Fresh start.', 'bad'); }
}

// ── EXPORT / IMPORT ────────────────────────────────────────
function exportSave() {
  const json = JSON.stringify(buildSaveObj());
  const b64  = btoa(unescape(encodeURIComponent(json)));
  const code = 'BEBOP4:' + b64;
  // Copy to clipboard
  navigator.clipboard?.writeText(code).then(() => {
    notify('Save code copied to clipboard!', 'good');
    addLog('Save exported. Paste it anywhere to restore.', 'good');
  }).catch(() => {
    // Fallback: show in a prompt
    prompt('Copy your save code:', code);
  });
}

function importSave() {
  const code = prompt('Paste your save code:');
  if (!code) return;
  try {
    const prefix = 'BEBOP4:';
    if (!code.startsWith(prefix)) throw new Error('Invalid format');
    const json = decodeURIComponent(escape(atob(code.slice(prefix.length))));
    const s = JSON.parse(json);
    initState();
    applySaveObj(s);
    renderAll();
    addLog('Save imported. Run restored.', 'good');
    notify('Save imported!', 'good');
  } catch (e) {
    addLog('Import failed: invalid save code.', 'bad');
    notify('Import failed', 'bad');
  }
}

// ── MAIN LOOP ──────────────────────────────────────────────
let lts = 0, saveTimer = 0;

function loop(ts) {
  const dt = Math.min((ts - lts) / 1000, 0.5);
  lts = ts;
  G.tick += dt;

  const supMult  = getSupplyMult();
  const heatPen  = getHeatWpsPenalty();
  G.woolong      += G.wps * dt * supMult * heatPen;
  G.totalEarned  += G.wps * dt * supMult * heatPen;

  // Fuel regen
  G.fuel = Math.min(G.fuelCap, G.fuel + G.fuelRegen * dt);

  // Supply decay + regen
  const crewDecay = (0.4 + G.crew.length * 0.15) * G.supplyDecayMult;
  G.supply = Math.max(0, G.supply - crewDecay * dt + G.supplyRegen * dt);

  // Heat decay
  G.heat = Math.max(0, G.heat - (0.6 + G.heatDecayBonus) * dt);

  // Crew HP regen
  if (G.crewRegen > 0) {
    G.crew.forEach(c => { if (c.currentHp < c.maxHp) c.currentHp = Math.min(c.maxHp, c.currentHp + G.crewRegen * dt); });
  }

  // Auto-hunt
  if (G.autohunt) {
    G.autohuntTimer += dt;
    if (G.autohuntTimer >= G.autohuntInterval) {
      G.autohuntTimer = 0;
      const p = ap();
      let amt = Math.floor((6 + G.crew.length * 3) * p.danger * 0.45 * G.huntMult * supMult * heatPen);
      // Synergy: hunt crits 20% of the time
      if (G.synergy_hunt_crit && Math.random() < 0.2) { amt *= 3; addLog('AUTO-HUNT CRIT! ×3', 'good'); }
      earn(amt, 'Auto-hunt:');
      addHeat(1.2);
    }
  }

  // AI Salvage
  if (G.aiSalvage && G.fuel >= 4) {
    G.aiSalvageTimer = (G.aiSalvageTimer || 0) + dt;
    if (G.aiSalvageTimer >= 12) {
      G.aiSalvageTimer = 0;
      consumeFuel(4);
      earn(Math.floor(18 * (1 + G.salvageBonus) * G.salvageMult * supMult), 'AI salvage:');
    }
  }

  // Events
  G.eventTimer += dt;
  if (G.eventTimer >= G.eventInterval) {
    G.eventTimer = 0;
    G.eventInterval = (28 + Math.random() * 22) / getHeatEventMult();
    if (Math.random() < 0.65) spawnEvent();
  }
  tickEvents(dt);
  tickMomentum(dt);
  tickStory(dt);
  tickAutoLayLow();
  checkMilestones();

  // Frame displays
  document.getElementById('woolong-display').textContent = fmt(G.woolong) + ' ₩';
  document.getElementById('wps-display').textContent = (G.wps * supMult * heatPen).toFixed(1);
  updateFuelDisplay();
  updateSupplyDisplay();
  updateHeatDisplay();

  // Slower updates
  if (Math.floor(G.tick) % 6 === 0 && Math.floor(G.tick) !== loop._ls) {
    loop._ls = Math.floor(G.tick);
    renderTechTree(); renderIntel(); renderPlanets(); renderStatsList();
    updateHint(); updateGoal(); renderMilestones(); updateActionYields();
    renderCrewList();
  }
  saveTimer += dt;
  if (saveTimer >= 30) { saveTimer = 0; saveGame(); }

  requestAnimationFrame(loop);
}
loop._ls = -1;
