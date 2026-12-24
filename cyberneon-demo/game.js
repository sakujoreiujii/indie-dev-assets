/* CyberNeon 16x16 Top-Down Sci-Fi Action Mini-Demo. Vanilla JS, no dependencies. */
(function () {
  "use strict";
  const A = "assets/";
  const TS = 16, COLS = 30, ROWS = 18, W = COLS * TS, H = ROWS * TS;
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  // ---------- assets ----------
  const images = {};
  let pending = 0, failed = [];
  function img(key, src) {
    pending++;
    const im = new Image();
    im.onload = () => { pending--; if (pending === 0) ready(); };
    im.onerror = () => { failed.push(src); pending--; if (pending === 0) ready(); };
    im.src = A + src;
    images[key] = im;
  }
  const tileNames = ["floor_plate_slate_a", "floor_plate_slate_b", "floor_plate_slate_c", "floor_plate_slate_d", "floor_plate_slate_e",
    "floor_plate_blue_a", "floor_plate_blue_b", "floor_plate_blue_c", "floor_plate_dark_a", "floor_plate_dark_b",
    "floor_circuit_cyan", "floor_circuit_magenta", "floor_lightstrip_cyan_h", "floor_lightstrip_cyan_v", "floor_lightstrip_magenta_h",
    "floor_node_cyan", "floor_grate_grid_dark", "floor_grate_underlit_cyan", "floor_vent_dark",
    "wall_dark_top", "wall_dark_mid", "wall_dark_base", "wall_dark_corner_nw", "wall_dark_corner_ne",
    "wall_panel_lights_cyan", "wall_panel_lights_magenta", "wall_lightstrip_cyan", "wall_lightstrip_magenta",
    "wall_window_space_cyan", "wall_window_space_magenta", "wall_pipe_h_steel", "wall_dark_damaged",
    "hazard_full_red", "hazard_full_amber", "energy_barrier_v_f1", "energy_barrier_v_f2", "energy_barrier_v_f3"];
  tileNames.forEach(n => img("t_" + n, "tiles/" + n + ".png"));
  ["closed", "half", "open"].forEach(s => ["tl", "tr", "bl", "br"].forEach(q => img("air_" + s + "_" + q, "tiles/airlock_cyan_" + s + "_" + q + ".png")));
  ["tl", "tr", "bl", "br"].forEach(q => img("air_red_" + q, "tiles/airlock_red_closed_" + q + ".png"));

  const DIRS = ["down", "left", "right", "up"];
  ["cyber_runner", "security_drone"].forEach(ch => {
    const p = "chars/" + ch + "/" + ch + "_";
    DIRS.forEach(d => {
      for (let f = 1; f <= 2; f++) img(ch + "_idle_" + d + "_" + f, p + "idle_" + d + "_f" + f + ".png");
      for (let f = 1; f <= 4; f++) img(ch + "_walk_" + d + "_" + f, p + "walk_" + d + "_f" + f + ".png");
      img(ch + "_attack_" + d, p + "attack_" + d + ".png");
    });
    for (let f = 1; f <= 2; f++) img(ch + "_hit_" + f, p + "hit_f" + f + ".png");
  });
  ["terminal_cyan", "terminal_magenta", "server_rack_cyan", "server_rack_magenta"].forEach(n => { for (let f = 1; f <= 3; f++) img(n + "_" + f, "props/" + n + "_f" + f + ".png"); });
  ["crate_cyan_banded", "crate_amber_banded", "fuel_barrel_cyan", "locker_cyan", "security_camera_left_f1", "weapon_rack"].forEach(n => img(n, "props/" + n + ".png"));
  ["energy_cell_f1", "energy_cell_f2", "medkit"].forEach(n => img(n, "pickups/" + n + ".png"));
  DIRS.forEach(d => { for (let f = 1; f <= 2; f++) img("bolt_" + d + "_" + f, "vfx/plasma_bolt_" + d + "_f" + f + ".png"); });
  ["spark_hit_f1", "spark_hit_f2", "explosion_f1", "explosion_f2", "explosion_f3", "explosion_f4", "muzzle_flash_f1", "muzzle_flash_f2",
   "laser_impact_cyan", "emp_pulse_f1", "emp_pulse_f2", "emp_pulse_f3", "emp_pulse_f4"].forEach(n => img(n, "vfx/" + n + ".png"));
  for (let f = 0; f <= 6; f++) img("pv_impact_" + f, "vfx/pv/plasma_shot_impact_0" + f + ".png");
  for (let f = 0; f <= 6; f++) img("pv_ring_" + f, "vfx/pv/emp_shockwave_ring_0" + f + ".png");

  // ---------- audio ----------
  const sfxFiles = { shoot: "plasma_bolt", hit: "metal_hit_light", boom: "explosion_scifi_plasma", core: "power_orb", open: "laser_door_zap",
    hurt: "hurt_beep", win: "teleporter_beam_scifi", shield: "shield_hit" };
  const sfx = {};
  Object.keys(sfxFiles).forEach(k => { const a = new Audio(); a.preload = "auto"; a.src = A + "sfx/" + sfxFiles[k] + ".ogg"; sfx[k] = a; });
  const music = new Audio();
  music.preload = "none"; music.loop = true; music.volume = 0.38;
  let musicOn = false, muted = false;
  function play(k, vol) {
    if (muted || !sfx[k]) return;
    try { const a = sfx[k].cloneNode(); a.volume = vol == null ? 0.7 : vol; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }
  const musicBtn = document.getElementById("music-btn");
  const muteBtn = document.getElementById("mute-btn");
  function setMusic(on) {
    musicOn = on;
    if (on && !music.src) music.src = A + "music/cyber_combat_protocol_loop.ogg";
    if (on) { music.muted = muted; const p = music.play(); if (p && p.catch) p.catch(() => {}); } else music.pause();
    musicBtn.textContent = on ? "\u266B Music: On" : "\u266B Music: Off";
    musicBtn.setAttribute("aria-pressed", String(on));
  }
  function setMuted(m) {
    muted = m; music.muted = m;
    muteBtn.textContent = m ? "Sound: Off" : "Sound: On";
    muteBtn.setAttribute("aria-pressed", String(m));
    muteBtn.classList.toggle("muted-on", m);
  }
  musicBtn.addEventListener("click", () => { setMusic(!musicOn); canvas.focus(); });
  muteBtn.addEventListener("click", () => { setMuted(!muted); canvas.focus(); });

  // ---------- map ----------
  // # wall, . floor, = neon strip floor, : grate, A airlock (2x2 at cols 28-29, rows 8-9)
  const MAP = [
    "##############################",
    "#............................#",
    "#..####....####....####.....##",
    "#..#...............#.......#.#",
    "#..#...#####...##..#...##..#.#",
    "#......#...........#.......#.#",
    "#..##..#...####....####..###.#",
    "#......#...............#.....#",
    "#..#####...####....##..#....AA",
    "#..........#.......#.......#AA",
    "#..####....#...##..#..####...#",
    "#.....#....#.......#.........#",
    "#.##..#..####...#####...##...#",
    "#.....#.................#....#",
    "#..#..####...####...####..##.#",
    "#..#.........#...............#",
    "#..####......#....####.......#",
    "##############################"
  ];
  for (let y = 0; y < ROWS; y++) if (MAP[y].length !== COLS) console.error("bad map row", y);
  const AIR = { x: 28, y: 8 };
  function tileAt(tx, ty) { if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return "#"; return MAP[ty][tx]; }
  let propSolids = {};
  function isSolidTile(tx, ty) {
    const t = tileAt(tx, ty);
    if (t === "#") return true;
    if (t === "A") return !state.airlockOpen || state.won;
    return !!propSolids[tx + "," + ty];
  }
  function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0); }

  const props = [ // solid decorative props: [name, tx, ty]
    ["terminal_cyan", 4, 1], ["server_rack_cyan", 12, 3], ["crate_cyan_banded", 25, 1], ["fuel_barrel_cyan", 26, 1],
    ["terminal_magenta", 1, 5], ["server_rack_magenta", 20, 5], ["locker_cyan", 28, 6], ["crate_amber_banded", 3, 9],
    ["terminal_cyan", 16, 9], ["server_rack_cyan", 1, 13], ["crate_cyan_banded", 26, 16], ["fuel_barrel_cyan", 27, 16],
    ["terminal_magenta", 14, 16], ["weapon_rack", 9, 13], ["locker_cyan", 21, 13]
  ];

  // ---------- state ----------
  const CORE_POS = [[8, 1], [22, 3], [2, 8], [13, 7], [26, 11], [7, 15]];
  const DRONE_DEFS = [
    { path: [[6, 1], [23, 1]] },
    { path: [[8, 7], [22, 7]] },
    { path: [[4, 11], [4, 15]] },
    { path: [[14, 15], [28, 15]] },
    { path: [[20, 11], [28, 11]] }
  ];
  const MAX_HP = 5, TOTAL_CORES = 6;
  const state = { hp: MAX_HP, cores: 0, airlockOpen: false, won: false, over: false, shots: 0, kills: 0, time: 0 };
  const player = { x: 0, y: 0, dir: "right", moving: false, anim: 0, atkT: 0, hurtT: 0, invT: 0, cool: 0, face: { x: 1, y: 0 } };
  let cores = [], drones = [], bolts = [], fx = [], toast = { text: "", t: 0 };

  function say(text, t) { toast.text = text; toast.t = t || 2.5; }
  function reset() {
    state.hp = MAX_HP; state.cores = 0; state.airlockOpen = false; state.won = false; state.over = false; state.shots = 0; state.kills = 0; state.time = 0;
    player.x = 2 * TS + 8; player.y = 1 * TS + 8; player.dir = "right"; player.face = { x: 1, y: 0 }; player.atkT = 0; player.hurtT = 0; player.invT = 0; player.cool = 0;
    cores = CORE_POS.map(p => ({ tx: p[0], ty: p[1], taken: false }));
    drones = DRONE_DEFS.map((d, i) => ({ path: d.path, i: 0, x: d.path[0][0] * TS + 8, y: d.path[0][1] * TS + 8, dir: "down", hp: 2, alive: true,
      respawn: 0, hitT: 0, pause: 0, speed: 26 + i * 3, home: i }));
    bolts = []; fx = [];
    say("Collect 6 Energy Cores to open the Airlock!", 3.5);
    syncUI();
  }
  propSolids = {};
  props.forEach(p => { propSolids[p[1] + "," + p[2]] = true; });

  // ---------- collision ----------
  const HB = { l: 5, r: 5, t: 3, b: 7 }; // player box around center
  function boxHits(cx, cy) {
    const x0 = Math.floor((cx - HB.l) / TS), x1 = Math.floor((cx + HB.r - 0.01) / TS);
    const y0 = Math.floor((cy - HB.t) / TS), y1 = Math.floor((cy + HB.b - 0.01) / TS);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (isSolidTile(x, y)) return true;
    return false;
  }
  function droneHits(cx, cy) {
    const x0 = Math.floor((cx - 6) / TS), x1 = Math.floor((cx + 6 - 0.01) / TS);
    const y0 = Math.floor((cy - 6) / TS), y1 = Math.floor((cy + 6 - 0.01) / TS);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = tileAt(x, y); if (t === "#" || t === "A" || propSolids[x + "," + y]) return true; }
    return false;
  }
  function moveEntity(e, dx, dy, hit) {
    if (dx) { const nx = e.x + dx; if (!hit(nx, e.y)) e.x = nx; }
    if (dy) { const ny = e.y + dy; if (!hit(e.x, ny)) e.y = ny; }
  }
  function losClear(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 4);
    for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; const t = tileAt(Math.floor(x / TS), Math.floor(y / TS)); if (t === "#" || t === "A") return false; }
    return true;
  }

  // ---------- actions ----------
  function fire(dirVec) {
    if (state.won || state.over || player.cool > 0) return;
    let fx0 = player.face.x, fy0 = player.face.y;
    if (dirVec) { fx0 = dirVec.x; fy0 = dirVec.y; if (Math.abs(fx0) > Math.abs(fy0)) player.dir = fx0 > 0 ? "right" : "left"; else player.dir = fy0 > 0 ? "down" : "up"; player.face = { x: fx0, y: fy0 }; }
    const len = Math.hypot(fx0, fy0) || 1; fx0 /= len; fy0 /= len;
    const dir = Math.abs(fx0) > Math.abs(fy0) ? (fx0 > 0 ? "right" : "left") : (fy0 > 0 ? "down" : "up");
    bolts.push({ x: player.x + fx0 * 8, y: player.y + fy0 * 8 - 1, vx: fx0 * 190, vy: fy0 * 190, dir, life: 1.4, anim: 0 });
    fx.push({ kind: "muzzle", x: player.x + fx0 * 11, y: player.y + fy0 * 11 - 1, t: 0, dur: 0.08 });
    player.atkT = 0.16; player.cool = 0.24; state.shots++;
    play("shoot", 0.55);
  }
  function damagePlayer(fromX, fromY) {
    if (player.invT > 0 || state.over || state.won) return;
    state.hp--; player.invT = 1.2; player.hurtT = 0.3;
    const dx = player.x - fromX, dy = player.y - fromY, d = Math.hypot(dx, dy) || 1;
    moveEntity(player, dx / d * 8, dy / d * 8, boxHits);
    fx.push({ kind: "spark", x: player.x, y: player.y - 2, t: 0, dur: 0.2 });
    play("hurt", 0.7);
    if (state.hp <= 0) { state.hp = 0; state.over = true; say("Runner down! Press R or Restart to try again.", 6); play("shield", 0.7); }
    syncUI();
  }
  function collectCore(c) {
    c.taken = true; state.cores++;
    fx.push({ kind: "ring", x: c.tx * TS + 8, y: c.ty * TS + 8, t: 0, dur: 0.45 });
    play("core", 0.7);
    if (state.cores >= TOTAL_CORES) { state.airlockOpen = true; say("All cores collected! The Airlock is open, head to the right side.", 4); play("open", 0.8);
      fx.push({ kind: "ring", x: (AIR.x + 1) * TS, y: (AIR.y + 1) * TS, t: 0, dur: 0.6 }); }
    else say("Energy Core " + state.cores + " of " + TOTAL_CORES + " collected.", 1.6);
    syncUI();
  }
  function win() {
    state.won = true; play("win", 0.8);
    fx.push({ kind: "ring", x: player.x, y: player.y, t: 0, dur: 0.6 });
    say("Sector cleared! Airlock secured.", 8);
    syncUI();
  }

  // ---------- update ----------
  function update(dt) {
    state.time += dt;
    if (toast.t > 0) toast.t -= dt;
    fx.forEach(f => { f.t += dt; }); fx = fx.filter(f => f.t < f.dur);
    drones.forEach(d => updateDrone(d, dt));
    if (state.won || state.over) { updateBolts(dt); return; }
    player.cool = Math.max(0, player.cool - dt); player.atkT = Math.max(0, player.atkT - dt);
    player.invT = Math.max(0, player.invT - dt); player.hurtT = Math.max(0, player.hurtT - dt);
    let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    player.moving = !!(mx || my);
    if (player.moving) {
      if (mx && !my) { player.dir = mx > 0 ? "right" : "left"; player.face = { x: mx, y: 0 }; }
      else if (my && !mx) { player.dir = my > 0 ? "down" : "up"; player.face = { x: 0, y: my }; }
      else if (mx && my) { player.dir = mx > 0 ? "right" : "left"; player.face = { x: mx, y: my }; }
      const sp = 74, len = Math.hypot(mx, my);
      moveEntity(player, mx / len * sp * dt, my / len * sp * dt, boxHits);
      player.anim += dt * 9;
    } else player.anim += dt * 3;
    if (fireHeld) fire();
    // cores
    cores.forEach(c => { if (!c.taken && Math.hypot(player.x - (c.tx * TS + 8), player.y - (c.ty * TS + 9)) < 11) collectCore(c); });
    // drones touching player
    drones.forEach(d => { if (d.alive && Math.hypot(player.x - d.x, player.y - d.y) < 11) damagePlayer(d.x, d.y); });
    updateBolts(dt);
    // airlock
    if (state.airlockOpen) {
      const tx = Math.floor(player.x / TS), ty = Math.floor(player.y / TS);
      if (tx >= AIR.x && tx < AIR.x + 2 && ty >= AIR.y && ty < AIR.y + 2) win();
      if (player.x + HB.r > AIR.x * TS - 1 && ty >= AIR.y && ty < AIR.y + 2 && tx >= AIR.x - 1) win();
    }
  }
  function updateBolts(dt) {
    bolts.forEach(b => {
      b.life -= dt; b.anim += dt * 14;
      const steps = 3;
      for (let s = 0; s < steps && b.life > 0; s++) {
        b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
        const t = tileAt(Math.floor(b.x / TS), Math.floor(b.y / TS));
        if (t === "#" || (t === "A" && !state.airlockOpen)) { b.life = 0; fx.push({ kind: "impact", x: b.x, y: b.y, t: 0, dur: 0.35 }); play("hit", 0.35); break; }
        for (const d of drones) {
          if (d.alive && Math.abs(b.x - d.x) < 7 && Math.abs(b.y - d.y) < 7) {
            b.life = 0; d.hp--; d.hitT = 0.18;
            if (d.hp <= 0) { d.alive = false; d.respawn = 7; state.kills++; fx.push({ kind: "boom", x: d.x, y: d.y, t: 0, dur: 0.4 }); play("boom", 0.55); }
            else { fx.push({ kind: "pvimpact", x: d.x, y: d.y, t: 0, dur: 0.3 }); play("hit", 0.6); }
            break;
          }
        }
      }
    });
    bolts = bolts.filter(b => b.life > 0);
  }
  function updateDrone(d, dt) {
    if (!d.alive) { d.respawn -= dt; if (d.respawn <= 0) { d.alive = true; d.hp = 2; d.i = 0; d.x = d.path[0][0] * TS + 8; d.y = d.path[0][1] * TS + 8; fx.push({ kind: "ring", x: d.x, y: d.y, t: 0, dur: 0.4 }); } return; }
    d.hitT = Math.max(0, d.hitT - dt);
    if (d.pause > 0) { d.pause -= dt; return; }
    let tx, ty, chase = false;
    const pd = Math.hypot(player.x - d.x, player.y - d.y);
    if (!state.won && !state.over && pd < 62 && losClear(d.x, d.y, player.x, player.y)) { tx = player.x; ty = player.y; chase = true; }
    else { const wp = d.path[(d.i + 1) % d.path.length]; tx = wp[0] * TS + 8; ty = wp[1] * TS + 8; }
    const dx = tx - d.x, dy = ty - d.y, dist = Math.hypot(dx, dy);
    if (!chase && dist < 2) { d.x = tx; d.y = ty; d.i = (d.i + 1) % d.path.length; d.pause = 0.35; return; }
    if (dist < 0.5) return;
    const sp = d.speed * (chase ? 1.45 : 1);
    const ox = d.x, oy = d.y;
    // axis preference keeps patrols tidy
    const sx = dx / dist * sp * dt, sy = dy / dist * sp * dt;
    if (Math.abs(dx) > Math.abs(dy)) { moveEntity(d, sx, 0, droneHits); moveEntity(d, 0, sy, droneHits); d.dir = dx > 0 ? "right" : "left"; }
    else { moveEntity(d, 0, sy, droneHits); moveEntity(d, sx, 0, droneHits); d.dir = dy > 0 ? "down" : "up"; }
    if (!chase && Math.abs(d.x - ox) < 0.01 && Math.abs(d.y - oy) < 0.01) { d.i = (d.i + 1) % d.path.length; }
    d.anim = (d.anim || 0) + dt * 7;
  }

  // ---------- draw ----------
  function drawImg(key, x, y, w, h) { const im = images[key]; if (im && im.complete && im.naturalWidth) ctx.drawImage(im, Math.round(x), Math.round(y), w || im.naturalWidth, h || im.naturalHeight); }
  function drawCentered(key, cx, cy, scale) { const im = images[key]; if (!im || !im.naturalWidth) return; const w = im.naturalWidth * (scale || 1), h = im.naturalHeight * (scale || 1); ctx.drawImage(im, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h); }
  const floorPick = ["floor_plate_slate_a", "floor_plate_slate_b", "floor_plate_slate_c", "floor_plate_slate_d", "floor_plate_slate_e", "floor_plate_blue_a", "floor_plate_slate_b", "floor_plate_blue_b"];
  function drawMap() {
    const animF = Math.floor(state.time * 6);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const t = MAP[y][x], h = hash(x, y), px = x * TS, py = y * TS;
      if (t === "#") {
        const above = tileAt(x, y - 1), below = tileAt(x, y + 1);
        let n;
        if (below !== "#" && below !== "A") n = (h % 9 === 0) ? "wall_panel_lights_cyan" : (h % 13 === 0) ? "wall_lightstrip_magenta" : (h % 17 === 0) ? "wall_window_space_cyan" : "wall_dark_mid";
        else if (above !== "#") n = "wall_dark_top";
        else n = (h % 11 === 0) ? "wall_dark_damaged" : "wall_dark_base";
        if (y === 0) n = (x % 7 === 3) ? "wall_panel_lights_magenta" : (x % 5 === 0) ? "wall_lightstrip_cyan" : "wall_dark_mid";
        drawImg("t_" + n, px, py);
      } else if (t === "A") {
        // drawn later as 2x2
      } else {
        let n = floorPick[h % floorPick.length];
        if (h % 23 === 0) n = "floor_grate_grid_dark"; else if (h % 29 === 0) n = "floor_vent_dark"; else if (h % 31 === 0) n = "floor_circuit_cyan";
        if ((y === 8 || y === 9) && x > 3 && x < 27 && h % 3 !== 0) n = x % 2 ? "floor_lightstrip_cyan_h" : "floor_plate_dark_a";
        if (x === 14 && y > 1 && y < 16 && h % 2 === 0) n = "floor_plate_dark_b";
        drawImg("t_" + n, px, py);
      }
    }
    // airlock 2x2
    const s = state.airlockOpen ? (state.won ? "half" : "open") : null;
    ["tl", "tr", "bl", "br"].forEach((q, i) => {
      const px = (AIR.x + (i % 2)) * TS, py = (AIR.y + Math.floor(i / 2)) * TS;
      if (s) drawImg("air_" + s + "_" + q, px, py); else drawImg("air_red_" + q, px, py);
    });
    if (state.airlockOpen && !state.won) { ctx.fillStyle = "rgba(34,211,238," + (0.12 + 0.08 * Math.sin(state.time * 6)) + ")"; ctx.fillRect(AIR.x * TS, AIR.y * TS, 32, 32); }
  }
  function drawProps() {
    const f = Math.floor(state.time * 4) % 3 + 1;
    props.forEach(p => {
      const n = p[0];
      if (/^(terminal|server_rack)/.test(n)) drawImg(n + "_" + f, p[1] * TS, p[2] * TS); else drawImg(n, p[1] * TS, p[2] * TS);
    });
  }
  function drawCores() {
    const f = Math.floor(state.time * 4) % 2 + 1;
    cores.forEach(c => {
      if (c.taken) return;
      const bob = Math.round(Math.sin(state.time * 3 + c.tx) * 1.5);
      ctx.fillStyle = "rgba(34,211,238,0.18)"; ctx.beginPath(); ctx.ellipse(c.tx * TS + 8, c.ty * TS + 13, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      drawImg("energy_cell_f" + f, c.tx * TS, c.ty * TS + bob - 1);
    });
  }
  function shadow(cx, cy) { ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(cx, cy + 6, 6, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
  function drawDrones() {
    drones.forEach(d => {
      if (!d.alive) return;
      shadow(d.x, d.y);
      let key;
      if (d.hitT > 0) key = "security_drone_hit_" + (d.hitT > 0.09 ? 1 : 2);
      else key = "security_drone_walk_" + d.dir + "_" + (Math.floor(d.anim || 0) % 4 + 1);
      if (d.hitT > 0) { ctx.save(); ctx.filter = "brightness(2.2)"; drawImg(key, d.x - 8, d.y - 9); ctx.restore(); }
      else drawImg(key, d.x - 8, d.y - 9);
      if (d.hp < 2) { ctx.fillStyle = "#0b0f17"; ctx.fillRect(d.x - 6, d.y - 12, 12, 2); ctx.fillStyle = "#f43f5e"; ctx.fillRect(d.x - 6, d.y - 12, 6, 2); }
    });
  }
  function drawPlayer() {
    if (state.over) { drawCentered("explosion_f" + (Math.floor(state.time * 5) % 4 + 1), player.x, player.y); return; }
    if (state.won) return;
    shadow(player.x, player.y);
    if (player.invT > 0 && Math.floor(player.invT * 12) % 2 === 0) return;
    let key;
    if (player.hurtT > 0) key = "cyber_runner_hit_" + (player.hurtT > 0.15 ? 1 : 2);
    else if (player.atkT > 0) key = "cyber_runner_attack_" + player.dir;
    else if (player.moving) key = "cyber_runner_walk_" + player.dir + "_" + (Math.floor(player.anim) % 4 + 1);
    else key = "cyber_runner_idle_" + player.dir + "_" + (Math.floor(player.anim) % 2 + 1);
    drawImg(key, player.x - 8, player.y - 9);
  }
  function drawBolts() {
    bolts.forEach(b => { const f = Math.floor(b.anim) % 2 + 1; ctx.save(); ctx.shadowColor = "#22d3ee"; drawImg("bolt_" + b.dir + "_" + f, b.x - 8, b.y - 8); ctx.restore(); });
  }
  function drawFx() {
    fx.forEach(f => {
      const p = f.t / f.dur;
      if (f.kind === "muzzle") drawCentered("muzzle_flash_f" + (p < 0.5 ? 1 : 2), f.x, f.y);
      else if (f.kind === "spark") drawCentered("spark_hit_f" + (p < 0.5 ? 1 : 2), f.x, f.y);
      else if (f.kind === "impact") drawCentered("spark_hit_f" + (p < 0.5 ? 1 : 2), f.x, f.y);
      else if (f.kind === "pvimpact") drawCentered("pv_impact_" + Math.min(6, Math.floor(p * 7)), f.x, f.y);
      else if (f.kind === "boom") drawCentered("explosion_f" + Math.min(4, Math.floor(p * 4) + 1), f.x, f.y);
      else if (f.kind === "ring") drawCentered("pv_ring_" + Math.min(6, Math.floor(p * 7)), f.x, f.y);
    });
  }
  function drawHUD() {
    // HP bar
    ctx.fillStyle = "rgba(8,10,20,0.78)"; ctx.fillRect(4, 4, 78, 14);
    ctx.strokeStyle = "#334155"; ctx.strokeRect(4.5, 4.5, 77, 13);
    ctx.font = "bold 7px monospace"; ctx.textAlign = "left"; ctx.fillStyle = "#e2e8f0"; ctx.fillText("HP", 8, 14);
    for (let i = 0; i < MAX_HP; i++) { ctx.fillStyle = i < state.hp ? (state.hp <= 2 ? "#f43f5e" : "#22d3ee") : "#1e293b"; ctx.fillRect(22 + i * 11, 8, 9, 6); }
    // cores
    ctx.fillStyle = "rgba(8,10,20,0.78)"; ctx.fillRect(W - 76, 4, 72, 14);
    ctx.strokeRect(W - 75.5, 4.5, 71, 13);
    drawImg("energy_cell_f" + (Math.floor(state.time * 4) % 2 + 1), W - 78, 3);
    ctx.fillStyle = state.cores >= TOTAL_CORES ? "#34d399" : "#fbbf24"; ctx.fillText("CORES " + state.cores + "/" + TOTAL_CORES, W - 60, 14);
    // airlock marker
    if (!state.won) {
      const label = state.airlockOpen ? "AIRLOCK OPEN" : "AIRLOCK LOCKED";
      ctx.font = "bold 6px monospace"; ctx.textAlign = "right";
      ctx.fillStyle = state.airlockOpen ? "#34d399" : "#fb7185"; ctx.fillText(label, W - 3, AIR.y * TS - 3);
      if (state.airlockOpen && Math.floor(state.time * 3) % 2 === 0) { ctx.fillStyle = "#34d399"; ctx.fillText("<", AIR.x * TS - 3, (AIR.y + 1) * TS + 2); }
    }
    if (toast.t > 0 && toast.text) {
      ctx.font = "bold 7px monospace"; ctx.textAlign = "center";
      const tw = ctx.measureText(toast.text).width;
      ctx.fillStyle = "rgba(8,10,20,0.8)"; ctx.fillRect(W / 2 - tw / 2 - 5, H - 17, tw + 10, 12);
      ctx.fillStyle = "#e0f2fe"; ctx.fillText(toast.text, W / 2, H - 8);
    }
    if (state.won || state.over) {
      ctx.fillStyle = "rgba(5,6,14,0.72)"; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.font = "bold 18px monospace"; ctx.fillStyle = state.won ? "#22d3ee" : "#f43f5e";
      ctx.fillText(state.won ? "SECTOR CLEARED!" : "RUNNER DOWN", W / 2, H / 2 - 12);
      ctx.font = "bold 8px monospace"; ctx.fillStyle = "#e2e8f0";
      ctx.fillText(state.won ? "Energy Cores " + state.cores + "/" + TOTAL_CORES + "   Drones disabled " + state.kills + "   Time " + Math.round(state.time) + "s" : "The patrol drones got you.", W / 2, H / 2 + 6);
      ctx.fillStyle = "#fbbf24"; ctx.fillText("Press R, Enter or Restart to play again", W / 2, H / 2 + 20);
    }
  }
  function draw() {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#05060e"; ctx.fillRect(0, 0, W, H);
    drawMap(); drawProps(); drawCores(); drawDrones(); drawPlayer(); drawBolts(); drawFx(); drawHUD();
  }

  // ---------- UI ----------
  const hpText = document.getElementById("hp-count"), coreText = document.getElementById("core-count");
  function syncUI() { if (hpText) hpText.textContent = state.hp + "/" + MAX_HP; if (coreText) coreText.textContent = state.cores + "/" + TOTAL_CORES; document.querySelectorAll(".hp-bar i").forEach((el, i) => el.classList.toggle("off", i >= state.hp)); }

  // ---------- input ----------
  const keys = { up: false, down: false, left: false, right: false };
  let fireHeld = false;
  const keyMap = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };
  window.addEventListener("keydown", e => {
    const k = e.key;
    if (keyMap[k]) { keys[keyMap[k]] = true; e.preventDefault(); }
    else if (k === " ") { if (state.won || state.over) reset(); else fire(); e.preventDefault(); }
    else if (k === "Enter") { if (state.won || state.over) reset(); else fire(); e.preventDefault(); }
    else if (k === "r" || k === "R") reset();
    else if (k === "m" || k === "M") setMuted(!muted);
  });
  window.addEventListener("keyup", e => { if (keyMap[e.key]) keys[keyMap[e.key]] = false; });
  window.addEventListener("blur", () => { Object.keys(keys).forEach(k => keys[k] = false); fireHeld = false; });
  document.querySelectorAll(".tbtn").forEach(b => {
    const k = b.dataset.key;
    const on = e => { e.preventDefault(); b.classList.add("pressed"); canvas.focus(); if (k === "fire") { if (state.won || state.over) reset(); else { fireHeld = true; fire(); } } else keys[k] = true; };
    const off = e => { e.preventDefault(); b.classList.remove("pressed"); if (k === "fire") fireHeld = false; else keys[k] = false; };
    b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("pointerleave", off);
    b.addEventListener("contextmenu", e => e.preventDefault());
  });
  canvas.addEventListener("pointerdown", e => {
    canvas.focus();
    if (state.won || state.over) { reset(); return; }
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
    const dx = x - player.x, dy = y - player.y;
    if (Math.hypot(dx, dy) < 2) fire(); else fire({ x: dx, y: dy });
  });
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  document.getElementById("restart-btn").addEventListener("click", () => { reset(); canvas.focus(); });

  // ---------- loop ----------
  let last = performance.now(), loaded = false, frames = 0, fps = 0, fpsT = 0;
  function ready() {
    if (loaded) return;
    loaded = true;
    document.getElementById("loading").classList.add("hidden");
    requestAnimationFrame(loop);
  }
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw();
    frames++; fpsT += dt; if (fpsT >= 1) { fps = frames / fpsT; frames = 0; fpsT = 0; }
    requestAnimationFrame(loop);
  }
  reset();
  setTimeout(() => { if (!loaded && pending === 0) ready(); }, 8000);

  window.__cyberneon = {
    get ready() { return loaded; },
    get failed() { return failed.slice(); },
    state() {
      return { hp: state.hp, cores: state.cores, airlockOpen: state.airlockOpen, won: state.won, over: state.over, shots: state.shots, kills: state.kills,
        bolts: bolts.length, player: { x: Math.round(player.x), y: Math.round(player.y), dir: player.dir },
        drones: drones.map(d => ({ x: Math.round(d.x), y: Math.round(d.y), alive: d.alive, hp: d.hp })),
        coresLeft: cores.filter(c => !c.taken).map(c => [c.tx, c.ty]), musicOn, muted, fps: Math.round(fps), toast: toast.text };
    },
    teleport(tx, ty, dir) { player.x = tx * TS + 8; player.y = ty * TS + 8; if (dir) { player.dir = dir; player.face = { right: { x: 1, y: 0 }, left: { x: -1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } }[dir]; } },
    giveCores(n) { for (let i = 0; i < n; i++) { const c = cores.find(c => !c.taken); if (c) collectCore(c); } },
    fire, reset,
    solidAt(x, y) { return isSolidTile(x, y); },
    map: MAP.slice()
  };
})();
