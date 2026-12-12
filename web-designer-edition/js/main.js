(() => {
  const STORAGE_KEY = 'hassaan_site_v2';
  let S = window.SITE;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) S = { ...window.SITE, ...JSON.parse(saved) };
  } catch {}
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const isDesktop = () => matchMedia('(min-width: 901px)').matches;
  const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const whatsappHref = (v = '') => {
    const s = String(v).trim();
    if (!s) return '#contact';
    if (/^https?:\/\//i.test(s)) return s;
    const digits = s.replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}` : '#contact';
  };
  if (S.fullName) document.title = `${S.fullName}, ${String(S.role || 'web designer').toLowerCase()}`;

  document.documentElement.classList.add('js');

  /* ---------- Simple text fields ---------- */
  const cleanName = String(S.name || 'Hassaan').trim().replace(/\.+$/, '');
  const fullParts = String(S.fullName || cleanName).trim().split(/\s+/);
  const heroTitleEl = $('#hero-fullname');
  if (heroTitleEl && fullParts.length >= 2) {
    heroTitleEl.innerHTML = `<span>${esc(fullParts[0])}</span><span>${esc(fullParts.slice(1).join(' '))}</span>`;
    heroTitleEl.setAttribute('aria-label', S.fullName);
  } else if (heroTitleEl) {
    heroTitleEl.innerHTML = `<span>${esc(cleanName)}</span>`;
  }
  $$('[data-text]').forEach((el) => {
    const key = el.dataset.text;
    const v = key === 'name' ? cleanName : S[key];
    if (typeof v === 'string') el.textContent = v;
  });
  $('#year').textContent = new Date().getFullYear();
  if (S.credit) {
    const c = $('#credit');
    c.outerHTML = S.credit.url
      ? `<a href="${esc(S.credit.url)}" target="_blank" rel="noopener">${esc(S.credit.label)}</a>`
      : `<span id="credit">${esc(S.credit.label)}</span>`;
  }

  /* ---------- Portrait & Header Avatar ---------- */
  const portraitSrc = S.portrait || 'images/portrait-mockup.svg';
  const navAvatar = $('#nav-avatar');
  if (navAvatar && portraitSrc) navAvatar.src = portraitSrc;
  const heroPortraitImg = $('#portrait img');
  if (heroPortraitImg && portraitSrc) {
    heroPortraitImg.src = portraitSrc;
    heroPortraitImg.alt = `Portrait of ${S.fullName || cleanName}`;
  }
  const aboutCardImg = $('#about-card > img');
  if (aboutCardImg && portraitSrc) {
    aboutCardImg.src = portraitSrc;
    aboutCardImg.alt = `Portrait of ${S.fullName || cleanName}`;
  }

  /* ---------- Footer 3D roller text & width fitting ---------- */
  const footerRoller = $('#footer-roller');
  if (footerRoller) {
    const word = cleanName || 'Hassaan';
    footerRoller.innerHTML = `
      <span class="footer__measure">${esc(word)}</span>
      <span class="footer__roller-row">${[...word].map((ch, i) => `<span class="roller-char" style="--i:${i}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('')}</span>`;
  }

  function fitName() {
    [['#footer-roller', '.footer__measure', 1]].forEach(([box, ref, share]) => {
      const host = $(box);
      const el = $(ref, host);
      if (!host || !el) return;
      const avail = host.parentElement.clientWidth -
        parseFloat(getComputedStyle(host.parentElement).paddingLeft) -
        parseFloat(getComputedStyle(host.parentElement).paddingRight);
      const range = document.createRange();
      range.selectNodeContents(el);
      const fs = parseFloat(getComputedStyle(host).fontSize);
      const w = range.getBoundingClientRect().width;
      if (w > 0) {
        const size = ((avail * share * 0.985) / w) * fs;
        host.style.fontSize = `${size}px`;
        host.parentElement.style.setProperty('--fs', `${size}px`);
      }
    });
  }
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fitName);
  addEventListener('resize', fitName);

  /* ---------- Cover visual helper ---------- */
  function poster(item, opts = {}) {
    const vars = `--bg:${item.bg || '#061248'};--fg:${item.fg || '#FFFFFF'};--ratio:${opts.ratio || item.ratio || '16/10'}`;
    if (item.image) {
      return `<div class="poster" style="${vars}"><img src="${esc(item.image)}" alt="${esc(item.title || '')}" loading="lazy" decoding="async"></div>`;
    }
    const title = esc(opts.title ?? item.title ?? '');
    const meta = `<div class="poster__meta"><span>${esc(opts.metaL ?? '')}</span><span>${esc(opts.metaR ?? '')}</span></div>`;
    return `<div class="poster" style="${vars}" role="img" aria-label="${title}"><div class="poster__title">${title}</div>${meta}</div>`;
  }

  /* ---------- Hero: choreographed entrance reveal ---------- */
  const hero = $('.hero');
  const markReady = () => {
    document.body.classList.add('is-loaded');
    hero.classList.add('is-ready');
  };
  if (reduceMotion) {
    markReady();
    hero.classList.add('is-settled');
  } else {
    const start = () => requestAnimationFrame(() => requestAnimationFrame(() => {
      markReady();
      setTimeout(() => hero.classList.add('is-settled'), 1350);
    }));
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
    setTimeout(() => { markReady(); setTimeout(() => hero.classList.add('is-settled'), 1350); }, 1250);
  }

  /* ---------- Statement word ink ---------- */
  const ink = $('#ink');
  ink.innerHTML = S.statement.split(/\s+/).map((w) => `<span class="w">${esc(w)}</span>`).join(' ');
  const words = $$('.w', ink);
  let inked = -1;
  function updateInk() {
    const r = ink.getBoundingClientRect();
    const vh = innerHeight;
    const p = Math.min(1, Math.max(0, (vh * 0.88 - r.top) / (vh * 0.38 + r.height)));
    const n = reduceMotion ? words.length : Math.round(p * words.length);
    if (n === inked) return;
    inked = n;
    words.forEach((w, i) => w.classList.toggle('is-inked', i < n));
  }

  /* ---------- Nav & expandable translucent glass pill ---------- */
  const nav = $('#nav');
  const navPill = $('#nav-pill');
  const navToggle = $('#nav-toggle');
  const navDrawer = $('#nav-drawer');
  function setNavOpen(open) {
    navPill.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    navDrawer.setAttribute('aria-hidden', String(!open));
  }
  navToggle.addEventListener('click', () => setNavOpen(!navPill.classList.contains('is-open')));
  document.addEventListener('click', (e) => {
    if (navPill.classList.contains('is-open') && !navPill.contains(e.target)) setNavOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navPill.classList.contains('is-open')) {
      setNavOpen(false);
      navToggle.focus();
    }
  });

  const servicesEl = $('#services');
  function onScroll() {
    nav.classList.toggle('is-scrolled', scrollY > 30);
    updateInk();
    if (servicesEl) {
      document.body.classList.toggle('show-speak', servicesEl.getBoundingClientRect().top <= innerHeight * 0.88);
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', updateInk);
  onScroll();

  /* ---------- Smooth scrolling (Lenis) ---------- */
  let lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new window.Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true });
    const tick = (time) => { lenis.raf(time); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const target = id === '#top' || id === '#' ? document.body : $(id);
    if (!target) return;
    e.preventDefault();
    if (navPill.classList.contains('is-open') && navPill.contains(a)) setNavOpen(false);
    if (lenis) lenis.scrollTo(target === document.body ? 0 : target, { offset: id === '#main' ? 0 : -70 });
    else target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    if (id === '#main') $('#main').focus?.({ preventScroll: true });
  });

  /* ---------- Dual Editorial Theme (White + Blue / Dark + Blue) & Section Tones ---------- */
  const THEME_KEY = 'hassaan_theme_v1';
  const themePalettes = {
    light: {
      dark: { bg: '#FFFFFF', fg: '#0A0B14', fg2: '#3B4058', mute: '#666C85', rule: 'rgba(10, 11, 20, 0.12)' },
      deep: { bg: '#F6F7FB', fg: '#0A0B14', fg2: '#3B4058', mute: '#666C85', rule: 'rgba(10, 11, 20, 0.14)' },
    },
    dark: {
      dark: { bg: '#000000', fg: '#F4F5F8', fg2: '#B5BAC9', mute: '#858CA2', rule: 'rgba(255, 255, 255, 0.12)' },
      deep: { bg: '#090A0F', fg: '#F4F5F8', fg2: '#C2C7D6', mute: '#8D95AC', rule: 'rgba(255, 255, 255, 0.14)' },
    },
  };
  let isDarkTheme = false;
  try { isDarkTheme = localStorage.getItem(THEME_KEY) === 'dark'; } catch {}
  let activeToneName = 'dark';
  let currentPaletteKey = '';

  const themeToggleBtn = $('#theme-toggle');
  function syncThemeMeta() {
    document.documentElement.classList.toggle('is-dark', isDarkTheme);
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute('aria-pressed', String(isDarkTheme));
      themeToggleBtn.setAttribute('aria-label', isDarkTheme ? 'Switch to white theme' : 'Switch to dark theme');
    }
  }
  function setTone(name, force = false) {
    activeToneName = name || 'dark';
    const mode = isDarkTheme ? 'dark' : 'light';
    const paletteKey = `${mode}:${activeToneName}`;
    const t = themePalettes[mode][activeToneName];
    if (!t || (!force && paletteKey === currentPaletteKey)) return;
    currentPaletteKey = paletteKey;
    const b = document.body.style;
    b.setProperty('--tone-bg', t.bg);
    b.setProperty('--tone-fg', t.fg);
    b.setProperty('--tone-fg2', t.fg2);
    b.setProperty('--tone-mute', t.mute);
    b.setProperty('--tone-rule', t.rule);
    $('meta[name="theme-color"]')?.setAttribute('content', t.bg);
  }
  syncThemeMeta();
  setTone('dark', true);

  themeToggleBtn?.addEventListener('click', () => {
    isDarkTheme = !isDarkTheme;
    try { localStorage.setItem(THEME_KEY, isDarkTheme ? 'dark' : 'light'); } catch {}
    syncThemeMeta();
    setTone(activeToneName, true);
  });

  const toned = $$('[data-tone]');
  if ('IntersectionObserver' in window) {
    const toneIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setTone(e.target.dataset.tone); });
    }, { rootMargin: '-50% 0px -50% 0px' });
    toned.forEach((el) => toneIO.observe(el));
  }

  /* ---------- Services: 5 Web Design cards ---------- */
  const serviceIcons = {
    globe: '<svg class="swatch__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    booking: '<svg class="swatch__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4"/></svg>',
    landing: '<svg class="swatch__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    redesign: '<svg class="swatch__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 20V9"/></svg>',
    seo: '<svg class="swatch__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35M11 8v6M8 11h6"/></svg>',
  };
  const n = S.services.length;
  $('#swatches').innerHTML = S.services.map((s, i) => {
    const d = i - (n - 1) / 2;
    return `<li class="swatch${s.featured ? ' swatch--featured' : ''}" style="--d:${d};--abs-d:${Math.abs(d)};--z:${i + 1}">
      <div class="swatch__card" tabindex="0">
        <div class="swatch__head">
          ${serviceIcons[s.icon] || serviceIcons.globe}
          <h3 class="swatch__title">${esc(s.title)}</h3>
        </div>
        <p class="swatch__desc">${esc(s.desc)}</p>
        <ul class="swatch__pills">${s.items.map((t) => `<li class="swatch__pill">${esc(t)}</li>`).join('')}</ul>
      </div>
    </li>`;
  }).join('');

  /* ---------- Services background: scrolling web toolkit icons ---------- */
  const servicesSection = $('#services');
  const servicesBg = $('#services-bg');
  if (servicesBg && Array.isArray(S.tools)) {
    const bgSlots = [
      { x: 76, y: 18, r: -8,  speed: -175, dx: -24, dr: -9, sc: 0.98, op: 0.34 },
      { x: 24, y: 15, r: 8,   speed: -135, dx: 24,  dr: 8,  sc: 0.94, op: 0.32 },
      { x: 10, y: 6,  r: -11, speed: -205, dx: 26,  dr: -10, sc: 1.04, op: 0.36 },
      { x: 34, y: 46, r: -12, speed: -115, dx: -20, dr: 7,  sc: 0.9,  op: 0.28 },
      { x: 66, y: 44, r: -9,  speed: -185, dx: 22,  dr: -8, sc: 0.92, op: 0.28 },
      { x: 16, y: 74, r: -6,  speed: -210, dx: 24,  dr: 9,  sc: 0.96, op: 0.33 },
      { x: 42, y: 79, r: 7,   speed: -130, dx: -22, dr: -7, sc: 0.92, op: 0.29 },
      { x: 8,  y: 41, r: 9,   speed: -170, dx: 25,  dr: 10, sc: 1.0,  op: 0.35 },
      { x: 52, y: 34, r: 6,   speed: -145, dx: -24, dr: -8, sc: 0.94, op: 0.3  },
      { x: 88, y: 53, r: 11,  speed: -120, dx: -25, dr: 9,  sc: 0.96, op: 0.33 },
      { x: 60, y: 75, r: -10, speed: -180, dx: 22,  dr: -7, sc: 0.92, op: 0.3  },
      { x: 82, y: 78, r: 8,   speed: -155, dx: -22, dr: 8,  sc: 0.96, op: 0.33 },
      { x: 84, y: 7,  r: 10,  speed: -215, dx: -26, dr: 10, sc: 1.06, op: 0.38 },
    ];
    servicesBg.innerHTML = S.tools.map((t, i) => {
      const slot = bgSlots[i % bgSlots.length];
      return `<div class="bg-tool" style="--x:${slot.x};--y:${slot.y};--r:${slot.r};--speed:${slot.speed};--dx:${slot.dx};--dr:${slot.dr};--sc:${slot.sc};--op:${slot.op};--bg:${t.bg};--fg:${t.fg}">
        <span class="bg-tool__short">${esc(t.short)}</span>
        <span class="bg-tool__name">${esc(t.name)}</span>
      </div>`;
    }).join('');
  }

  /* ---------- Dialogs ---------- */
  function openDialog(d) {
    d.showModal();
    document.body.classList.add('has-dialog');
    lenis?.stop();
  }
  $$('dialog').forEach((d) => {
    d.addEventListener('close', () => { document.body.classList.remove('has-dialog'); lenis?.start(); });
    d.addEventListener('click', (e) => {
      if (e.target === d || e.target.closest('[data-close]')) d.close();
    });
  });

  /* ---------- Selected websites ---------- */
  const filters = $('#filters');
  filters.innerHTML = S.categories.map((c, i) =>
    `<button class="filter" type="button" aria-pressed="${i === 0}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');

  const list = $('#projects');
  list.innerHTML = S.projects.map((p, i) => `
    <li class="project" data-cat="${esc(p.category)}">
      <button class="project__btn" type="button" data-i="${i}">
        <div class="project__cover">${poster(p, { ratio: '16/10', metaL: p.category, metaR: p.year })}</div>
        <div class="project__meta-wrap">
          <div class="project__row">
            <h3 class="project__title">${esc(p.title)}</h3>
            <span class="project__view" aria-hidden="true">↗ View Project</span>
          </div>
          <p class="project__sum">${esc(p.summary)}</p>
        </div>
      </button>
    </li>`).join('');

  let activeCat = 'All';
  let showAllProjects = false;
  const workMore = $('#work-more');
  const viewAllBtn = $('#view-all-projects');
  const viewAllLabel = $('#view-all-label');

  function syncProjectVisibility() {
    const items = $$('.project', list);
    let shown = 0;
    items.forEach((li) => {
      const matches = activeCat === 'All' || li.dataset.cat === activeCat;
      const underCap = activeCat !== 'All' || showAllProjects || shown < 4;
      li.hidden = !(matches && underCap);
      if (matches) shown++;
    });
    if (workMore) workMore.hidden = activeCat !== 'All' || S.projects.length <= 4;
    if (viewAllBtn && viewAllLabel) {
      viewAllBtn.setAttribute('aria-expanded', String(showAllProjects));
      viewAllLabel.textContent = showAllProjects ? 'Show fewer projects' : 'View all my projects';
    }
  }
  syncProjectVisibility();

  viewAllBtn?.addEventListener('click', () => {
    showAllProjects = !showAllProjects;
    syncProjectVisibility();
    scheduleScrollAnim();
  });

  filters.addEventListener('click', (e) => {
    const b = e.target.closest('.filter');
    if (!b) return;
    $$('.filter', filters).forEach((f) => f.setAttribute('aria-pressed', f === b));
    activeCat = b.dataset.cat;
    syncProjectVisibility();
    scheduleScrollAnim();
  });

  /* Fluid cursor-following "View Project" pill */
  const projectCursor = $('#project-cursor');
  if (finePointer && projectCursor) {
    let cursorVisible = false;
    let cx = 0, cy = 0, tx = 0, ty = 0, crot = 0, cursorRaf = 0;
    let lastPX = -999, lastPY = -999;

    const hideCursor = () => {
      if (!cursorVisible) return;
      cursorVisible = false;
      projectCursor.classList.remove('is-visible');
    };

    const tickCursor = () => {
      cursorRaf = 0;
      const dx = tx - cx;
      const dy = ty - cy;
      cx += dx * 0.13;
      cy += dy * 0.13;
      const targetRot = Math.max(-8, Math.min(8, dx * 0.15));
      crot += (targetRot - crot) * 0.16;
      projectCursor.style.setProperty('--cx', `${cx.toFixed(1)}px`);
      projectCursor.style.setProperty('--cy', `${cy.toFixed(1)}px`);
      projectCursor.style.setProperty('--crot', `${crot.toFixed(2)}deg`);
      if (cursorVisible && (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25 || Math.abs(crot) > 0.08)) {
        cursorRaf = requestAnimationFrame(tickCursor);
      }
    };

    list.addEventListener('pointerover', (e) => {
      lastPX = e.clientX; lastPY = e.clientY;
      if (!e.target.closest('.project__btn')) return;
      if (!cursorVisible) {
        cx = e.clientX; cy = e.clientY - 6;
        tx = cx; ty = cy; crot = 0;
        projectCursor.style.setProperty('--cx', `${cx.toFixed(1)}px`);
        projectCursor.style.setProperty('--cy', `${cy.toFixed(1)}px`);
        projectCursor.style.setProperty('--crot', '0deg');
      }
      cursorVisible = true;
      projectCursor.classList.add('is-visible');
    });
    list.addEventListener('pointermove', (e) => {
      lastPX = e.clientX; lastPY = e.clientY;
      if (!e.target.closest('.project__btn')) return;
      tx = e.clientX;
      ty = e.clientY - 6;
      if (!cursorRaf) cursorRaf = requestAnimationFrame(tickCursor);
    });
    list.addEventListener('pointerout', (e) => {
      const leaving = e.target.closest('.project__btn');
      const entering = e.relatedTarget?.closest?.('.project__btn');
      if (leaving && leaving !== entering) hideCursor();
    });
    list.addEventListener('mouseleave', hideCursor);
    list.addEventListener('click', hideCursor);
    addEventListener('blur', hideCursor);

    const syncCursorOnScroll = () => {
      if (!cursorVisible) return;
      const under = document.elementFromPoint(lastPX, lastPY);
      if (!under || !under.closest?.('.project__btn')) hideCursor();
    };
    addEventListener('scroll', syncCursorOnScroll, { passive: true });
    addEventListener('wheel', () => requestAnimationFrame(syncCursorOnScroll), { passive: true });
  }

  /* ---------- Scroll-driven animations ---------- */
  const scrollHeads = $$('.scroll-head').map((el) => ({ el, y: 0, op: 1 }));
  const swatchesTrack = $('#swatches');
  const swatchCards = $$('.swatch', swatchesTrack).map((el) => ({ el, y: 0, s: 1, op: 1 }));
  const projectCards = $$('.project', list).map((el) => ({ el, x: 0, y: 0, s: 1, op: 1 }));
  let heroImgY = 0, heroImgS = 1, heroBgY = 0, heroBgS = 1, heroFgY = 0;
  let congestCur = isDesktop() && !reduceMotion ? 1 : 0;
  let spCur = 0;
  let scrollAnimRaf = 0;

  const smoothstep = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  function tickScrollAnim() {
    scrollAnimRaf = 0;
    if (reduceMotion) return;
    const vh = innerHeight || 800;
    const desktop = isDesktop();
    let moving = false;

    if (hero) {
      const hr = hero.getBoundingClientRect();
      const hp = Math.min(1.25, Math.max(0, -hr.top / Math.max(1, hr.height * 0.78)));
      const tImgY = -hp * (desktop ? 120 : 68);
      const tImgS = 1 + hp * 0.025;
      const tBgY = hp * (desktop ? 155 : 86);
      const tBgS = 1 + hp * 0.035;
      const tFgY = -hp * (desktop ? 26 : 12);
      heroImgY += (tImgY - heroImgY) * 0.16;
      heroImgS += (tImgS - heroImgS) * 0.16;
      heroBgY += (tBgY - heroBgY) * 0.16;
      heroBgS += (tBgS - heroBgS) * 0.16;
      heroFgY += (tFgY - heroFgY) * 0.16;
      if (Math.abs(tImgY - heroImgY) > 0.1 || Math.abs(tBgY - heroBgY) > 0.1) moving = true;
      else { heroImgY = tImgY; heroImgS = tImgS; heroBgY = tBgY; heroBgS = tBgS; heroFgY = tFgY; }
      hero.style.setProperty('--hero-img-y', `${heroImgY.toFixed(2)}px`);
      hero.style.setProperty('--hero-img-s', heroImgS.toFixed(4));
      hero.style.setProperty('--hero-bg-y', `${heroBgY.toFixed(2)}px`);
      hero.style.setProperty('--hero-bg-s', heroBgS.toFixed(4));
      hero.style.setProperty('--hero-fg-y', `${heroFgY.toFixed(2)}px`);
    }

    for (const h of scrollHeads) {
      const r = h.el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
      const ty = p < 0.5 ? 80 * (1 - smoothstep(0, 0.5, p)) : -56 * smoothstep(0.5, 1, p);
      const topOp = 0.2 + 0.8 * smoothstep(0.02, 0.34, p);
      h.y += (ty - h.y) * 0.16;
      h.op += (topOp - h.op) * 0.16;
      if (Math.abs(ty - h.y) > 0.1 || Math.abs(topOp - h.op) > 0.005) moving = true;
      else { h.y = ty; h.op = topOp; }
      h.el.style.setProperty('--head-y', `${h.y.toFixed(2)}px`);
      h.el.style.setProperty('--head-op', h.op.toFixed(3));
    }

    let congestTarget = 0;
    if (desktop && swatchesTrack) {
      const sr = swatchesTrack.getBoundingClientRect();
      const center = sr.top + sr.height / 2;
      const norm = Math.abs(center - vh * 0.52) / (vh * 0.52);
      congestTarget = smoothstep(0.14, 0.78, norm);
    }
    congestCur += (congestTarget - congestCur) * 0.14;
    if (Math.abs(congestTarget - congestCur) > 0.002) moving = true;
    else congestCur = congestTarget;
    swatchesTrack?.style.setProperty('--congest', congestCur.toFixed(4));

    if (!desktop) {
      for (const c of swatchCards) {
        const r = c.el.getBoundingClientRect();
        const center = r.top + r.height / 2;
        const norm = (center - vh * 0.5) / (vh * 0.56);
        const edge = smoothstep(0.22, 0.96, Math.abs(norm));
        const ty = norm > 0 ? edge * 28 : -edge * 18;
        const ts = 1 - edge * 0.09;
        c.y += (ty - c.y) * 0.16;
        c.s += (ts - c.s) * 0.16;
        if (Math.abs(ty - c.y) > 0.1 || Math.abs(ts - c.s) > 0.002) moving = true;
        else { c.y = ty; c.s = ts; }
        c.el.style.setProperty('--m-y', `${c.y.toFixed(2)}px`);
        c.el.style.setProperty('--m-s', c.s.toFixed(4));
      }
    }

    if (servicesBg && servicesSection) {
      const secR = servicesSection.getBoundingClientRect();
      const spTarget = Math.min(1, Math.max(-1, (vh * 0.5 - (secR.top + secR.height / 2)) / (vh * 0.5 + secR.height * 0.5)));
      spCur += (spTarget - spCur) * 0.14;
      if (Math.abs(spTarget - spCur) > 0.002) moving = true;
      else spCur = spTarget;
      servicesBg.style.setProperty('--sp', spCur.toFixed(4));
    }

    let visibleIdx = 0;
    for (const c of projectCards) {
      if (c.el.hidden) continue;
      const side = desktop ? (visibleIdx % 2 === 0 ? -1 : 1) : 0;
      visibleIdx++;
      const r = c.el.getBoundingClientRect();
      const center = r.top + r.height / 2;
      const norm = (center - vh * 0.5) / (vh * 0.58);
      const edge = smoothstep(0.24, 0.98, Math.abs(norm));
      const tx = -side * edge * 28;
      const ty = norm > 0 ? edge * 40 : -edge * 22;
      const ts = 1 - edge * 0.08;
      const topOp = 1 - edge * 0.55;
      c.x += (tx - c.x) * 0.15;
      c.y += (ty - c.y) * 0.15;
      c.s += (ts - c.s) * 0.15;
      c.op += (topOp - c.op) * 0.15;
      if (Math.abs(tx - c.x) > 0.1 || Math.abs(ty - c.y) > 0.1 || Math.abs(ts - c.s) > 0.002) moving = true;
      else { c.x = tx; c.y = ty; c.s = ts; c.op = topOp; }
      c.el.style.setProperty('--card-x', `${c.x.toFixed(2)}px`);
      c.el.style.setProperty('--card-y', `${c.y.toFixed(2)}px`);
      c.el.style.setProperty('--card-s', c.s.toFixed(4));
      c.el.style.setProperty('--card-op', c.op.toFixed(3));
    }

    if (moving) scrollAnimRaf = requestAnimationFrame(tickScrollAnim);
  }

  function scheduleScrollAnim() {
    if (!scrollAnimRaf && !reduceMotion) scrollAnimRaf = requestAnimationFrame(tickScrollAnim);
  }
  addEventListener('scroll', scheduleScrollAnim, { passive: true });
  addEventListener('resize', scheduleScrollAnim);
  scheduleScrollAnim();

  /* ---------- Case study modal (Website screenshots only, no external live-site buttons) ---------- */
  const caseDlg = $('#case');
  let caseLenis = null;
  if (window.Lenis && !reduceMotion && caseDlg) {
    caseLenis = new window.Lenis({
      wrapper: caseDlg,
      content: $('#case-body'),
      duration: 1.05,
      easing: (t) => 1 - Math.pow(1 - t, 4),
      smoothWheel: true,
    });
    const tickCase = (time) => {
      if (caseDlg.open) caseLenis.raf(time);
      requestAnimationFrame(tickCase);
    };
    requestAnimationFrame(tickCase);
  }
  function openCase(i) {
    const p = S.projects[i];
    const next = S.projects[(i + 1) % S.projects.length];

    $('#case-body').innerHTML = `
      <header class="case__head">
        <h2 class="case__title" id="case-title">${esc(p.title)}</h2>
        <div class="case__meta"><span>${[p.category, p.year].filter(Boolean).map(esc).join(' · ')}</span><span>${esc(p.role)}</span></div>
      </header>
      <div class="case__hero">${poster(p, { ratio: '16/9', metaL: p.category, metaR: p.year })}</div>
      <div class="case__cols">
        <section><h3>The challenge</h3><p>${esc(p.brief)}</p></section>
        <section><h3>What I built</h3><p>${esc(p.approach)}</p></section>
        <section><h3>The result</h3><p>${esc(p.outcome)}</p></section>
      </div>
      ${Array.isArray(p.gallery) && p.gallery.length ? `
        <div class="case__gallery">
          ${p.gallery.filter((g) => g && g.image).map((g, k) => `<div class="case__gallery-card"><img src="${esc(g.image)}" alt="${esc(p.title)} website showcase ${k + 1}" loading="lazy" decoding="async" /></div>`).join('')}
        </div>` : ''}
      <div class="case__next"><button class="btn btn--ink" type="button" data-next="${(i + 1) % S.projects.length}">Next project: ${esc(next.title)}</button></div>`;
    if (!caseDlg.open) openDialog(caseDlg);
    if (caseLenis) {
      caseLenis.resize();
      caseLenis.scrollTo(0, { immediate: true });
    } else {
      caseDlg.scrollTop = 0;
    }
  }
  list.addEventListener('click', (e) => {
    const b = e.target.closest('.project__btn');
    if (b) openCase(+b.dataset.i);
  });
  caseDlg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-next]');
    if (b) openCase(+b.dataset.next);
  });

  /* ---------- About ---------- */
  $('#facts').innerHTML = S.facts.map((f) => `<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('');

  const timelineEl = $('#timeline');
  const historyToggle = $('#history-toggle');
  const historyToggleLabel = $('#history-toggle-label');
  let historyExpanded = false;
  timelineEl.innerHTML = S.experience.map((x, i) => `
    <li class="history__item"${i > 0 ? ' hidden' : ''}>
      <div>
        <p class="history__place">${esc(x.place)}</p>
        <p class="history__role">${esc(x.title)}</p>
      </div>
      <span class="history__years">${esc(x.years)}</span>
    </li>`).join('');
  if (S.experience.length <= 1 && historyToggle) historyToggle.parentElement.hidden = true;
  historyToggle?.addEventListener('click', () => {
    historyExpanded = !historyExpanded;
    $$('.history__item', timelineEl).forEach((li, i) => { if (i > 0) li.hidden = !historyExpanded; });
    historyToggle.setAttribute('aria-expanded', String(historyExpanded));
    if (historyToggleLabel) historyToggleLabel.textContent = historyExpanded ? 'Hide' : 'Show all';
  });

  const cuts = [
    'font-weight:700',
    'font-weight:400;font-style:italic',
    'font-weight:800;letter-spacing:-.02em',
    'font-weight:600',
    'font-weight:300;letter-spacing:.02em',
  ];
  const clientItems = [...S.clients, ...S.clients];
  $('#clients').innerHTML = clientItems.map((c, i) => `<li style='${cuts[i % cuts.length]}'>${esc(c)}</li>`).join('');

  /* ---------- Contact headline 3D box flip keyword ---------- */
  const flipBox = $('#contact-flip');
  const contactWord = $('#contact-word');
  const contactWordNext = $('#contact-word-next');
  const contactWords = ['design', 'write', 'launch'];
  if (flipBox && contactWord && contactWordNext && !reduceMotion) {
    let wi = 0;
    setInterval(() => {
      const nextIdx = (wi + 1) % contactWords.length;
      contactWordNext.textContent = contactWords[nextIdx];
      flipBox.classList.add('is-flipping');
      setTimeout(() => {
        wi = nextIdx;
        contactWord.textContent = contactWords[wi];
        flipBox.classList.remove('is-flipping');
      }, 640);
    }, 2600);
  }

  /* ---------- Testimonials ---------- */
  const tTrack = $('#testimonials-track');
  if (tTrack && S.testimonials?.length) {
    const items = [...S.testimonials, ...S.testimonials];
    tTrack.innerHTML = items.map((t) => `
      <li class="t-card">
        <div>
          <p class="t-card__mark" aria-hidden="true">“</p>
          <p class="t-card__quote">${esc(t.quote)}</p>
        </div>
        <div class="t-card__foot">
          <div>
            <p class="t-card__stars" aria-label="5 out of 5 stars">★★★★★</p>
            <p class="t-card__author">${esc(t.author)}</p>
            <p class="t-card__org">${esc(t.org)}</p>
          </div>
        </div>
      </li>`).join('');
  }

  /* ---------- Contact & dynamic social icons ---------- */
  const socialSvgByKey = (key) => {
    if (key.includes('instagram')) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>';
    if (key.includes('facebook') || key === 'fb') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>';
    if (key.includes('linkedin')) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>';
    if (key.includes('behance')) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h5.5a3 3 0 0 1 0 6H3V7zm0 6h6a3.2 3.2 0 0 1 0 6H3v-6zM15 10h6M14 14.5a4 4 0 1 0 7.6-1.5H14.2"/></svg>';
    if (key.includes('dribbble')) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M8.56 2.75c4.37 6.03 6.02 9.42 8.03 17.72m2.54-15.38c-3.72 4.35-8.94 5.66-16.88 5.85m19.5 1.9c-3.5-.93-6.63-.82-8.94 0-2.58.92-5.01 2.86-7.44 6.32"/></svg>';
    if (key.includes('youtube')) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4"/><polygon points="10 9 16 12 10 15 10 9" fill="currentColor" stroke="none"/></svg>';
    if (key.includes('tiktok')) return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>';
    if (key.includes('twitter') || key === 'x') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>';
    return null;
  };

  const socialIcon = (s = {}) => {
    if (s.icon) return `<img src="${esc(s.icon)}" alt="" loading="lazy" decoding="async" />`;
    const byLabel = socialSvgByKey(String(s.label || '').trim().toLowerCase());
    if (byLabel) return byLabel;
    const byUrl = socialSvgByKey(String(s.url || '').trim().toLowerCase());
    if (byUrl) return byUrl;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
  };

  [$('#email'), ...$$('[data-email]')].forEach((el) => {
    if (!el) return;
    if (!el.children.length) el.textContent = S.email;
    el.href = `mailto:${S.email}`;
  });
  const waUrl = whatsappHref(S.whatsapp);
  [$('#whatsapp'), ...$$('[data-whatsapp]')].forEach((el) => { el.href = waUrl; });
  const activeSocials = (S.socials || []).filter((s) => s && s.label && s.url);
  $('#socials').innerHTML = activeSocials.map((s) =>
    `<a class="btn btn--line" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join('');
  const aboutSocials = $('#about-socials');
  if (aboutSocials) {
    if (activeSocials.length) {
      aboutSocials.innerHTML = activeSocials.map((s) =>
        `<a class="about__soc" href="${esc(s.url)}" target="_blank" rel="noopener" aria-label="${esc(s.label)}" title="${esc(s.label)}">${socialIcon(s)}</a>`
      ).join('');
      aboutSocials.hidden = false;
    } else {
      aboutSocials.innerHTML = '';
      aboutSocials.hidden = true;
    }
  }
})();
