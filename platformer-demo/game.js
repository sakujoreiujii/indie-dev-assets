/* RetroPlatformer 16x16 mini-demo by samueluzandev. Plain HTML5 Canvas, no dependencies. */
(function () {
  "use strict";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const W = 320, H = 180, T = 16, ROWS = 12;
  const STEP = 1 / 60;

  // ---------- assets ----------
  const A = "assets/";
  const manifest = {
    heroIdle: A + "hero/hero_idle_strip_1x.png",
    heroRun: A + "hero/hero_run_strip_1x.png",
    heroJump: A + "hero/hero_jump_strip_1x.png",
    heroFall: A + "hero/hero_fall_strip_1x.png",
    heroHurt: A + "hero/hero_hurt_death_strip_1x.png",
    slime: A + "enemies/forest_slime_hop_strip_1x.png",
    skeleton: A + "enemies/patrol_skeleton_walk_strip_1x.png",
    beetle: A + "enemies/spike_beetle_crawl_strip_1x.png",
    bat: A + "enemies/cave_bat_fly_strip_1x.png",
    forestTiles: A + "tiles/emerald_forest_tileset_16x16_1x.png",
    ruinsTiles: A + "tiles/ancient_ruins_tileset_16x16_1x.png",
    props: A + "props/props_sheet_1x.png",
    hud: A + "hud/hud_sheet_1x.png",
    fbg0: A + "bg/forest_layer1_sky_1x.png",
    fbg1: A + "bg/forest_layer2_distant_mountains_1x.png",
    fbg2: A + "bg/forest_layer3_pine_silhouettes_1x.png",
    fbg3: A + "bg/forest_layer4_near_canopy_1x.png",
    cbg0: A + "bg/cavern_layer1_twilight_gradient_1x.png",
    cbg1: A + "bg/cavern_layer2_distant_ruins_arches_1x.png",
    cbg2: A + "bg/cavern_layer3_stalactites_pillars_1x.png"
  };
  for (let i = 0; i < 8; i++) manifest["sparkle" + i] = A + "vfx/sparkle/coin_loot_sparkle_0" + i + ".png";
  for (let i = 0; i < 6; i++) manifest["hit" + i] = A + "vfx/hit/bloodless_hit_flash_0" + i + ".png";
  for (let i = 0; i < 6; i++) manifest["dust" + i] = A + "vfx/dust/footstep_dust_puff_0" + i + ".png";
  const img = {};
  let loaded = 0, failed = [];
  const keys = Object.keys(manifest);
  function loadAll(done) {
    keys.forEach(k => {
      const im = new Image();
      im.onload = () => { loaded++; if (loaded + failed.length === keys.length) done(); };
      im.onerror = () => { failed.push(manifest[k]); if (loaded + failed.length === keys.length) done(); };
      im.src = manifest[k];
      img[k] = im;
    });
  }

  // ---------- audio ----------
  const sfxFiles = {
    jump: A + "sfx/chip_jump.ogg",
    djump: A + "sfx/chip_double_jump.ogg",
    coin: A + "sfx/chip_coin.ogg",
    hit: A + "sfx/chip_hurt.ogg",
    stomp: A + "sfx/chip_enemy_die.ogg",
    clear: A + "sfx/chip_level_complete.ogg"
  };
  const sfx = {};
  Object.keys(sfxFiles).forEach(k => { const a = new Audio(); a.preload = "auto"; a.src = sfxFiles[k]; sfx[k] = a; });
  const music = new Audio();
  music.preload = "none";
  music.loop = true;
  music.volume = 0.45;
  let musicOn = false, muted = false;
  function playSfx(k) {
    if (muted) return;
    try { const n = sfx[k].cloneNode(); n.volume = 0.7; const p = n.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }
  const musicBtn = document.getElementById("music-btn");
  const muteBtn = document.getElementById("mute-btn");
  function setMusic(on) {
    musicOn = on;
    if (on && !music.src) music.src = A + "music/enchanted_forest_loop.ogg";
    if (on) { music.muted = muted; const p = music.play(); if (p && p.catch) p.catch(() => {}); }
    else music.pause();
    musicBtn.textContent = on ? "\u266B Music: On" : "\u266B Music: Off";
    musicBtn.setAttribute("aria-pressed", String(on));
  }
  function setMuted(m) {
    muted = m;
    music.muted = m;
    muteBtn.textContent = m ? "Sound: Muted" : "Sound: On";
    muteBtn.setAttribute("aria-pressed", String(m));
    muteBtn.classList.toggle("muted-on", m);
  }
  musicBtn.addEventListener("click", () => { setMusic(!musicOn); canvas.focus(); });
  muteBtn.addEventListener("click", () => { setMuted(!muted); canvas.focus(); });
  document.getElementById("restart-btn").addEventListener("click", () => { restartAll(); canvas.focus(); });

  // ---------- levels ----------
  // Legend: # solid, = one-way platform, ^ spikes, o coin, P start, D exit door,
  // s slime, k skeleton, b beetle, B bat
  const LEVELS = [
    { name: "Level 1: Emerald Forest", theme: "forest", rows: [
      "........................................................................",
      "........................................................................",
      "......................................B..................B..............",
      "........................................................................",
      "....................................ooo.................................",
      "...................................=====................................",
      ".....................ooo........................................ooo.....",
      "....................=====......................................=====....",
      "..........ooo...........................................................",
      "....P....=====....s....o...k....o...........b.......o.........o.......D.",
      "##################..##########^#^####..##################..#############",
      "##################..##########^#^####..##################..#############"
    ] },
    { name: "Level 2: Ancient Cavern", theme: "cavern", rows: [
      "........................................................................",
      "........................................................................",
      "........................B....................B............B.............",
      "........................................................................",
      "......................ooo............................ooo................",
      ".....................=====..........................=====...............",
      "..........ooo...........................................................",
      ".........=====..........................................................",
      "......................................ooo......................ooo......",
      "..P........b..............o.k........=====..........o.s........=====..D.",
      "##########..####^#^####..#######..########..####^#^#######..############",
      "##########..####^#^####..#######..########..####^#^#######..############"
    ] }
  ];

  // ---------- state ----------
  const input = { left: false, right: false, jumpHeld: false, jumpPressed: false };
  let levelIndex = 0, level = null, player = null, coins = [], enemies = [], fx = [], floats = [];
  let camX = 0, time = 0, state = "play", stateTimer = 0, totalCoins = 0, shake = 0;
  let deaths = 0, stomps = 0, coinsAtLevelStart = 0;

  function parseLevel(idx) {
    const def = LEVELS[idx];
    const rows = def.rows.map(r => r.split(""));
    const cols = rows[0].length;
    const lv = { def, rows, cols, w: cols * T, h: ROWS * T, start: { x: 16, y: 100 }, exit: null, coins: [], enemies: [], coinCount: 0 };
    for (let y = 0; y < ROWS; y++) {
      if (rows[y].length !== cols) throw new Error("bad level row " + idx + ":" + y);
      for (let x = 0; x < cols; x++) {
        const c = rows[y][x];
        const px = x * T, py = y * T;
        if (c === "P") { lv.start = { x: px + 8, y: py + T }; rows[y][x] = "."; }
        else if (c === "D") { lv.exit = { x: px, y: py - T }; rows[y][x] = "."; }
        else if (c === "o") { lv.coins.push({ x: px, y: py, got: false, t: Math.random() * 6 }); rows[y][x] = "."; }
        else if (c === "s" || c === "k" || c === "b") {
          lv.enemies.push({ type: c, x: px, y: py, vx: c === "k" ? -28 : -22, alive: true, t: Math.random() * 3, dir: -1 });
          rows[y][x] = ".";
        } else if (c === "B") {
          lv.enemies.push({ type: "B", x: px, y: py, baseY: py, alive: true, t: Math.random() * 6, dir: -1, vx: -30 });
          rows[y][x] = ".";
        }
      }
    }
    lv.coinCount = lv.coins.length;
    // auto-place ground enemies on open floor stretches if the map has none
    return lv;
  }

  function tileAt(tx, ty) {
    if (ty < 0) return ".";
    if (tx < 0 || tx >= level.cols) return "#";
    if (ty >= ROWS) return ".";
    return level.rows[ty][tx];
  }
  const solid = c => c === "#";

  function spawnPlayer() {
    player = {
      x: level.start.x, y: level.start.y, vx: 0, vy: 0, w: 10, h: 19,
      onGround: false, face: 1, jumps: 0, coyote: 0, buffer: 0,
      anim: 0, hurt: 0, invuln: 0, dead: false
    };
  }

  function loadLevel(idx, keepCoins) {
    levelIndex = idx;
    level = parseLevel(idx);
    coins = level.coins;
    enemies = level.enemies;
    fx = []; floats = [];
    coinsAtLevelStart = totalCoins;
    spawnPlayer();
    camX = 0;
    state = "play"; stateTimer = 0;
    document.getElementById("level-name").textContent = level.def.name;
    updateCoinHud();
  }
  function restartAll() {
    totalCoins = 0; deaths = 0; stomps = 0;
    loadLevel(0);
  }
  function updateCoinHud() {
    document.getElementById("coin-count").textContent = String(totalCoins);
    let total = 0; LEVELS.forEach((l, i) => { total += parseLevel(i).coinCount; });
    document.getElementById("coin-total").textContent = String(total);
  }

  // ---------- physics helpers ----------
  function rectHitsSolid(x, y, w, h) {
    const x0 = Math.floor(x / T), x1 = Math.floor((x + w - 0.001) / T);
    const y0 = Math.floor(y / T), y1 = Math.floor((y + h - 0.001) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solid(tileAt(tx, ty))) return true;
    return false;
  }
  function rectHitsSpike(x, y, w, h) {
    const x0 = Math.floor(x / T), x1 = Math.floor((x + w - 0.001) / T);
    const y0 = Math.floor(y / T), y1 = Math.floor((y + h - 0.001) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (tileAt(tx, ty) === "^") return true;
    return false;
  }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function pbox() { return { x: player.x - player.w / 2, y: player.y - player.h, w: player.w, h: player.h }; }

  function addFx(kind, x, y, fps) { fx.push({ kind, x, y, t: 0, fps: fps || 16 }); }
  function addFloat(text, x, y) { floats.push({ text, x, y, t: 0 }); }

  function hurtPlayer() {
    if (player.invuln > 0 || player.dead || state !== "play") return;
    player.dead = true;
    deaths++;
    totalCoins = coinsAtLevelStart;
    shake = 0.25;
    playSfx("hit");
    addFx("hit", player.x, player.y - 10, 18);
    state = "dying"; stateTimer = 0.9;
  }

  const GRAV = 720, MAXFALL = 260, SPEED = 92, ACC = 900, FRIC = 1100, JUMP_V = -228, DJUMP_V = -205;

  function updatePlayer(dt) {
    const p = player;
    if (p.invuln > 0) p.invuln -= dt;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      p.vx += dir * ACC * dt;
      p.vx = Math.max(-SPEED, Math.min(SPEED, p.vx));
      p.face = dir;
    } else {
      const f = FRIC * dt;
      if (Math.abs(p.vx) <= f) p.vx = 0; else p.vx -= Math.sign(p.vx) * f;
    }
    if (input.jumpPressed) { p.buffer = 0.12; input.jumpPressed = false; }
    if (p.buffer > 0) p.buffer -= dt;
    if (p.onGround) { p.coyote = 0.09; p.jumps = 0; } else if (p.coyote > 0) p.coyote -= dt;

    if (p.buffer > 0) {
      if (p.coyote > 0) {
        p.vy = JUMP_V; p.coyote = 0; p.buffer = 0; p.onGround = false; p.jumps = 1;
        playSfx("jump");
        addFx("dust", p.x, p.y, 20);
      } else if (p.jumps < 2) {
        p.vy = DJUMP_V; p.buffer = 0; p.jumps = 2;
        playSfx("djump");
        addFx("dust", p.x, p.y, 20);
      }
    }
    // variable jump height
    if (!input.jumpHeld && p.vy < -90) p.vy = -90;

    p.vy += GRAV * dt;
    if (p.vy > MAXFALL) p.vy = MAXFALL;

    // horizontal
    let nx = p.x + p.vx * dt;
    let box = { x: nx - p.w / 2, y: p.y - p.h, w: p.w, h: p.h };
    if (rectHitsSolid(box.x, box.y, box.w, box.h)) {
      if (p.vx > 0) nx = Math.floor((box.x + box.w) / T) * T - p.w / 2 - 0.001;
      else if (p.vx < 0) nx = (Math.floor(box.x / T) + 1) * T + p.w / 2 + 0.001;
      p.vx = 0;
    }
    p.x = Math.max(p.w / 2, Math.min(level.w - p.w / 2, nx));

    // vertical
    const prevBottom = p.y;
    let ny = p.y + p.vy * dt;
    box = { x: p.x - p.w / 2, y: ny - p.h, w: p.w, h: p.h };
    const wasAir = !p.onGround;
    p.onGround = false;
    if (p.vy >= 0) {
      // one-way platforms: land when crossing their top
      const x0 = Math.floor(box.x / T), x1 = Math.floor((box.x + box.w - 0.001) / T);
      const tyTop = Math.floor(ny / T);
      let landedOneWay = false;
      if (ny > prevBottom) {
        for (let tx = x0; tx <= x1; tx++) {
          if (tileAt(tx, tyTop) === "=" && prevBottom <= tyTop * T + 0.01 && ny >= tyTop * T) { ny = tyTop * T; landedOneWay = true; }
        }
      }
      if (landedOneWay) { p.vy = 0; p.onGround = true; }
      else if (rectHitsSolid(box.x, box.y, box.w, box.h)) {
        ny = Math.floor(ny / T) * T - 0.001;
        if (wasAir && p.vy > 150) addFx("dust", p.x, ny, 20);
        p.vy = 0; p.onGround = true;
      }
    } else if (rectHitsSolid(box.x, box.y, box.w, box.h)) {
      ny = (Math.floor(box.y / T) + 1) * T + p.h + 0.001;
      p.vy = 0;
    }
    p.y = ny;

    if (p.y > H + 24) { hurtPlayer(); return; }
    const pb = pbox();
    if (rectHitsSpike(pb.x + 1, pb.y + 4, pb.w - 2, pb.h - 4)) { hurtPlayer(); return; }

    // coins
    for (const c of coins) {
      if (c.got) continue;
      if (overlap(pb, { x: c.x + 3, y: c.y + 2, w: 10, h: 12 })) {
        c.got = true; totalCoins++;
        playSfx("coin");
        addFx("sparkle", c.x + 8, c.y + 8, 18);
        addFloat("+1", c.x + 8, c.y);
        updateCoinHud();
      }
    }

    // enemies
    for (const e of enemies) {
      if (!e.alive) continue;
      const eb = enemyBox(e);
      if (!overlap(pb, eb)) continue;
      const stomp = p.vy > 0 && (prevBottom <= eb.y + eb.h * 0.55 || p.y <= eb.y + eb.h * 0.7);
      if (stomp && e.type !== "B") {
        e.alive = false; stomps++;
        p.vy = input.jumpHeld ? -215 : -160;
        p.jumps = 1;
        playSfx("stomp");
        addFx("hit", e.x + 8, e.y + 8, 18);
        addFx("sparkle", e.x + 8, e.y + 4, 18);
      } else {
        hurtPlayer(); return;
      }
    }

    // exit
    if (level.exit && overlap(pb, { x: level.exit.x + 2, y: level.exit.y + 4, w: 12, h: 28 })) {
      playSfx("clear");
      addFx("sparkle", level.exit.x + 8, level.exit.y + 12, 14);
      state = levelIndex + 1 < LEVELS.length ? "clear" : "win";
      stateTimer = 0;
    }
    p.anim += dt;
  }

  function enemyBox(e) {
    if (e.type === "B") return { x: e.x + 2, y: e.y + 3, w: 12, h: 10 };
    return { x: e.x + 2, y: e.y + 3, w: 12, h: 13 };
  }

  function updateEnemies(dt) {
    for (const e of enemies) {
      if (!e.alive) continue;
      e.t += dt;
      if (e.type === "B") {
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(e.t * 3) * 10;
        const fx0 = e.vx > 0 ? e.x + 16 : e.x - 1;
        if (rectHitsSolid(fx0, e.y + 4, 1, 8) || e.x < 0 || e.x > level.w - 16) { e.vx = -e.vx; }
        e.dir = e.vx > 0 ? 1 : -1;
        continue;
      }
      const speed = e.type === "s" ? 0 : 1;
      if (e.type === "s") {
        // slime hops: moves only while airborne-ish, simple periodic motion
        const phase = (e.t % 1.1) / 1.1;
        e.hop = Math.sin(Math.min(1, phase * 1.6) * Math.PI);
        if (phase < 0.62) e.x += e.vx * 1.4 * dt;
      } else {
        e.x += e.vx * dt;
      }
      // turn at walls or edges
      const frontX = e.vx > 0 ? e.x + 16 : e.x - 1;
      const wall = rectHitsSolid(frontX, e.y + 4, 1, 8);
      const below = tileAt(Math.floor(frontX / T), Math.floor((e.y + T + 2) / T));
      const edge = !(solid(below) || below === "=");
      if (wall || edge) { e.vx = -e.vx; }
      e.dir = e.vx > 0 ? 1 : -1;
    }
  }

  function update(dt) {
    time += dt;
    if (shake > 0) shake -= dt;
    if (state === "dying") {
      stateTimer -= dt;
      player.anim += dt;
      if (stateTimer <= 0) { loadLevel(levelIndex); }
    } else if (state === "clear") {
      stateTimer += dt;
      if (stateTimer > 1.8) loadLevel(levelIndex + 1);
    } else if (state === "play") {
      updatePlayer(dt);
      updateEnemies(dt);
    } else if (state === "win") {
      stateTimer += dt;
    }
    for (const c of coins) c.t += dt;
    for (const f of fx) f.t += dt;
    fx = fx.filter(f => f.t * f.fps < (f.kind === "sparkle" ? 8 : 6));
    for (const f of floats) f.t += dt;
    floats = floats.filter(f => f.t < 0.8);

    const target = Math.max(0, Math.min(level.w - W, player.x - W / 2 + player.face * 20));
    camX += (target - camX) * Math.min(1, dt * 8);
  }

  // ---------- rendering ----------
  function drawStrip(im, frame, fw, fh, x, y, flip) {
    x = Math.round(x); y = Math.round(y);
    if (flip) {
      ctx.save();
      ctx.translate(x + fw, y);
      ctx.scale(-1, 1);
      ctx.drawImage(im, frame * fw, 0, fw, fh, 0, 0, fw, fh);
      ctx.restore();
    } else {
      ctx.drawImage(im, frame * fw, 0, fw, fh, x, y, fw, fh);
    }
  }
  function drawTile(sheet, index, cols, dx, dy) {
    const sx = (index % cols) * T, sy = Math.floor(index / cols) * T;
    ctx.drawImage(sheet, sx, sy, T, T, dx, dy, T, T);
  }

  function drawBackground() {
    const forest = level.def.theme === "forest";
    const layers = forest
      ? [[img.fbg0, 0], [img.fbg1, 0.2], [img.fbg2, 0.4], [img.fbg3, 0.6]]
      : [[img.cbg0, 0], [img.cbg1, 0.2], [img.cbg2, 0.4]];
    for (const [im, f] of layers) {
      let off = -Math.floor((camX * f) % W);
      for (let x = off; x < W; x += W) ctx.drawImage(im, x, 0);
    }
  }

  function drawLevel() {
    const forest = level.def.theme === "forest";
    const sheet = forest ? img.forestTiles : img.ruinsTiles;
    const x0 = Math.max(0, Math.floor(camX / T)), x1 = Math.min(level.cols - 1, Math.floor((camX + W) / T));
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = level.rows[ty][tx];
        const dx = tx * T - Math.round(camX), dy = ty * T;
        if (c === "#") {
          const above = tileAt(tx, ty - 1);
          const top = above !== "#";
          const left = tileAt(tx - 1, ty) !== "#", right = tileAt(tx + 1, ty) !== "#";
          let idx;
          if (forest) {
            if (top) idx = left ? 0 : right ? 3 : ((tx % 3 === 0) ? 2 : 1);
            else idx = left ? 4 : right ? 7 : ((tx + ty) % 4 === 0 ? 6 : 5);
          } else {
            if (top) idx = left ? 0 : right ? 3 : ((tx % 3 === 0) ? 2 : 1);
            else idx = left ? 4 : right ? 7 : ((tx * 7 + ty) % 5 === 0 ? 6 : 5);
          }
          drawTile(sheet, idx, 8, dx, dy);
        } else if (c === "=") {
          if (forest) {
            const l = tileAt(tx - 1, ty) !== "=", r = tileAt(tx + 1, ty) !== "=";
            drawTile(sheet, l ? 32 : r ? 34 : 33, 8, dx, dy);
          } else {
            ctx.drawImage(img.props, 80 + ((tx % 3 === 1) ? 16 : 0), 64, T, T, dx, dy, T, T);
          }
        } else if (c === "^") {
          drawTile(img.ruinsTiles, 44, 8, dx, dy);
        }
      }
    }
    // decorations on forest ground
    if (forest) {
      for (let tx = x0; tx <= x1; tx++) {
        if (level.rows[10] && level.rows[10][tx] === "#" && level.rows[9][tx] === "." && tx % 5 === 2) {
          drawTile(sheet, (tx % 10 === 2) ? 39 : 47, 8, tx * T - Math.round(camX), 9 * T);
        }
      }
    }
  }

  function drawProps() {
    const cx = Math.round(camX);
    for (const c of coins) {
      if (c.got) continue;
      const f = Math.floor(c.t * 10) % 6;
      const bob = Math.round(Math.sin(c.t * 3) * 1.5);
      ctx.drawImage(img.props, f * 16, 0, 16, 16, c.x - cx, c.y + bob, 16, 16);
    }
    if (level.exit) {
      const open = state === "clear" || state === "win";
      ctx.drawImage(img.props, open ? 80 : 64, 96, 16, 32, level.exit.x - cx, level.exit.y, 16, 32);
    }
    for (const e of enemies) {
      if (!e.alive) continue;
      const flip = e.dir > 0;
      if (e.type === "s") drawStrip(img.slime, Math.floor(e.t * 10) % 6, 16, 16, e.x - cx, e.y - Math.round((e.hop || 0) * 4), flip);
      else if (e.type === "k") drawStrip(img.skeleton, Math.floor(e.t * 8) % 4, 16, 16, e.x - cx, e.y, flip);
      else if (e.type === "b") drawStrip(img.beetle, Math.floor(e.t * 8) % 4, 16, 16, e.x - cx, e.y, !flip);
      else if (e.type === "B") drawStrip(img.bat, Math.floor(e.t * 12) % 4, 16, 16, e.x - cx, e.y, flip);
    }
  }

  function drawPlayer() {
    const p = player;
    const cx = Math.round(camX);
    let im, f, flip = p.face < 0;
    if (state === "dying") { im = img.heroHurt; f = Math.min(3, Math.floor(p.anim * 8)); }
    else if (!p.onGround) {
      if (p.vy < 0) { im = img.heroJump; f = p.vy < -120 ? 0 : 1; }
      else { im = img.heroFall; f = Math.floor(p.anim * 8) % 2; }
    } else if (Math.abs(p.vx) > 6) { im = img.heroRun; f = Math.floor(p.anim * 12) % 6; }
    else { im = img.heroIdle; f = Math.floor(p.anim * 6) % 4; }
    if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) return;
    // 24x24 frames, feet at bottom, centered
    drawStrip(im, f, 24, 24, p.x - 12 - cx, p.y - 24 + 1, flip);
  }

  function drawFx() {
    const cx = Math.round(camX);
    for (const f of fx) {
      const i = Math.floor(f.t * f.fps);
      if (f.kind === "sparkle") ctx.drawImage(img["sparkle" + Math.min(7, i)], f.x - 8 - cx, f.y - 8, 16, 16);
      else if (f.kind === "hit") ctx.drawImage(img["hit" + Math.min(5, i)], f.x - 16 - cx, f.y - 16, 32, 32);
      else if (f.kind === "dust") ctx.drawImage(img["dust" + Math.min(5, i)], f.x - 8 - cx, f.y - 14, 16, 16);
    }
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "center";
    for (const f of floats) {
      ctx.globalAlpha = 1 - f.t / 0.8;
      ctx.fillStyle = "#000";
      ctx.fillText(f.text, Math.round(f.x - cx) + 1, Math.round(f.y - f.t * 18) + 1);
      ctx.fillStyle = "#ffe066";
      ctx.fillText(f.text, Math.round(f.x - cx), Math.round(f.y - f.t * 18));
      ctx.globalAlpha = 1;
    }
  }

  function drawHud() {
    // hearts (lives indicator is cosmetic: show coins instead) and coin counter
    ctx.fillStyle = "rgba(8,10,18,0.55)";
    ctx.fillRect(4, 4, 62, 18);
    ctx.drawImage(img.props, (Math.floor(time * 10) % 6) * 16, 0, 16, 16, 6, 5, 16, 16);
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "#000"; ctx.fillText("x " + String(totalCoins).padStart(2, "0"), 26, 18);
    ctx.fillStyle = "#fff"; ctx.fillText("x " + String(totalCoins).padStart(2, "0"), 25, 17);
    const label = levelIndex === 0 ? "1-1 FOREST" : "1-2 CAVERN";
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(8,10,18,0.55)";
    ctx.fillRect(W - 70, 4, 66, 16);
    ctx.fillStyle = "#fff";
    ctx.fillText(label, W - 8, 16);

    if (time < 6 && levelIndex === 0 && state === "play") {
      ctx.globalAlpha = Math.min(1, (6 - time) / 1.5);
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(8,10,18,0.6)";
      ctx.fillRect(60, 30, 200, 14);
      ctx.fillStyle = "#fff";
      ctx.fillText("ARROWS / WASD + SPACE TO JUMP", W / 2, 40);
      ctx.globalAlpha = 1;
    }
  }

  function overlay(title, sub, color) {
    ctx.fillStyle = "rgba(5,7,14,0.7)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.font = "bold 16px monospace";
    ctx.fillStyle = "#000"; ctx.fillText(title, W / 2 + 1, 80);
    ctx.fillStyle = color; ctx.fillText(title, W / 2, 79);
    ctx.font = "bold 8px monospace";
    ctx.fillStyle = "#fff";
    ctx.fillText(sub, W / 2, 98);
  }

  function render() {
    ctx.save();
    if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 4));
    drawBackground();
    drawLevel();
    drawProps();
    drawPlayer();
    drawFx();
    ctx.restore();
    drawHud();
    if (state === "dying") overlay("OUCH!", "Respawning...", "#ff6b6b");
    else if (state === "clear") overlay("FOREST CLEARED!", "Entering the Ancient Cavern...", "#7CFC9A");
    else if (state === "win") overlay("YOU WIN!", "Coins: " + totalCoins + "   Press R or Restart to play again", "#ffd34d");
  }

  // ---------- input ----------
  const keyMap = {
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    ArrowUp: "jump", KeyW: "jump", Space: "jump"
  };
  function pressJump() { if (!input.jumpHeld) input.jumpPressed = true; input.jumpHeld = true; }
  window.addEventListener("keydown", e => {
    const k = keyMap[e.code];
    if (k) {
      e.preventDefault();
      if (k === "jump") pressJump(); else input[k] = true;
    }
    if (e.code === "KeyR") restartAll();
    if (e.code === "KeyM") setMuted(!muted);
    if (state === "win" && (e.code === "Enter" || e.code === "Space")) restartAll();
  });
  window.addEventListener("keyup", e => {
    const k = keyMap[e.code];
    if (!k) return;
    e.preventDefault();
    if (k === "jump") input.jumpHeld = false; else input[k] = false;
  });
  window.addEventListener("blur", () => { input.left = input.right = input.jumpHeld = false; });
  canvas.addEventListener("pointerdown", () => canvas.focus());
  const bar = document.querySelector(".bottom-bar");
  const syncBar = () => document.documentElement.style.setProperty("--bar-h", bar.offsetHeight + "px");
  syncBar();
  window.addEventListener("resize", syncBar);
  if (window.ResizeObserver) new ResizeObserver(syncBar).observe(bar);

  document.querySelectorAll(".tbtn").forEach(btn => {
    const k = btn.dataset.key;
    const down = ev => {
      ev.preventDefault();
      btn.classList.add("pressed");
      try { btn.setPointerCapture(ev.pointerId); } catch (e) {}
      if (k === "jump") pressJump(); else input[k] = true;
      if (!musicOn && !musicStartedOnce) { /* keep music opt-in */ }
    };
    const up = ev => {
      ev.preventDefault();
      btn.classList.remove("pressed");
      if (k === "jump") input.jumpHeld = false; else input[k] = false;
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("lostpointercapture", up);
    btn.addEventListener("contextmenu", ev => ev.preventDefault());
  });
  let musicStartedOnce = false;

  // ---------- loop ----------
  let last = 0, acc = 0, frames = 0, fpsTime = 0, fps = 60;
  function frame(ts) {
    if (!last) last = ts;
    let dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    while (acc >= STEP) { update(STEP); acc -= STEP; }
    render();
    frames++; fpsTime += dt;
    if (fpsTime >= 1) { fps = frames / fpsTime; frames = 0; fpsTime = 0; }
    requestAnimationFrame(frame);
  }

  loadAll(() => {
    document.getElementById("loading").classList.add("hidden");
    loadLevel(0);
    canvas.focus({ preventScroll: true });
    requestAnimationFrame(frame);
  });

  // Debug / QA hooks
  window.__platformer = {
    get ready() { return !!level; },
    get failed() { return failed.slice(); },
    get loaded() { return loaded; },
    get total() { return keys.length; },
    state() {
      return {
        x: player && player.x, y: player && player.y, vx: player && player.vx, vy: player && player.vy,
        onGround: player && player.onGround, coins: totalCoins, level: levelIndex, state, deaths, stomps,
        fps, camX, enemies: enemies.filter(e => e.alive).length, musicOn, muted
      };
    },
    goto(i) { loadLevel(i); },
    restart: restartAll,
    debug() { return { enemies: enemies.map(e => ({ type: e.type, x: e.x, y: e.y, alive: e.alive, vx: e.vx })), exit: level.exit, rows: level.rows.map(r => r.join("")), cols: level.cols, coins: coins.map(c => [c.x, c.y, c.got]) }; }
  };
})();
