/* ============================================
   Bacinco — core UI (no dependencies)
   Nav, mobile menu, anchors, FAQ, forms, time-of-day.
   Everything here works without GSAP/Lenis; motion.js layers on top.
   ============================================ */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* ---------- Page load curtain ----------
     motion.js can claim the loader to lift it with its own intro.
     If it doesn't (no GSAP, reduced motion), we fade it out here. */
  const loader = $('#loader');
  let loaderClaimed = false;

  function hideLoader(force) {
    if (!loader || (loaderClaimed && !force)) return;
    loader.classList.add('is-hidden');
    setTimeout(() => loader.remove(), 700);
  }

  if (reduceMotion) {
    hideLoader();
  } else {
    const afterLoad = () => setTimeout(hideLoader, 350);
    if (document.readyState === 'complete') afterLoad();
    else window.addEventListener('load', afterLoad, { once: true });
    setTimeout(hideLoader, 2500); // never let the curtain trap the page
  }

  window.Bacinco = {
    claimLoader() { loaderClaimed = true; },
    hideLoader() { hideLoader(true); }
  };

  const lenis = () => window.__lenis || null;

  /* ---------- Scroll progress (transform only) ---------- */
  const daybarFill = $('#daybarFill');
  function updateDaybar() {
    const h = document.documentElement;
    const max = h.scrollHeight - h.clientHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    daybarFill.style.transform = `scaleX(${p})`;
  }

  /* ---------- Nav: scrolled state, hide on scroll down, back-to-top ---------- */
  const nav = $('#siteNav');
  const navLinks = $$('[data-nav-link]');
  const backToTop = $('#backToTop');
  let lastY = window.scrollY;
  let ticking = false;

  function onScroll() {
    ticking = false;
    const y = window.scrollY;
    const dy = y - lastY;
    const menuOpen = mobileMenu.classList.contains('is-open');

    nav.classList.toggle('nav--scrolled', y > 40);
    if (!menuOpen && Math.abs(dy) > 4) {
      nav.classList.toggle('nav--hidden', dy > 0 && y > 140);
    }
    if (y <= 140) nav.classList.remove('nav--hidden');
    if (y < 200) navLinks.forEach(a => a.classList.remove('is-active'));

    backToTop.classList.toggle('is-visible', y > 600);
    updateDaybar();
    lastY = y;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener('resize', updateDaybar, { passive: true });

  /* ---------- Active nav link (observer, not a scroll handler) ---------- */
  const linkFor = new Map(navLinks.map(a => [a.getAttribute('href').slice(1), a]));
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || window.scrollY < 200) return;
      const active = linkFor.get(entry.target.id);
      if (!active) return;
      navLinks.forEach(a => a.classList.toggle('is-active', a === active));
    });
  }, { rootMargin: '-35% 0px -60% 0px' });
  linkFor.forEach((_, id) => { const s = document.getElementById(id); if (s) sectionObserver.observe(s); });

  /* ---------- Mobile menu ---------- */
  const burger = $('#navBurger');
  const mobileMenu = $('#mobileMenu');
  $$('a', mobileMenu).forEach((a, i) => a.style.setProperty('--i', i));

  function setMenu(open) {
    mobileMenu.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { nav.classList.remove('nav--hidden'); lenis()?.stop(); }
    else lenis()?.start();
  }
  burger.addEventListener('click', () => setMenu(!mobileMenu.classList.contains('is-open')));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileMenu.classList.contains('is-open')) { setMenu(false); burger.focus(); }
  });
  window.matchMedia('(min-width: 981px)').addEventListener('change', (e) => {
    if (e.matches && mobileMenu.classList.contains('is-open')) setMenu(false);
  });

  /* ---------- In-page anchors (Lenis-aware) ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const hash = a.getAttribute('href');
    if (hash.length < 2) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    e.preventDefault();

    const wasOpen = mobileMenu.classList.contains('is-open');
    if (wasOpen) setMenu(false);

    const go = () => {
      const l = lenis();
      if (l) l.scrollTo(target, { duration: 1.2, easing: (t) => 1 - Math.pow(1 - t, 4) });
      else target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    };
    // let the body unlock before measuring
    wasOpen ? requestAnimationFrame(go) : go();

    history.pushState(null, '', hash);
    if (target.id !== 'top') { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
  });

  backToTop.addEventListener('click', () => {
    const l = lenis();
    if (l) l.scrollTo(0, { duration: 1.4 });
    else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  /* ---------- Time of day: the "Day" section re-themes as each moment crosses mid-screen ---------- */
  const day = $('.day');
  if (day) {
    const momentObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) day.dataset.time = entry.target.dataset.moment;
      });
    }, { rootMargin: '-50% 0px -50% 0px' });
    $$('.moment').forEach(m => momentObserver.observe(m));

    // Above the first moment (intro) and below the last, fall back to the first/last theme
    const first = $('.moment', day);
    const introObserver = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) day.dataset.time = first.dataset.moment;
    }, { rootMargin: '0px 0px -50% 0px' });
    introObserver.observe($('.day__intro', day));
  }

  /* ---------- FAQ accordion (panel height handled in CSS) ---------- */
  const triggers = $$('.faq-item__trigger');
  triggers.forEach((trigger, i) => {
    const panel = trigger.nextElementSibling;
    trigger.id = trigger.id || `faq-q${i}`;
    panel.id = panel.id || `faq-a${i}`;
    trigger.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', trigger.id);

    trigger.addEventListener('click', () => {
      const willOpen = trigger.getAttribute('aria-expanded') !== 'true';
      triggers.forEach(t => t.setAttribute('aria-expanded', 'false'));
      trigger.setAttribute('aria-expanded', String(willOpen));
    });
  });

  /* ---------- Contact form validation ---------- */
  const form = $('#contactForm');
  const submitBtn = $('#submitBtn');
  const successMsg = $('#formSuccess');

  const validators = {
    nameField: (v) => v.trim().length >= 2 ? '' : 'Please enter your name.',
    emailField: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Please enter a valid email address.',
    messageField: (v) => v.trim().length >= 5 ? '' : 'Tell us a little more — at least 5 characters.'
  };

  function validateField(input) {
    const field = input.closest('.field');
    const errorEl = field.querySelector('.field__error');
    const msg = validators[input.id](input.value);
    field.classList.toggle('has-error', !!msg);
    input.setAttribute('aria-invalid', String(!!msg));
    if (errorEl) errorEl.textContent = msg;
    return !msg;
  }

  const formInputs = ['nameField', 'emailField', 'messageField'].map(id => document.getElementById(id));
  formInputs.forEach(input => {
    input.setAttribute('aria-describedby', input.id.replace('Field', 'Error'));
    input.addEventListener('blur', () => validateField(input));
    input.addEventListener('input', () => {
      if (input.closest('.field').classList.contains('has-error')) validateField(input);
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const allValid = formInputs.map(validateField).every(Boolean);
    if (!allValid) {
      formInputs.find(i => i.closest('.field').classList.contains('has-error'))?.focus();
      return;
    }

    submitBtn.classList.add('is-loading');
    submitBtn.disabled = true;

    setTimeout(() => {
      submitBtn.classList.remove('is-loading');
      submitBtn.disabled = false;
      successMsg.classList.add('is-visible');
      form.reset();
      formInputs.forEach(i => {
        i.closest('.field').classList.remove('has-error');
        i.setAttribute('aria-invalid', 'false');
      });
      setTimeout(() => successMsg.classList.remove('is-visible'), 6000);
    }, 1100);
  });

  /* ---------- Newsletter form ---------- */
  const newsletterForm = $('#newsletterForm');
  if (newsletterForm) {
    const email = $('#newsletterEmail');
    const submit = $('#newsletterSubmit');
    const success = $('#newsletterSuccess');

    newsletterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
      if (!valid) {
        email.focus();
        email.style.borderColor = 'var(--red-text)';
        return;
      }
      email.style.borderColor = '';
      submit.classList.add('is-loading');
      submit.disabled = true;

      setTimeout(() => {
        submit.classList.remove('is-loading');
        submit.disabled = false;
        success.classList.add('is-visible');
        newsletterForm.reset();
        setTimeout(() => success.classList.remove('is-visible'), 6000);
      }, 900);
    });
  }

  updateDaybar();
})();
