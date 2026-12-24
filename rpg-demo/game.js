/* Playable 16x16 RPG Mini-Demo + ChiptuneForge Music Player. Static, no dependencies. */
(function () {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const loading = document.getElementById('loading');
  const TS = 16, COLS = 24, ROWS = 14, W = COLS * TS, H = ROWS * TS;

  const ASSETS = {
    overworld: 'assets/overworld_tileset.png',
    dungeon: 'assets/dungeon_tileset.png',
    chars: 'assets/characters_sheet.png',
    vfx: 'assets/vfx_sheet.png',
    maps: 'assets/maps.json',
    coin: 'assets/icons/coin_gold.png',
    gem: 'assets/icons/gem_cut_ruby.png',
    key: 'assets/icons/key_gold.png',
    chestIcon: 'assets/icons/chest_open_treasure.png',
    heart: 'assets/icons/heart_full.png'
  };
  const SFX = {
    sword: 'assets/sfx/sword_swing_fast.ogg',
    chest: 'assets/sfx/chest_open.ogg',
    coin: 'assets/sfx/coin_single.ogg',
    hit: 'assets/sfx/shield_hit.ogg',
    levelup: 'assets/sfx/level_up_arpeggio.ogg',
    talk: 'assets/sfx/ui_confirm_chime.ogg',
    step: 'assets/sfx/footstep_grass_1.ogg'
  };
  const TRACKS = {
    town: { file: 'assets/music/02_hearthstone_town.ogg', label: 'Hearthstone Town' },
    crypt: { file: 'assets/music/05_stone_crypt_dungeon.ogg', label: 'Stone Crypt Dungeon' },
    battle: { file: 'assets/music/09_skirmish_battle.ogg', label: 'Skirmish Battle' }
  };

  const img = {};
  let maps = null;
  const sfx = {};
  const music = {};

  function loadImage(src) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Failed to load ' + src)); i.src = src; });
  }

  // ---------------- audio ----------------
  const audio = { muted: true, current: null, wanted: 'town', manual: false, unlocked: false };
  // Fetch each loop once into a blob URL: one clean request per track, gapless looping, no cancelled media probes.
  for (const k in TRACKS) {
    const a = new Audio(); a.loop = true; a.preload = 'auto'; a.volume = 0.55; music[k] = a;
    fetch(TRACKS[k].file).then(r => { if (!r.ok) throw new Error(TRACKS[k].file + ' HTTP ' + r.status); return r.blob(); })
      .then(bl => { a.src = URL.createObjectURL(bl); if (!audio.muted && audio.current === k) a.play().catch(() => {}); })
      .catch(err => { console.error(err); a.src = TRACKS[k].file; });
  }
  for (const k in SFX) { const a = new Audio(SFX[k]); a.preload = 'auto'; sfx[k] = a; }
  const musicStatus = document.getElementById('music-status');
  const muteBtn = document.getElementById('mute-btn');
  const eq = document.querySelector('.eq');

  function playSfx(name, vol) {
    if (audio.muted || !audio.unlocked) return;
    const base = sfx[name]; if (!base) return;
    const a = base.cloneNode(); a.volume = vol == null ? 0.7 : vol; a.play().catch(() => {});
  }
  function refreshMusicUI() {
    document.querySelectorAll('.track-btn[data-track]').forEach(b => {
      b.setAttribute('aria-pressed', String(!audio.muted && b.dataset.track === audio.current));
    });
    muteBtn.setAttribute('aria-pressed', String(audio.muted));
    muteBtn.textContent = audio.muted ? 'Muted' : 'Sound on';
    const playing = !audio.muted && audio.current;
    eq.classList.toggle('playing', !!playing);
    musicStatus.textContent = audio.muted ? 'Music muted. Pick a track to play.' : 'Now playing: ' + TRACKS[audio.current].label;
  }
  function startTrack(key) {
    if (audio.current && audio.current !== key) music[audio.current].pause();
    audio.current = key;
    const a = music[key];
    if (!audio.muted) a.play().catch(() => {});
    refreshMusicUI();
  }
  function unlock() { audio.unlocked = true; }
  document.querySelectorAll('.track-btn[data-track]').forEach(b => {
    b.addEventListener('click', () => { unlock(); audio.muted = false; audio.manual = true; startTrack(b.dataset.track); canvas.focus({ preventScroll: true }); });
  });
  muteBtn.addEventListener('click', () => {
    unlock();
    audio.muted = !audio.muted;
    if (audio.muted) { for (const k in music) music[k].pause(); }
    else { if (!audio.current) audio.current = audio.wanted; startTrack(audio.current); playSfx('talk', 0.4); }
    refreshMusicUI();
    canvas.focus({ preventScroll: true });
  });
  function sceneMusic(key) {
    audio.wanted = key;
    if (audio.manual && audio.current === 'battle') return;
    if (audio.current !== key) startTrack(key); else refreshMusicUI();
  }

  // ---------------- input ----------------
  const keys = { up: false, down: false, left: false, right: false };
  const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  let attackQueued = false;
  window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    unlock();
    if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
    if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyK') { if (!e.repeat) attackQueued = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', e => { if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = false; e.preventDefault(); } });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  canvas.addEventListener('pointerdown', e => { unlock(); canvas.focus({ preventScroll: true }); if (e.pointerType !== 'touch') attackQueued = true; });

  document.querySelectorAll('.dbtn').forEach(b => {
    const d = b.dataset.dir;
    const on = e => { e.preventDefault(); unlock(); keys[d] = true; b.classList.add('held'); try { b.setPointerCapture(e.pointerId); } catch (_) {} };
    const off = e => { e.preventDefault(); keys[d] = false; b.classList.remove('held'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  const attackBtn = document.getElementById('attack-btn');
  attackBtn.addEventListener('pointerdown', e => { e.preventDefault(); unlock(); attackQueued = true; });

  // ---------------- state ----------------
  const game = {
    scene: 'overworld', solid: new Set(), player: null, enemies: [], npcs: [], fx: [], popups: [], floaters: [],
    chestOpen: false, coins: 0, kills: 0, fade: 0, fadeDir: 0, pendingScene: null, time: 0, dialog: null, dialogLock: 0,
    triggerLock: 0, shake: 0
  };
  const key = (x, y) => x + ',' + y;

  function makePlayer(x, y) {
    return { x: x * TS + 8, y: y * TS + 15, dir: 'down', moving: false, anim: 0, attack: 0, attackHit: false, hp: 3, hurt: 0 };
  }
  function loadScene(id, spawn) {
    const m = maps[id];
    game.scene = id;
    game.solid = new Set(m.solid.map(c => key(c[0], c[1])));
    const sp = spawn || m.spawn;
    game.player = makePlayer(sp.x, sp.y);
    game.npcs = (m.npcs || []).map(n => Object.assign({}, n, { px: n.x * TS, py: n.y * TS }));
    game.enemies = (m.enemies || []).map(e => ({ kind: e.kind, row: e.row, hp: e.hp, maxHp: e.hp, hx: e.x * TS + 8, hy: e.y * TS + 15,
      x: e.x * TS + 8, y: e.y * TS + 15, tx: e.x, ty: e.y, timer: 1 + Math.random() * 2, hurt: 0, dead: 0, respawn: 0, moving: false }));
    game.fx = []; game.popups = []; game.floaters = []; game.dialog = null;
    game.triggerLock = 0.6;
    sceneMusic(m.music);
  }
  function isSolid(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
    if (game.solid.has(key(tx, ty))) return true;
    return false;
  }
  // player collision box: feet area
  function boxBlocked(x, y) {
    const l = Math.floor((x - 5) / TS), r = Math.floor((x + 4) / TS), t = Math.floor((y - 6) / TS), b = Math.floor((y - 1) / TS);
    for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) if (isSolid(tx, ty)) return { tx, ty };
    return null;
  }
  function enemyAt(tx, ty, ignore) {
    return game.enemies.find(e => e !== ignore && !e.dead && Math.floor(e.x / TS) === tx && Math.floor((e.y - 4) / TS) === ty);
  }

  function tileInFront() {
    const p = game.player;
    const tx = Math.floor(p.x / TS), ty = Math.floor((p.y - 4) / TS);
    if (p.dir === 'up') return { tx, ty: ty - 1 };
    if (p.dir === 'down') return { tx, ty: ty + 1 };
    if (p.dir === 'left') return { tx: tx - 1, ty };
    return { tx: tx + 1, ty };
  }

  function openChest() {
    if (game.chestOpen) return;
    game.chestOpen = true;
    const c = maps.dungeon.chest;
    game.solid.delete(key(c.x, c.y));
    playSfx('chest');
    setTimeout(() => playSfx('coin', 0.8), 260);
    game.coins += 25;
    const icons = ['coin', 'gem', 'key'];
    icons.forEach((ic, i) => game.popups.push({ icon: ic, x: (c.x + 1) * TS + 10, y: c.y * TS + 12 + (i - 1) * 15, t: 0, delay: i * 0.12, life: 2.2, side: true }));
    game.floaters.push({ text: '+25 gold', x: (c.x + 1) * TS + 10, y: c.y * TS + 50, t: 0, life: 2.0, color: '#fee761' });
  }

  function startAttack() {
    const p = game.player;
    if (p.attack > 0 || game.fadeDir) return;
    p.attack = 0.32; p.attackHit = false;
    playSfx('sword', 0.6);
    const f = tileInFront();
    game.fx.push({ type: 'slash', x: f.tx * TS + 8, y: f.ty * TS + 8, dir: p.dir, t: 0, life: 0.28 });
    // chest in front?
    if (game.scene === 'dungeon') { const c = maps.dungeon.chest; if (f.tx === c.x && f.ty === c.y) openChest(); }
    // hit enemies
    const hx = f.tx * TS + 8, hy = f.ty * TS + 8;
    for (const e of game.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - hx, (e.y - 6) - hy);
      if (d < 17) {
        e.hp--; e.hurt = 0.25;
        game.fx.push({ type: 'hit', x: e.x, y: e.y - 8, t: 0, life: 0.25 });
        playSfx('hit', 0.5);
        game.shake = 0.12;
        const kx = p.dir === 'left' ? -6 : p.dir === 'right' ? 6 : 0, ky = p.dir === 'up' ? -6 : p.dir === 'down' ? 6 : 0;
        if (!boxBlocked(e.x + kx, e.y + ky)) { e.x += kx; e.y += ky; }
        if (e.hp <= 0) { e.dead = 0.5; e.respawn = 7; game.kills++; game.coins += 5; playSfx('levelup', 0.45);
          game.floaters.push({ text: '+5 gold', x: e.x, y: e.y - 18, t: 0, life: 1.4, color: '#fee761' }); }
      }
    }
  }

  function changeScene(to) {
    if (game.fadeDir) return;
    game.pendingScene = to; game.fadeDir = 1;
    playSfx('step', 0.5);
  }

  // ---------------- update ----------------
  const SPEED = 62;
  function update(dt) {
    game.time += dt;
    // fade transitions
    if (game.fadeDir === 1) {
      game.fade += dt / 0.35;
      if (game.fade >= 1) {
        game.fade = 1;
        const to = game.pendingScene;
        const spawn = to === 'overworld' ? maps.overworld.returnSpawn : maps.dungeon.spawn;
        loadScene(to, spawn);
        if (to === 'dungeon') game.player.dir = 'up'; else game.player.dir = 'down';
        game.fadeDir = -1;
      }
      return;
    } else if (game.fadeDir === -1) {
      game.fade -= dt / 0.35;
      if (game.fade <= 0) { game.fade = 0; game.fadeDir = 0; }
    }
    const p = game.player;
    if (game.triggerLock > 0) game.triggerLock -= dt;
    if (game.dialogLock > 0) game.dialogLock -= dt;
    if (game.shake > 0) game.shake -= dt;
    if (p.hurt > 0) p.hurt -= dt;
    if (p.attack > 0) p.attack -= dt;

    if (attackQueued) { attackQueued = false; startAttack(); }

    let dx = 0, dy = 0;
    if (keys.left) dx -= 1; if (keys.right) dx += 1; if (keys.up) dy -= 1; if (keys.down) dy += 1;
    if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
    p.moving = !!(dx || dy);
    if (p.moving) {
      if (Math.abs(dx) > Math.abs(dy)) p.dir = dx < 0 ? 'left' : 'right'; else if (dy) p.dir = dy < 0 ? 'up' : 'down'; else p.dir = dx < 0 ? 'left' : 'right';
      p.anim += dt;
      const step = SPEED * dt * (p.attack > 0 ? 0.35 : 1);
      const nx = p.x + dx * step, ny = p.y + dy * step;
      let bumped = null;
      if (dx) { const b = boxBlocked(nx, p.y); if (!b) p.x = nx; else bumped = b; }
      if (dy) { const b = boxBlocked(p.x, ny); if (!b) p.y = ny; else bumped = bumped || b; }
      if (bumped) onBump(bumped.tx, bumped.ty);
    } else p.anim = 0;

    // triggers
    const ftx = Math.floor(p.x / TS), fty = Math.floor((p.y - 3) / TS);
    if (game.triggerLock <= 0) {
      const m = maps[game.scene];
      for (const t of m.triggers) {
        const cx = t.x * TS + 8, cy = t.y * TS + 10;
        if (Math.abs(p.x - cx) < 9 && Math.abs(p.y - cy) < 9) { changeScene(t.to); break; }
      }
      // chest: walk into it (overlap with chest cell)
      if (game.scene === 'dungeon' && !game.chestOpen) {
        const c = maps.dungeon.chest;
        if (Math.abs(p.x - (c.x * TS + 8)) < 13 && Math.abs((p.y - 3) - (c.y * TS + 8)) < 13) openChest();
      }
    }

    // enemies
    for (const e of game.enemies) {
      if (e.hurt > 0) e.hurt -= dt;
      if (e.dead) {
        e.dead -= dt; e.respawn -= dt;
        if (e.respawn <= 0) { e.dead = 0; e.hp = e.maxHp; e.x = e.hx; e.y = e.hy; }
        continue;
      }
      e.timer -= dt;
      if (e.timer <= 0 && !e.moving) {
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]];
        const d = dirs[Math.floor(Math.random() * dirs.length)];
        const tx = Math.floor(e.hx / TS) , ty = Math.floor((e.hy - 4) / TS);
        const nx = Math.floor(e.x / TS) + d[0], ny = Math.floor((e.y - 4) / TS) + d[1];
        if ((d[0] || d[1]) && !isSolid(nx, ny) && Math.abs(nx - tx) <= 2 && Math.abs(ny - ty) <= 2 && !(game.chestOpen === false && nx === 3 && ny === 3) &&
            Math.hypot(nx * TS + 8 - p.x, ny * TS + 12 - p.y) > 14) {
          e.gx = nx * TS + 8; e.gy = ny * TS + 15; e.moving = true;
        }
        e.timer = 1.2 + Math.random() * 1.8;
      }
      if (e.moving) {
        const ddx = e.gx - e.x, ddy = e.gy - e.y, dist = Math.hypot(ddx, ddy);
        const s = 22 * dt;
        if (dist <= s) { e.x = e.gx; e.y = e.gy; e.moving = false; } else { e.x += ddx / dist * s; e.y += ddy / dist * s; }
      }
      // contact damage
      if (p.hurt <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < 11) {
        p.hurt = 1.0; playSfx('hit', 0.45); game.shake = 0.15;
        const kx = Math.sign(p.x - e.x) * 8, ky = Math.sign(p.y - e.y) * 8;
        if (!boxBlocked(p.x + kx, p.y + ky)) { p.x += kx; p.y += ky; }
      }
    }

    for (const f of game.fx) f.t += dt;
    game.fx = game.fx.filter(f => f.t < f.life);
    for (const f of game.popups) f.t += dt;
    game.popups = game.popups.filter(f => f.t < f.life + f.delay);
    for (const f of game.floaters) f.t += dt;
    game.floaters = game.floaters.filter(f => f.t < f.life);
    if (game.dialog) { game.dialog.t += dt; if (game.dialog.t > 4.5) game.dialog = null; }
  }

  function onBump(tx, ty) {
    if (game.scene === 'dungeon') { const c = maps.dungeon.chest; if (tx === c.x && ty === c.y) { openChest(); return; } }
    const n = game.npcs.find(n => n.x === tx && n.y === ty);
    if (n && game.dialogLock <= 0) {
      game.dialog = { name: n.name, text: n.lines[Math.floor(game.time / 5) % n.lines.length], t: 0, npc: n };
      game.dialogLock = 1.0;
      playSfx('talk', 0.35);
    }
  }

  // ---------------- draw ----------------
  function drawTile(sheet, i, x, y) {
    ctx.drawImage(sheet, (i % 16) * TS, Math.floor(i / 16) * TS, TS, TS, x * TS, y * TS, TS, TS);
  }
  function drawSprite(row, col, x, y, flip) {
    if (flip) {
      ctx.save(); ctx.translate(Math.round(x) + TS, Math.round(y)); ctx.scale(-1, 1);
      ctx.drawImage(img.chars, col * TS, row * TS, TS, TS, 0, 0, TS, TS); ctx.restore();
    } else ctx.drawImage(img.chars, col * TS, row * TS, TS, TS, Math.round(x), Math.round(y), TS, TS);
  }
  const DIRROW = { down: 0, right: 1, left: 1, up: 2 };

  function draw() {
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    if (game.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 3), Math.round((Math.random() - 0.5) * 3));
    const m = maps[game.scene];
    const sheet = m.tileset === 'overworld' ? img.overworld : img.dungeon;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(sheet, m.ground[y][x], x, y);

    const frame = Math.floor(game.time * 6);
    if (m.torches) for (const [tx, ty] of m.torches) drawTile(sheet, 171 + ((frame + tx) % 4), tx, ty);

    // depth sorted list
    const list = [];
    for (const o of m.objects) {
      if (m.chest && o.x === m.chest.x && o.y === m.chest.y) continue;
      list.push({ base: o.y + o.t.length, draw: () => { o.t.forEach((r, j) => r.forEach((t, i) => { if (t != null) drawTile(sheet, t, o.x + i, o.y + j); })); } });
    }
    if (m.chest) list.push({ base: m.chest.y + 1, draw: () => drawTile(sheet, game.chestOpen ? m.chest.open : m.chest.closed, m.chest.x, m.chest.y) });
    for (const n of game.npcs) {
      const row = n.kind === 'merchant' ? 28 : 29;
      const near = game.dialog && game.dialog.npc === n;
      const col = near ? 4 + (Math.floor(game.time * 5) % 2) : Math.floor(game.time * 4) % 4;
      list.push({ base: n.y + 1, draw: () => { drawShadow(n.px + 8, n.py + 15); drawSprite(row, col, n.px, n.py, false); } });
    }
    for (const e of game.enemies) {
      list.push({ base: e.y / TS, draw: () => drawEnemy(e) });
    }
    const p = game.player;
    list.push({ base: p.y / TS, draw: () => drawPlayer() });
    list.sort((a, b) => a.base - b.base);
    for (const it of list) it.draw();

    // vfx
    for (const f of game.fx) {
      const k = f.t / f.life;
      if (f.type === 'slash') {
        const fr = Math.min(3, Math.floor(k * 4));
        ctx.save();
        ctx.translate(Math.round(f.x), Math.round(f.y));
        if (f.dir === 'down') ctx.rotate(Math.PI / 2); else if (f.dir === 'left') ctx.rotate(Math.PI); else if (f.dir === 'up') ctx.rotate(-Math.PI / 2);
        ctx.drawImage(img.vfx, 64 + fr * 16, 0, 16, 16, -8, -8, 16, 16);
        ctx.restore();
      } else if (f.type === 'hit') {
        const fr = Math.min(3, Math.floor(k * 4));
        ctx.drawImage(img.vfx, fr * 16, 32, 16, 16, Math.round(f.x - 8), Math.round(f.y - 8), 16, 16);
      }
    }
    // loot popups
    for (const f of game.popups) {
      const t = f.t - f.delay; if (t < 0) continue;
      const rise = Math.min(1, t / 0.45);
      const y = f.side ? f.y + (1 - rise) * 6 : f.y - 6 - rise * 14 - Math.sin(Math.min(1, t / 0.45) * Math.PI) * 4;
      const alpha = t > f.life - 0.5 ? Math.max(0, (f.life - t) / 0.5) : 1;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img[f.icon], Math.round(f.x - 8), Math.round(y - 8), 16, 16);
      ctx.globalAlpha = 1;
    }
    ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of game.floaters) {
      const a = f.t > f.life - 0.4 ? (f.life - f.t) / 0.4 : 1;
      ctx.globalAlpha = Math.max(0, a);
      const y = Math.round(f.y - f.t * 10);
      ctx.fillStyle = '#181425'; ctx.fillText(f.text, Math.round(f.x) + 1, y + 1);
      ctx.fillStyle = f.color; ctx.fillText(f.text, Math.round(f.x), y);
      ctx.globalAlpha = 1;
    }
    // NPC speech bubbles (emote) and dialog box
    if (game.dialog) drawDialog(game.dialog);
    drawHud();
    ctx.restore();
    if (game.fade > 0) { ctx.fillStyle = 'rgba(10,8,18,' + Math.min(1, game.fade) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function drawShadow(x, y) {
    ctx.globalAlpha = 0.55;
    ctx.drawImage(img.vfx, 16, 0, 16, 16, Math.round(x - 8), Math.round(y - 8), 16, 16);
    ctx.globalAlpha = 1;
  }

  function drawEnemy(e) {
    if (e.dead && e.dead <= 0) return;
    let col;
    if (e.dead) col = 12 + Math.min(3, Math.floor((0.5 - e.dead) / 0.125));
    else col = (e.moving ? 4 : 0) + (Math.floor(game.time * (e.moving ? 8 : 5)) % 4);
    if (!e.dead) drawShadow(e.x, e.y - 1);
    if (e.hurt > 0 && Math.floor(e.hurt * 30) % 2 === 0) { ctx.globalAlpha = 0.35; }
    if (e.dead) ctx.globalAlpha = Math.max(0.2, e.dead / 0.5);
    drawSprite(e.row, col, e.x - 8, e.y - 16, false);
    ctx.globalAlpha = 1;
    if (!e.dead && e.hp < e.maxHp) {
      const w = 12, x = Math.round(e.x - w / 2), y = Math.round(e.y - 19);
      ctx.fillStyle = '#181425'; ctx.fillRect(x - 1, y - 1, w + 2, 4);
      ctx.fillStyle = '#e43b44'; ctx.fillRect(x, y, Math.round(w * e.hp / e.maxHp), 2);
    }
  }

  function drawPlayer() {
    const p = game.player;
    const row = DIRROW[p.dir];
    let col;
    if (p.attack > 0) col = 8 + Math.min(3, Math.floor((1 - p.attack / 0.32) * 4));
    else if (p.moving) col = 4 + (Math.floor(p.anim * 9) % 4);
    else col = Math.floor(game.time * 4) % 4;
    drawShadow(p.x, p.y - 1);
    if (p.hurt > 0 && Math.floor(p.hurt * 16) % 2 === 0) ctx.globalAlpha = 0.4;
    drawSprite(row, col, p.x - 8, p.y - 16, p.dir === 'left');
    ctx.globalAlpha = 1;
  }

  function drawDialog(d) {
    const n = d.npc;
    // emote bubble above NPC
    ctx.drawImage(img.vfx, 96, 32, 16, 16, n.px, n.py - 15, 16, 16);
    const text = d.text;
    ctx.font = '8px monospace';
    const lines = wrap(text, 58);
    const bw = W - 24, bh = 16 + lines.length * 10;
    const bx = 12, by = H - bh - 8;
    ctx.fillStyle = 'rgba(24,20,37,0.94)'; ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#e8b796'; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    ctx.strokeStyle = '#733e39'; ctx.strokeRect(bx + 2.5, by + 2.5, bw - 5, bh - 5);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = 'bold 8px monospace'; ctx.fillStyle = '#feae34'; ctx.fillText(d.name, bx + 8, by + 6);
    ctx.font = '8px monospace'; ctx.fillStyle = '#eef2f8';
    lines.forEach((l, i) => ctx.fillText(l, bx + 8, by + 17 + i * 10));
  }
  function wrap(text, maxChars) {
    const words = text.split(' '), out = []; let cur = '';
    for (const w of words) { if ((cur + ' ' + w).trim().length > maxChars) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
    if (cur) out.push(cur);
    return out;
  }

  function drawHud() {
    // top-left: scene name
    ctx.font = 'bold 8px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    const name = maps[game.scene].name;
    const nw = Math.ceil(ctx.measureText(name).width) + 10;
    ctx.fillStyle = '#181425'; ctx.fillRect(4, 4, nw, 13);
    ctx.strokeStyle = 'rgba(232,183,150,0.7)'; ctx.strokeRect(4.5, 4.5, nw - 1, 12);
    ctx.fillStyle = '#ead4aa'; ctx.fillText(name, 9, 7);
    // top-right: coins + kills
    const label = String(game.coins);
    const kw = Math.ceil(ctx.measureText(label).width);
    const bw = 20 + kw + 8;
    const bx = W - bw - 4;
    ctx.fillStyle = '#181425'; ctx.fillRect(bx, 4, bw, 13);
    ctx.strokeStyle = 'rgba(232,183,150,0.7)'; ctx.strokeRect(bx + 0.5, 4.5, bw - 1, 12);
    ctx.drawImage(img.coin, bx + 3, 3, 16, 16);
    ctx.fillStyle = '#fee761'; ctx.fillText(label, bx + 21, 7);
  }

  // ---------------- boot ----------------
  let last = 0;
  function loop(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
    update(dt); draw();
    requestAnimationFrame(loop);
  }

  Promise.all([
    ...Object.keys(ASSETS).filter(k => k !== 'maps').map(k => loadImage(ASSETS[k]).then(i => { img[k] = i; })),
    fetch(ASSETS.maps).then(r => { if (!r.ok) throw new Error('maps.json HTTP ' + r.status); return r.json(); }).then(j => { maps = j; })
  ]).then(() => {
    loadScene('overworld');
    refreshMusicUI();
    loading.classList.add('hidden');
    canvas.focus({ preventScroll: true });
    window.__rpgDemo = {
      get scene() { return game.scene; },
      get chestOpen() { return game.chestOpen; },
      get coins() { return game.coins; },
      get player() { return { x: game.player.x, y: game.player.y, dir: game.player.dir }; },
      get music() { return { muted: audio.muted, current: audio.current }; },
      teleport(tx, ty) { game.player.x = tx * TS + 8; game.player.y = ty * TS + 15; },
      goto(id) { loadScene(id); game.fade = 0; game.fadeDir = 0; }
    };
    requestAnimationFrame(loop);
  }).catch(err => { loading.textContent = 'Could not load the demo assets.'; console.error(err); });
})();
