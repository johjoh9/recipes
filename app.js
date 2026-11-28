'use strict';

const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat('de-DE', {maximumFractionDigits: 2});
const token = /@([^@#~{}\n]+)\{([^{}]*)\}|~([^@#~{}\n]*)\{([^{}]*)\}|#([\p{L}\p{N}-]+)(?:\{[^{}]*\})?/gu;
let recipes = [];
let active;
let progress;
const session = new Map();

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function numeric(value) {
  if (/^\d+\/\d+$/.test(value)) {
    const [a, b] = value.split('/').map(Number);
    return b ? a / b : NaN;
  }
  return /^\d+(?:[.,]\d+)?$/.test(value) ? Number(value.replace(',', '.')) : NaN;
}

function scaled(value, factor) {
  const range = value.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/);
  if (range) return range.slice(1).map(n => number.format(numeric(n) * factor)).join('–');
  const n = numeric(value);
  return Number.isFinite(n) ? number.format(n * factor) : value;
}

function amount(raw, factor) {
  const [value, unit] = raw.split('%');
  return [scaled(value, factor), unit].filter(Boolean).join(' ');
}

function ingredientList(body) {
  const items = new Map();
  for (const match of body.matchAll(token)) {
    if (!match[1]) continue;
    const name = match[1].trim();
    const [value, unit = ''] = match[2].split('%');
    const n = numeric(value);
    const key = JSON.stringify([name, unit, Number.isFinite(n) ? null : value]);
    const item = items.get(key);
    if (item && Number.isFinite(n)) item.value = String(numeric(item.value) + n);
    else if (!item) items.set(key, {key, name, value, unit});
  }
  return [...items.values()];
}

function normalized(text) {
  return text.toLocaleLowerCase('de').replace(/ß/g, 'ss').normalize('NFD').replace(/\p{M}/gu, '');
}

function tags(recipe) {
  return recipe.tags.map(tag => element('span', tag, 'tag'));
}

function renderCards() {
  const words = normalized(byId('search').value).trim().split(/\s+/);
  const matches = recipes.filter(r => words.every(word => r.searchText.includes(word)));
  byId('count').textContent = matches.length === 1 ? '1 Rezept' : matches.length + ' Rezepte';
  const cards = matches.map(r => {
    const card = element('a', null, 'recipe');
    card.href = '#' + encodeURIComponent(r.id);
    const meta = element('div', portionText(r.servings), 'meta');
    const arrow = element('span', '→', 'arrow');
    arrow.setAttribute('aria-hidden', 'true');
    meta.append(arrow);
    card.append(element('span', r.category, 'category'), element('strong', r.title), ...tags(r), meta);
    return card;
  });
  if (!cards.length) {
    cards.push(element('p', recipes.length ? 'Keine Treffer. Versuche einen anderen Suchbegriff.' : 'Noch keine Rezepte vorhanden.'));
  }
  byId('cards').replaceChildren(...cards);
}

function portionText(n) { return n + (n === 1 ? ' Portion' : ' Portionen'); }

function loadProgress(r) {
  const key = 'kochbuch:' + r.id;
  let saved = session.get(key);
  if (!saved) {
    try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  }
  const portions = saved?.portions;
  return {
    portions: Number.isInteger(portions) && portions >= 1 && portions <= Math.max(99, r.servings) ? portions : r.servings,
    checks: new Set(Array.isArray(saved?.checks) ? saved.checks : [])
  };
}

function save() {
  const key = 'kochbuch:' + active.id;
  const value = {portions: progress.portions, checks: [...progress.checks]};
  session.set(key, value);
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  byId('reset').disabled = !progress.checks.size;
}

function checklistRow(text, key) {
  const row = element('li');
  const label = element('label');
  const box = element('input');
  box.type = 'checkbox';
  box.checked = progress.checks.has(key);
  box.addEventListener('change', () => {
    if (box.checked) progress.checks.add(key);
    else progress.checks.delete(key);
    save();
  });
  label.append(box, element('span', text));
  row.append(label);
  return row;
}

function renderCooking() {
  const factor = progress.portions / active.servings;
  byId('servings').textContent = portionText(progress.portions);
  byId('minus').disabled = progress.portions <= 1;
  byId('plus').disabled = progress.portions >= Math.max(99, active.servings);
  byId('reset').disabled = !progress.checks.size;
  byId('ingredients').replaceChildren(...active.ingredients.map(i => {
    const text = [scaled(i.value, factor), i.unit, i.name].filter(Boolean).join(' ');
    return checklistRow(text, 'ingredient:' + i.key);
  }));
  byId('steps').replaceChildren(...active.steps.map(step => {
    const text = step.replace(token, (_, name, value, timer, time, tool) => {
      if (name) return [amount(value, factor), name].filter(Boolean).join(' ');
      if (time !== undefined) return [timer, amount(time, 1)].filter(Boolean).join(' ');
      return tool;
    });
    return checklistRow(text, 'step:' + step);
  }));
}

function route(moveFocus = false) {
  let id = '';
  try { id = decodeURIComponent(location.hash.slice(1)); } catch {}
  active = recipes.find(r => r.id === id);
  byId('overview').hidden = Boolean(active);
  byId('detail').hidden = !active;
  byId('status').textContent = !active && location.hash.length > 1 ? 'Dieses Rezept wurde nicht gefunden.' : '';
  document.title = active ? active.title + ' · Lieblingsrezepte' : 'Lieblingsrezepte';
  if (active) {
    progress = loadProgress(active);
    byId('title').textContent = active.title;
    byId('category').textContent = active.category;
    byId('tags').replaceChildren(...tags(active));
    byId('notes').replaceChildren(...active.notes.map(n => element('p', n.slice(1).trim(), 'note')));
    renderCooking();
  } else renderCards();
  if (moveFocus) (active ? byId('title') : byId('search')).focus({preventScroll:true});
  window.scrollTo(0, 0);
}

async function load() {
  byId('retry').hidden = true;
  byId('status').textContent = 'Rezepte werden geladen …';
  try {
    const response = await fetch('recipes.json');
    if (!response.ok) throw Error();
    recipes = (await response.json()).map(r => {
      const blocks = r.body.trim().split(/\n\s*\n/);
      const steps = blocks.filter(b => !b.startsWith('>'));
      return {...r, steps, notes: blocks.filter(b => b.startsWith('>')),
        ingredients: ingredientList(steps.join('\n')), searchText: normalized([r.title, r.category, ...r.tags, r.body].join(' '))};
    });
    route();
  } catch {
    byId('status').textContent = 'Die Rezepte konnten nicht geladen werden.';
    byId('retry').hidden = false;
  }
}

for (const [id, delta] of [['minus', -1], ['plus', 1]]) {
  byId(id).onclick = () => { progress.portions += delta; save(); renderCooking(); };
}
byId('reset').onclick = () => { progress.checks.clear(); save(); renderCooking(); };
byId('print').onclick = () => window.print();
byId('retry').onclick = load;
byId('search').oninput = renderCards;
window.addEventListener('hashchange', () => route(true));
load();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
