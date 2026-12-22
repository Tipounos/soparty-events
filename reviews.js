/* Avis clients : « Voir plus / Voir moins » + carrousel.
 * Les avis viennent de reviews.json. */
async function loadReviews() {
  const res = await fetch('reviews.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`reviews.json : ${res.status}`);
  return res.json();
}

function formatDate(date) {
  if (!date) return '';
  const locale = document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR';
  const text = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(`${date}-15`));
  return text[0].toUpperCase() + text.slice(1);
}

// textContent partout : un texte d'avis ne peut pas injecter de HTML
function createCard(avis) {
  const el = (tag, className, text = '') => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };
  const card = el('article', 'review-card');
  const top = el('div', 'review-card__top');
  const header = el('div', 'review-card__header');
  const identity = el('div', 'review-card__identity');
  const id = el('div', 'review-card__review-id');
  const author = el('p', 'review-card__author', avis.auteur);
  const date = el('p', 'review-card__date', formatDate(avis.date));
  date.dataset.date = avis.date || '';
  const stars = el('div', 'review-card__stars', '★'.repeat(Math.round(avis.note)));
  stars.setAttribute('role', 'img');
  stars.setAttribute('aria-label', `${avis.note}/5`);

  id.append(author, date);
  identity.append(el('span', 'review-card__avatar', avis.auteur[0]), id);
  header.append(identity, stars);
  top.append(header, el('div', 'reviews__google-icon', 'Google'));
  card.append(top, el('p', 'review-card__text', avis.texte));
  return card;
}

document.addEventListener('DOMContentLoaded', async () => {
  const grid = document.querySelector('.reviews__grid');
  if (!grid) return;

  try {
    const data = await loadReviews();
    grid.replaceChildren(...data.avis.map(createCard));
    const score = document.querySelector('.reviews__score');
    if (score && data.note) score.textContent = Number(data.note).toFixed(1);
  } catch (e) {
    console.warn('Avis non chargés (lance le site via un serveur, pas en file://)', e);
  }

  const LABELS = {
    fr: { more: 'Voir plus', less: 'Voir moins', prev: 'Avis précédent', next: 'Avis suivant' },
    en: { more: 'Read more', less: 'Read less', prev: 'Previous review', next: 'Next review' },
  };
  const labels = () => LABELS[document.documentElement.lang] || LABELS.fr;

  /* ---------- Voir plus / Voir moins ---------- */

  const items = Array.from(grid.querySelectorAll('.review-card'), (card, i) => {
    const text = card.querySelector('.review-card__text');
    if (!text) return null;

    text.id = text.id || `review-text-${i + 1}`;
    text.classList.add('is-clamped');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'review-card__toggle';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', text.id);
    text.after(btn);

    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      text.classList.toggle('is-clamped', !open);
      btn.textContent = open ? labels().less : labels().more;
    });

    return { text, btn };
  }).filter(Boolean);

  // Le bouton n'apparaît que si le texte est réellement coupé
  function checkOverflow() {
    items.forEach(({ text, btn }) => {
      if (btn.getAttribute('aria-expanded') === 'true') return;
      btn.hidden = text.scrollHeight <= text.clientHeight + 1;
    });
  }

  /* ---------- Carrousel ---------- */

  const wrapper = document.createElement('div');
  wrapper.className = 'reviews__carousel';
  grid.before(wrapper);
  wrapper.append(grid);

  const [prev, next] = [-1, 1].map((dir) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `reviews__arrow reviews__arrow--${dir < 0 ? 'prev' : 'next'}`;
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${dir < 0 ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'}"/></svg>`;
    btn.addEventListener('click', () => {
      const card = grid.querySelector('.review-card');
      if (!card) return;
      const gap = parseFloat(getComputedStyle(grid).columnGap) || 0;
      grid.scrollBy({ left: dir * (card.offsetWidth + gap), behavior: 'smooth' });
    });
    wrapper.append(btn);
    return btn;
  });

  function updateArrows() {
    const max = grid.scrollWidth - grid.clientWidth;
    prev.hidden = next.hidden = max <= 5; // rien à faire défiler
    prev.disabled = grid.scrollLeft <= 5;
    next.disabled = grid.scrollLeft >= max - 5;
  }

  /* ---------- Langue et redimensionnement ---------- */

  function translate() {
    grid.querySelectorAll('[data-date]').forEach((d) => { d.textContent = formatDate(d.dataset.date); });
    items.forEach(({ btn }) => {
      btn.textContent = btn.getAttribute('aria-expanded') === 'true' ? labels().less : labels().more;
    });
    prev.setAttribute('aria-label', labels().prev);
    next.setAttribute('aria-label', labels().next);
  }

  function refresh() {
    checkOverflow();
    updateArrows();
  }

  document.addEventListener('langchange', () => { translate(); refresh(); });
  grid.addEventListener('scroll', updateArrows, { passive: true });
  window.addEventListener('resize', refresh);
  document.fonts?.ready.then(refresh);

  translate();
  refresh();
});