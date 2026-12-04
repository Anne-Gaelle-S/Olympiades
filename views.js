import { PLANNING } from './challenges.js?v=7';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

// Texte d'un défi : le mot « Zenikanar » devient un lien vers l'avis de recherche.
function fillText(node, text) {
  text.split(/(Zenikanar)/).forEach((part) => {
    if (part === 'Zenikanar') {
      const a = el('a', 'ch-link', part);
      a.href = 'wanted.html';
      node.appendChild(a);
    } else if (part) node.appendChild(document.createTextNode(part));
  });
}

export const ptsLabel = (n) => `+${n} pt${n > 1 ? 's' : ''}`;

// Trame de l'après-midi (statique, sans case à cocher)
export function renderPlanning(container) {
  container.textContent = '';
  PLANNING.forEach((p, i) => {
    const row = el('div', 'plan-item');
    row.appendChild(el('div', 'plan-ic', p.icon));
    const body = el('div', 'plan-body');
    body.appendChild(el('div', 'plan-title', p.title));
    p.lines.forEach((l) => body.appendChild(el('div', 'plan-line', l)));
    row.appendChild(body);
    row.appendChild(el('div', 'plan-n', String(i + 1)));
    container.appendChild(row);
  });
}

// Liste des défis pour les invités et l'écran : les défis terminés passent en bas.
export function renderChallengeList(container, status, flash = new Set()) {
  container.textContent = '';
  [...status].sort((a, b) => a.full - b.full).forEach((c) => {
    const row = el('div', 'ch-item' + (c.full ? ' full' : c.count ? ' started' : '') + (flash.has(c.id) ? ' flash' : ''));
    row.appendChild(el('div', 'ch-ic', c.full ? '✅' : c.count ? '🔶' : '⬜'));
    const body = el('div', 'ch-body');
    const txt = el('div', 'ch-txt');
    fillText(txt, c.text);
    body.appendChild(txt);
    if (c.by.length) body.appendChild(el('div', 'ch-by', '✔ ' + c.by.join(', ')));
    row.appendChild(body);
    if (c.max !== 1) row.appendChild(el('div', 'ch-chip', c.max === null ? `×${c.count}` : `${c.count}/${c.max}`));
    row.appendChild(el('div', 'ch-pts', ptsLabel(c.pts)));
    container.appendChild(row);
  });
}
