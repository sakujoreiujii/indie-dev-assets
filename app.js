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
})();
