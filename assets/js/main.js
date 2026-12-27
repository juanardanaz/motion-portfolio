/* Juan Cruz Ardanaz — portfolio. Plain JS, no dependencies. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ------------------------------------------------------------ intro loader
     Shown once per browser session. It waits for fonts and the first image,
     never less than MIN ms (so the logo animation finishes) and never more than MAX ms. */
  function runLoader() {
    if (!root.classList.contains('is-loading')) return;
    var MIN = reduceMotion.matches ? 300 : 2400;   /* lets the logo finish drawing and filling */
    var MAX = 4200;
    var start = performance.now();
    var done = false;
    function finish() {
      if (done) return; done = true;
      try { sessionStorage.setItem('jc-intro', '1'); } catch (e) {}
      var wait = Math.max(0, MIN - (performance.now() - start));
      setTimeout(function () {
        root.classList.add('is-leaving');
        /* the page starts animating in while the curtain is still rising */
        setTimeout(function () { document.dispatchEvent(new CustomEvent('intro:done')); }, reduceMotion.matches ? 0 : 450);
        setTimeout(function () { root.classList.remove('is-loading', 'is-leaving'); }, reduceMotion.matches ? 50 : 1300);
      }, wait);
    }
    var ready = [];
    if (document.fonts && document.fonts.ready) ready.push(document.fonts.ready);
    var first = document.querySelector('.hero__photo img, .hero-film img, .feat video');
    if (first && first.tagName === 'IMG' && !first.complete) {
      ready.push(new Promise(function (r) { first.addEventListener('load', r, { once: true }); first.addEventListener('error', r, { once: true }); }));
    }
    Promise.all(ready).then(finish, finish);
    setTimeout(finish, MAX);
  }

  /* ------------------------------------------------------------ header capsule on scroll */
  function initHeader() {
    var ticking = false;
    function update() {
      root.classList.toggle('is-scrolled', window.scrollY > 24);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ------------------------------------------------------------ CV menus (open on click only) */
  function initCv() {
    var menus = Array.prototype.slice.call(document.querySelectorAll('[data-cv]'));
    function close(cv, focus) {
      var btn = cv.querySelector('button'); var list = cv.querySelector('.cv__menu');
      if (list.hidden) return;
      list.hidden = true; btn.setAttribute('aria-expanded', 'false');
      if (focus) btn.focus();
    }
    menus.forEach(function (cv) {
      var btn = cv.querySelector('button'); var list = cv.querySelector('.cv__menu');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = list.hidden;
        menus.forEach(function (m) { close(m); });
        if (open) {
          list.hidden = false; btn.setAttribute('aria-expanded', 'true');
          var firstItem = list.querySelector('a'); if (firstItem) firstItem.focus({ preventScroll: true });
        }
      });
      list.addEventListener('click', function (e) { if (e.target.closest('a')) close(cv); });
      cv.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') close(cv, true);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          var items = Array.prototype.slice.call(list.querySelectorAll('a'));
          var i = items.indexOf(document.activeElement);
          if (i < 0) return;
          e.preventDefault();
          items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
        }
      });
    });
    document.addEventListener('click', function (e) {
      menus.forEach(function (cv) { if (!cv.contains(e.target)) close(cv); });
    });
  }

  /* ------------------------------------------------------------ mobile menu */
  function initMenu() {
    var dlg = document.getElementById('menu');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    var opener = document.querySelector('[data-menu-open]');
    var root = document.documentElement;
    var still = window.matchMedia('(prefers-reduced-motion: reduce)');
    var after = null;
    function finish() {
      dlg.classList.remove('is-closing'); dlg.close(); root.classList.remove('menu-open');
      if (after) { var fn = after; after = null; fn(); }
    }
    function closeMenu() {
      if (!dlg.open || dlg.classList.contains('is-closing')) return;
      if (still.matches) { finish(); return; }
      dlg.classList.add('is-closing');
      var done = false;
      function end(e) { if (e && e.target !== dlg) return; if (done) return; done = true; dlg.removeEventListener('animationend', end); finish(); }
      dlg.addEventListener('animationend', end);
      setTimeout(end, 400);
    }
    opener.addEventListener('click', function () { root.classList.add('menu-open'); dlg.showModal(); });
    dlg.querySelector('[data-menu-close]').addEventListener('click', closeMenu);
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); closeMenu(); });
    dlg.querySelectorAll('[data-menu-link]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        // Close first, then go: closing returns focus to the menu button
        // and would otherwise undo the jump to the section.
        e.preventDefault();
        var url = new URL(a.href, location.href);
        var samePage = url.pathname === location.pathname && url.hash;
        after = function () {
          var target = samePage && document.getElementById(url.hash.slice(1));
          if (target) {
            target.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'start' });
            history.pushState(null, '', url.hash);
          } else {
            location.href = url.href;
          }
        };
        closeMenu();
      });
    });
    window.matchMedia('(min-width: 1024px)').addEventListener('change', function (m) { if (m.matches && dlg.open) finish(); });
  }

  /* ------------------------------------------------------------ lazy, viewport-aware loops */
  function initLoops() {
    var vids = Array.prototype.slice.call(document.querySelectorAll('video[data-lazy]'));
    function load(v) {
      if (v.dataset.loaded) return;
      v.querySelectorAll('source[data-src]').forEach(function (s) { s.src = s.dataset.src; });
      v.preload = 'auto';
      v.load();
      v.dataset.loaded = '1';
    }
    function play(v) {
      if (reduceMotion.matches) return;
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    }
    if (!('IntersectionObserver' in window)) { vids.forEach(function (v) { load(v); play(v); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting) { load(v); play(v); }
        else if (!v.paused) v.pause();
      });
    }, { rootMargin: '200px 200px' });
    vids.forEach(function (v) { io.observe(v); });
    reduceMotion.addEventListener('change', function (m) {
      vids.forEach(function (v) { if (m.matches) v.pause(); });
    });
  }

  /* ------------------------------------------------------------ carousels */
  function initCarousels() {
    document.querySelectorAll('[data-carousel]').forEach(function (c) {
      var track = c.querySelector('.carousel__track');
      var prev = c.querySelector('[data-prev]'); var next = c.querySelector('[data-next]');
      var bar = c.querySelector('[data-progress]');
      function step() { return Math.max(track.clientWidth * 0.8, 200); }
      function update() {
        var max = track.scrollWidth - track.clientWidth;
        prev.disabled = track.scrollLeft <= 2;
        next.disabled = track.scrollLeft >= max - 2;
        if (bar) {
          var visible = track.clientWidth / track.scrollWidth;
          var pos = max > 0 ? track.scrollLeft / max : 1;
          bar.style.width = Math.min(100, (visible + (1 - visible) * pos) * 100) + '%';
        }
      }
      var smooth = reduceMotion.matches ? 'auto' : 'smooth';
      prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: smooth }); });
      next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: smooth }); });
      track.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); track.scrollBy({ left: step(), behavior: smooth }); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); track.scrollBy({ left: -step(), behavior: smooth }); }
      });
      track.addEventListener('scroll', function () { requestAnimationFrame(update); }, { passive: true });
      window.addEventListener('resize', update);
      update();
    });
    /* dots for the featured strip (mobile) */
    document.querySelectorAll('[data-feat]').forEach(function (f) {
      var track = f.querySelector('.feat__track');
      var dots = f.querySelectorAll('.feat__dots span');
      track.addEventListener('scroll', function () {
        var items = track.children; var mid = track.scrollLeft + track.clientWidth / 2; var best = 0; var d = Infinity;
        for (var i = 0; i < items.length; i++) {
          var c = items[i].offsetLeft + items[i].offsetWidth / 2;
          if (Math.abs(c - mid) < d) { d = Math.abs(c - mid); best = i; }
        }
        dots.forEach(function (dot, i) { dot.classList.toggle('is-on', i === best); });
      }, { passive: true });
    });
  }

  /* ------------------------------------------------------------ video player (showreel + films) */
  function initPlayer() {
    var dlg = document.getElementById('player');
    if (!dlg || typeof dlg.showModal !== 'function') return;
    var frame = dlg.querySelector('[data-player-frame]');
    var title = dlg.querySelector('#player-title');
    var lastTrigger = null;
    function embed(spec) {
      var parts = spec.split(':'); var host = parts[0]; var id = parts[1];
      if (host === 'vimeo') return 'https://player.vimeo.com/video/' + id + '?autoplay=1&title=0&byline=0&portrait=0&dnt=1';
      return 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
    }
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-video]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      lastTrigger = a;
      var t = a.dataset.title || '';
      if (/^Showreel/i.test(t)) title.innerHTML = 'Showreel <span class="accent">' + t.replace(/^Showreel\s*/i, '') + '</span>';
      else title.textContent = t;
      var iframe = document.createElement('iframe');
      iframe.src = embed(a.dataset.video);
      iframe.title = t;
      iframe.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
      iframe.allowFullscreen = true;
      frame.innerHTML = ''; frame.appendChild(iframe);
      dlg.showModal();
    });
    function stop() { frame.innerHTML = ''; if (lastTrigger) lastTrigger.focus({ preventScroll: true }); }
    dlg.addEventListener('close', stop);
    dlg.querySelector('[data-player-close]').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  /* ------------------------------------------------------------ clients: "+24 more brands" (mobile) */
  function initClients() {
    var btn = document.querySelector('[data-clients-more]');
    if (!btn) return;
    var grid = document.getElementById(btn.getAttribute('aria-controls'));
    var label = btn.textContent;
    btn.addEventListener('click', function () {
      var open = grid.hasAttribute('data-collapsed');
      if (open) grid.removeAttribute('data-collapsed'); else grid.setAttribute('data-collapsed', '');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Show fewer brands' : label;
    });
  }

  runLoader();
  initHeader();
  initCv();
  initMenu();
  initLoops();
  initCarousels();
  initPlayer();
  initClients();
})();

/* ------------------------------------------------------------ custom cursor
   Only on devices with a real mouse, and only if the page has the .cursor element. */
(function () {
  var cursor = document.querySelector('.cursor');
  if (!cursor || !window.matchMedia('(pointer: fine)').matches) return;
  var mouseX = 0, mouseY = 0;
  function move() {
    cursor.style.transform = 'translate(' + mouseX + 'px, ' + mouseY + 'px) translate(-50%, -50%)';
    requestAnimationFrame(move);
  }
  document.addEventListener('mousemove', function (e) { mouseX = e.clientX; mouseY = e.clientY; }, { passive: true });
  move();
  /* hide it over anything clickable (links and buttons, including ones added later) */
  /* inverted effect over content: headings, text, photos and videos */
  var CONTENT = 'h1, h2, h3, p, dt, dd, img, video, .disp, .lab, .marquee';
  document.addEventListener('mouseover', function (e) {
    var t = e.target;
    var onLink = !!t.closest('a, button');
    cursor.classList.toggle('hide-cursor', onLink);
    cursor.classList.toggle('is-invert', !onLink && !!t.closest(CONTENT));
  });
})();

/* ------------------------------------------------------------ ScrollReveal
   Subtle and quick: short distance, no bounce, no stacked delays.
   Items that enter together (cards, hero lines) cascade with a small interval. */
(function () {
  if (typeof ScrollReveal === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var sr = ScrollReveal({
    origin: 'bottom',
    distance: '24px',
    duration: 700,
    delay: 0,
    opacity: 0,
    scale: 1,
    easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)',
    viewFactor: 0.15,                 /* starts when 15% of the element is visible */
    viewOffset: { bottom: 40 },
    cleanup: true                     /* removes inline styles after revealing, so hovers keep working */
  });

  /* Top of the page: waits for the intro loader so the animation isn't hidden behind it */
  function revealHero() {
    /* home */
    sr.reveal('.hero__title > span', { interval: 80 });
    sr.reveal('.hero__intro', { delay: 240 });
    sr.reveal('.hero__photo', { delay: 120, distance: '0px', scale: 0.96 });
    /* case pages */
    sr.reveal('.case-head > *', { interval: 80 });
    sr.reveal('.hero-film, .feat', { delay: 200 });
  }
  if (document.documentElement.classList.contains('is-loading')) {
    document.addEventListener('intro:done', revealHero, { once: true });
  } else {
    revealHero();
  }

  sr.reveal('.section-title');
  sr.reveal('.work__grid > li', { interval: 70 });
  sr.reveal('.clients__grid', { delay: 60 });
  sr.reveal('.about__text');
  sr.reveal('.about__photo', { delay: 100 });
  /* case pages */
  sr.reveal('.case-text__body, .case-text__side', { interval: 100 });
  sr.reveal('.films__title, .carousel__head, .pieces > .carousel__title');
  sr.reveal('.film, .stills > *, .pieces__grid > .tile', { interval: 80 });
  sr.reveal('.carousel__track', { delay: 60 });
  sr.reveal('.more-projects > a', { interval: 90 });

  sr.reveal('.contact', { distance: '32px' });
})();

/*=============== TAB TITLE CHANGE ===============
   When the visitor switches to another tab: after 0.8 s the title says "Hey!",
   1.2 s later it changes to "Don't go...". The real title comes back on return.
   Uses visibilitychange instead of blur, so it doesn't fire while someone
   clicks into the video player (the YouTube/Vimeo iframe also takes focus). */
(function () {
  var originalTitle = document.title;
  var timers = [];
  function clear() { timers.forEach(clearTimeout); timers = []; }

  document.addEventListener('visibilitychange', function () {
    clear();
    if (document.hidden) {
      originalTitle = document.title;
      timers.push(setTimeout(function () { document.title = 'Hey! 👋'; }, 800));
      timers.push(setTimeout(function () { document.title = 'Don’t go! Come back! 😱'; }, 2000));
    } else {
      document.title = originalTitle;
    }
  });
})();

/*=============== HOME TEXT CIRCULAR ===============
   Splits the text into letters and places each one around the circle.
   Only runs where the circle exists (the home), so case pages don't throw an error. */
(function () {
  var homeText = document.getElementById('hero-text');
  if (!homeText) return;
  var letters = homeText.textContent.trim().split('');
  var angleStep = 360 / letters.length;
  homeText.textContent = '';
  homeText.setAttribute('aria-hidden', 'true');
  letters.forEach(function (char, i) {
    var span = document.createElement('span');
    span.textContent = char;
    span.style.transform = 'rotate(' + (i * angleStep) + 'deg)';
    homeText.appendChild(span);
  });
})();
