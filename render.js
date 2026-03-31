// ═══════════════════════════════════════════════════════════
// render.js — All DOM rendering functions
// ═══════════════════════════════════════════════════════════

// ── HIRE / CREW ────────────────────────────────────────────
function renderHireList() {
  const el = document.getElementById('hire-list');
  if (!G.hirePool.length) {
    el.innerHTML = '<div style="font-size:11px;color:var(--text2);padding:3px 0 5px;">No recruits. Refresh to find crew.</div>';
    return;
  }
  el.innerHTML = G.hirePool.map((r, i) => {
    const def = RACES[r.race];
    const capFull = G.crew.length >= G.crewCap;
    const can = G.woolong >= r.cost && !capFull;
    const perks = [];
    if (def.bonuses.tradeBonus)   perks.push('+' + Math.round(def.bonuses.tradeBonus * 100) + '% trade');
    if (def.bonuses.huntMult)     perks.push('+' + Math.round(def.bonuses.huntMult * 100) + '% bounty');
    if (def.bonuses.salvageBonus) perks.push('+' + Math.round(def.bonuses.salvageBonus * 100) + '% salvage');
    if (def.bonuses.wpsMulti)     perks.push('+' + Math.round(def.bonuses.wpsMulti * 100) + '% wps');
    if (def.bonuses.fuelBonus)    perks.push('fuel regen');
    if (def.bonuses.supplyBonus)  perks.push('supply regen');
    if (def.bonuses.eventShield)  perks.push('event shield');
    if (def.bonuses.heatResist)   perks.push('heat resist');
    const capNote = capFull ? ' <span style="color:var(--red);font-size:9px;">CAP FULL</span>' : '';
    return `<div class="hire-card${can ? '' : ' cant'}" onclick="${can ? 'hireCrew(' + i + ')' : ''}">
      <div class="hire-name">${r.name} <span class="rtag ${r.race}">${def.label}</span>${capNote}</div>
      <div class="hire-race-line">${r.flav}</div>
      <div class="hire-perks">sk${r.skill} · +${r.wps}/s · HP:${r.hp}${perks.length ? ' · ' + perks.join(', ') : ''}</div>
      <div class="hire-cost-line">${fmt(r.cost)}₩</div>
    </div>`;
  }).join('');
}

function renderCrewList() {
  document.getElementById('crew-list').innerHTML = G.crew.length
    ? G.crew.map(c => {
        const hp = c.currentHp / c.maxHp;
        const hpCol = hp > 0.6 ? 'var(--green)' : hp > 0.3 ? 'var(--accent)' : 'var(--red)';
        return `<div class="crew-card race-${c.race}${hp < 0.4 ? ' injured' : ''}">
          <div class="crew-name">${c.name} <span class="rtag ${c.race}">${RACES[c.race]?.label || c.race}</span></div>
          <div class="crew-meta">${c.flav}</div>
          <div class="crew-stats-row">
            <span class="cs">sk<b>${c.skill}</b></span>
            <span class="cs">+<b>${c.wpsContrib.toFixed(1)}</b>/s</span>
            <span class="cs">HP:<b>${Math.floor(c.currentHp)}/${c.maxHp}</b></span>
          </div>
          <div class="crew-hp-bar"><div class="crew-hp-fill" style="width:${hp * 100}%;background:${hpCol};"></div></div>
        </div>`;
      }).join('')
    : '<div style="font-size:11px;color:var(--text2);padding:4px 0;">No crew. The Bebop runs on spite.</div>';
}

function updateCrewCapDots() {
  const dots = document.getElementById('crew-cap-dots');
  const txt = document.getElementById('crew-cap-text');
  let html = '';
  for (let i = 0; i < G.crewCap; i++) {
    const filled = i < G.crew.length;
    const c = filled ? G.crew[i] : null;
    const danger = c && c.currentHp < c.maxHp * 0.3;
    html += `<div class="cap-dot ${filled ? (danger ? 'danger' : 'filled') : ''}"></div>`;
  }
  dots.innerHTML = html;
  txt.textContent = G.crew.length + '/' + G.crewCap;
  document.getElementById('crew-count').textContent = G.crew.length;
  document.getElementById('crew-cap-display').textContent = G.crewCap;
}

// ── BUILDINGS ──────────────────────────────────────────────
function renderBuildings() {
  const owned = (id) => BUILDING_DEFS.find(b => b.id === id)?.owned || 0;
  // Compute active synergies
  const activeSynergies = [];
  if (G.synergy_fuel_crew) activeSynergies.push('Fuel cost -20% (Fuel Depot × Crew Quarters)');
  if (G.synergy_supply_armory) activeSynergies.push('Supply protected in events (Supply Cache × Armory)');
  if (G.synergy_trade_salvage) activeSynergies.push('Trade+Salvage ×1.5 (Black Market × Trading Post)');
  if (G.synergy_hunt_crit) activeSynergies.push('Auto-hunt crits (Signal Tower × Armory)');
  if (G.synergy_medic_crew) activeSynergies.push('Crew survive at 1 HP (Medical Bay × Crew Quarters)');
  if (G.synergy_auto_lowlow) activeSynergies.push('Auto lay-low at critical heat (Heat Dissipator × 3)');

  let html = '';
  if (activeSynergies.length) {
    html += `<div class="bld-section-title" style="color:var(--green);">Active Synergies</div>`;
    html += activeSynergies.map(s => `<div style="font-size:10px;color:var(--green);padding:2px 0;border-bottom:0.5px solid var(--border);">✓ ${s}</div>`).join('');
  }

  const cats = [['crew','Crew'],['logistics','Logistics'],['combat','Combat'],['trade','Trade']];
  cats.forEach(([cat, label]) => {
    const bs = BUILDING_DEFS.filter(b => b.cat === cat);
    if (!bs.length) return;
    html += `<div class="bld-section-title">${label}</div>`;
    bs.forEach(b => {
      const cost = getBuildingCost(b);
      const maxed = b.owned >= b.max;
      const can = !maxed && G.woolong >= cost;
      html += `<div class="bld-card">
        <div class="bld-name"><span>${b.name}</span><span class="bld-count">${b.owned}/${b.max}</span></div>
        <div class="bld-desc">${b.desc}</div>
        ${b.synergyNote ? `<div class="bld-synergy">⚡ ${b.synergyNote}</div>` : ''}
        <div class="bld-cost">${maxed ? 'MAX LEVEL' : fmt(cost) + '₩'}</div>
        ${!maxed ? `<button class="btn" style="margin-top:4px;font-size:11px;" onclick="buyBuilding('${b.id}')" ${can ? '' : 'disabled'}>${can ? 'Build' : 'Need ' + fmt(cost) + '₩'}</button>` : ''}
      </div>`;
    });
  });
  document.getElementById('buildings-list').innerHTML = html;
}

function getBuildingCost(def) {
  return Math.floor(def.baseCost * Math.pow(def.costMult, def.owned));
}

// ── TECH TREE (SVG) ────────────────────────────────────────
function renderTechTree() {
  const svg = document.getElementById('tech-tree-svg');
  const W = 200, H = 390;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  let edgesHTML = '';
  let nodesHTML = '';

  // Branch labels
  edgesHTML += `<text x="28" y="10" text-anchor="middle" font-size="8" fill="rgba(80,128,160,0.5)" font-family="Courier New" letter-spacing="1">NAV</text>`;
  edgesHTML += `<text x="95" y="10" text-anchor="middle" font-size="8" fill="rgba(176,80,80,0.5)" font-family="Courier New" letter-spacing="1">COMBAT</text>`;
  edgesHTML += `<text x="162" y="10" text-anchor="middle" font-size="8" fill="rgba(192,96,48,0.5)" font-family="Courier New" letter-spacing="1">TRADE</text>`;

  // Draw edges
  TECH_NODES.forEach(n => {
    n.requires.forEach(reqId => {
      const parent = TECH_NODES.find(x => x.id === reqId);
      if (!parent) return;
      const parentDone = G.tech.find(t => t.id === reqId)?.done;
      const color = parentDone ? 'rgba(200,169,110,0.25)' : 'rgba(255,255,255,0.04)';
      edgesHTML += `<line x1="${parent.x}" y1="${parent.y + 19}" x2="${n.x}" y2="${n.y - 19}" stroke="${color}" stroke-width="1"/>`;
    });
  });

  // Draw nodes
  TECH_NODES.forEach(n => {
    const t = G.tech.find(x => x.id === n.id);
    const done = t?.done || false;
    const reqOk = n.requires.length === 0 || n.requires.every(r => G.tech.find(t => t.id === r)?.done);
    const can = reqOk && !done && G.woolong >= n.cost;

    const fill   = done ? 'rgba(90,175,122,0.1)'  : reqOk ? 'rgba(34,34,38,1)' : 'rgba(20,20,22,1)';
    const stroke = done ? 'rgba(90,175,122,0.45)' : reqOk ? 'rgba(122,96,64,0.7)' : 'rgba(255,255,255,0.04)';
    const tCol   = done ? '#5aaf7a' : reqOk ? '#e4e2dc' : '#3a3835';
    const sCost  = done ? '' : reqOk ? '#a09e98' : '#3a3835';
    const pct    = reqOk && !done ? Math.min(100, G.woolong / n.cost * 100) : 0;

    // Branch color accent for top border
    const branchAccent = {nav:'rgba(80,128,160,0.4)',combat:'rgba(176,80,80,0.4)',trade:'rgba(192,96,48,0.4)'}[n.branch];

    nodesHTML += `<g class="tn-node${done ? ' done-node' : reqOk ? ' avail-node' : ' locked-node'}"
      onclick="${reqOk && !done ? "buyTech('" + n.id + "')" : ''}"
      transform="translate(${n.x},${n.y})">
      <title>${n.name}: ${n.fullDesc}${!done ? ' · Cost: ' + fmt(n.cost) + '₩' : ' (done)'}</title>
      <rect x="-27" y="-18" width="54" height="38" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="0.5"/>
      ${done || reqOk ? `<rect x="-27" y="-18" width="54" height="2" rx="1" fill="${done ? 'rgba(90,175,122,0.4)' : branchAccent}"/>` : ''}
      ${pct > 0 ? `<rect x="-27" y="17" width="${54 * pct / 100}" height="2" rx="1" fill="rgba(122,96,64,0.5)"/>` : ''}
      ${done ? `<rect x="-27" y="17" width="54" height="2" rx="1" fill="rgba(90,175,122,0.35)"/>` : ''}
      <text x="0" y="-4" text-anchor="middle" font-size="8" font-weight="bold" fill="${tCol}" font-family="Courier New">${n.name}</text>
      <text x="0" y="6" text-anchor="middle" font-size="7" fill="${done ? 'rgba(90,175,122,0.6)' : sCost}" font-family="Courier New">${done ? '✓ done' : fmt(n.cost) + '₩'}</text>
      <text x="0" y="13" text-anchor="middle" font-size="6" fill="${done ? 'rgba(90,175,122,0.5)' : reqOk ? 'rgba(144,142,136,0.7)' : 'rgba(58,56,53,0.8)'}" font-family="Courier New">${n.shortDesc}</text>
    </g>`;
  });

  svg.innerHTML = edgesHTML + nodesHTML;
}

// ── INTEL ──────────────────────────────────────────────────
function renderIntel() {
  const intelDiscount = G.artifactIntelDiscount || 0;
  const vis = INTEL.filter(t => t.done || !t.req || INTEL.find(x => x.id === t.req)?.done);
  let html = vis.map(t => {
    const effectiveCost = Math.floor(t.cost * (1 - intelDiscount));
    if (t.done) {
      return `<div class="tech-item">
        <div>
          <div class="ti-name">${t.name} <span class="quality-tag">${t.quality}</span></div>
          <div class="ti-desc">${t.desc}</div>
        </div>
        <span class="ti-done">✓</span>
      </div>`;
    }
    const pct = Math.min(100, G.woolong / effectiveCost * 100);
    return `<div class="tech-item">
      <div style="flex:1">
        <div class="ti-name">${t.name} <span class="quality-tag">${t.quality}</span></div>
        <div class="ti-desc">${t.qualityDesc}</div>
        <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct}%"></div></div>
      </div>
      <button class="btn" style="width:auto;margin:0 0 0 6px;padding:3px 8px;font-size:10px;" onclick="buyIntel('${t.id}')" ${G.woolong < effectiveCost ? 'disabled' : ''}>${fmt(effectiveCost)}₩</button>
    </div>`;
  }).join('');

  // Fuel/supply purchase buttons if intel unlocked
  const fuelDone = INTEL.find(x => x.id === 'i6')?.done;
  const supDone  = INTEL.find(x => x.id === 'i7')?.done;
  if (fuelDone || supDone) {
    html += '<div class="div"></div>';
    if (fuelDone) html += `<button class="btn fuel-btn" onclick="buyFuel()"><span>Buy Fuel (+50)</span><span class="cost" style="color:var(--fuel)">100₩</span></button>`;
    if (supDone)  html += `<button class="btn" onclick="buySupply()"><span>Buy Supply (+50)</span><span class="cost" style="color:var(--supply)">150₩</span></button>`;
  }
  document.getElementById('intel-list').innerHTML = html;
}

// ── PLANETS ────────────────────────────────────────────────
function renderPlanets() {
  const el = document.getElementById('planet-list');
  const visSys = Object.keys(G.systems).filter(k => G.systems[k].unlocked);
  let html = '';
  visSys.forEach(sys => {
    const inSys = G.planets.filter(p => p.system === sys);
    const unlocked = inSys.filter(p => p.unlocked);
    const nextLocked = inSys.filter(p => !p.unlocked).sort((a, b) => a.unlockCost - b.unlockCost)[0];
    [...unlocked, ...(nextLocked ? [nextLocked] : [])].forEach(p => {
      const dpips = Array.from({length: 5}, (_, d) => `<span class="dpip ${d < p.danger ? 'd' + p.danger : ''}"></span>`).join('');
      if (!p.unlocked) {
        const pct = Math.min(100, G.woolong / p.unlockCost * 100);
        html += `<div class="planet-card locked">
          <div class="p-name">${p.name} <span class="rbadge">locked</span></div>
          <div class="p-sub">${p.sub}</div>
          <button class="btn" style="margin-top:5px;font-size:11px;" onclick="unlockPlanet('${p.id}')" ${G.woolong < p.unlockCost ? 'disabled' : ''}>${fmt(p.unlockCost)}₩ unlock</button>
          <div class="mini-bar" style="margin-top:3px;"><div class="mini-bar-fill" style="width:${pct}%"></div></div>
        </div>`;
      } else {
        html += `<div class="planet-card${p.active ? ' active' : ''}" onclick="selectPlanet('${p.id}')">
          <div class="p-name">${p.name}${p.races.map(r => `<span class="rbadge">${r}</span>`).join('')}</div>
          <div class="p-sub">${p.sub}</div>
          <div class="p-stats">
            <div class="pst"><b>${fmt(p.pop) || '?'}</b> pop</div>
            <div class="pst"><b>${p.trade.toFixed(1)}×</b> trade</div>
            <div class="pst"><span class="danger-pips">${dpips}</span></div>
          </div>
        </div>`;
      }
    });
  });
  el.innerHTML = html;
}

function renderGalaxy() {
  document.getElementById('galaxy-map').innerHTML = Object.entries(G.systems).map(([id, s]) => `
    <div class="sys-node${!s.unlocked ? ' locked' : ''} ${G.activeSystem === id ? 'active' : ''}"
      style="left:${s.x}%;top:${s.y}%;" onclick="selectSystem('${id}')">
      <div class="sys-dot"></div>
      <div class="sys-label">${s.name}${!s.unlocked ? `<br><span style="font-size:7px;color:var(--text2)">${fmt(s.unlockCost)}₩</span>` : ''}</div>
    </div>`).join('');
  const next = Object.entries(G.systems).filter(([, s]) => !s.unlocked).sort((a, b) => a[1].unlockCost - b[1].unlockCost)[0];
  document.getElementById('galaxy-info').innerHTML = next
    ? `Next: <span style="color:var(--accent)">${next[1].name}</span> — ${fmt(next[1].unlockCost)}₩`
    : `<span style="color:var(--green)">All systems charted.</span>`;
}

function renderRaces() {
  document.getElementById('race-list').innerHTML = G.races.map(r =>
    r.known
      ? `<div class="race-item"><div class="race-name">${r.name}</div><div class="race-desc">${r.desc}</div></div>`
      : `<div class="race-item"><div class="race-unk">??? — Signal detected. Source unverified.</div></div>`
  ).join('');
}

// ── EVENTS ─────────────────────────────────────────────────
function renderEvents() {
  const el = document.getElementById('event-container');
  if (!G.events.length) { el.innerHTML = ''; return; }
  el.innerHTML = G.events.map((ev, i) => `
    <div class="ev-card${ev.urgent ? ' urgent' : ''}${ev.timeLeft !== undefined && ev.timeLeft < 7 ? ' critical' : ''}">
      <div class="ev-title">${ev.title}</div>
      ${ev.timeLeft !== undefined ? `<div class="ev-timer">⏱ ${Math.ceil(ev.timeLeft)}s</div>` : ''}
      <div class="ev-desc">${ev.desc}</div>
      <div class="ev-btns">${ev.choices.map((c, j) => `<button class="btn" onclick="resolveEvent(${i},${j})">${c.label}</button>`).join('')}</div>
    </div>`).join('');
}

// ── MILESTONES ─────────────────────────────────────────────
function renderMilestones() {
  const cats = ['earn', 'crew', 'ship', 'explore', 'prestige'];
  const catNames = { earn: 'Income', crew: 'Crew', ship: 'Ship', explore: 'Exploration', prestige: 'Prestige' };
  let html = '';
  cats.forEach(cat => {
    const ms = MS_DEFS.filter(m => m.cat === cat);
    if (!ms.length) return;
    html += `<div class="ms-cat">${catNames[cat]}</div>`;
    ms.forEach(m => {
      const done = seenMs.has(m.id);
      let prog = '';
      if (!done) {
        if (m.id.startsWith('e') && !m.id.startsWith('ev')) {
          const t = parseFloat(m.id.slice(1).replace('m', '000000').replace('k', '000'));
          if (!isNaN(t)) prog = fmt(G.totalEarned) + '/' + fmt(t);
        } else if (/^c\d/.test(m.id)) {
          const t = parseInt(m.id.slice(1));
          if (!isNaN(t)) prog = G.crew.length + '/' + t;
        }
      }
      html += `<div class="ms-entry">
        <span class="ms-name${done ? ' done' : ''}">${m.label}</span>
        <span class="${done ? 'log-good' : 'ms-prog'}">${done ? '✓' : (m.reward ? m.reward : prog)}</span>
      </div>`;
    });
  });
  document.getElementById('milestone-list').innerHTML = html;
}

// ── STATS ──────────────────────────────────────────────────
function renderStatsList() {
  const p = ap();
  const supMult = getSupplyMult();
  const heatPen = getHeatWpsPenalty();
  const effectiveWps = G.wps * supMult * heatPen;
  document.getElementById('stats-list').innerHTML = `
    <div class="stat-row"><span class="stat-label">Woolong</span><span class="stat-val warn">${fmt(G.woolong)}₩</span></div>
    <div class="stat-row"><span class="stat-label">Total earned</span><span class="stat-val">${fmt(G.totalEarned)}₩</span></div>
    <div class="stat-row"><span class="stat-label">Passive /s</span><span class="stat-val good">${effectiveWps.toFixed(2)}/s</span></div>
    <div class="stat-row"><span class="stat-label">Supply mult</span><span class="stat-val ${supMult > 0.7 ? 'good' : supMult > 0.4 ? 'warn' : 'bad'}">${Math.round(supMult * 100)}%</span></div>
    <div class="stat-row"><span class="stat-label">Heat penalty</span><span class="stat-val ${heatPen >= 1 ? 'good' : heatPen > 0.8 ? 'warn' : 'bad'}">${Math.round(heatPen * 100)}% WPS</span></div>
    <div class="stat-row"><span class="stat-label">Fuel regen</span><span class="stat-val fuel">+${G.fuelRegen.toFixed(1)}/s</span></div>
    <div class="stat-row"><span class="stat-label">Trade bonus</span><span class="stat-val warn">+${Math.round(G.tradeBonus * 100)}%</span></div>
    <div class="stat-row"><span class="stat-label">Trade ×</span><span class="stat-val warn">${G.tradeMult}×</span></div>
    <div class="stat-row"><span class="stat-label">Bounty ×</span><span class="stat-val warn">${G.huntMult.toFixed(2)}×</span></div>
    <div class="stat-row"><span class="stat-label">Heat</span><span class="stat-val ${G.heat > 60 ? 'bad' : G.heat > 30 ? 'warn' : 'good'}">${Math.floor(G.heat)} — ${HEAT_RANKS[getHeatRank()]}</span></div>
    <div class="stat-row"><span class="stat-label">Location</span><span class="stat-val">${p.name}</span></div>
    <div class="stat-row"><span class="stat-label">Crew</span><span class="stat-val">${G.crew.length}/${G.crewCap}</span></div>
    <div class="stat-row"><span class="stat-label">Prestige runs</span><span class="stat-val purple">${G.prestigeCount}</span></div>
    <div class="stat-row"><span class="stat-label">Drift Points</span><span class="stat-val purple">${dp}</span></div>
    <div class="stat-row"><span class="stat-label">Play time</span><span class="stat-val">${ft(G.tick)}</span></div>
  `;
}

// ── PRESTIGE UPGRADES ──────────────────────────────────────
function renderPrestigeList() {
  if (dp === 0 && G.prestigeCount === 0) {
    document.getElementById('prestige-list').innerHTML = '<div style="font-size:11px;color:var(--text2);padding:6px 0;line-height:1.9;">Drift Points earned by Scattering.<br>Unlock Prestige at 10M₩ total.</div>';
    return;
  }
  let html = `<div style="font-size:11px;color:var(--text1);margin-bottom:7px;">Available: <b style="color:var(--purple)">${dp} dp</b></div>`;
  PRESTIGE_UPS.forEach(p => {
    if (!p.owned && p.req && !PRESTIGE_UPS.find(x => x.id === p.req)?.owned) return;
    const can = !p.owned && dp >= p.cost;
    html += `<div class="pu-card${p.owned ? ' owned' : ''}">
      <div class="pu-name">${p.name}${p.owned ? ' <span style="color:var(--green);font-size:9px;">✓</span>' : ''}</div>
      <div class="pu-desc">${p.desc}</div>
      <div class="pu-cost">${p.owned ? 'acquired' : 'Cost: ' + p.cost + ' dp'}</div>
      ${!p.owned ? `<button class="btn" style="margin-top:4px;font-size:11px;" onclick="buyDrift('${p.id}')" ${can ? '' : 'disabled'}>${can ? 'Acquire' : 'Need ' + p.cost + ' dp'}</button>` : ''}
    </div>`;
  });
  document.getElementById('prestige-list').innerHTML = html;
}

// ── GOAL / HINT ────────────────────────────────────────────
function updateGoal() {
  const g = GOALS.find(g => !g.check());
  if (!g) {
    document.getElementById('goal-text').textContent = 'All goals complete.';
    document.getElementById('goal-sub').textContent = '';
    document.getElementById('goal-fill').style.width = '100%';
    return;
  }
  document.getElementById('goal-text').textContent = '▶ ' + g.text;
  document.getElementById('goal-sub').textContent = g.sub;
  const t = g.t(), c = g.c();
  document.getElementById('goal-fill').style.width = (t === 1 ? (c >= 1 ? 100 : 0) : Math.min(100, c / t * 100)) + '%';
}

let shownH = new Set(), lastH = '';
function updateHint() {
  const h = HINTS.find(x => !shownH.has(x.id) && x.check());
  const el = document.getElementById('hint-text');
  if (h && h.id !== lastH) { lastH = h.id; el.textContent = '› ' + h.text; }
  else if (!h && lastH) { shownH.add(lastH); lastH = ''; el.textContent = ''; }
}

// ── MASTER RENDER ──────────────────────────────────────────
function renderStats() {
  document.getElementById('woolong-display').textContent = fmt(G.woolong) + ' ₩';
  document.getElementById('wps-display').textContent = (G.wps * getSupplyMult() * getHeatWpsPenalty()).toFixed(1);
  document.getElementById('btn-hunt').disabled = false;
  document.getElementById('btn-trade').disabled = G.fuel < 8;
  document.getElementById('btn-salvage').disabled = G.fuel < 4;
  renderTechTree(); renderIntel(); renderPlanets(); renderStatsList();
  updateHint(); updateGoal(); renderMilestones(); renderBuildings();
  renderCrewList(); renderHireList(); updateCrewCapDots();
  updateActionYields();
  document.getElementById('reroll-cost-lbl').textContent = fmt(G.rerollCost) + '₩';
}

function renderAll() {
  renderHireList(); renderCrewList(); renderBuildings();
  renderPlanets(); renderGalaxy(); renderRaces();
  renderTechTree(); renderIntel(); renderStats();
  renderEvents(); renderPrestigeList(); renderMilestones();
  renderArtifacts(); updateCrewCapDots();
  updateFuelDisplay(); updateSupplyDisplay(); updateHeatDisplay();
  updateActionYields();
}

// ── TABS ───────────────────────────────────────────────────
const TG = {
  ship: ['actions', 'crew', 'buildings', 'stats'],
  nav:  ['planets', 'galaxy', 'races', 'milestones'],
  res:  ['tech', 'intel', 'prestige', 'artifacts'],
};
function switchTab(g, t) {
  TG[g].forEach(x => {
    const s = document.getElementById(g + '-' + x);
    const b = document.getElementById('tab-' + g + '-' + x);
    if (s) s.classList.toggle('visible', x === t);
    if (b) b.classList.toggle('active', x === t);
  });
}
