import { connect, normalize, ADMIN_PASSWORD, TEAM_COLORS } from './app.js';

const $ = (s, r = document) => r.querySelector(s);
const sign = (n) => (n > 0 ? '+' : '') + n;
let backend, state, built = false;
const tEls = {}, pEls = {}, groupTitles = {};
const history = [];

// ---------- Mot de passe ----------
const unlock = () => { $('#gate').hidden = true; $('#app').hidden = false; start(); };
try { if (localStorage.getItem('adminOK') === '1') unlock(); } catch {}
$('#gate').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('#pw').value.trim() === ADMIN_PASSWORD) {
    try { localStorage.setItem('adminOK', '1'); } catch {}
    unlock();
  } else { $('#err').textContent = 'Mauvais mot de passe 😅'; }
});

// ---------- Actions + annulation ----------
function pushUndo(label, undo) {
  history.push({ label, undo });
  if (history.length > 30) history.shift();
  showUndo();
}
function showUndo() {
  const bar = $('#undo'), last = history.at(-1);
  bar.hidden = !last;
  if (last) $('span', bar).textContent = last.label;
}
$('#undoBtn').addEventListener('click', () => { const h = history.pop(); if (h) h.undo(); showUndo(); });

function addPoints(path, delta, label) {
  backend.add(path, delta);
  pushUndo(`${label} ${sign(delta)}`, () => backend.add(path, -delta));
}
function setManual(path, current, label) {
  const v = prompt(`Nouveau score pour ${label} (actuel : ${current})`, current);
  if (v === null) return;
  const n = parseInt(v, 10);
  if (Number.isNaN(n)) return alert('Il faut un nombre !');
  backend.set(path, n);
  pushUndo(`${label} : ${current} → ${n}`, () => backend.set(path, current));
}

// ---------- Construction ----------
function btn(text, cls, onClick) {
  const b = document.createElement('button');
  b.className = 'btn ' + cls; b.textContent = text; b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function build(s) {
  const teamsRoot = $('#tab-teams'), peopleRoot = $('#people');
  s.teams.forEach((t) => {
    const card = document.createElement('div');
    card.className = 'card'; card.style.setProperty('--c', t.color);
    card.innerHTML = '<div class="namebox"><input type="text" maxlength="24"></div><div class="head"><div><div class="sub">Points d\'équipe</div><div class="val">0</div></div></div><div class="grid g6"></div>';
    const input = $('input', card);
    const save = () => {
      const old = tEls[t.id].name, v = input.value.trim();
      if (v && v !== old) { backend.set(`teams/${t.id}/name`, v); pushUndo(`Renommé « ${old} »`, () => backend.set(`teams/${t.id}/name`, old)); }
    };
    input.addEventListener('change', save);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
    const head = $('.head', card);
    head.appendChild(btn('✎ Ajuster', 'ghost', () => setManual(`teams/${t.id}/score`, tEls[t.id].score, tEls[t.id].name)));
    const g = $('.grid', card);
    [-10, -7, -5, 5, 7, 10].forEach((d) => g.appendChild(btn(sign(d), d > 0 ? 'plus' : 'minus', () => addPoints(`teams/${t.id}/score`, d, tEls[t.id].name))));
    // plus avant moins : ordre visuel + en haut
    [...g.children].sort((a, b) => parseInt(b.textContent) - parseInt(a.textContent)).forEach((c) => g.appendChild(c));
    teamsRoot.appendChild(card);
    tEls[t.id] = { input, val: $('.val', card), name: t.name, score: t.score };
  });

  s.teams.forEach((t) => {
    const title = document.createElement('div');
    title.className = 'team-title'; title.style.setProperty('--c', t.color);
    peopleRoot.appendChild(title); groupTitles[t.id] = title;
    s.people.filter((p) => p.teamIdx === t.idx).forEach((p) => {
      const card = document.createElement('div');
      card.className = 'card'; card.style.setProperty('--c', t.color); card.dataset.name = p.name.toLowerCase();
      card.innerHTML = '<div class="head"><div><div class="nm"></div><div class="sub"></div></div><div class="val">0</div></div>';
      const g = document.createElement('div'); g.className = 'grid g4';
      [1, 5, 10, 50, -1, -5, -10, -50].forEach((d) => g.appendChild(btn(sign(d), d > 0 ? 'plus' : 'minus', () => addPoints(`people/${p.id}/score`, d, p.name))));
      card.appendChild(g);
      const edit = btn('✎ Ajuster manuellement', 'ghost', () => setManual(`people/${p.id}/score`, pEls[p.id].own, p.name));
      edit.style.cssText = 'width:100%;margin-top:8px';
      card.appendChild(edit);
      peopleRoot.appendChild(card);
      pEls[p.id] = { card, nm: $('.nm', card), sub: $('.sub', card), val: $('.val', card), own: 0 };
    });
  });
}

function render(raw) {
  state = normalize(raw);
  if (!built) { build(state); built = true; }
  state.teams.forEach((t) => {
    const e = tEls[t.id];
    e.name = t.name; e.score = t.score; e.val.textContent = t.score;
    if (document.activeElement !== e.input) e.input.value = t.name;
    groupTitles[t.id].textContent = t.name;
  });
  state.people.forEach((p) => {
    const e = pEls[p.id];
    e.own = p.own; e.nm.textContent = p.name;
    e.sub.textContent = `perso ${p.own} + équipe ${p.teamScore}`;
    e.val.textContent = p.total;
  });
}

async function start() {
  backend = await connect();
  backend.onStatus((ok) => {
    const st = $('#status');
    st.textContent = backend.mode === 'local' ? '(démo locale)' : ok ? '🟢' : '🔴 hors ligne';
  });
  backend.subscribe(render);

  document.querySelectorAll('.tabs .btn').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tabs .btn').forEach((x) => x.classList.toggle('active', x === b));
    $('#tab-teams').hidden = b.dataset.tab !== 'teams';
    $('#tab-people').hidden = b.dataset.tab !== 'people';
  }));
  $('#search').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    Object.values(pEls).forEach((p) => { p.card.hidden = q && !p.card.dataset.name.includes(q); });
  });
  $('#resetAll').addEventListener('click', () => {
    if (!confirm('Vraiment tout remettre à zéro ?') || !confirm('Dernière chance : TOUS les scores à 0 ?')) return;
    const o = {};
    state.teams.forEach((t) => { o[`teams/${t.id}/score`] = 0; });
    state.people.forEach((p) => { o[`people/${p.id}/score`] = 0; });
    backend.multiSet(o);
    history.length = 0; showUndo();
  });
}
