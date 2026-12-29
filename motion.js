/* Studio Motion Controller & Live Audio Spectrum Analyzer (No inline styles left behind). */
(function () {
  const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const EASE_SPRING = 'cubic-bezier(0.28, 1.24, 0.55, 1)';
  const RISE = [
    { opacity: 0, transform: 'translate3d(0, 10px, 0)' },
    { opacity: 1, transform: 'none' },
  ];
  const FADE = [{ opacity: 0 }, { opacity: 1 }];
  const POP = [{ scale: 0.65 }, { scale: 1.18, offset: 0.48 }, { scale: 1 }];
  const STILL_SELECTOR = 'video, canvas, iframe, .monitor-screen';
  const SPOTLIGHT_SELECTOR = '.asset, .kb-card, .matrix-card, .engine-card';
  const SPOTLIGHT_RADIUS = 180;

  const html = document.documentElement;
  const reduceMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  let motionPref = 'auto';
  let themePref = 'light';
  try {
    motionPref = localStorage.getItem('swen-motion') || 'auto';
    themePref = localStorage.getItem('swen-theme') || 'light';
  } catch {}

  const running = new Set();
  const latest = new WeakMap();
  let layoutEpoch = 0;

  window.addEventListener(
    'scroll',
    () => {
      layoutEpoch++;
    },
    { passive: true, capture: true },
  );
  window.addEventListener(
    'resize',
    () => {
      layoutEpoch++;
    },
    { passive: true },
  );

  function isMotionOn() {
    return motionPref === 'on' || (motionPref === 'auto' && !reduceMedia.matches);
  }

  function applyPrefs() {
    html.dataset.motion = isMotionOn() ? 'on' : 'off';
    html.dataset.theme = themePref === 'dark' ? 'dark' : 'light';
    if (!isMotionOn()) {
      stopAll();
      document.querySelectorAll('.tilt-stage').forEach((el) => (el.style.transform = ''));
      document.querySelectorAll('.art video').forEach((el) => el.pause());
    }
    restartAudio();
  }

  function stopAll() {
    for (const anim of [...running]) {
      try {
        anim.cancel();
      } catch {}
    }
    running.clear();
  }

  function play(el, keyframes, options) {
    if (!el || !el.isConnected || !isMotionOn()) return;
    const prev = latest.get(el);
    if (prev) {
      try {
        prev.cancel();
      } catch {}
    }
    const anim = el.animate(keyframes, options);
    running.add(anim);
    latest.set(el, anim);
    anim.onfinish = anim.oncancel = () => running.delete(anim);
  }

  // Reading-order entrance
  function planEntrance(boxes, viewportHeight) {
    const step = 38,
      maxDelay = 190,
      rowTolerance = 24;
    const visible = boxes
      .map((b, index) => ({ top: b.top, left: b.left, height: b.height, index }))
      .filter((b) => b.height > 0 && b.top < viewportHeight && b.top + b.height > 0)
      .sort((a, b) => a.top - b.top);
    const rows = [];
    for (const box of visible) {
      const last = rows[rows.length - 1];
      if (last && box.top - last[0].top <= rowTolerance) last.push(box);
      else rows.push([box]);
    }
    return rows
      .flatMap((row) => row.sort((a, b) => a.left - b.left))
      .map((box, order) => ({ index: box.index, delay: Math.min(order * step, maxDelay) }));
  }

  function collectBlocks(container) {
    if (!container) return [];
    const unwrap = '.columns, .workspace-grid, .gallery, .kb-grid, .matrix-grid, .stats-row, .kanban-grid';
    const out = [];
    for (const child of container.children) {
      if (child.matches(unwrap)) out.push(...collectBlocks(child));
      else out.push(child);
    }
    return out;
  }

  function animateEntrance(container) {
    if (!isMotionOn() || !container) return;
    const blocks = collectBlocks(container);
    const boxes = blocks.map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, left: r.left, height: r.height };
    });
    for (const { index, delay } of planEntrance(boxes, window.innerHeight)) {
      const el = blocks[index];
      const still = el.matches(STILL_SELECTOR) || el.querySelector(STILL_SELECTOR);
      play(el, still ? FADE : RISE, {
        duration: still ? 200 : 360,
        delay,
        easing: EASE_OUT,
        fill: 'backwards',
      });
    }
  }

  // FLIP Sliding Pill for persistent or re-rendered nav containers
  const pillState = new Map();
  function syncFlipNav(container, key, pillClass = 'nav-indicator') {
    if (!container) return;
    container.classList.add('flip-nav-host');
    let pill = container.querySelector('.' + pillClass);
    if (!pill) {
      pill = document.createElement('span');
      pill.className = pillClass;
      pill.setAttribute('aria-hidden', 'true');
      container.prepend(pill);
    }
    container.classList.add('has-indicator');
    const activeBtn = container.querySelector('button.active');
    if (!activeBtn) {
      pill.style.opacity = '0';
      pillState.delete(key);
      return;
    }
    const target = {
      x: activeBtn.offsetLeft,
      y: activeBtn.offsetTop,
      w: activeBtn.offsetWidth,
      h: activeBtn.offsetHeight,
    };
    const prev = pillState.get(key);
    pillState.set(key, target);

    if (!prev || !isMotionOn()) {
      pill.style.transition = 'none';
      pill.style.width = target.w + 'px';
      pill.style.height = target.h + 'px';
      pill.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
      pill.style.opacity = '1';
      pill.getBoundingClientRect();
      pill.style.transition = '';
      return;
    }
    pill.style.transition = 'none';
    pill.style.width = prev.w + 'px';
    pill.style.height = prev.h + 'px';
    pill.style.transform = `translate3d(${prev.x}px, ${prev.y}px, 0)`;
    pill.style.opacity = '1';
    pill.getBoundingClientRect();
    pill.style.transition = '';
    pill.style.width = target.w + 'px';
    pill.style.height = target.h + 'px';
    pill.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
  }

  // Pointer-local Spotlight Cards (1 transform write per frame)
  function bindSpotlights(root) {
    if (!root) return;
    root.querySelectorAll(SPOTLIGHT_SELECTOR).forEach((card) => {
      if (card.dataset.spotlight) return;
      card.dataset.spotlight = 'ready';
      card.classList.add('rb-spotlight');
      const light = document.createElement('span');
      light.className = 'rb-spotlight-light';
      light.setAttribute('aria-hidden', 'true');
      card.prepend(light);

      let rect = null,
        epoch = -1,
        raf = 0,
        px = 0,
        py = 0;
      const measure = () => {
        if (!rect || epoch !== layoutEpoch) {
          rect = card.getBoundingClientRect();
          epoch = layoutEpoch;
        }
        return rect;
      };
      const draw = () => {
        raf = 0;
        if (!isMotionOn() || !card.isConnected) return;
        const box = measure();
        light.style.transform = `translate3d(${px - box.left - SPOTLIGHT_RADIUS}px, ${py - box.top - SPOTLIGHT_RADIUS}px, 0)`;
        card.dataset.spotlight = 'active';
      };
      const aim = (cx, cy) => {
        px = cx;
        py = cy;
        if (!raf) raf = requestAnimationFrame(draw);
      };
      const rest = () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        card.dataset.spotlight = 'ready';
        light.style.willChange = 'auto';
      };
      card.addEventListener(
        'pointerenter',
        (e) => {
          if (!isMotionOn() || !finePointer.matches) return;
          rect = null;
          light.style.willChange = 'transform';
          aim(e.clientX, e.clientY);
        },
        { passive: true },
      );
      card.addEventListener(
        'pointermove',
        (e) => {
          if (isMotionOn() && finePointer.matches) aim(e.clientX, e.clientY);
        },
        { passive: true },
      );
      card.addEventListener('pointerleave', rest);
    });
  }

  // Subtle 3D Cover Tilt on Monitor Card when showing Cover
  function bindTilt(root) {
    if (!root) return;
    root.querySelectorAll('.tilt-stage').forEach((el) => {
      if (el.dataset.tiltBound) return;
      el.dataset.tiltBound = '1';
      el.addEventListener(
        'pointermove',
        (e) => {
          if (!isMotionOn() || !finePointer.matches) return;
          const r = el.getBoundingClientRect();
          const nx = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
          const ny = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
          el.style.transform = `perspective(900px) rotateX(${(-ny * 5).toFixed(2)}deg) rotateY(${(nx * 6).toFixed(2)}deg)`;
        },
        { passive: true },
      );
      el.addEventListener('pointerleave', () => {
        el.style.transform = '';
      });
    });
  }

  // Web Audio API Live Spectrum Visualizer (40 log bands, reuse MediaElementSource safely)
  let audioCtx = null;
  const sourceMap = new WeakMap();
  const bindings = new WeakMap();
  function restartAudio() {
    document.querySelectorAll('audio,video').forEach((el) => bindings.get(el)?.start());
  }
  document.addEventListener('visibilitychange', restartAudio);

  function attachSpectrum(mediaEl, canvas) {
    if (!mediaEl || !canvas) return;
    bindings.get(mediaEl)?.dispose();
    let activeSpectrumRaf = 0;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;

    const drawIdle = () => {
      const w = canvas.width,
        h = canvas.height;
      ctx2d.clearRect(0, 0, w, h);
      const bars = 40,
        gap = 3,
        bw = Math.max(2, (w - (bars - 1) * gap) / bars);
      ctx2d.fillStyle = mediaEl.closest('#preview') ? '#efba85a6' : html.dataset.theme === 'dark' ? 'rgba(240,233,218,0.16)' : 'rgba(32,61,53,0.15)';
      for (let i = 0; i < bars; i++) {
        const bh = 4 + Math.round(3 * Math.sin(i * 0.45));
        ctx2d.fillRect(i * (bw + gap), h - bh, bw, bh);
      }
    };
    drawIdle();

    const startLoop = () => {
      cancelAnimationFrame(activeSpectrumRaf);
      if (!isMotionOn() || mediaEl.paused || mediaEl.muted || document.hidden) {
        drawIdle();
        return;
      }
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') {
          audioCtx
            .resume()
            .then(() => {
              if (canvas.isConnected && audioCtx.state === 'running') startLoop();
            })
            .catch(drawIdle);
          return;
        }
        let node = sourceMap.get(mediaEl);
        if (!node) {
          const src = audioCtx.createMediaElementSource(mediaEl);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 4096;
          analyser.smoothingTimeConstant = 0.76;
          src.connect(analyser);
          analyser.connect(audioCtx.destination);
          node = analyser;
          sourceMap.set(mediaEl, node);
        }
        const bins = new Uint8Array(node.frequencyBinCount);
        const bars = 40;
        const smooth = new Float32Array(bars);
        let lastFrame = 0;

        const tick = (ts) => {
          if (!canvas.isConnected || mediaEl.paused || !isMotionOn() || document.hidden) {
            if (canvas.isConnected) drawIdle();
            return;
          }
          activeSpectrumRaf = requestAnimationFrame(tick);
          if (ts - lastFrame < 32) return; // ~30fps discipline
          lastFrame = ts;
          node.getByteFrequencyData(bins);
          const w = canvas.width,
            h = canvas.height;
          ctx2d.clearRect(0, 0, w, h);
          const gap = 3,
            bw = Math.max(2, (w - (bars - 1) * gap) / bars);
          const accent = html.dataset.theme === 'dark' ? '#e8a86c' : '#a7442b';
          for (let i = 0; i < bars; i++) {
            // Logarithmic frequency mapping across speech & music spectrum
            const edge = (j) => Math.floor((70 * 140 ** (j / bars) * node.fftSize) / audioCtx.sampleRate);
            const lo = Math.min(bins.length - 1, edge(i));
            const hi = Math.min(bins.length, Math.max(lo + 1, edge(i + 1)));
            let sum = 0;
            for (let k = lo; k < hi; k++) sum += bins[k];
            const val = sum / Math.max(1, hi - lo) / 255;
            smooth[i] = val > smooth[i] ? val : Math.max(0, smooth[i] - 0.055);
            const bh = Math.max(3, Math.round(smooth[i] * (h - 4)));
            ctx2d.fillStyle = accent;
            ctx2d.globalAlpha = 0.35 + 0.65 * smooth[i];
            ctx2d.fillRect(i * (bw + gap), h - bh, bw, bh);
          }
          ctx2d.globalAlpha = 1;
        };
        cancelAnimationFrame(activeSpectrumRaf);
        activeSpectrumRaf = requestAnimationFrame(tick);
      } catch {
        drawIdle();
      }
    };

    const signal = new AbortController();
    for (const event of ['play', 'pause', 'ended', 'volumechange'])
      mediaEl.addEventListener(event, startLoop, { signal: signal.signal });
    bindings.set(mediaEl, {
      start: startLoop,
      dispose() {
        signal.abort();
        cancelAnimationFrame(activeSpectrumRaf);
      },
    });
    if (!mediaEl.paused) startLoop();
  }

  window.addEventListener('resize', () => window.SwenMotion?.decorate());
  reduceMedia.addEventListener('change', applyPrefs);
  applyPrefs();

  window.SwenMotion = {
    isMotionOn,
    getTheme: () => (themePref === 'dark' ? 'dark' : 'light'),
    toggleMotion() {
      motionPref = isMotionOn() ? 'off' : 'on';
      try {
        localStorage.setItem('swen-motion', motionPref);
      } catch {}
      applyPrefs();
      return isMotionOn();
    },
    toggleTheme() {
      themePref = themePref === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('swen-theme', themePref);
      } catch {}
      applyPrefs();
      return themePref;
    },
    routeChanged(pageContainer) {
      bindSpotlights(document);
      bindTilt(document);
      syncFlipNav(document.querySelector('[data-flip-nav="sidebar"]'), 'sidebar', 'nav-indicator');
      syncFlipNav(document.querySelector('[data-flip-nav="steps"]'), 'steps', 'step-indicator');
      animateEntrance(pageContainer);
    },
    stepChanged(editorContainer) {
      bindSpotlights(document);
      bindTilt(document);
      syncFlipNav(document.querySelector('[data-flip-nav="steps"]'), 'steps', 'step-indicator');
      animateEntrance(editorContainer);
    },
    decorate(root = document) {
      bindSpotlights(root);
      bindTilt(root);
      syncFlipNav(document.querySelector('[data-flip-nav="sidebar"]'), 'sidebar', 'nav-indicator');
      syncFlipNav(document.querySelector('[data-flip-nav="steps"]'), 'steps', 'step-indicator');
    },
    shotCommitted(el) {
      play(
        el,
        [
          { opacity: 0.45, transform: 'translate3d(0, 6px, 0)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 260,
          easing: EASE_OUT,
        },
      );
    },
    jobFinished(badgeEl) {
      play(badgeEl, POP, { duration: 440, easing: EASE_SPRING });
    },
    attachSpectrum,
    stopAll,
  };
})();
