import { connect, normalize } from './app.js?v=8';
import { challengeStatus, RULES } from './challenges.js?v=8';
import { renderChallengeList, renderPlanning } from './views.js?v=8';

const $ = (s) => document.querySelector(s);
$('#rules').textContent = '📌 ' + RULES;
renderPlanning($('#planning'));

document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs [data-tab]').forEach((x) => x.classList.toggle('active', x === b));
  $('#tab-challenges').hidden = b.dataset.tab !== 'challenges';
  $('#tab-planning').hidden = b.dataset.tab !== 'planning';
}));

let prevCounts = null;
(async () => {
  const backend = await connect();
  backend.subscribe((raw) => {
    const s = normalize(raw);
    const status = challengeStatus(s.validations, s.people, s.custom);
    const flash = new Set();
    if (prevCounts) status.forEach((c) => { if (c.count > (prevCounts[c.id] || 0)) flash.add(c.id); });
    prevCounts = Object.fromEntries(status.map((c) => [c.id, c.count]));
    renderChallengeList($('#challenges'), status, flash);
    const done = status.filter((c) => c.full).length;
    $('#progress').textContent = `${done} défi${done > 1 ? 's' : ''} terminé${done > 1 ? 's' : ''} sur ${status.length}`;
  });
})();
