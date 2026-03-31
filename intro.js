// ═══════════════════════════════════════════════════════════
// intro.js — Intro screen (manual-only) and prestige overlay
// ═══════════════════════════════════════════════════════════

const INTRO_LINES = [
  {t:'Space is vast.',                                   c:'accent'},
  {t:'Most people forget that.',                         c:''},
  {t:'They get comfortable — colonies, domed cities,',   c:''},
  {t:'pressurized routines. Forgetting what\'s outside.',c:''},
  {t:' ',                                                c:''},
  {t:'Out past the belt, past the shipping lanes —',     c:''},
  {t:'just debris and silence and the long dark.',       c:'dim'},
  {t:' ',                                                c:''},
  {t:'You own a ship.',                                  c:'accent'},
  {t:'Barely.',                                          c:'dim'},
  {t:'The engine runs. The hull holds. Probably.',       c:''},
  {t:'The crew hasn\'t left yet.',                       c:''},
  {t:' ',                                                c:''},
  {t:'There are bounties on the board.',                 c:''},
  {t:'Woolong to be made. People to be found.',          c:''},
  {t:' ',                                                c:''},
  {t:'You\'ve been here before.',                        c:'accent'},
  {t:'You\'ll be here again.',                           c:'red'},
];

let iIdx = 0, iTimer = null, iDone = false;

function startIntro() {
  if (localStorage.getItem('bebop_intro4')) { endIntro(); return; }
  document.getElementById('intro-title').classList.add('visible');
  document.getElementById('intro-subtitle').classList.add('visible');
  // Lines appear automatically, but end requires manual click
  setTimeout(() => { iTimer = setInterval(showIntroLine, 460); }, 1100);
  // Show skip button after 3 lines
  setTimeout(() => document.getElementById('intro-skip').classList.add('visible'), 3000);
}

function showIntroLine() {
  if (iIdx >= INTRO_LINES.length) {
    clearInterval(iTimer);
    return; // Wait for user to click
  }
  const l = INTRO_LINES[iIdx++];
  const el = document.getElementById('intro-lines');
  const d = document.createElement('div');
  d.className = 'intro-line' + (l.c ? ' ' + l.c : '');
  d.textContent = l.t;
  el.appendChild(d);
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('visible')));
}

function endIntro() {
  if (iDone) return;
  iDone = true;
  clearInterval(iTimer);
  localStorage.setItem('bebop_intro4', '1');
  const intro = document.getElementById('intro');
  intro.style.transition = 'opacity 0.8s';
  intro.style.opacity = '0';
  setTimeout(() => {
    intro.style.display = 'none';
    document.getElementById('game').classList.add('visible');
  }, 860);
}
