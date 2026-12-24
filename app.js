(() => {
  // Soundboard
  const volume = document.getElementById('volume');
  const nowPlaying = document.getElementById('now-playing');
  let current = null;
  let currentBtn = null;

  function stopCurrent() {
    if (current) { current.pause(); current.currentTime = 0; }
    if (currentBtn) currentBtn.classList.remove('playing');
    current = null; currentBtn = null;
  }

  document.querySelectorAll('.sfx-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopCurrent();
      const audio = new Audio(btn.dataset.src);
      audio.volume = volume ? Number(volume.value) : 0.8;
      current = audio; currentBtn = btn;
      btn.classList.add('playing');
      const name = btn.querySelector('.sfx-name').textContent;
      audio.addEventListener('ended', () => {
        btn.classList.remove('playing');
        if (current === audio) { current = null; currentBtn = null; }
      });
      audio.play().then(() => {
        nowPlaying.textContent = 'Now playing: ' + name;
      }).catch((err) => {
        btn.classList.remove('playing');
        nowPlaying.textContent = 'Could not play ' + name + ' (' + err.name + ').';
      });
    });
  });

  if (volume) {
    volume.addEventListener('input', () => { if (current) current.volume = Number(volume.value); });
  }

  // Pixel icon zoom toggle (2x / 4x, nearest-neighbor)
  const grid = document.getElementById('icon-grid');
  document.querySelectorAll('.zoom-btn').forEach((b) => {
    b.addEventListener('click', () => {
      const z = b.dataset.zoom;
      grid.classList.remove('zoom-2', 'zoom-4');
      grid.classList.add('zoom-' + z);
      document.querySelectorAll('.zoom-btn').forEach((o) => {
        const on = o === b;
        o.classList.toggle('active', on);
        o.setAttribute('aria-pressed', String(on));
      });
    });
  });

  // UI button state preview on hover / press
  document.querySelectorAll('.state-btn').forEach((el) => {
    const img = el.querySelector('img');
    const set = (k) => { img.src = el.dataset[k]; };
    el.addEventListener('mouseenter', () => set('hover'));
    el.addEventListener('mouseleave', () => set('normal'));
    el.addEventListener('mousedown', () => set('pressed'));
    el.addEventListener('mouseup', () => set('hover'));
  });
  // Music preview mini-player (Web Audio API: each 25 s preview is fetched once, on first play, and decoded into an AudioBuffer)
  // 4 previews: CyberSynth x2 (Neon Rain Title, Cyber Combat Protocol), ChiptuneForge x1 (Hearthstone Town), CozyFarm Acoustic x1 (Spring Meadows)
  const musicCards = [...document.querySelectorAll('.music-card')];
  const musicNow = document.getElementById('music-now');
  const previews = new Map();
  let actx = null;
  let activeCard = null;
  let rafId = 0;

  function ctx() {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume().catch(() => {});
    return actx;
  }

  function previewFor(card) {
    if (!previews.has(card)) previews.set(card, { buffer: null, loading: null, source: null, gain: null, offset: 0, startedAt: 0 });
    return previews.get(card);
  }

  function loadPreview(card, p) {
    if (!p.loading) {
      p.loading = fetch(card.dataset.src)
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
        .then((ab) => ctx().decodeAudioData(ab))
        .then((buf) => { p.buffer = buf; });
    }
    return p.loading;
  }

  function setBar(card, frac) {
    const bar = card.querySelector('.music-progress i');
    if (bar) bar.style.width = (100 * Math.max(0, Math.min(1, frac))).toFixed(1) + '%';
  }

  function position(p) {
    return p.source ? p.offset + (actx.currentTime - p.startedAt) : p.offset;
  }

  function tick() {
    if (!activeCard) return;
    const p = previewFor(activeCard);
    if (p.buffer) setBar(activeCard, position(p) / p.buffer.duration);
    rafId = requestAnimationFrame(tick);
  }

  function stopSource(p) {
    if (!p.source) return;
    const s = p.source;
    p.source = null;
    s.onended = null;
    try { s.stop(); } catch (e) { /* already stopped */ }
    s.disconnect();
  }

  function pauseActive() {
    if (!activeCard) return;
    const card = activeCard;
    const p = previewFor(card);
    if (p.source) { p.offset = Math.min(position(p), p.buffer ? p.buffer.duration : 0); stopSource(p); }
    card.classList.remove('playing');
    activeCard = null;
    cancelAnimationFrame(rafId);
  }

  function startPreview(card, p) {
    const c = ctx();
    const src = c.createBufferSource();
    src.buffer = p.buffer;
    const g = c.createGain();
    g.gain.value = volume ? Number(volume.value) : 0.8;
    src.connect(g); g.connect(c.destination);
    if (p.offset >= p.buffer.duration - 0.05) p.offset = 0;
    p.gain = g;
    p.source = src;
    p.startedAt = c.currentTime;
    src.onended = () => {
      if (p.source !== src) return;
      p.source = null;
      p.offset = 0;
      card.classList.remove('playing');
      if (activeCard === card) { activeCard = null; cancelAnimationFrame(rafId); }
      setBar(card, 0);
      if (musicNow) musicNow.textContent = 'Preview finished. Pick another track.';
    };
    src.start(0, p.offset);
    activeCard = card;
    card.classList.add('playing');
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  musicCards.forEach((card) => {
    const btn = card.querySelector('.music-btn');
    const name = card.querySelector('.music-name').textContent;
    btn.addEventListener('click', () => {
      const p = previewFor(card);
      if (activeCard === card) {
        pauseActive();
        if (musicNow) musicNow.textContent = 'Paused: ' + name;
        return;
      }
      pauseActive();
      stopCurrent();
      if (!p.buffer && musicNow) musicNow.textContent = 'Loading: ' + name + '...';
      loadPreview(card, p).then(() => {
        startPreview(card, p);
        if (musicNow) musicNow.textContent = 'Now playing: ' + name + ' (preview)';
      }).catch((err) => {
        card.classList.remove('playing');
        if (musicNow) musicNow.textContent = 'Could not play ' + name + ' (' + (err.name || err.message) + ').';
      });
    });
  });

  // Keep the soundboard and the music previews from playing over each other
  document.querySelectorAll('.sfx-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (activeCard) { pauseActive(); if (musicNow) musicNow.textContent = 'Music paused.'; }
    }, true);
  });

  if (volume) {
    volume.addEventListener('input', () => {
      previews.forEach((p) => { if (p.gain) p.gain.gain.value = Number(volume.value); });
    });
  }
})();
