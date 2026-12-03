// Deliwrapp & Co — page animée au scroll (vanilla JS, aucune dépendance)
(function () {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const vh = () => window.innerHeight;

  // ---------- 1. Découpage des titres mot à mot ----------
  function splitWords(el) {
    let i = 0;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) return frag.appendChild(document.createTextNode(' '));
            const w = document.createElement('span');
            w.className = 'w';
            const wi = document.createElement('span');
            wi.className = 'wi';
            wi.style.setProperty('--i', i++);
            wi.textContent = part;
            w.appendChild(wi);
            frag.appendChild(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) walk(child);
      });
    };
    el.setAttribute('aria-label', el.textContent.trim());
    walk(el);
  }
  $$('[data-split]').forEach(splitWords);

  // Citation : un span par mot, qui s'allume au fil du scroll
  const scrub = $('[data-scrub]');
  let scrubWords = [];
  if (scrub) {
    const words = scrub.textContent.trim().split(/\s+/);
    scrub.innerHTML = words.map((w) => `<span class="sw">${w}</span>`).join(' ');
    scrubWords = $$('.sw', scrub);
  }

  // ---------- 2. Apparitions (IntersectionObserver) ----------
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }),
    { threshold: 0.15, rootMargin: '0px 0px -8% 0px' }
  );
  $$('.reveal').forEach((el) => {
    const sibs = el.parentElement ? $$(':scope > .reveal', el.parentElement) : [];
    el.style.transitionDelay = `${Math.max(0, sibs.indexOf(el)) * 110}ms`;
    io.observe(el);
  });
  $$('[data-split]').forEach((el) => {
    if (el.tagName === 'H1') requestAnimationFrame(() => setTimeout(() => el.classList.add('in'), 60));
    else io.observe(el);
  });
  // le délai d'apparition des cartes ne doit pas ralentir l'inclinaison ensuite
  $$('.card.reveal').forEach((c) => c.addEventListener('transitionend', () => (c.style.transitionDelay = '0ms'), { once: true }));

  // ---------- Thème Jour / Nuit ----------
  const root = document.documentElement;
  const toggle = $('#theme-toggle');
  const metaTheme = $('meta[name="theme-color"]');
  function paintToggle() {
    const night = root.getAttribute('data-theme') === 'night';
    if (toggle) {
      toggle.setAttribute('aria-label', night ? 'Passer en mode jour' : 'Passer en mode nuit');
      toggle.setAttribute('aria-pressed', String(night));
      const label = $('.tt-label', toggle);
      if (label) label.textContent = night ? 'Nuit' : 'Jour';
    }
    if (metaTheme) metaTheme.setAttribute('content', night ? '#06070c' : '#f3ede3');
  }
  function setTheme(t) {
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('dc-theme', t); } catch (e) { /* stockage indisponible : le thème vaut pour cette visite */ }
    paintToggle();
  }
  paintToggle();
  if (toggle) {
    toggle.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'night' ? 'day' : 'night';
      if (!document.startViewTransition || reduce) return setTheme(next);
      // révélation circulaire qui part de l'interrupteur
      const r = toggle.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const vt = document.startViewTransition(() => setTheme(next));
      vt.ready.then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 750, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' }
        );
      });
    });
  }
  // suit le réglage du système tant que le visiteur n'a pas choisi lui-même
  if (window.matchMedia) {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      let saved = null;
      try { saved = localStorage.getItem('dc-theme'); } catch (err) {}
      if (!saved) {
        root.setAttribute('data-theme', e.matches ? 'night' : 'day');
        paintToggle();
      }
    });
  }

  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  if (reduce) {
    $$('[data-split], .reveal').forEach((el) => el.classList.add('in'));
    scrubWords.forEach((w) => w.classList.add('lit'));
    return; // pas d'animations liées au scroll
  }

  // ---------- 3. Éléments pilotés par le scroll ----------
  const nav = $('#nav');
  const bar = $('#scroll-progress');
  const hero = $('#hero');
  const heroText = $('[data-hero-text]');
  const heroArt = $('.hero-art');
  const layers = $$('.arches [data-depth]');
  const strip = $('.strip-track');
  const method = $('[data-method]');
  const steps = method ? $$('.step', method) : [];
  const current = $('#method-current');
  const parloir = $('[data-parloir]');
  const quote = scrub ? scrub.closest('blockquote') : null;

  let lastY = window.scrollY;
  let velocity = 0;
  let stripX = 0;
  let activeStep = -1;
  let navHidden = false;

  // progression d'un élément dans la fenêtre : 0 quand son haut touche le bas de l'écran, 1 quand son bas touche le haut
  const progressThrough = (el) => {
    const r = el.getBoundingClientRect();
    return clamp((vh() - r.top) / (vh() + r.height), 0, 1);
  };

  function frame() {
    const y = window.scrollY;
    const dy = y - lastY;
    lastY = y;
    velocity += (dy - velocity) * 0.15;

    // barre de progression
    const max = document.documentElement.scrollHeight - vh();
    if (bar) bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

    // nav : se cache en descendant, revient en remontant
    if (nav) {
      nav.classList.toggle('scrolled', y > 10);
      const hide = y > 400 && dy > 2 && !document.body.classList.contains('det-open');
      const show = dy < -2 || y < 400;
      if (hide && !navHidden) nav.classList.add('hidden'), (navHidden = true);
      else if (show && navHidden) nav.classList.remove('hidden'), (navHidden = false);
    }

    // hero : parallaxe des arches + texte qui s'éloigne
    if (hero && y < hero.offsetHeight + 200) {
      const p = clamp(y / hero.offsetHeight, 0, 1);
      if (heroText) {
        heroText.style.transform = `translateY(${p * 80}px)`;
        heroText.style.opacity = String(1 - p * 1.1);
      }
      if (heroArt) heroArt.style.transform = `translateY(${p * -40}px) scale(${1 + p * 0.06})`;
      layers.forEach((l) => {
        const d = parseFloat(l.dataset.depth) || 0;
        l.style.transform = `translateY(${-y * d}px)`;
      });
    }

    // bandeau : vitesse et inclinaison selon la vitesse de scroll
    if (strip) {
      const half = strip.scrollWidth / 2;
      stripX -= 0.6 + Math.abs(velocity) * 0.35;
      if (stripX <= -half) stripX += half;
      const skew = clamp(velocity * -0.35, -12, 12);
      strip.style.transform = `translate3d(${stripX}px,0,0) skewX(${skew}deg)`;
    }

    // méthode épinglée
    if (method && window.innerWidth > 960) {
      const r = method.getBoundingClientRect();
      const total = r.height - vh();
      const p = clamp(-r.top / total, 0, 1);
      method.style.setProperty('--mp', p.toFixed(4));
      const idx = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
      if (idx !== activeStep) {
        activeStep = idx;
        steps.forEach((s, i) => {
          s.classList.toggle('active', i === idx);
          s.classList.toggle('past', i < idx);
        });
        if (current) {
          current.textContent = String(idx + 1).padStart(2, '0');
          current.classList.remove('bump');
          void current.offsetWidth;
          current.classList.add('bump');
        }
      }
      method.toggleAttribute('data-done', p > 0.97);
    }

    // citation qui s'allume mot à mot
    if (quote && scrubWords.length) {
      const p = clamp((progressThrough(quote) - 0.2) / 0.4, 0, 1);
      const n = Math.round(p * scrubWords.length);
      scrubWords.forEach((w, i) => w.classList.toggle('lit', i < n));
    }

    // parloir : la lampe s'allume en approchant
    if (parloir) {
      const p = clamp((progressThrough(parloir) - 0.08) / 0.35, 0, 1);
      parloir.style.setProperty('--lamp', p.toFixed(3));
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- 4. Interactions souris ----------
  if (finePointer) {
    // cartes inclinables avec projecteur
    $$('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        if (!card.classList.contains('in')) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const yy = (e.clientY - r.top) / r.height;
        card.classList.add('tilting');
        card.style.setProperty('--ry', `${(x - 0.5) * 10}deg`);
        card.style.setProperty('--rx', `${(0.5 - yy) * 10}deg`);
        card.style.setProperty('--mx', `${x * 100}%`);
        card.style.setProperty('--my', `${yy * 100}%`);
      });
      card.addEventListener('pointerleave', () => {
        card.classList.remove('tilting');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });

    // les yeux de Frère Turing suivent la souris, et une lueur suit le curseur dans le parloir
    const eyes = $('.parloir .eyes');
    if (parloir) {
      parloir.addEventListener('pointermove', (e) => {
        const r = parloir.getBoundingClientRect();
        parloir.style.setProperty('--cx', `${e.clientX - r.left}px`);
        parloir.style.setProperty('--cy', `${e.clientY - r.top}px`);
      });
    }
    if (eyes) {
      window.addEventListener('pointermove', (e) => {
        const r = eyes.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh()) return;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const a = Math.atan2(e.clientY - cy, e.clientX - cx);
        const d = Math.min(1, Math.hypot(e.clientX - cx, e.clientY - cy) / 300);
        eyes.style.transform = `translate(${Math.cos(a) * 6 * d}px, ${Math.sin(a) * 6 * d}px)`;
      });
    }

    // boutons « magnétiques »
    $$('.btn-primary, .btn-lamp, .btn-ghost').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
      });
      b.addEventListener('pointerleave', () => (b.style.transform = ''));
    });
  }
})();
