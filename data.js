// ═══════════════════════════════════════════════════════════
// data.js — Static game data: races, buildings, tech, intel,
//           planets, systems, events, milestones, prestige
// ═══════════════════════════════════════════════════════════

// ── RACES ──────────────────────────────────────────────────
const RACES = {
  human: {
    label: 'Human', tag: 'human',
    wpsBase: [0.35, 0.65],
    bonuses: { tradeBonus: 0.05 },
    hp: 80,
    flavors: ['Drifter from Mars','Ex-ISSP contractor','Belt miner, retired','Former trader, no ship'],
    desc: 'Colonial standard. Reliable, adaptable, forgettable.',
  },
  syndicate: {
    label: 'Red Dragon', tag: 'syndicate',
    wpsBase: [0.55, 1.1],
    bonuses: { huntMult: 0.12, heatResist: 0.1 },
    hp: 90,
    flavors: ['Red Dragon exile','Former enforcer','Syndicate dropout','Contract killer, between jobs'],
    desc: 'Criminal lineage. High risk, higher reward. They know heat.',
  },
  issp: {
    label: 'ISSP', tag: 'issp',
    wpsBase: [0.45, 0.85],
    bonuses: { eventShield: 0.18, salvageBonus: 0.08 },
    hp: 110,
    flavors: ['ISSP deserter','Disgraced detective','Former forensics','Anti-crime unit, defected'],
    desc: 'Police background. Defensive. Their presence cools heat.',
  },
  trader: {
    label: 'Trader Guild', tag: 'trader',
    wpsBase: [0.4, 0.75],
    bonuses: { tradeBonus: 0.1, fuelBonus: 0.05 },
    hp: 70,
    flavors: ['Guild navigator, debt-ridden','Merchant, ship impounded','Smuggler with references','Trade route analyst'],
    desc: 'Commerce specialists. Efficient with fuel. Trade amplified.',
  },
  unknown: {
    label: 'Unknown', tag: 'unknown',
    wpsBase: [0.75, 1.6],
    bonuses: { wpsMulti: 0.07, supplyBonus: 0.05 },
    hp: 120,
    flavors: ['Signal anomaly, humanoid','Unregistered lifeform','Deep-space find','Origin: classified'],
    desc: "Non-human. Unusual abilities. Don't ask.",
  },
};

// ── BUILDINGS ──────────────────────────────────────────────
const BUILDING_DEFS = [
  {
    id: 'hangar', name: 'Crew Quarters', cat: 'crew',
    desc: '+2 crew cap per level. Someone has to sleep somewhere.',
    baseCost: 300, costMult: 2.2, max: 6, owned: 0,
    effect: () => { G.crewCap += 2; },
    synergyNote: '3× + 3× Fuel Depot → fuel consumption -20%',
  },
  {
    id: 'fuel_depot', name: 'Fuel Depot', cat: 'logistics',
    desc: '+50 fuel cap. +0.5 fuel/s passive regen per level.',
    baseCost: 500, costMult: 2.5, max: 4, owned: 0,
    effect: () => { G.fuelCap += 50; G.fuelRegen += 0.5; },
    synergyNote: '3× + 3× Crew Quarters → fuel consumption -20%',
  },
  {
    id: 'supply_bay', name: 'Supply Cache', cat: 'logistics',
    desc: '+50 supply cap. Supply decays 15% slower per level.',
    baseCost: 700, costMult: 2.8, max: 4, owned: 0,
    effect: () => { G.supplyCap += 50; G.supplyDecayMult = Math.max(0.2, G.supplyDecayMult - 0.15); },
    synergyNote: '4× + Armory → crew take 0 supply damage in events',
  },
  {
    id: 'black_mkt', name: 'Black Market Terminal', cat: 'trade',
    desc: 'Salvage value +50% per level. Unlocks black market.',
    baseCost: 1200, costMult: 3.5, max: 3, owned: 0,
    effect: () => { G.salvageMult += 0.5; },
    synergyNote: '3× + Trading Post → trade+salvage income ×1.5',
  },
  {
    id: 'signal', name: 'Signal Tower', cat: 'combat',
    desc: 'Enables auto-hunt. Each level reduces interval by 1.5s.',
    baseCost: 600, costMult: 2.0, max: 5, owned: 0,
    effect: (n) => { if (n === 1) { G.autohunt = true; G.autohuntInterval = 10; } else { G.autohuntInterval = Math.max(4, G.autohuntInterval - 1.5); } },
    synergyNote: '5× + Armory → auto-hunt crits sometimes',
  },
  {
    id: 'med_bay', name: 'Medical Bay', cat: 'crew',
    desc: '+0.5 HP/s crew regen per level. Injured crew recover.',
    baseCost: 900, costMult: 3.0, max: 3, owned: 0,
    effect: () => { G.crewRegen += 0.5; },
    synergyNote: '3× + Crew Quarters → crew never fully die (1 HP floor)',
  },
  {
    id: 'shield', name: 'Heat Dissipator', cat: 'combat',
    desc: 'Heat decays 50% faster per level. Fewer ISSP events.',
    baseCost: 1500, costMult: 3.5, max: 3, owned: 0,
    effect: () => { G.heatDecayBonus += 0.5; },
    synergyNote: '3× → auto-lay-low triggers at 90+ heat',
  },
  {
    id: 'trading_post', name: 'Trading Post', cat: 'trade',
    desc: 'Trade run income ×1.4 per level.',
    baseCost: 2000, costMult: 4.0, max: 4, owned: 0,
    effect: () => { G.tradeMult *= 1.4; },
    synergyNote: '4× + Black Market × 3 → trade+salvage income ×1.5',
  },
  {
    id: 'armory', name: 'Armory', cat: 'combat',
    desc: 'Bounty yield +30%. Crew take 20% less event damage.',
    baseCost: 2500, costMult: 3.8, max: 3, owned: 0,
    effect: () => { G.huntMult *= 1.3; G.crewDmgReduce = (G.crewDmgReduce || 0) + 0.2; },
    synergyNote: '3× + Medical Bay × 3 → crew never fully die',
  },
];

// ── TECH TREE NODES ────────────────────────────────────────
// Each node: id, name, shortDesc, fullDesc, cost, branch, tier, x, y, requires[], effect
// 3 branches: nav (blue), combat (red), trade (orange)
// More nodes per branch for fuller tree
const TECH_NODES = [
  // ── NAV branch (left column x≈28) ──
  { id:'nav1',    name:'Nav Charts I',    shortDesc:'+20% trade',
    fullDesc:'Improved navigation charts boost all trade income by 20%. Foundation of every good route.',
    cost:300,   branch:'nav',   tier:0, x:28,  y:28,  requires:[],
    effect:()=>{ G.tradeBonus+=0.20; } },
  { id:'engine1', name:'Ion Drive',       shortDesc:'Salvage +80%',
    fullDesc:'Upgraded thruster efficiency. Approach debris fields faster, strip more before patrol arrives. Salvage yield +80%.',
    cost:900,   branch:'nav',   tier:1, x:28,  y:100, requires:['nav1'],
    effect:()=>{ G.salvageBonus+=0.8; } },
  { id:'scan1',   name:'Deep Scanner',    shortDesc:'Unlocks ISSP contact + Vesta-6',
    fullDesc:'Long-range scanner array. Locates Vesta-6 anomaly. Locks ISSP communication frequency — useful for bribes and warnings.',
    cost:2500,  branch:'nav',   tier:2, x:28,  y:172, requires:['engine1'],
    effect:()=>{ G.races[2].known=true; notify('ISSP freq locked.','info'); renderRaces(); } },
  { id:'nav2',    name:'Nav Charts II',   shortDesc:'+30% trade · Proxima',
    fullDesc:'Extended charts covering Proxima Centauri system. +30% trade income. New planets, new money.',
    cost:7000,  branch:'nav',   tier:3, x:28,  y:244, requires:['scan1'],
    effect:()=>{ G.tradeBonus+=0.30; G.systems.proxima.unlocked=true; notify('Proxima charted.','good'); renderGalaxy(); } },
  { id:'fuel_sys',name:'Fuel Optimizer',  shortDesc:'Fuel consumption -30%',
    fullDesc:'Remapped fuel injection system. All fuel-consuming actions cost 30% less. Your range effectively expands by 43%.',
    cost:5000,  branch:'nav',   tier:2, x:28,  y:172, requires:['engine1'],
    effect:()=>{ G.fuelConsumeMult = (G.fuelConsumeMult||1)*0.7; },
    altTier: true }, // second node at tier 2 — placed right of scan1
  { id:'ai1',     name:'Ship AI',         shortDesc:'Auto-salvage every 12s',
    fullDesc:'Prototype AI handles salvage runs autonomously. Every 12 seconds it processes a debris field while you focus elsewhere.',
    cost:35000, branch:'nav',   tier:4, x:28,  y:316, requires:['nav2'],
    effect:()=>{ G.aiSalvage=true; notify('Ship AI online.','good'); } },

  // ── COMBAT branch (center x≈95) ──
  { id:'hull1',   name:'Hull Plating',    shortDesc:'Crew -40% event damage',
    fullDesc:'Reinforced hull panels reduce shrapnel and blast damage. Crew take 40% less damage from all hostile events.',
    cost:800,   branch:'combat',tier:0, x:95,  y:28,  requires:[],
    effect:()=>{ G.crewDmgReduce=(G.crewDmgReduce||0)+0.4; } },
  { id:'wep1',    name:'Weapons Mod I',   shortDesc:'Bounty ×1.5',
    fullDesc:'Upgraded sidearms and ship weapons. Target compliance improves significantly. Bounty yield ×1.5.',
    cost:2000,  branch:'combat',tier:1, x:95,  y:100, requires:['hull1'],
    effect:()=>{ G.huntMult*=1.5; } },
  { id:'cloak',   name:'Cloaking Device', shortDesc:'Bounty ×2 · Heat decay +30%',
    fullDesc:'Military-grade active camouflage. Run silent, run deep. Bounty yield ×2. Heat dissipates 30% faster — ISSP has trouble tracking you.',
    cost:12000, branch:'combat',tier:2, x:95,  y:172, requires:['wep1'],
    effect:()=>{ G.huntMult*=2; G.heatDecayBonus+=0.3; notify('Running silent.','good'); } },
  { id:'warp1',   name:'Warp Drive',      shortDesc:'Crew passive +40%',
    fullDesc:'FTL-capable warp drive. Crew can cover more ground, take more contracts, run more routes. All crew passive income +40%.',
    cost:18000, branch:'combat',tier:3, x:95,  y:244, requires:['cloak'],
    effect:()=>{ G.crew.forEach(c=>{ const b=c.wpsContrib*0.4; G.wps+=b; c.wpsContrib+=b; }); notify('Warp online.','good'); } },
  { id:'counter', name:'Counter-Intel',   shortDesc:'ISSP events cost -50%',
    fullDesc:'Reverse-engineered ISSP scanner codes. Their checkpoints lose half their leverage. All ISSP-triggered costs halved.',
    cost:8000,  branch:'combat',tier:2, x:95,  y:172, requires:['wep1'],
    effect:()=>{ G.prestigeData.isspBypass=true; notify('Counter-intel active.','good'); },
    altTier: true },
  { id:'wep2',    name:'Weapons Mod II',  shortDesc:'Bounty ×2 · Heat resist',
    fullDesc:'Railgun mounts and plasma cutters. Targets don\'t argue. Bounty ×2. Heat resistance from sheer intimidation — patrols avoid you.',
    cost:60000, branch:'combat',tier:4, x:95,  y:316, requires:['warp1'],
    effect:()=>{ G.huntMult*=2; G.heatDecayBonus+=0.5; } },

  // ── TRADE branch (right x≈162) ──
  { id:'trade1',  name:'Trade Network',   shortDesc:'+15% trade bonus',
    fullDesc:'Established trader contacts across Sol system. All trade income +15%. Foundation of any profitable operation.',
    cost:500,   branch:'trade', tier:0, x:162, y:28,  requires:[],
    effect:()=>{ G.tradeBonus+=0.15; } },
  { id:'market1', name:'Market Access I', shortDesc:'Trade runs ×1.8',
    fullDesc:'Premium market access. Your cargo sells for 80% more. Buyers compete for your shipments.',
    cost:1500,  branch:'trade', tier:1, x:162, y:100, requires:['trade1'],
    effect:()=>{ G.tradeMult*=1.8; } },
  { id:'supply_net',name:'Supply Network',shortDesc:'Supply decays 40% slower',
    fullDesc:'Network of supply depots across the system. Crew provisioning becomes dramatically more efficient.',
    cost:3000,  branch:'trade', tier:1, x:162, y:100, requires:['trade1'],
    effect:()=>{ G.supplyDecayMult=Math.max(0.1, G.supplyDecayMult*0.6); },
    altTier: true },
  { id:'guild1',  name:'Guild Alliance',  shortDesc:'Sirius Belt · Trader Guild',
    fullDesc:'Full membership in the Trader Guild. Sirius Belt system unlocked. Trader Guild race revealed. Guild trade routes accessible.',
    cost:18000, branch:'trade', tier:2, x:162, y:172, requires:['market1'],
    effect:()=>{ G.systems.sirius.unlocked=true; G.races[3].known=true; notify('Sirius Belt charted.','good'); renderGalaxy(); } },
  { id:'market2', name:'Market Access II',shortDesc:'Trade runs ×2.5',
    fullDesc:'Elite trading status. Merchants seek you out. Your routes are priority. Trade income ×2.5.',
    cost:45000, branch:'trade', tier:3, x:162, y:244, requires:['guild1'],
    effect:()=>{ G.tradeMult*=2.5; } },
  { id:'megacorp', name:'Megacorp Ties',  shortDesc:'Trade ×4 · Supply +2/s',
    fullDesc:'Formal contract with the Ganymede megacorporations. Trade income ×4. Supply shipments arrive automatically: +2/s.',
    cost:150000,branch:'trade', tier:4, x:162, y:316, requires:['market2'],
    effect:()=>{ G.tradeMult*=4; G.supplyRegen+=2; } },
];

// Position altTier nodes slightly offset
(()=>{
  // fuel_sys sits beside scan1 at tier2 nav
  const fuelSys = TECH_NODES.find(n=>n.id==='fuel_sys');
  if(fuelSys){ fuelSys.x=62; fuelSys.y=172; }
  // counter-intel beside cloak at tier2 combat
  const counter = TECH_NODES.find(n=>n.id==='counter');
  if(counter){ counter.x=128; counter.y=172; }
  // supply_net beside market1 at tier1 trade
  const sn = TECH_NODES.find(n=>n.id==='supply_net');
  if(sn){ sn.x=162; sn.y=136; }
})();

// ── INTEL ──────────────────────────────────────────────────
const INTEL = [
  { id:'i1', name:'Bounty Network',
    desc:'Auto-hunt every 8s.',
    quality:'AUTOMATION',
    qualityDesc:'Passive income source. No fuel cost, no action required. Scales with crew and planet danger.',
    cost:400, done:false,
    eff:()=>{ G.autohunt=true; G.autohuntInterval=8; notify('Bounty network.','good'); } },
  { id:'i2', name:'Trade Route Data',
    desc:'Trade runs ×2.',
    quality:'MULTIPLIER',
    qualityDesc:'Doubles all trade income permanently. Stacks with all other trade bonuses multiplicatively.',
    cost:700, done:false,
    eff:()=>{ G.tradeMult*=2; notify('Trade doubled.','good'); } },
  { id:'i3', name:'Black Market',
    desc:'Salvage ×3.',
    quality:'MULTIPLIER',
    qualityDesc:'Triples salvage value permanently. Black market buyers pay more, no questions asked.',
    cost:1800, done:false,
    eff:()=>{ G.salvageMult*=3; notify('Black market.','good'); } },
  { id:'i4', name:'Syndicate Contact',
    desc:'Negotiate action unlocked. Red Dragon revealed.',
    quality:'UNLOCK',
    qualityDesc:'Opens Negotiate action (60₩ cost, ~400-1000₩ return). Reveals Red Dragon Syndicate — opens Syndicate crew hires and events.',
    cost:3000, done:false,
    eff:()=>{ G.races[1].known=true; G.negotiate=true; document.getElementById('btn-negotiate').style.display=''; notify('Red Dragon contact.','good'); renderRaces(); } },
  { id:'i5', name:'Crew Network',
    desc:'Recruit reroll cost -60%.',
    quality:'COST REDUCTION',
    qualityDesc:'Underground crew recruitment network slashes reroll fees. Access better candidates cheaper, more often.',
    cost:5000, done:false,
    eff:()=>{ G.rerollCost=Math.floor(G.rerollCost*0.4); notify('Crew network.','good'); } },
  { id:'i6', name:'Fuel Black Market',
    desc:'Buy 50 fuel for 100₩ anytime.',
    quality:'RESOURCE',
    qualityDesc:'Unlocks the ability to purchase fuel directly. Fuel becomes a resource you can buy rather than wait for. Critical for aggressive play.',
    cost:800, done:false,
    eff:()=>{ notify('Fuel market open.','good'); } },
  { id:'i7', name:'Supply Network',
    desc:'Buy 50 supply for 150₩ anytime.',
    quality:'RESOURCE',
    qualityDesc:'Emergency supply purchasing. Prevents crew efficiency penalties when supply runs low. The Bebop fridge stays (mostly) stocked.',
    cost:1000, done:false,
    eff:()=>{ notify('Supply market open.','good'); } },
  { id:'i8', name:'ISSP Bypass Codes',
    desc:'ISSP event costs -50%.',
    quality:'MITIGATION',
    qualityDesc:'Stolen ISSP scanner keys. All ISSP checkpoint costs halved. Bribes become trivial. Heat events from ISSP occur less frequently.',
    cost:8000, done:false,
    eff:()=>{ G.isspBypass=true; notify('ISSP bypass.','good'); } },
  { id:'i9', name:'Unknown Frequency',
    desc:'Alien race revealed. Passive WPS +20%.',
    quality:'DISCOVERY',
    qualityDesc:'Decoded the alien signal. Unknown Entity revealed — opens unique crew hires. Decoding process boosted all crew efficiency by 20%.',
    cost:40000, done:false, req:'i4',
    eff:()=>{ G.races[4].known=true; G.wps*=1.2; notify('Unknown contact.','good'); renderRaces(); } },
];

// ── PLANETS ────────────────────────────────────────────────
const PLANETS_INIT = [
  {id:'mars',    name:'Mars',      sub:'Terraformed colony. The old red.',          system:'sol',    pop:120000,trade:1.0,danger:1,unlocked:true, unlockCost:0,    races:['Human'],            active:true },
  {id:'ganymede',name:'Ganymede',  sub:'Agricultural moon. Bell peppers.',          system:'sol',    pop:50000, trade:0.8,danger:1,unlocked:true, unlockCost:0,    races:['Human'],            active:false},
  {id:'titan',   name:'Titan',     sub:'Industrial hub. Syndicate adjacent.',       system:'sol',    pop:80000, trade:1.3,danger:2,unlocked:false,unlockCost:500,  races:['Human','Syndicate'],active:false},
  {id:'callisto',name:'Callisto',  sub:'ISSP military post. They watch.',           system:'sol',    pop:10000, trade:0.6,danger:3,unlocked:false,unlockCost:1500, races:['ISSP'],             active:false},
  {id:'vesta6',  name:'Vesta-6',   sub:'Anomalous signal. No registered pop.',      system:'sol',    pop:0,     trade:0.2,danger:4,unlocked:false,unlockCost:6000, races:['???'],              active:false},
  {id:'proxb',   name:'Prox-B',    sub:'Barren rock. Good for hiding.',             system:'proxima',pop:5000,  trade:0.9,danger:3,unlocked:false,unlockCost:10000,races:['Human','Syndicate'],active:false},
  {id:'proxc',   name:'Prox-C',    sub:'Underground colony. No questions.',         system:'proxima',pop:30000, trade:1.5,danger:2,unlocked:false,unlockCost:15000,races:['Human'],            active:false},
  {id:'siriusd', name:'Sirius-D',  sub:'Trader Guild waystation.',                  system:'sirius', pop:200000,trade:2.2,danger:2,unlocked:false,unlockCost:25000,races:['Human','Trader'],   active:false},
  {id:'keplera', name:'Kepler-A',  sub:'Unknown civilisation. Do not hail.',        system:'kepler', pop:0,     trade:1.8,danger:5,unlocked:false,unlockCost:70000,races:['???'],              active:false},
  {id:'vega1',   name:'Vega Prime',sub:'Frontier outpost. End of the map.',         system:'vega',   pop:2000,  trade:1.1,danger:4,unlocked:false,unlockCost:150000,races:['Human','Unknown'], active:false},
];

const SYSTEMS_INIT = {
  sol:     {name:'Sol System',      x:48,y:52,unlocked:true, unlockCost:0},
  proxima: {name:'Proxima Centauri',x:74,y:28,unlocked:false,unlockCost:8000},
  sirius:  {name:'Sirius Belt',     x:24,y:26,unlocked:false,unlockCost:20000},
  kepler:  {name:'Kepler Expanse',  x:72,y:74,unlocked:false,unlockCost:60000},
  vega:    {name:'Vega Frontier',   x:14,y:68,unlocked:false,unlockCost:200000},
};

const RACES_LIST = [
  {id:'human',    name:'Human',               desc:'Standard colonial population. Reliable, predictable. Most of the belt.',            known:true },
  {id:'syndicate',name:'Red Dragon Syndicate', desc:"Criminal cartel. Dangerous to know. More dangerous to owe.",                       known:false},
  {id:'issp',     name:'ISSP',                 desc:"Inter Solar System Police. Ally or enemy, depending on your cargo bay.",            known:false},
  {id:'trader',   name:'Trader Guild',          desc:'Independent merchants. They control the routes. They know it.',                    known:false},
  {id:'unknown',  name:'Unknown Entity',        desc:"Non-human. Deep space. The scanners don't agree on what they're reading.",         known:false},
];

// ── EVENTS ─────────────────────────────────────────────────
// Event payouts scale with G.totalEarned via getEventScale()
const EVENT_POOL = [
  { id:'ev_dragon', title:'Red Dragon Sighting',
    desc:"A syndicate freighter drifting nearby. Could be a trap. Could be money.",
    urgent:false,
    choices:[
      {label:'Board it (risk)',fn:(s)=>{ addHeat(10); if(Math.random()>0.4){earn(Math.floor(700*s),'Freighter cleared.');}else{loseW(Math.floor(G.woolong*0.08),'Ambushed: ');crewHit(25,'Red Dragon');} }},
      {label:'Ignore',fn:()=>addLog('You watch it drift past.','warn')},
    ]},
  { id:'ev_issp', title:'ISSP Checkpoint',
    desc:"Police frigate scanning all traffic. Your manifest is... incomplete.",
    urgent:true, timeLimit:18,
    choices:[
      {label:'Bribe (-150₩)',fn:(s)=>{ const cost=Math.floor(150*Math.min(s,3)); if(G.woolong>=cost){G.woolong-=cost;addLog('Bribed through.','warn');}else{loseW(100,'Fine: ');addHeat(15);} }},
      {label:'Comply (slow)',fn:()=>{ addLog('Inspection passed. Lost time.','warn'); G.woolong=Math.max(0,G.woolong-50); }},
      {label:'Run (heat+risk)',fn:()=>{ addHeat(20); if(Math.random()>0.45){addLog("Escaped. ISSP won't forget.",'warn');}else{loseW(250,'Caught: ');crewHit(35,'ISSP pursuit');} }},
    ]},
  { id:'ev_derelict', title:'Derelict Freighter',
    desc:'Abandoned hauler, still pressurized. Treasure or trap.',
    urgent:false,
    choices:[
      {label:'Full salvage',fn:(s)=>{ if(G.fuel>=6){consumeFuel(6);earn(Math.floor(350*s),'Derelict stripped.');}else{earn(Math.floor(100*s),'Partial salvage.');} }},
      {label:'Quick grab',fn:(s)=>earn(Math.floor(120*s),'Quick salvage.')},
      {label:'Leave it',fn:()=>addLog('Some things are better untouched.')},
    ]},
  { id:'ev_lead', title:'Anonymous Bounty Lead',
    desc:'High-value target, no verification. These go wrong as often as they go right.',
    urgent:true, timeLimit:14,
    choices:[
      {label:'Pursue (high risk)',fn:(s)=>{ addHeat(15); if(Math.random()>0.35){earn(Math.floor(1500*s),'Target apprehended.');}else{loseW(150,'Trap: ');crewHit(30,'Bounty trap');} }},
      {label:'Verify first (safe)',fn:(s)=>earn(Math.floor(500*s),'Verified lead.')},
      {label:'Pass',fn:()=>addLog('Too anonymous. You pass.')},
    ]},
  { id:'ev_refugee', title:'Refugee Vessel',
    desc:'Overcrowded transport, failing life support.',
    urgent:false,
    choices:[
      {label:'Give fuel (-40)',fn:()=>{ if(G.fuel>=40){G.fuel-=40; G.wps*=1.02; addLog('Fuel donated. Crew morale up.','good');}else addLog('Not enough fuel.','bad'); }},
      {label:'Give supplies (-30)',fn:(s)=>{ if(G.supply>=30){G.supply-=30;earn(Math.floor(200*s),'Grateful payout.');addLog('Supplies shared.','good');}else addLog('No supplies.','bad'); }},
      {label:'Ignore',fn:()=>addLog('You look away.')},
    ]},
  { id:'ev_engine', title:'Engine Malfunction',
    desc:'Coolant leak in the port thruster. Patch it now or cascade.',
    urgent:true, timeLimit:22,
    choices:[
      {label:'Emergency patch (-250₩)',fn:()=>{ if(G.woolong>=250){G.woolong-=250;addLog('Patched. Nominal.','good');}else{G.wps=Math.max(0,G.wps*0.7);addLog("Couldn't patch. Passive -30%.",'bad');} }},
      {label:'Fuel bypass (-60 fuel)',fn:()=>{ if(G.fuel>=60){consumeFuel(60);addLog('Fuel bypass held.','warn');}else{G.wps*=0.8;addLog('Insufficient fuel. Degraded.','bad');} }},
      {label:'Ignore (risk)',fn:()=>{ if(Math.random()>0.4){addLog('Held together.','warn');}else{crewHit(60,'Engine explosion');loseW(Math.floor(G.woolong*0.12),'Repairs: ');} }},
    ]},
  { id:'ev_syndicate', title:'Syndicate Offer',
    desc:'Red Dragon runner with a job. High pay, no questions asked.',
    urgent:false, requires:'syndicate',
    choices:[
      {label:'Take job (+heat)',fn:(s)=>{ earn(Math.floor(2500*s),'Syndicate job.');addHeat(20); }},
      {label:'Counter-offer',fn:(s)=>earn(Math.floor(900*s),'Negotiated rate.')},
      {label:'Decline',fn:()=>addLog('Not today.')},
    ]},
  { id:'ev_signal', title:'Unknown Signal',
    desc:"Deep-space ping on a frequency that shouldn't exist.",
    urgent:false,
    choices:[
      {label:'Investigate',fn:(s)=>{ const r=Math.random(); if(r<0.2){loseW(300,'Signal trap: ');}else if(r<0.6){earn(Math.floor((600+Math.random()*1200)*s),'Signal source.');}else{G.wps+=1.5;addLog('Alien tech. Passive +1.5/s.','good');} }},
      {label:'Log and move',fn:()=>addLog('Logged. Filed. Forgotten.')},
    ]},
  { id:'ev_beef', title:'Bell Pepper Beef',
    desc:"Jet found something in the stores. No beef, of course. Never any beef. But for a moment the Bebop smells like home.",
    urgent:false,
    choices:[
      {label:'Eat together',fn:()=>{ if(G.supply>=20){G.supply-=20;momentum=Math.min(100,momentum+35);addLog('The fridge wasn\'t empty after all. For once.','story');}else addLog('Not enough supplies.','bad'); }},
      {label:'Save it',fn:()=>addLog('You put it back. Later, maybe.')},
    ]},
  { id:'ev_heat_raid', title:'ISSP Raid',
    desc:'Three patrol frigates. They have a warrant. Your heat brought this.',
    urgent:true, timeLimit:12, heatThreshold:60,
    choices:[
      {label:'Scatter & hide (-50% heat)',fn:(s)=>{ G.heat*=0.5; loseW(Math.floor(G.woolong*0.05),'Scatter costs: '); addLog('Hid in debris field. Heat reduced.','warn'); }},
      {label:'Bribe (×3 normal)',fn:(s)=>{ const cost=Math.floor(500*Math.min(s,4)); if(G.woolong>=cost){G.woolong-=cost;G.heat*=0.3;addLog('Raid bought off.','warn');}else{loseW(G.woolong*0.3,'Raided: ');crewHit(50,'ISSP raid');G.heat*=0.5;} }},
      {label:'Fight back (risk all)',fn:(s)=>{ addHeat(15); if(Math.random()>0.6){earn(Math.floor(3000*s),'Raid repelled!');addLog('They won\'t forget this.','bad');}else{loseW(Math.floor(G.woolong*0.4),'Raid losses: ');crewHit(80,'ISSP raid');} }},
    ]},
];

// ── MILESTONES ─────────────────────────────────────────────
const MS_DEFS = [
  {id:'e1k',  cat:'earn',    label:'First Thousand',       check:()=>G.totalEarned>=1000,    reward:'+0.3/s',    story:"A thousand woolong. Almost covers the fuel bill.",       bonus:()=>{ G.wps+=0.3; }},
  {id:'e10k', cat:'earn',    label:'Running Numbers',      check:()=>G.totalEarned>=10000,   reward:'+5% all',   story:'The board is starting to make sense.',                   bonus:()=>{ G.wps*=1.05; G.huntMult*=1.05; G.tradeMult*=1.05; }},
  {id:'e100k',cat:'earn',    label:'Real Money',           check:()=>G.totalEarned>=100000,  reward:'+10% all',  story:'Real bounty hunter hours. Spike would be proud.',        bonus:()=>{ G.wps*=1.1; G.huntMult*=1.1; G.tradeMult*=1.1; }},
  {id:'e1m',  cat:'earn',    label:'The Long Haul',        check:()=>G.totalEarned>=1000000, reward:'+15% all',  story:"A million woolong and nowhere particular to spend it.",   bonus:()=>{ G.wps*=1.15; G.huntMult*=1.15; G.tradeMult*=1.15; }},
  {id:'e10m', cat:'earn',    label:'Gate of Truth',        check:()=>G.totalEarned>=10000000,reward:'Prestige',  story:"The numbers stopped meaning anything. Then they meant everything.", bonus:()=>{ document.getElementById('btn-prestige').style.display=''; }},
  {id:'c1',   cat:'crew',    label:'Not Alone',            check:()=>G.crew.length>=1,       reward:'+0.3/s',    story:"Someone else on board. The silence is different now.",   bonus:()=>{ G.wps+=0.3; }},
  {id:'c3',   cat:'crew',    label:'Skeleton Crew',        check:()=>G.crew.length>=3,       reward:'+10% hunt', story:"Three people who shouldn't trust each other. They do.",  bonus:()=>{ G.huntMult*=1.1; }},
  {id:'c5',   cat:'crew',    label:'Full Ship',            check:()=>G.crew.length>=5,       reward:'+15% pass', story:'The Bebop is loud again.',                               bonus:()=>{ G.wps*=1.15; }},
  {id:'c8',   cat:'crew',    label:'Too Many Hunters',     check:()=>G.crew.length>=8,       reward:'+20% all',  story:'This is either a crew or a problem.',                    bonus:()=>{ G.wps*=1.2; G.huntMult*=1.2; }},
  {id:'b1',   cat:'ship',    label:'First Upgrade',        check:()=>BUILDING_DEFS.some(b=>b.owned>0), reward:'+5% pass', story:'The Bebop grows.',                              bonus:()=>{ G.wps*=1.05; }},
  {id:'b5',   cat:'ship',    label:'Proper Ship',          check:()=>BUILDING_DEFS.reduce((a,b)=>a+b.owned,0)>=5, reward:'+10% all', story:'Starting to look like a real operation.', bonus:()=>{ G.wps*=1.1; G.huntMult*=1.1; }},
  {id:'p_titan',cat:'explore',label:'Titan Routes',        check:()=>G.planets.find(p=>p.id==='titan')?.unlocked, reward:'+20% trade', bonus:()=>{ G.tradeBonus+=0.2; }},
  {id:'p_prox',cat:'explore', label:'Proxima System',      check:()=>G.systems.proxima?.unlocked, reward:'+25% hunt', bonus:()=>{ G.huntMult*=1.25; }},
  {id:'p_sir', cat:'explore', label:'Sirius Belt',         check:()=>G.systems.sirius?.unlocked,  reward:'+30% all',  bonus:()=>{ G.wps*=1.3; G.huntMult*=1.3; G.tradeMult*=1.3; }},
  {id:'pr1',  cat:'prestige', label:'First Scatter',       check:()=>G.prestigeCount>=1,     reward:'Drift tree',story:'You came back. Of course you did.'},
  {id:'pr3',  cat:'prestige', label:'Three Lives',         check:()=>G.prestigeCount>=3,     reward:'Galactic',  story:'Three times and the Bebop still runs.'},
];

// ── PRESTIGE UPGRADES ──────────────────────────────────────
const PRESTIGE_UPS = [
  {id:'p_wps1',  name:'Ghost Signal',     desc:'Start each run with +2/s passive income.',    cost:1, owned:false, eff:()=>{ G.wps+=2; }},
  {id:'p_hunt1', name:'Muscle Memory',    desc:'Bounty yield +50% from run start.',            cost:1, owned:false, eff:()=>{ G.huntMult*=1.5; }},
  {id:'p_crew1', name:'Old Contacts',     desc:'First crew hire costs 0₩.',                   cost:1, owned:false, eff:()=>{ G.pdFreeFirst=true; }},
  {id:'p_start1',name:'Pocket Woolong',   desc:'Start each run with 500₩.',                   cost:1, owned:false, eff:()=>{ G.woolong+=500; }},
  {id:'p_fuel1', name:'Full Tank',        desc:'Start each run with full fuel.',               cost:1, owned:false, eff:()=>{ G.fuel=G.fuelCap; }},
  {id:'p_trade1',name:'Trade Instinct',   desc:'+30% trade income from run start.',            cost:2, owned:false, req:'p_start1', eff:()=>{ G.tradeBonus+=0.3; }},
  {id:'p_wps2',  name:'Engine Echo',      desc:'Start each run with +10/s passive.',           cost:2, owned:false, req:'p_wps1', eff:()=>{ G.wps+=10; }},
  {id:'p_heat1', name:'Cold Blooded',     desc:'Heat starts at 0 each run. Decays 2× faster.',cost:2, owned:false, eff:()=>{ G.heat=0; G.heatDecayBonus+=1; }},
  {id:'p_cap1',  name:'Remembered Routes',desc:'Titan unlocked from run start.',              cost:2, owned:false, eff:()=>{ const p=G.planets.find(x=>x.id==='titan'); if(p) p.unlocked=true; }},
  {id:'p_hire1', name:'Crew Discount',    desc:'All hire costs -30%.',                        cost:2, owned:false, eff:()=>{ G.pdHireCostMult=0.7; }},
  {id:'p_supply1',name:'Iron Stomach',    desc:'Supply decays 50% slower each run.',          cost:2, owned:false, eff:()=>{ G.supplyDecayMult*=0.5; }},
  {id:'p_wps3',  name:'Drift Current',    desc:'Passive WPS +5% per prestige run.',           cost:3, owned:false, req:'p_wps2', eff:()=>{ G.wps*=1+(G.prestigeCount*0.05); }},
  {id:'p_all1',  name:'Veteran Instinct', desc:'+25% all income.',                            cost:4, owned:false, eff:()=>{ G.wps*=1.25; G.huntMult*=1.25; G.tradeMult*=1.25; }},
  {id:'p_prox1', name:'Known Territories',desc:'Proxima Centauri unlocked from run start.',   cost:4, owned:false, eff:()=>{ G.systems.proxima.unlocked=true; }},
  {id:'p_bld1',  name:'Salvaged Parts',   desc:'Start with Signal Tower lv1 free.',           cost:3, owned:false, eff:()=>{ const b=BUILDING_DEFS.find(x=>x.id==='signal'); if(b&&b.owned===0){b.owned=1;b.effect(1);} }},
];

// ── ARTIFACTS ──────────────────────────────────────────────
const ARTIFACT_POOL = [
  { id:'spike_gun',  name:"Spike's Pistol",    rarity:'rare',
    desc:'An old Jericho 941. Still fires straight.',
    effect:'Bounty Hunt yields +10%.',
    apply:()=>{ G.huntMult*=1.1; } },
  { id:'ein_chip',   name:"Ein's Data Chip",    rarity:'rare',
    desc:'Encoded with more information than seems possible.',
    effect:'Intel research costs -25%.',
    apply:()=>{ G.artifactIntelDiscount=0.25; } },
  { id:'faye_tape',  name:"Faye's Tape",         rarity:'epic',
    desc:'A VHS tape from before the gate accident. Corrupted but warm.',
    effect:'Offline earnings enabled (10% of normal rate).',
    apply:()=>{ G.offlineEnabled=true; } },
  { id:'jet_bonsai', name:"Jet's Bonsai",         rarity:'uncommon',
    desc:'Small. Patient. Thriving against all odds.',
    effect:'Supply decays 30% slower.',
    apply:()=>{ G.supplyDecayMult*=0.7; } },
  { id:'vicious_sword',name:"Vicious's Sword",    rarity:'epic',
    desc:'A weapon that should not exist in this era.',
    effect:'Crew damage in events reduced to 0.',
    apply:()=>{ G.crewDmgReduce=1.0; } },
  { id:'julia_flower',name:"Julia's Flower",       rarity:'uncommon',
    desc:'Pressed between two plates of hull steel. Somehow intact.',
    effect:'All crew HP regenerate +1/s.',
    apply:()=>{ G.crewRegen+=1.0; } },
  { id:'bebop_log',  name:"Bebop Flight Log",      rarity:'uncommon',
    desc:'Pages of navigation data from a previous run.',
    effect:'All systems start unlocked from the next run.',
    apply:()=>{ G.pdAllSystemsUnlocked=true; } },
  { id:'red_eye',    name:'Red Eye Syringe',       rarity:'rare',
    desc:'Enhanced reflexes. Temporary. Always temporary.',
    effect:'Bounty combo window extended by 2 seconds.',
    apply:()=>{ COMBO_WINDOW_EXTRA=(COMBO_WINDOW_EXTRA||0)+2; } },
];

// ── STORY FRAGMENTS ────────────────────────────────────────
const STORY_LINES = [
  "The stars don't care about your bounty.",
  'Nothing out there but time and cold.',
  'Another day in the drift.',
  'The Bebop creaks in the dark. It always does.',
  'Somewhere a bounty board updates. Names and prices.',
  'You remember someone who used to sit in that chair.',
  'The fridge is empty. Again.',
  'Ein would have been useful right now.',
  'You check the nav charts. Same stars. Different day.',
  "Jet's cooking something. It smells like regret.",
  'The silence between stars is longer than it looks.',
  'Another bounty. Another face you\'ll forget.',
];

const HEAT_RANKS = ['COLD','WARM','HOT','BURNING','CRITICAL'];

const GOALS = [
  {text:'First bounty',       sub:'Hit Bounty Hunt',              check:()=>G.totalEarned>0,          t:()=>1,       c:()=>G.totalEarned>0?1:0},
  {text:'Earn 200₩',          sub:'Hire your first crew member',  check:()=>G.woolong>=200||G.crew.length>0, t:()=>200, c:()=>Math.min(G.woolong,200)},
  {text:'Hire crew',          sub:'Someone to share the silence', check:()=>G.crew.length>=1,         t:()=>1,       c:()=>G.crew.length},
  {text:'Research Nav I',     sub:'Boost trade income +20%',      check:()=>G.tech.find(t=>t.id==='nav1')?.done, t:()=>1, c:()=>G.tech.find(t=>t.id==='nav1')?.done?1:0},
  {text:'Build Signal Tower', sub:'Automate the hunt',            check:()=>BUILDING_DEFS.find(b=>b.id==='signal')?.owned>0, t:()=>1, c:()=>BUILDING_DEFS.find(b=>b.id==='signal')?.owned>0?1:0},
  {text:'Unlock Titan',       sub:'Better routes, more money',    check:()=>G.planets.find(p=>p.id==='titan')?.unlocked, t:()=>1, c:()=>G.planets.find(p=>p.id==='titan')?.unlocked?1:0},
  {text:'3 crew members',     sub:'A skeleton crew',              check:()=>G.crew.length>=3,         t:()=>3,       c:()=>G.crew.length},
  {text:'Reach 10K₩',         sub:'The Bebop pays for itself',    check:()=>G.totalEarned>=10000,     t:()=>10000,   c:()=>Math.min(G.totalEarned,10000)},
  {text:'Unlock Proxima',     sub:'Leave Sol behind',             check:()=>G.systems.proxima?.unlocked, t:()=>1,    c:()=>G.systems.proxima?.unlocked?1:0},
  {text:'5 crew members',     sub:'Full ship, full trouble',      check:()=>G.crew.length>=5,         t:()=>5,       c:()=>G.crew.length},
  {text:'Reach 100K₩',        sub:'Real bounty hunter money',     check:()=>G.totalEarned>=100000,    t:()=>100000,  c:()=>Math.min(G.totalEarned,100000)},
  {text:'Unlock Sirius Belt', sub:'Guild territory',              check:()=>G.systems.sirius?.unlocked, t:()=>1,     c:()=>G.systems.sirius?.unlocked?1:0},
  {text:'Reach 10M₩ total',   sub:'Prestige threshold',          check:()=>G.totalEarned>=10000000,  t:()=>10000000,c:()=>Math.min(G.totalEarned,10000000)},
  {text:'Scatter & Rebuild',  sub:'The cycle begins',             check:()=>G.prestigeCount>=1,       t:()=>1,       c:()=>G.prestigeCount},
];

const HINTS = [
  {id:'h0', check:()=>G.totalEarned===0,                        text:'Hit Bounty Hunt to earn your first woolong.'},
  {id:'h1', check:()=>G.totalEarned>15&&G.fuel<20,              text:'Fuel is low — trade runs need it. Buy fuel via Intel tab.'},
  {id:'h2', check:()=>G.woolong>=150&&!G.crew.length,           text:'Hire crew from the Crew tab — they earn passively.'},
  {id:'h3', check:()=>G.supply<30&&G.crew.length>0,             text:'Supply is low — crew efficiency penalties active.'},
  {id:'h4', check:()=>G.heat>60,                                text:'Heat critical — ISSP raids incoming. Lay Low now.'},
  {id:'h5', check:()=>G.crewCap<=G.crew.length&&G.woolong>500, text:'Crew cap reached — build Crew Quarters in Ship tab.'},
];
