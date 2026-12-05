import { connect, normalize, TEAM_COLORS } from './app.js?v=8';
import { challengeStatus, RULES, CHALLENGES } from './challenges.js?v=8';
import { renderChallengeList, renderPlanning } from './views.js?v=8';

const $ = (s) => document.querySelector(s);
const teamsEl = $('#teams'), peopleEl = $('#people'), banner = $('#banner'), statusEl = $('#status');
const tNodes = {}, pNodes = {};
let prev = null;
const viewA = $('#viewA'), viewB = $('#viewB'), viewC = $('#viewC');
const VIEWS = { A: viewA, B: viewB, C: viewC }, ORDER = ['A', 'B', 'C']; // classement, défis+planning, avis de recherche

// ---------- Alternance classement / défis ----------
let SHOW_SCORES_MS = 25000, SHOW_CHALLENGES_MS = 15000, SHOW_WANTED_MS = 10000; // réglables depuis l'admin
let viewTimer = null, current = 'A', mode = 'auto'; // mode piloté depuis l'admin : auto (alterné) | scores | challenges (fixes)
const FIXE = location.search.includes('fixe');
function showView(v) {
  current = v;
  Object.entries(VIEWS).forEach(([k, el]) => { el.hidden = k !== v; });
  const shown = VIEWS[v];
  shown.classList.remove('fadein'); void shown.offsetWidth; shown.classList.add('fadein');
}
const nextView = () => ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
function cycle() {
  clearTimeout(viewTimer);
  if (mode !== 'auto' || FIXE) return;
  viewTimer = setTimeout(() => { showView(nextView()); cycle(); }, { A: SHOW_SCORES_MS, B: SHOW_CHALLENGES_MS, C: SHOW_WANTED_MS }[current]);
}
cycle(); // ?fixe : pas d'alternance
addEventListener('keydown', (e) => { if (e.key === ' ') { showView(nextView()); cycle(); } });
renderPlanning($('#planning'));
const guestUrl = location.href.replace(/[^/]*$/, '').replace(/\?.*/, '') + 'defis.html';
$('#ch-foot').textContent = `📌 ${RULES}   📱 ${guestUrl.replace(/^https?:\/\//, '')}`;

const medal = (r) => ['🥇', '🥈', '🥉'][r - 1] || r;
const sign = (n) => (n > 0 ? '+' : '') + n;

function ranksOf(sorted, key) {
  let r = 0, last = null;
  return sorted.map((it, i) => { if (it[key] !== last) { r = i + 1; last = it[key]; } return r; });
}

// ---------- Construction du DOM (une seule fois) ----------
function build(s) {
  s.teams.forEach((t) => {
    const el = document.createElement('div');
    el.className = 'team-card';
    el.style.setProperty('--c', t.color);
    el.innerHTML = '<div class="rank"></div><div class="t-info"><div class="t-name"></div><div class="t-members"></div></div><div class="score">0</div>';
    teamsEl.appendChild(el);
    tNodes[t.id] = { el, rank: el.querySelector('.rank'), name: el.querySelector('.t-name'), members: el.querySelector('.t-members'), score: el.querySelector('.score'), val: 0 };
  });
  s.people.forEach((p) => {
    const el = document.createElement('div');
    el.className = 'row';
    el.style.setProperty('--c', TEAM_COLORS[p.teamIdx]);
    el.innerHTML = '<div class="rank"></div><div class="p-name"></div><div class="p-team"></div><div class="p-break"></div><div class="score">0</div>';
    peopleEl.appendChild(el);
    pNodes[p.id] = { el, rank: el.querySelector('.rank'), name: el.querySelector('.p-name'), team: el.querySelector('.p-team'), brk: el.querySelector('.p-break'), score: el.querySelector('.score'), val: 0 };
  });
}

// ---------- Animations ----------
function tween(n, to, instant) {
  const from = n.val;
  n.val = to;
  cancelAnimationFrame(n.raf);
  if (instant || from === to) { n.score.textContent = to; return; }
  const t0 = performance.now(), dur = 900;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    n.score.textContent = Math.round(from + (to - from) * e);
    if (k < 1) n.raf = requestAnimationFrame(step);
  };
  n.raf = requestAnimationFrame(step);
}

// FLIP : les lignes glissent vers leur nouvelle place avec un petit rebond
function reorder(container, items, map, animate) {
  const first = new Map();
  items.forEach((it) => first.set(it.id, map[it.id].el.getBoundingClientRect().top));
  items.forEach((it) => container.appendChild(map[it.id].el));
  if (!animate) return;
  items.forEach((it) => {
    const el = map[it.id].el;
    const dy = first.get(it.id) - el.getBoundingClientRect().top;
    if (Math.abs(dy) < 2) return;
    el.style.transition = 'none';
    el.style.transform = `translateY(${dy}px)`;
    el.style.zIndex = dy > 0 ? 6 : 1;
    if (dy > 0) el.classList.add('rising');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.style.transition = 'transform 1s cubic-bezier(.2,1.35,.3,1)';
      el.style.transform = '';
      setTimeout(() => { el.classList.remove('rising'); el.style.zIndex = ''; }, 1100);
    }));
  });
}

function restart(el, cls) { el.classList.remove('up', 'down', 'upT'); void el.offsetWidth; el.classList.add(cls); }

function popup(el, delta) {
  const p = document.createElement('div');
  p.className = 'pop ' + (delta > 0 ? 'pos' : 'neg');
  p.textContent = sign(delta);
  el.appendChild(p);
  setTimeout(() => p.remove(), 1700);
}

const bq = []; let busy = false;
function announce(text, cls) {
  if (bq.length > 4) bq.shift();
  bq.push({ text, cls });
  if (!busy) next();
}
function next() {
  const m = bq.shift();
  if (!m) { busy = false; return; }
  busy = true;
  banner.textContent = m.text;
  banner.className = 'show ' + m.cls;
  setTimeout(() => { banner.className = ''; setTimeout(next, 350); }, 2300);
}

// ---------- Confettis ----------
const cv = $('#fx'), ctx = cv.getContext('2d');
let parts = [], running = false;
const resize = () => { cv.width = innerWidth; cv.height = innerHeight; };
addEventListener('resize', resize); resize();
function burst(x, y, n, colors) {
  for (let i = 0; i < n; i++) {
    parts.push({ x, y, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 3, s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.5, c: colors[(Math.random() * colors.length) | 0], life: 70 + Math.random() * 60 });
  }
  if (!running) { running = true; requestAnimationFrame(loop); }
}
function loop() {
  ctx.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter((p) => p.life-- > 0);
  parts.forEach((p) => {
    p.vy += 0.4; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
    ctx.globalAlpha = Math.min(1, p.life / 30);
    ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    ctx.restore();
  });
  if (parts.length) requestAnimationFrame(loop); else running = false;
}
const centerOf = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width * 0.8, r.top + r.height / 2]; };
const PARTY = ['#00f0ff', '#ff2bd6', '#ffe600', '#39ff14', '#ffffff'];

// ---------- Rendu ----------
function render(raw) {
  const s = normalize(raw);
  const first = !prev;
  if (first) build(s);

  // Durées de l'alternance réglées depuis l'admin
  if (s.scoresSec * 1000 !== SHOW_SCORES_MS || s.challengesSec * 1000 !== SHOW_CHALLENGES_MS || s.wantedSec * 1000 !== SHOW_WANTED_MS) {
    SHOW_SCORES_MS = s.scoresSec * 1000; SHOW_CHALLENGES_MS = s.challengesSec * 1000; SHOW_WANTED_MS = s.wantedSec * 1000;
    cycle();
  }

  // Vue imposée depuis l'admin
  if (s.displayMode !== mode) {
    mode = s.displayMode;
    if (mode === 'scores') showView('A'); else if (mode === 'challenges') showView('B');
    cycle();
  }

  // Un changement de score ramène le classement à l'écran (en mode auto seulement)
  const scoresChanged = !first && (s.teams.some((t, i) => t.score !== prev.teams[i].score) || s.people.some((p, i) => p.total !== prev.people[i].total));
  if (scoresChanged && mode === 'auto' && current !== 'A') { showView('A'); cycle(); }

  // Défis
  const status = challengeStatus(s.validations, s.people, s.custom);
  const flash = new Set();
  if (prev) status.forEach((c) => { if (c.count > (prev.counts[c.id] || 0)) flash.add(c.id); });
  renderChallengeList($('#challenges'), status, flash);
  s.counts = Object.fromEntries(status.map((c) => [c.id, c.count]));
  const prevKeys = new Set(prev ? prev.validations.map((v) => v.key) : []);
  const newVals = prev ? s.validations.filter((v) => !prevKeys.has(v.key)) : [];
  const valPts = {};
  newVals.forEach((v) => { valPts[v.personId] = (valPts[v.personId] || 0) + v.pts; });

  const tSorted = [...s.teams].sort((a, b) => b.score - a.score || a.idx - b.idx);
  const pSorted = [...s.people].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'fr'));
  const tRanks = ranksOf(tSorted, 'score'), pRanks = ranksOf(pSorted, 'total');

  s.teams.forEach((t) => {
    const n = tNodes[t.id];
    n.name.textContent = t.name;
    n.members.textContent = s.people.filter((p) => p.teamIdx === t.idx).map((p) => p.name).join(' · ');
    tween(n, t.score, first);
  });
  s.people.forEach((p) => {
    const n = pNodes[p.id];
    n.name.textContent = p.name;
    n.team.textContent = s.teams[p.teamIdx].name;
    n.brk.textContent = `perso ${p.own} + équipe ${p.teamScore}`;
    tween(n, p.total, first);
  });
  tSorted.forEach((t, i) => { tNodes[t.id].rank.textContent = medal(tRanks[i]); tNodes[t.id].el.classList.toggle('leader', tRanks[i] === 1 && t.score > 0); });
  pSorted.forEach((p, i) => { pNodes[p.id].rank.textContent = medal(pRanks[i]); pNodes[p.id].el.classList.toggle('top3', pRanks[i] <= 3 && p.total > 0); });

  reorder(teamsEl, tSorted, tNodes, !first);
  reorder(peopleEl, pSorted, pNodes, !first);

  // Effets : on compare avec l'état précédent
  if (!first) {
    s.teams.forEach((t, i) => {
      const d = t.score - prev.teams[i].score;
      if (!d) return;
      const n = tNodes[t.id];
      restart(n.el, d > 0 ? 'upT' : 'down');
      popup(n.el, d);
      if (d > 0 && current === 'A') { const [x, y] = centerOf(n.el); burst(x, y, 90 + d * 4, [t.color, '#ffffff', '#ffe600']); }
      announce(d > 0 ? `🚀 ${t.name} ${sign(d)} pts !` : `💥 ${t.name} ${sign(d)} pts...`, d > 0 ? 'good' : 'bad');
    });
    s.people.forEach((p, i) => {
      const old = prev.people[i], dTot = p.total - old.total, dOwn = p.own - old.own;
      if (!dTot) return;
      const n = pNodes[p.id];
      restart(n.el, dTot > 0 ? 'up' : 'down');
      popup(n.el, dTot);
      if (dOwn) {
        if (dOwn > 0 && current === 'A') { const [x, y] = centerOf(n.el); burst(x, y, Math.min(160, 25 + dOwn * 4), [TEAM_COLORS[p.teamIdx], ...PARTY]); }
        const rest = dOwn - (valPts[p.id] || 0); // la part qui n'est pas un défi validé
        if (rest) announce(rest > 0 ? `🔥 ${p.name} ${sign(rest)} pts !` : `😱 ${p.name} ${sign(rest)} pts`, rest > 0 ? 'good' : 'bad');
      }
    });
    newVals.forEach((v) => {
      const p = s.people.find((x) => x.id === v.personId), c = CHALLENGES.find((x) => x.id === v.challengeId);
      if (p && c) announce(`🎯 ${p.name} relève un défi ! ${sign(v.pts)} pts`, 'good');
    });
  }
  prev = s;
}

(async () => {
  const backend = await connect();
  backend.onStatus((ok) => {
    statusEl.className = ok ? 'ok' : 'ko';
    statusEl.textContent = backend.mode === 'local' ? '● MODE DÉMO (local)' : ok ? '● EN DIRECT' : '● HORS LIGNE';
  });
  backend.subscribe(render);
})();
