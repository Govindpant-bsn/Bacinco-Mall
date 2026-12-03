/* ============================================
   Bacinco — motion layer (GSAP + ScrollTrigger + Lenis)
   Loaded after Bacinco.js. If any library is missing, or the visitor prefers
   reduced motion, this file does nothing and the site stays fully usable.
   ============================================ */
(() => {
  'use strict';

  const { gsap, ScrollTrigger, Lenis, Bacinco } = window;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!gsap || !ScrollTrigger || !Bacinco || reduceMotion) return;

  gsap.registerPlugin(ScrollTrigger);
  Bacinco.claimLoader();
  gsap.defaults({ ease: 'power3.out', duration: 0.9 });
  ScrollTrigger.config({ ignoreMobileResize: true });

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* Every element we hide up-front is recorded, so a failure can restore it. */
  const hidden = [];
  const hide = (targets, vars) => {
    const list = gsap.utils.toArray(targets);
    if (!list.length) return list;
    hidden.push(...list);
    gsap.set(list, vars);
    return list;
  };

  /* ---------- Lenis, driven by GSAP's ticker (one rAF loop, no duplicates) ---------- */
  let lenis = null;
  let tick = null;
  if (Lenis) {
    lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false // touch keeps native momentum
    });
    window.__lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- Helpers ---------- */
  function splitWords(el) {
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const inner = [];
    text.split(' ').forEach((word, i, all) => {
      const outer = document.createElement('span');
      outer.className = 'w';
      outer.setAttribute('aria-hidden', 'true');
      const i_ = document.createElement('span');
      i_.className = 'w__i';
      i_.textContent = word;
      outer.appendChild(i_);
      el.appendChild(outer);
      if (i < all.length - 1) el.appendChild(document.createTextNode(' '));
      inner.push(i_);
    });
    return inner;
  }

  let introDone = false;
  const afterIntro = [];
  const whenIntroDone = (fn) => (introDone ? fn() : afterIntro.push(fn));

  /* ---------- Hero intro + loader lift ---------- */
  const loader = $('#loader');
  const heroTitle = $$('.hero__title .reveal-line > span');
  const heroBits = [$('.hero .eyebrow'), $('.hero__sub'), ...$$('.hero__actions .btn')];
  const specItems = $$('.specsheet__item');
  const navInner = $('.nav__inner');

  let introStarted = false;
  function playIntro() {
    if (introStarted) return;
    introStarted = true;
    ScrollTrigger.refresh();

    const tl = gsap.timeline({
      onComplete() {
        introDone = true;
        afterIntro.splice(0).forEach(fn => fn());
      }
    });
    if (loader) {
      tl.to(loader, { yPercent: -100, duration: 0.95, ease: 'power3.inOut', onComplete: () => loader.remove() });
    }
    tl.to(heroTitle, { yPercent: 0, duration: 1.15, stagger: 0.09, ease: 'power4.out' }, loader ? '-=0.5' : 0)
      .to(heroBits, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.08 }, '-=0.75')
      .to(specItems, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.07 }, '-=0.55')
      .to(navInner, { autoAlpha: 1, y: 0, duration: 0.7 }, '-=0.9');
  }

  /* ---------- Scroll choreography (responsive via matchMedia) ---------- */
  const mm = gsap.matchMedia();

  function build() {
    hide(heroTitle, { yPercent: 110 });
    hide(heroBits, { autoAlpha: 0, y: 18 });
    hide(specItems, { autoAlpha: 0, y: 14 });
    hide(navInner, { autoAlpha: 0, y: -14 });

    mm.add({ wide: '(min-width: 981px)', narrow: '(max-width: 980px)' }, (ctx) => {
      const wide = ctx.conditions.wide;
      const dist = wide ? 36 : 22;
      const once = { once: true };

      /* Headings: word-by-word mask reveal */
      $$('.day__intro h2, .section-head h2, .visit__info h2').forEach((h) => {
        const words = splitWords(h);
        hide(words, { yPercent: 110 });
        ScrollTrigger.create({
          trigger: h, start: 'top 88%', ...once,
          onEnter: () => gsap.to(words, { yPercent: 0, duration: 1, stagger: 0.055, ease: 'power4.out' })
        });
      });

      /* Eyebrows and intro copy: short fade/slide */
      const softItems = [
        ...$$('main .eyebrow').filter(e => !e.closest('.hero')),
        ...$$('.day__intro-sub, .section-head--light p, .store-cta')
      ];
      softItems.forEach((el) => {
        hide(el, { autoAlpha: 0, y: 14 });
        ScrollTrigger.create({
          trigger: el, start: 'top 90%', ...once,
          onEnter: () => gsap.to(el, { autoAlpha: 1, y: 0, duration: 0.8 })
        });
      });

      /* Ruled lists: the hairline draws, then content rises in a stagger */
      const ruled = (selector, { content = true, stagger = 0.09, start = 'top 88%' } = {}) => {
        const items = $$(selector);
        if (!items.length) return;
        gsap.set(items, { '--line': 0 });
        if (content) hide(items.flatMap(i => Array.from(i.children)), { autoAlpha: 0, y: dist * 0.6 });
        hidden.push(...items);
        ScrollTrigger.batch(items, {
          start, ...once,
          onEnter: (batch) => {
            gsap.to(batch, { '--line': 1, duration: 1.1, ease: 'power3.inOut', stagger });
            if (content) {
              gsap.to(batch.flatMap(i => Array.from(i.children)), {
                autoAlpha: 1, y: 0, duration: 0.85, stagger: { each: 0.045, from: 'start' }, delay: 0.15,
                clearProps: 'transform'
              });
            }
          }
        });
      };
      ruled('.store-card', { stagger: 0.1 });          // directory rows
      ruled('.dine-card', { stagger: 0.14 });          // three columns, drawn left → right
      ruled('.faq-item', { content: false, stagger: 0.08 });

      /* Events: columns rise in sequence (no rules to draw here) */
      const events = hide('.event-card', { autoAlpha: 0, y: dist });
      ScrollTrigger.batch(events, {
        start: 'top 88%', ...once,
        onEnter: (b) => gsap.to(b, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1 })
      });

      /* Testimonials: lead quote first, supporting quotes follow */
      const quotes = hide('.testimonial-card', { autoAlpha: 0, y: dist });
      ScrollTrigger.batch(quotes, {
        start: 'top 88%', ...once,
        onEnter: (b) => gsap.to(b, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.16 })
      });

      /* Visit */
      const visitItems = hide('.visit__details > div, .visit__actions, .newsletter, .visit__form', { autoAlpha: 0, y: dist * 0.7 });
      ScrollTrigger.batch(visitItems, {
        start: 'top 90%', ...once,
        onEnter: (b) => gsap.to(b, { autoAlpha: 1, y: 0, duration: 0.85, stagger: 0.08 })
      });

      /* Each moment of the day: artwork unmasks from the side it sits on, copy settles in */
      $$('.moment').forEach((m) => {
        const media = $('.moment__media', m);
        const art = $('.moment__art', m);
        const copy = $('.moment__copy', m);
        const h3 = $('h3', copy);
        const words = splitWords(h3);
        const rest = [$('.moment__time', copy), $('p', copy), ...$$('.moment__list li', copy), $('.link-arrow', copy)].filter(Boolean);

        const mediaFirst = !!(media.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_FOLLOWING);
        const from = !wide ? 'inset(0% 0% 100% 0%)' : mediaFirst ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 0% 100%)';

        hide(media, { clipPath: from });
        hide(art, { scale: 1.16 });
        hide(words, { yPercent: 110 });
        hide(rest, { autoAlpha: 0, y: dist * 0.7 });

        gsap.timeline({ scrollTrigger: { trigger: m, start: 'top 68%', ...once } })
          .to(media, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power3.inOut', clearProps: 'clipPath' }, 0)
          .to(art, { scale: 1, duration: 1.6, ease: 'power3.out' }, 0)
          .to(words, { yPercent: 0, duration: 1, stagger: 0.06, ease: 'power4.out' }, 0.2)
          .to(rest, { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.07 }, 0.3);
      });

      /* Counters: count up once, when the strip is on screen and the intro has finished */
      $$('[data-count]').forEach((el) => {
        const end = parseInt(el.dataset.count, 10);
        const state = { v: 0 };
        el.style.minWidth = `${String(end).length}ch`; // mono font: no horizontal jitter while counting
        el.textContent = '0';
        ScrollTrigger.create({
          trigger: el, start: 'top 94%', ...once,
          onEnter: () => whenIntroDone(() => gsap.to(state, {
            v: end, duration: 1.7, ease: 'power2.out',
            onUpdate: () => { el.textContent = Math.round(state.v); },
            onComplete: () => { el.textContent = end; }
          }))
        });
      });

      return () => { /* matchMedia reverts triggers and inline styles on breakpoint change */ };
    });
  }

  /* ---------- Safety: if anything throws, show the site as-is ---------- */
  function failSafe(err) {
    console.error('[motion] disabled:', err);
    try {
      ScrollTrigger.getAll().forEach(t => t.kill());
      gsap.killTweensOf(hidden);
      gsap.set(hidden, { clearProps: 'all' });
      if (tick) gsap.ticker.remove(tick);
      lenis?.destroy();
      window.__lenis = null;
    } catch (_) { /* nothing left to do */ }
    Bacinco.hideLoader();
  }

  try {
    build();
  } catch (err) {
    failSafe(err);
    return;
  }

  /* Start the intro once fonts + page are ready (with ceilings so it never hangs) */
  const fontsReady = Promise.race([
    document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve(),
    new Promise(r => setTimeout(r, 1200))
  ]);
  const pageLoaded = document.readyState === 'complete'
    ? Promise.resolve()
    : new Promise(r => window.addEventListener('load', r, { once: true }));

  Promise.all([fontsReady, pageLoaded]).then(() => setTimeout(() => { try { playIntro(); } catch (e) { failSafe(e); } }, 300));
  setTimeout(() => { try { playIntro(); } catch (e) { failSafe(e); } }, 3500);

  /* Layout can change after fonts/images settle or an FAQ item opens: re-measure, debounced */
  let refreshTimer;
  const scheduleRefresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 250);
  };
  const ro = new ResizeObserver(scheduleRefresh);
  ro.observe(document.body);
  window.addEventListener('load', scheduleRefresh, { once: true });

  /* ---------- Cleanup ---------- */
  window.addEventListener('pagehide', () => {
    ro.disconnect();
    clearTimeout(refreshTimer);
    mm.revert();
    if (tick) gsap.ticker.remove(tick);
    lenis?.destroy();
    window.__lenis = null;
  });
})();
