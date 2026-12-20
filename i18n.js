/* Switch FR / EN — lit les textes dans textes.json.
 * Aucun attribut à ajouter dans le HTML : les textes français de la page sont
 * retrouvés automatiquement grâce à textes.json ("fr"), puis remplacés par
 * ceux de la langue choisie. Le choix est mémorisé entre les pages. */
(() => {
  'use strict';

  const STORAGE_KEY = 'soparty-lang';
  const DEFAULT_LANG = 'fr';
  const LANGS = ['fr', 'en'];
  const ATTRS = ['alt', 'placeholder', 'aria-label', 'title', 'content'];
  const FAQ_LD_KEYS = ['faq.a1', 'faq.a2', 'faq.a3_full', 'faq.a4', 'faq.a5'];

  const norm = (s) => s.replace(/\s+/g, ' ').trim();

  let data = null;
  let current = DEFAULT_LANG;
  const reverse = {};
  const textItems = [];
  const attrItems = [];
  let titleKey = null;
  let ldScript = null;
  let switchBtn = null;

  function scan() {
    // Nœuds de texte
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        /^(SCRIPT|STYLE|NOSCRIPT)$/.test(n.parentNode.nodeName)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    });
    let node;
    while ((node = walker.nextNode())) {
      const key = reverse[norm(node.nodeValue)];
      if (key) {
        textItems.push({
          node,
          key,
          lead: node.nodeValue.match(/^\s*/)[0],
          trail: node.nodeValue.match(/\s*$/)[0],
        });
      }
    }

    // Attributs (alt, placeholder, aria-label, title, meta content)
    document
      .querySelectorAll('[alt],[placeholder],[aria-label],[title],meta[content]')
      .forEach((el) => {
        ATTRS.forEach((attr) => {
          if (attr === 'content' && el.nodeName !== 'META') return;
          const value = el.getAttribute(attr);
          if (value === null) return;
          const key = reverse[norm(value)];
          if (key) attrItems.push({ el, attr, key });
        });
      });

    // <title>
    titleKey = reverse[norm(document.title)] || null;

    // JSON-LD de la FAQ (contact.html)
    ldScript = document.querySelector('script[type="application/ld+json"]');
  }

  const t = (key, lang = current) =>
    (data[lang] && data[lang][key] !== undefined ? data[lang][key] : data[DEFAULT_LANG][key]);

  function apply(lang) {
    current = lang;
    document.documentElement.lang = lang;

    textItems.forEach(({ node, key, lead, trail }) => {
      node.nodeValue = lead + t(key) + trail;
    });
    attrItems.forEach(({ el, attr, key }) => el.setAttribute(attr, t(key)));
    if (titleKey) document.title = t(titleKey);

    if (ldScript) {
      try {
        const obj = JSON.parse(ldScript.textContent);
        (obj.mainEntity || []).forEach((q, i) => {
          q.name = t(`faq.q${i + 1}`);
          q.acceptedAnswer.text = t(FAQ_LD_KEYS[i]);
        });
        ldScript.textContent = JSON.stringify(obj, null, 2);
      } catch (e) {
        /* JSON-LD ignoré s'il est illisible */
      }
    }

    if (switchBtn) {
      switchBtn.querySelectorAll('[data-lang]').forEach((s) => {
        s.classList.toggle('is-active', s.dataset.lang === lang);
      });
    }

    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  }

  function setLang(lang) {
    if (!LANGS.includes(lang)) return;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) {}
    apply(lang);
  }

  function buildSwitch() {
    const host = document.querySelector('.header__actions');
    if (!host) return;
    switchBtn = document.createElement('button');
    switchBtn.type = 'button';
    switchBtn.className = 'lang-switch';
    switchBtn.setAttribute('aria-label', 'Changer de langue / Change language');
    switchBtn.innerHTML =
      '<span data-lang="fr">FR</span><span class="lang-switch__sep" aria-hidden="true">/</span><span data-lang="en">EN</span>';
    switchBtn.addEventListener('click', () => setLang(current === 'fr' ? 'en' : 'fr'));
    host.insertBefore(switchBtn, host.firstChild);
  }

  async function init() {
    try {
      const res = await fetch('textes.json', { cache: 'no-cache' });
      data = await res.json();
    } catch (e) {
      console.warn('i18n : textes.json introuvable (lance le site via un serveur, pas en file://)', e);
      return;
    }

    Object.keys(data[DEFAULT_LANG]).forEach((key) => {
      const v = data[DEFAULT_LANG][key];
      if (typeof v === 'string') reverse[norm(v)] = key;
    });

    let saved = DEFAULT_LANG;
    try {
      saved = localStorage.getItem(STORAGE_KEY) || DEFAULT_LANG;
    } catch (e) {}

    scan();
    buildSwitch();
    apply(LANGS.includes(saved) ? saved : DEFAULT_LANG);

    // Pour script.js (ex. mots du typewriter) : window.i18n.t('hero.words')
    window.i18n = { get lang() { return current; }, t, setLang };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();