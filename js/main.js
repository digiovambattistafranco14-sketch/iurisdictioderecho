/* ═══════════════════════════════════════════════════════════
   Iurisdictio Derecho — interacciones
   Vanilla JS, sin dependencias. Todo degrada sin romper nada.
   ═══════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root   = document.documentElement;

  /* ── Año dinámico en el footer ───────────────────────── */
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ── Scroll suave ────────────────────────────────────────
     La rueda del mouse (y el touchpad) no salta de a escalones: cada
     giro corre un objetivo y la página lo persigue con inercia. Se usa
     el scroll nativo de la ventana —no se mueve el contenido con
     transform—, así que siguen funcionando la barra, el teclado, el
     "buscar en la página", position: sticky y los observers.
     En pantallas táctiles no se toca nada: el dedo ya tiene la inercia
     del sistema. Con "reducir movimiento" activado no se instala. */
  const smooth = (() => {
    if (reduce) return null;
    root.classList.add('has-smooth');

    const FOLLOW = 5.2;               // más bajo = más inercia
    let target = window.scrollY, current = target, lastSet = target;
    let raf = 0, last = 0, tween = null;

    const maxScroll = () => root.scrollHeight - window.innerHeight;
    const clamp = v => Math.max(0, Math.min(maxScroll(), v));
    const easeInOutQuart = t => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0; tween = null;
      current = target = lastSet = window.scrollY;
    };

    const frame = now => {
      const dt = Math.min(Math.max((now - last) / 1000, 0), 1 / 20);
      last = now;

      if (tween) {
        if (tween.start === null) tween.start = now;
        const t = Math.min((now - tween.start) / tween.dur, 1);
        current = tween.from + (tween.to - tween.from) * easeInOutQuart(t);
        if (t >= 1) { tween = null; target = current; }
      } else {
        // Interpolación independiente de los fps: igual a 60 Hz que a 144
        current += (target - current) * (1 - Math.exp(-FOLLOW * dt));
        if (Math.abs(target - current) < .4) current = target;
      }

      lastSet = current;
      window.scrollTo(0, current);
      raf = (tween || current !== target) ? requestAnimationFrame(frame) : 0;
    };

    const run = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    window.addEventListener('wheel', e => {
      if (e.ctrlKey || e.defaultPrevented) return;                 // zoom
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;         // horizontal
      if (document.body.style.overflow === 'hidden') return;       // menú abierto
      e.preventDefault();

      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
      if (!raf) current = target = window.scrollY;   // retoma de donde dejó el teclado o la barra
      if (tween) { tween = null; target = current; } // la rueda manda sobre un ancla en curso
      target = clamp(target + e.deltaY * unit);
      run();
    }, { passive: false });

    // Si otro mueve la página (barra, teclado, dedo), soltamos el control
    window.addEventListener('scroll', () => {
      if (raf && Math.abs(window.scrollY - lastSet) > 2) stop();
    }, { passive: true });
    window.addEventListener('touchstart', () => { if (raf) stop(); }, { passive: true });

    return {
      to(y) {
        if (!raf) current = window.scrollY;
        const to = clamp(y);
        const dist = Math.abs(to - current);
        if (dist < 1) return;
        tween = { from: current, to, start: null, dur: Math.min(1700, 650 + dist * .17) };
        run();
      }
    };
  })();

  /* ── Todo lo que depende de la posición del scroll ───────
     Un solo manejador por cuadro: nav pegado, WhatsApp flotante,
     la tinta de la regla del margen y el parallax de la carátula. */
  const nav        = document.getElementById('nav');
  const fab        = document.getElementById('fab');
  const rule       = document.querySelector('.rule');
  const cover      = document.querySelector('.cover');
  const coverBody  = document.querySelector('.cover__body');
  const coverPlate = document.querySelector('.cover__plate');
  const wide       = window.matchMedia('(min-width: 1025px)');

  let coverH = cover ? cover.offsetHeight : 0;
  let parallax = !reduce && wide.matches;
  let ticking = false;

  const onScroll = () => {
    const y   = window.scrollY;
    const max = root.scrollHeight - window.innerHeight;

    nav.classList.toggle('is-stuck', y > 24);
    if (fab) fab.classList.toggle('is-on', y > 420);
    if (rule) rule.style.setProperty('--p', max > 0 ? Math.min(y / max, 1).toFixed(4) : 0);

    // La carátula se queda un poco atrás mientras el expediente sube:
    // el texto a un ritmo y la placa a otro, para dar profundidad.
    if (parallax && coverBody && y <= coverH) {
      const k = y / coverH;
      coverBody.style.transform  = `translate3d(0,${(y * .22).toFixed(1)}px,0)`;
      coverBody.style.opacity    = (1 - k * .55).toFixed(3);
      coverPlate.style.transform = `translate3d(0,${(y * .1).toFixed(1)}px,0)`;
    }
    ticking = false;
  };

  const requestTick = () => {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  };
  window.addEventListener('scroll', requestTick, { passive: true });
  window.addEventListener('resize', () => {
    coverH = cover ? cover.offsetHeight : 0;
    requestTick();
  }, { passive: true });

  wide.addEventListener('change', () => {
    parallax = !reduce && wide.matches;
    if (!parallax && coverBody) {
      coverBody.style.transform = coverBody.style.opacity = coverPlate.style.transform = '';
    }
    requestTick();
  });
  onScroll();

  /* ── Menú móvil ──────────────────────────────────────── */
  const burger = document.getElementById('burger');
  const mmenu  = document.getElementById('mobilemenu');

  const closeMenu = () => {
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Abrir menú');
    mmenu.hidden = true;
    document.body.style.overflow = '';
  };

  if (burger && mmenu) {
    burger.addEventListener('click', () => {
      if (burger.getAttribute('aria-expanded') === 'true') { closeMenu(); return; }
      burger.setAttribute('aria-expanded', 'true');
      burger.setAttribute('aria-label', 'Cerrar menú');
      mmenu.hidden = false;
      document.body.style.overflow = 'hidden';
    });

    mmenu.addEventListener('click', e => {
      if (e.target.closest('a')) closeMenu();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !mmenu.hidden) { closeMenu(); burger.focus(); }
    });
  }

  /* ── Cifras que cuentan hasta su valor ───────────────────
     El número final ya está escrito en el HTML: sin JS o con
     "reducir movimiento" se lee tal cual, sin animación. */
  const countUp = (el, delay) => {
    const end = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.dec || '0', 10);
    const pad = parseInt(el.dataset.pad || '0', 10);
    const fmt = v => v.toFixed(dec).padStart(pad, '0');
    const dur = 1600;
    el.textContent = fmt(0);

    window.setTimeout(() => {
      const t0 = performance.now();
      const step = now => {
        const t = Math.min((now - t0) / dur, 1);
        el.textContent = fmt(end * (1 - Math.pow(2, -10 * t)));  // easeOutExpo
        if (t < 1) requestAnimationFrame(step);
        else el.textContent = fmt(end);
      };
      requestAnimationFrame(step);
    }, delay);
  };

  /* ── Reveal on scroll ────────────────────────────────────
     Los bloques que entran juntos en pantalla se escalonan solos
     (salvo los que ya traen su propio retardo en el HTML). */
  // La carátula anima sola con CSS al cargar (ver styles.css): no pasa por acá
  const revealables = [...document.querySelectorAll('.reveal')].filter(el => !el.closest('.cover'));

  if (reduce || !('IntersectionObserver' in window)) {
    revealables.forEach(el => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries, obs) => {
      let i = 0;
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        if (!el.style.getPropertyValue('--d')) {
          el.style.setProperty('--d', Math.min(i * .08, .4).toFixed(2) + 's');
        }
        i++;
        el.classList.add('is-in');
        obs.unobserve(el);

        const delay = parseFloat(el.style.getPropertyValue('--d')) * 1000 + 250;
        el.querySelectorAll('[data-count]').forEach(n => countUp(n, delay));
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    revealables.forEach(el => io.observe(el));
  }

  /* ── Foliatura viva: qué hoja del expediente se está leyendo ─
     Un solo observer sobre las secciones; gana la más visible.  */
  const folio      = document.getElementById('folio');
  const folioN     = document.getElementById('folioN');
  const folioLabel = document.getElementById('folioLabel');
  const sections   = [...document.querySelectorAll('[data-folio]')];
  const navLinks   = [...document.querySelectorAll('.nav__links a')];

  // Las secciones sobre fondo oscuro necesitan el folio en claro
  const isDark = s => s.matches('.cover, .prev, .contact');

  if (folio && sections.length) {
    let current = null;

    const setFolio = section => {
      if (section === current) return;
      current = section;

      folio.classList.add('is-swapping');
      folio.style.color = isDark(section) ? '#8C8272' : '#A79E8B';

      window.setTimeout(() => {
        folioN.textContent     = section.dataset.folio;
        folioLabel.textContent = section.dataset.label;
        folio.classList.remove('is-swapping');
      }, reduce ? 0 : 180);

      const id = section.id;
      navLinks.forEach(a => {
        a.classList.toggle('is-here', Boolean(id) && a.getAttribute('href') === '#' + id);
      });
    };

    if ('IntersectionObserver' in window) {
      const seen = new Map();

      const folioIO = new IntersectionObserver(entries => {
        entries.forEach(e => seen.set(e.target, e.intersectionRatio));

        let best = null, bestRatio = 0;
        seen.forEach((ratio, el) => {
          if (ratio > bestRatio) { bestRatio = ratio; best = el; }
        });
        if (best) setFolio(best);
      }, { threshold: [0, .15, .35, .55, .75, 1] });

      sections.forEach(s => folioIO.observe(s));
    }
  }

  /* ── Acordeones: índice de áreas y consultas ─────────────
     Ambos usan <details> nativo (teclado, ARIA y fallback sin
     JS gratis por parte del navegador). Solo agregamos la regla
     de "un panel abierto a la vez" dentro de cada grupo. ── */
  const closeSiblingsOnOpen = group => {
    group.forEach(item => {
      item.addEventListener('toggle', () => {
        if (!item.open) return;
        group.forEach(other => { if (other !== item) other.open = false; });
      });
    });
  };
  closeSiblingsOnOpen(document.querySelectorAll('.qa'));
  closeSiblingsOnOpen(document.querySelectorAll('.toc__det'));

  /* ── Anclas: viajan con el mismo motor suave ─────────── */
  const scrollPad = () => parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;

  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const target = document.querySelector(link.getAttribute('href'));
      if (!target) return;
      e.preventDefault();

      if (smooth) {
        smooth.to(target.getBoundingClientRect().top + window.scrollY - scrollPad());
      } else {
        target.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
      // Sin esto, el teclado se queda arriba mientras la página baja
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  });
})();
