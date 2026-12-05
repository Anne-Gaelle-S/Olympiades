import { connect, normalize, ADMIN_PASSWORD } from './app.js?v=8';
import { challengeStatus, RULES } from './challenges.js?v=8';
import { renderPlanning, ptsLabel } from './views.js?v=8';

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

// ---------- Défis ----------
const chRoot = () => $('#challenges');
let statusList = [];

function validate(ch, person) {
  const cur = statusList.find((c) => c.id === ch.id);
  if (cur?.full) return alert('Ce défi est déjà complet 😉');
  const key = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const score = `people/${person.id}/score`, vpath = `validations/${key}`;
  backend.apply([{ type: 'add', path: score, delta: ch.pts }, { type: 'set', path: vpath, value: { challengeId: ch.id, personId: person.id, pts: ch.pts, ts: Date.now() } }]);
  pushUndo(`🎯 ${person.name} ${sign(ch.pts)} : ${ch.text.slice(0, 28)}…`, () => backend.apply([{ type: 'add', path: score, delta: -ch.pts }, { type: 'set', path: vpath, value: null }]));
}

function revoke(v, ch) {
  const p = state.people.find((x) => x.id === v.personId);
  if (!confirm(`Annuler la validation de ${p?.name} (${sign(v.pts)} pts) ?`)) return;
  backend.apply([{ type: 'add', path: `people/${v.personId}/score`, delta: -v.pts }, { type: 'set', path: `validations/${v.key}`, value: null }]);
}

function openPicker(ch) {
  const box = $('#picker');
  $('.picker-title', box).textContent = `${ch.text} (${ptsLabel(ch.pts)})`;
  const body = $('.picker-body', box);
  body.textContent = '';
  state.teams.forEach((t) => {
    const title = document.createElement('div');
    title.className = 'team-title'; title.style.setProperty('--c', t.color); title.textContent = t.name;
    body.appendChild(title);
    const g = document.createElement('div'); g.className = 'grid g3';
    state.people.filter((p) => p.teamIdx === t.idx).forEach((p) => {
      const b = btn(p.name, '', () => { box.hidden = true; validate(ch, p); });
      b.style.setProperty('--c', t.color);
      g.appendChild(b);
    });
    body.appendChild(g);
  });
  box.hidden = false;
}

function renderChallenges() {
  statusList = challengeStatus(state.validations, state.people, state.custom);
  const root = chRoot();
  root.textContent = '';
  [...statusList].sort((a, b) => a.full - b.full).forEach((c) => {
    const card = document.createElement('div');
    card.className = 'card' + (c.full ? ' done' : '');
    card.style.setProperty('--c', c.full ? '#39ff14' : c.count ? '#ffe600' : '#00f0ff');
    const head = document.createElement('div'); head.className = 'head';
    const info = document.createElement('div');
    const nm = document.createElement('div'); nm.className = 'nm'; nm.style.fontSize = '15px'; nm.textContent = (c.full ? '✅ ' : '') + c.text;
    const sub = document.createElement('div'); sub.className = 'sub';
    sub.textContent = `${ptsLabel(c.pts)} · ` + (c.max === null ? `répétable à l'infini (×${c.count})` : c.max === 1 ? 'unique' : `répétable : ${c.count}/${c.max}`);
    info.append(nm, sub); head.appendChild(info); card.appendChild(head);
    if (c.vals.length) {
      const chips = document.createElement('div'); chips.className = 'chips';
      c.vals.forEach((v) => {
        const p = state.people.find((x) => x.id === v.personId);
        const chip = document.createElement('button'); chip.type = 'button'; chip.className = 'chip-btn';
        chip.textContent = `${p?.name ?? '?'} ✕`;
        chip.addEventListener('click', () => revoke(v, c));
        chips.appendChild(chip);
      });
      card.appendChild(chips);
    }
    const b = btn(c.full ? 'Complet' : '✅ Valider pour...', 'plus', () => openPicker(c));
    b.disabled = c.full; b.style.cssText = 'width:100%;margin-top:8px';
    card.appendChild(b);
    if (c.custom && c.count === 0) {
      const del = btn('🗑 Supprimer ce défi', 'ghost', () => { if (confirm(`Supprimer « ${c.text} » ?`)) backend.set(`customChallenges/${c.key}`, null); });
      del.style.cssText = 'width:100%;margin-top:8px';
      card.appendChild(del);
    }
    root.appendChild(card);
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
  renderChallenges();
  [['scoresSec', state.scoresSec], ['challengesSec', state.challengesSec], ['wantedSec', state.wantedSec]].forEach(([id, v]) => { const i = $('#' + id); if (document.activeElement !== i) i.value = v; });
  document.querySelectorAll('.screenctl [data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === state.displayMode));
}

async function start() {
  backend = await connect();
  backend.onStatus((ok) => {
    const st = $('#status');
    st.textContent = backend.mode === 'local' ? '(démo locale)' : ok ? '🟢' : '🔴 hors ligne';
  });
  document.querySelectorAll('.screenctl [data-mode]').forEach((b) => b.addEventListener('click', () => backend.set('display/mode', b.dataset.mode)));
  ['scoresSec', 'challengesSec', 'wantedSec'].forEach((id) => $('#' + id).addEventListener('change', (e) => {
    const v = Math.min(300, Math.max(5, parseInt(e.target.value, 10) || 0));
    e.target.value = v;
    backend.set('display/' + id, v);
  }));
  $('#chInf').addEventListener('change', (e) => { $('#chMax').disabled = e.target.checked; });
  $('#addForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('#chText').value.trim();
    const pts = parseInt($('#chPts').value, 10);
    const inf = $('#chInf').checked;
    const max = inf ? 0 : parseInt($('#chMax').value, 10); // 0 = à l'infini
    if (!text || !(pts > 0) || (!inf && !(max > 0))) return alert('Remplis l\'intitulé, les points et le nombre de répétitions.');
    const path = 'customChallenges/' + 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    backend.set(path, { text, pts, max, ts: Date.now() });
    pushUndo(`➕ Défi ajouté : ${text.slice(0, 30)}`, () => backend.set(path, null));
    e.target.reset(); $('#chMax').disabled = false;
    $('#addch') && ($('#addch').open = false);
  });
  $('#rules').textContent = '📌 ' + RULES;
  renderPlanning($('#planning'));
  $('#pickerCancel').addEventListener('click', () => { $('#picker').hidden = true; });
  backend.subscribe(render);

  document.querySelectorAll('.tabs .btn').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tabs .btn').forEach((x) => x.classList.toggle('active', x === b));
    ['teams', 'people', 'challenges', 'planning'].forEach((n) => { $('#tab-' + n).hidden = b.dataset.tab !== n; });
  }));
  document.querySelector(`.tabs [data-tab="${location.hash.replace('#onglet-', '')}"]`)?.click(); // admin.html#onglet-challenges ouvre l'onglet
  $('#search').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    Object.values(pEls).forEach((p) => { p.card.hidden = q && !p.card.dataset.name.includes(q); });
  });
  $('#resetAll').addEventListener('click', () => {
    if (!confirm('Vraiment tout remettre à zéro ?') || !confirm('Dernière chance : TOUS les scores à 0 ?')) return;
    const o = {};
    state.teams.forEach((t) => { o[`teams/${t.id}/score`] = 0; });
    state.people.forEach((p) => { o[`people/${p.id}/score`] = 0; });
    o.validations = null; // efface aussi les défis validés
    backend.multiSet(o);
    history.length = 0; showUndo();
  });
}
