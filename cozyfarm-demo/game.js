/* CozyFarm 16x16 Interactive Farming Mini-Demo. Vanilla JS, no dependencies. */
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
  const pad3 = n => String(n).padStart(3, "0");
  ["000_grass_plain", "001_grass_plain2", "002_grass_plain3", "003_grass_clover", "004_grass_flowers_white", "005_grass_flowers_pink",
   "006_grass_flowers_yellow", "007_grass_tufts", "014_dirt_path_center", "032_tilled_soil_dry_center", "041_tilled_soil_watered_center",
   "046_water_f0", "047_water_f1", "048_water_f2", "053_shore_center_f0", "088_fence_h", "089_fence_v", "090_fence_post",
   "091_fence_corner_nw", "092_fence_corner_ne", "093_fence_corner_sw", "094_fence_corner_se", "099_fence_gate_closed", "100_fence_gate_open"
  ].forEach(n => img("t_" + n.slice(4), "tiles/" + n + ".png"));
  const CROPS = {
    turnip:    { base: 10, name: "Turnip",    price: 6,  grow: 2.2 },
    carrot:    { base: 5,  name: "Carrot",    price: 9,  grow: 2.8 },
    tomato:    { base: 15, name: "Tomato",    price: 12, grow: 3.2 },
    sunflower: { base: 45, name: "Sunflower", price: 16, grow: 2.6 }
  };
  const cropNames = ["wheat", "carrot", "turnip", "tomato", "strawberry", "pumpkin", "corn", "potato", "blueberry", "sunflower", "radish", "watermelon"];
  cropNames.forEach((c, i) => { for (let s = 1; s <= 5; s++) { const n = pad3(i * 5 + s - 1); img("crop_" + c + "_" + s, "tiles/" + n + "_crop_" + c + "_stage" + s + ".png"); } });
  ["073_item_carrot", "074_item_turnip", "075_item_tomato", "081_item_sunflower"].forEach(n => img("item_" + n.slice(9), "tiles/" + n + ".png"));
  ["000_farmhouse_cottage_lit", "002_barn_red", "003_grain_silo", "004_chicken_coop", "007_well", "008_windmill_f0", "009_windmill_f1",
   "010_windmill_f2", "011_windmill_f3", "012_scarecrow", "017_market_stall", "018_tree_oak", "019_tree_apple", "020_tree_cherry_blossom",
   "021_tree_pine", "022_bush_plain", "023_bush_berry", "031_hay_bale_square", "033_wooden_crate", "034_barrel", "040_bench",
   "038_lantern_lit", "016_mailbox_flag_up"].forEach(n => img("p_" + n.slice(4), "props/" + n + ".png"));
  const DIRS = ["down", "left", "right", "up"];
  DIRS.forEach((d, di) => {
    const b = di * 6;
    for (let f = 0; f < 2; f++) img("f_idle_" + d + "_" + f, "farmer/" + pad3(b + f) + "_farmer_straw_hat_idle_" + d + "_f" + f + ".png");
    for (let f = 0; f < 4; f++) img("f_walk_" + d + "_" + f, "farmer/" + pad3(b + 2 + f) + "_farmer_straw_hat_walk_" + d + "_f" + f + ".png");
  });
  ["hoe", "watering_can", "axe", "scythe"].forEach((tool, ti) => {
    if (tool === "axe") return;
    DIRS.forEach((d, di) => { for (let f = 0; f < 3; f++) { const n = 24 + ti * 12 + di * 3 + f; img("f_" + tool + "_" + d + "_" + f, "farmer/" + pad3(n) + "_farmer_straw_hat_" + tool + "_" + d + "_f" + f + ".png"); } });
  });
  ["000_icon_hoe", "001_icon_watering_can", "006_icon_basket", "021_icon_gold_coin", "004_icon_scythe"].forEach(n => img("i_" + n.slice(9), "icons/" + n + ".png"));
  ["000_chicken_white_f0", "001_chicken_white_f1", "002_chicken_white_f2", "008_cow_f0", "009_cow_f1"].forEach(n => img("a_" + n.slice(4), "animals/" + n + ".png"));

  // ---------- audio ----------
  const sfxFiles = { till: "till", plant: "plant", water: "water", harvest: "harvest", coin: "coin", unlock: "unlock", error: "error" };
  const sfx = {};
  Object.keys(sfxFiles).forEach(k => { const a = new Audio(); a.preload = "auto"; a.src = A + "sfx/" + sfxFiles[k] + ".ogg"; sfx[k] = a; });
  const music = new Audio();
  music.preload = "none"; music.loop = true; music.volume = 0.4;
  let musicOn = false, muted = false;
  function play(k, vol) {
    if (muted || !sfx[k]) return;
    try { const a = sfx[k].cloneNode(); a.volume = vol == null ? 0.7 : vol; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }
  const musicBtn = document.getElementById("music-btn");
  const muteBtn = document.getElementById("mute-btn");
  function setMusic(on) {
    musicOn = on;
    if (on && !music.src) music.src = A + "music/spring_meadows_loop.ogg";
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

  // ---------- world ----------
  // tiles: g grass, p path, w water, s shore
  const ground = [];
  const solid = [];
  for (let y = 0; y < ROWS; y++) { ground.push([]); solid.push([]); for (let x = 0; x < COLS; x++) { ground[y].push("g"); solid[y].push(false); } }
  function setG(x, y, v) { if (x >= 0 && y >= 0 && x < COLS && y < ROWS) ground[y][x] = v; }
  function block(x, y) { if (x >= 0 && y >= 0 && x < COLS && y < ROWS) solid[y][x] = true; }
  // paths
  for (let x = 0; x < COLS; x++) { setG(x, 8, "p"); setG(x, 9, "p"); }
  for (let y = 4; y < ROWS; y++) { setG(15, y, "p"); setG(16, y, "p"); }
  for (let x = 4; x <= 6; x++) for (let y = 4; y <= 7; y++) setG(x, y, "p");
  for (let x = 23; x <= 25; x++) for (let y = 4; y <= 7; y++) setG(x, y, "p");
  // pond
  // (village pond removed: it overlapped the main field)

  const props = []; // {img, x, y (tile of bottom-left), solid:[x0,y0,x1,y1] tiles, anim}
  function prop(name, tx, ty, sw, sh, opt) {
    const im = images["p_" + name];
    const wTiles = sw || Math.round(im.width / TS), hTiles = sh || Math.round(im.height / TS);
    const o = Object.assign({ name, tx, ty, w: wTiles, h: hTiles }, opt || {});
    props.push(o);
    if (!o.noSolid) {
      const top = ty - (o.solidRows == null ? Math.max(1, hTiles - 1) : o.solidRows) + 1;
      for (let y = top; y <= ty; y++) for (let x = tx; x < tx + wTiles; x++) block(x, y);
    }
    return o;
  }
  prop("farmhouse_cottage_lit", 3, 3);
  prop("mailbox_flag_up", 8, 3, 1, 1, { solidRows: 1 });
  prop("well", 11, 3);
  prop("windmill_f0", 18, 4, 3, 5, { anim: "windmill" });
  prop("barn_red", 22, 3);
  prop("grain_silo", 27, 3);
  prop("chicken_coop", 1, 6, 3, 2);
  prop("market_stall", 18, 7, 3, 3, { solidRows: 2, shop: true });
  [[0, 1, "tree_oak"], [1, 0, "tree_pine"], [28, 0, "tree_apple"], [29, 1, "tree_cherry_blossom"], [0, 10, "tree_pine"], [29, 10, "tree_oak"],
   [0, 16, "tree_apple"], [29, 16, "tree_pine"], [9, 16, "tree_cherry_blossom"], [20, 16, "tree_oak"], [0, 5, "bush_plain"], [29, 5, "bush_berry"]
  ].forEach(([x, y, n]) => prop(n, x, y, 2, n.indexOf("bush") === 0 ? 1 : 3, { solidRows: 1 }));
  prop("bush_plain", 13, 1, 1, 1);
  prop("hay_bale_square", 27, 6, 1, 1);
  prop("wooden_crate", 21, 7, 1, 1);
  prop("barrel", 17, 7, 1, 1);
  prop("bench", 13, 10, 1, 1);
  prop("lantern_lit", 14, 10, 1, 1, { solidRows: 1 });
  prop("lantern_lit", 17, 10, 1, 1, { solidRows: 1 });

  // fences around the fields
  const fences = []; // {x,y,img}
  function fenceRect(x0, y0, x1, y1, gate) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      if (!edge) continue;
      let n;
      if (x === x0 && y === y0) n = "fence_corner_nw";
      else if (x === x1 && y === y0) n = "fence_corner_ne";
      else if (x === x0 && y === y1) n = "fence_corner_sw";
      else if (x === x1 && y === y1) n = "fence_corner_se";
      else if (y === y0 || y === y1) n = "fence_h";
      else n = "fence_v";
      if (gate && x === gate[0] && y === gate[1]) n = "fence_gate_open";
      fences.push({ x, y, img: n, gate: !!(gate && x === gate[0] && y === gate[1]) });
      if (!(gate && x === gate[0] && y === gate[1])) block(x, y);
    }
  }
  fenceRect(2, 10, 12, 16, [7, 10]);
  fenceRect(19, 10, 28, 16, [23, 10]);
  prop("scarecrow", 7, 13, 1, 2, { solidRows: 1 });

  // plots
  const plots = {}; // key "x,y" -> {x,y, field, tilled, crop, stage, watered, t}
  function addPlots(x0, y0, x1, y1, field) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (solid[y][x]) continue; plots[x + "," + y] = { x, y, field, tilled: false, crop: null, stage: 0, watered: false, t: 0 }; }
  }
  addPlots(3, 11, 11, 15, "main");
  addPlots(20, 11, 27, 15, "flower");

  const FLOWER_COST = 40, UPGRADE_COST = 90;
  const state = { gold: 20, harvested: 0, seed: "turnip", flowerUnlocked: false, upgrade: false, started: false };
  const player = { x: 15.5 * TS, y: 9.5 * TS, dir: "down", moving: false, anim: 0, act: null, actT: 0 };
  const floats = [];
  let toast = { text: "", t: 0 };
  let target = null; // click-to-act target
  const animals = [
    { kind: "chicken", x: 1.5 * TS, y: 7.6 * TS, vx: 8, t: 0, min: 0.5 * TS, max: 4.5 * TS },
    { kind: "chicken", x: 3.2 * TS, y: 7.2 * TS, vx: -6, t: 0.5, min: 0.5 * TS, max: 4.5 * TS },
    { kind: "cow", x: 25.5 * TS, y: 6.6 * TS, vx: 4, t: 0, min: 24 * TS, max: 26.5 * TS }
  ];

  function say(text, secs) { toast = { text, t: secs || 2.2 }; }
  function float(text, x, y, color) { floats.push({ text, x, y, t: 0, color: color || "#fde68a" }); }

  function reset() {
    state.gold = 20; state.harvested = 0; state.seed = "turnip"; state.flowerUnlocked = false; state.upgrade = false;
    Object.values(plots).forEach(p => { p.tilled = false; p.crop = null; p.stage = 0; p.watered = false; p.t = 0; });
    player.x = 15.5 * TS; player.y = 9.5 * TS; player.dir = "down"; player.act = null; target = null;
    floats.length = 0;
    syncUI();
    say("Farm reset! Start with 20 gold.", 2);
  }

  // ---------- helpers ----------
  const ptx = () => Math.floor(player.x / TS);
  const pty = () => Math.floor((player.y - 1) / TS);
  function facingTile() {
    let x = ptx(), y = pty();
    if (player.dir === "down") y++; else if (player.dir === "up") y--; else if (player.dir === "left") x--; else x++;
    return { x, y };
  }
  function isSolidPx(px, py) {
    const x = Math.floor(px / TS), y = Math.floor(py / TS);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
    if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) return true;
    return solid[y][x];
  }
  function canStand(cx, cy) {
    // feet box 10x6
    const l = cx - 5, r = cx + 4, t = cy - 5, b = cy;
    return !(isSolidPx(l, t) || isSolidPx(r, t) || isSolidPx(l, b) || isSolidPx(r, b));
  }
  function plotAt(x, y) { return plots[x + "," + y] || null; }
  function shopAt(x, y) { const s = props.find(p => p.shop); return s && x >= s.tx && x < s.tx + s.w && y >= s.ty - 1 && y <= s.ty + 1; }

  // ---------- actions ----------
  function waterPlot(p) { p.watered = true; }
  function interact(tx, ty) {
    // explicit tile if provided, otherwise facing tile, then tile under player
    let cands = [];
    if (tx != null) cands = [{ x: tx, y: ty }];
    else { const f = facingTile(); cands = [f, { x: ptx(), y: pty() }]; }
    for (const c of cands) {
      if (shopAt(c.x, c.y)) { buyAtShop(); return; }
      const p = plotAt(c.x, c.y);
      if (p) { actOnPlot(p); return; }
    }
    // locked gate hint on flower fence
    say("Walk next to a plot and press Action", 1.6);
  }
  function actOnPlot(p) {
    if (p.field === "flower" && !state.flowerUnlocked) {
      if (state.gold >= FLOWER_COST) {
        state.gold -= FLOWER_COST; state.flowerUnlocked = true; play("unlock");
        say("Flower patch unlocked! Sunflowers sell for 16 gold.", 2.6); float("-" + FLOWER_COST + "g", p.x * TS + 8, p.y * TS, "#fca5a5");
      } else { play("error"); say("Flower patch locked: needs " + FLOWER_COST + " gold (you have " + state.gold + ")", 2.4); }
      syncUI(); return;
    }
    const cx = p.x * TS + 8, cy = p.y * TS;
    if (!p.tilled) {
      p.tilled = true; play("till"); doAnim("hoe");
    } else if (!p.crop) {
      p.crop = state.seed; p.stage = 1; p.watered = false; p.t = 0; play("plant"); doAnim("hoe");
      float(CROPS[p.crop].name + " planted", cx, cy - 4, "#bbf7d0");
    } else if (p.stage >= 5) {
      const gain = CROPS[p.crop].price;
      float("+" + gain + "g", cx, cy - 6, "#fde047");
      p.crop = null; p.stage = 0; p.watered = false; p.tilled = true; p.t = 0;
      state.gold += gain; state.harvested++; play("harvest"); setTimeout(() => play("coin", 0.6), 180); doAnim("scythe");
    } else if (!p.watered) {
      waterPlot(p); play("water"); doAnim("watering_can");
      if (state.upgrade) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = plotAt(p.x + dx, p.y + dy); if (q && q.tilled && !(q.field === "flower" && !state.flowerUnlocked)) q.watered = true; }
      }
    } else {
      say("Growing... come back when it is ripe", 1.4);
    }
    syncUI();
  }
  function buyAtShop() {
    if (!state.flowerUnlocked) {
      if (state.gold >= FLOWER_COST) { state.gold -= FLOWER_COST; state.flowerUnlocked = true; play("unlock"); say("Flower patch unlocked! Go through the right gate.", 2.6); }
      else { play("error"); say("Flower patch: " + FLOWER_COST + " gold. You have " + state.gold + ". Sell some crops!", 2.6); }
    } else if (!state.upgrade) {
      if (state.gold >= UPGRADE_COST) { state.gold -= UPGRADE_COST; state.upgrade = true; play("unlock"); say("Golden watering can! Watering now reaches 3x3 plots.", 2.8); }
      else { play("error"); say("Golden watering can upgrade: " + UPGRADE_COST + " gold. You have " + state.gold + ".", 2.6); }
    } else { play("coin", 0.5); say("You own everything at the market. Happy farming!", 2.2); }
    syncUI();
  }
  function doAnim(kind) { player.act = kind; player.actT = 0.36; }

  // ---------- input ----------
  const keys = { up: false, down: false, left: false, right: false };
  const keyMap = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right" };
  window.addEventListener("keydown", e => {
    const k = e.key;
    if (keyMap[k]) { keys[keyMap[k]] = true; target = null; e.preventDefault(); }
    else if (k === " " || k === "e" || k === "E" || k === "Enter") { interact(); e.preventDefault(); }
    else if (k >= "1" && k <= "4") { setSeed(["turnip", "carrot", "tomato", "sunflower"][+k - 1]); }
    else if (k === "r" || k === "R") reset();
    else if (k === "m" || k === "M") setMuted(!muted);
  });
  window.addEventListener("keyup", e => { if (keyMap[e.key]) keys[keyMap[e.key]] = false; });
  document.querySelectorAll(".tbtn").forEach(b => {
    const k = b.dataset.key;
    const on = e => { e.preventDefault(); b.classList.add("pressed"); if (k === "action") interact(); else { keys[k] = true; target = null; } };
    const off = e => { e.preventDefault(); b.classList.remove("pressed"); if (k !== "action") keys[k] = false; };
    b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("pointerleave", off);
    b.addEventListener("contextmenu", e => e.preventDefault());
  });
  canvas.addEventListener("pointerdown", e => {
    canvas.focus();
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * W / TS), y = Math.floor((e.clientY - r.top) / r.height * H / TS);
    const dx = Math.abs(x - ptx()), dy = Math.abs(y - pty());
    if (shopAt(x, y)) {
      if (dx + dy <= 4) { faceTo(x, y); buyAtShop(); } else target = { x, y, shop: true };
      return;
    }
    const p = plotAt(x, y);
    if (!p) { // click on ground: walk there if reachable
      if (!solid[y] || !solid[y][x]) target = { x, y, walkOnly: true };
      return;
    }
    if (Math.max(dx, dy) <= 1) { faceTo(x, y); actOnPlot(p); }
    else target = { x, y };
  });
  function faceTo(x, y) {
    const dx = x - ptx(), dy = y - pty();
    if (dx === 0 && dy === 0) return;
    if (Math.abs(dx) > Math.abs(dy)) player.dir = dx > 0 ? "right" : "left"; else player.dir = dy > 0 ? "down" : "up";
  }
  const seedBtns = Array.from(document.querySelectorAll(".seed-btn"));
  function setSeed(s) { state.seed = s; seedBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.seed === s))); canvas.focus(); }
  seedBtns.forEach(b => b.addEventListener("click", () => setSeed(b.dataset.seed)));
  document.getElementById("restart-btn").addEventListener("click", () => { reset(); canvas.focus(); });

  function syncUI() {
    document.getElementById("coin-count").textContent = String(state.gold);
    document.getElementById("harvest-count").textContent = String(state.harvested);
  }

  // ---------- update ----------
  const SPEED = 62;
  function update(dt) {
    // growth
    Object.values(plots).forEach(p => {
      if (p.crop && p.watered && p.stage < 5) {
        p.t += dt;
        const need = CROPS[p.crop].grow;
        if (p.t >= need) { p.t -= need; p.stage++; if (p.stage === 5) float("Ready!", p.x * TS + 8, p.y * TS - 4, "#fef08a"); }
      }
    });
    // click target autopilot
    let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (target) {
      const gx = target.x * TS + 8, gy = target.y * TS + 14;
      const near = target.walkOnly ? (Math.abs(player.x - gx) < 3 && Math.abs(player.y - gy) < 3) : (Math.max(Math.abs(target.x - ptx()), Math.abs(target.y - pty())) <= 1);
      if (near) {
        if (!target.walkOnly) { faceTo(target.x, target.y); if (target.shop) buyAtShop(); else { const p = plotAt(target.x, target.y); if (p) actOnPlot(p); } }
        target = null;
      } else {
        const ddx = gx - player.x, ddy = gy - player.y;
        if (Math.abs(ddx) > 2) mx = Math.sign(ddx);
        if (Math.abs(ddy) > 2) my = Math.sign(ddy);
        target.stuck = (target.stuck || 0) + dt;
        if (target.stuck > 4) target = null;
      }
    }
    if (player.act) { player.actT -= dt; if (player.actT <= 0) player.act = null; mx = 0; my = 0; }
    player.moving = !!(mx || my);
    if (player.moving) {
      const len = Math.hypot(mx, my) || 1;
      const vx = mx / len * SPEED * dt, vy = my / len * SPEED * dt;
      const ox = player.x, oy = player.y;
      if (vx && canStand(player.x + vx, player.y)) player.x += vx;
      if (vy && canStand(player.x, player.y + vy)) player.y += vy;
      if (target && player.x === ox && player.y === oy) { target.stuck = (target.stuck || 0) + dt * 4; }
      if (Math.abs(mx) > Math.abs(my)) player.dir = mx > 0 ? "right" : "left"; else if (my) player.dir = my > 0 ? "down" : "up";
      else if (mx) player.dir = mx > 0 ? "right" : "left";
      player.anim += dt;
    } else player.anim += dt * 0.5;
    animals.forEach(a => {
      a.t += dt; a.x += a.vx * dt;
      if (a.x < a.min) { a.x = a.min; a.vx = Math.abs(a.vx); }
      if (a.x > a.max) { a.x = a.max; a.vx = -Math.abs(a.vx); }
    });
    floats.forEach(f => { f.t += dt; f.y -= dt * 12; });
    for (let i = floats.length - 1; i >= 0; i--) if (floats[i].t > 1.3) floats.splice(i, 1);
    if (toast.t > 0) toast.t -= dt;
    time += dt;
  }

  // ---------- draw ----------
  let time = 0;
  function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }
  const grassPick = ["grass_plain", "grass_plain", "grass_plain", "grass_plain2", "grass_plain3", "grass_clover", "grass_tufts", "grass_flowers_white", "grass_flowers_pink", "grass_flowers_yellow"];
  function drawGround() {
    const wf = Math.floor(time * 2.5) % 3;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const g = ground[y][x];
      let im;
      if (g === "p") im = images.t_dirt_path_center;
      else if (g === "w") im = images["t_water_f" + wf];
      else im = images["t_" + grassPick[Math.floor(hash(x, y) * grassPick.length)]];
      ctx.drawImage(im, x * TS, y * TS);
      const p = plotAt(x, y);
      if (p && p.tilled) ctx.drawImage(p.watered ? images.t_tilled_soil_watered_center : images.t_tilled_soil_dry_center, x * TS, y * TS);
    }
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    drawGround();
    // crops (drawn under tall props but fine since no overlap)
    Object.values(plots).forEach(p => {
      if (p.crop) {
        const im = images["crop_" + p.crop + "_" + p.stage];
        const bob = p.stage === 5 ? Math.round(Math.sin(time * 4 + p.x) * 0.6) : 0;
        ctx.drawImage(im, p.x * TS + Math.floor((TS - im.width) / 2), p.y * TS + TS - im.height + bob);
      }
    });
    // fences
    fences.forEach(f => {
      let n = f.img;
      if (f.gate && f.x > 15) n = state.flowerUnlocked ? "fence_gate_open" : "fence_gate_closed";
      ctx.drawImage(images["t_" + n], f.x * TS, f.y * TS);
    });
    // locked overlay sign
    // highlight target tile
    const f = facingTile();
    const hp = plotAt(f.x, f.y) || plotAt(ptx(), pty());
    if (hp) {
      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1;
      ctx.strokeRect(hp.x * TS + 0.5, hp.y * TS + 0.5, TS - 1, TS - 1);
    }
    if (target && !target.walkOnly) { ctx.strokeStyle = "#fde047"; ctx.strokeRect(target.x * TS + 0.5, target.y * TS + 0.5, TS - 1, TS - 1); }

    // depth-sorted drawables
    const list = [];
    props.forEach(o => list.push({ y: (o.ty + 1) * TS, draw: () => {
      let im = images["p_" + o.name];
      if (o.anim === "windmill") im = images["p_windmill_f" + (Math.floor(time * 5) % 4)];
      ctx.drawImage(im, o.tx * TS, (o.ty + 1) * TS - im.height);
    } }));
    animals.forEach(a => list.push({ y: a.y + 8, draw: () => {
      let im;
      if (a.kind === "chicken") im = images["a_chicken_white_f" + (Math.floor(a.t * 5) % 3)];
      else im = images["a_cow_f" + (Math.floor(a.t * 1.5) % 2)];
      ctx.save();
      if (a.vx < 0) { ctx.translate(Math.round(a.x) + im.width, 0); ctx.scale(-1, 1); ctx.drawImage(im, 0, Math.round(a.y) + 8 - im.height); }
      else ctx.drawImage(im, Math.round(a.x), Math.round(a.y) + 8 - im.height);
      ctx.restore();
    } }));
    list.push({ y: player.y + 0.5, draw: drawPlayer });
    list.sort((a, b) => a.y - b.y);
    list.forEach(o => o.draw());

    // flower patch lock label
    if (!state.flowerUnlocked) {
      ctx.font = "bold 7px monospace"; ctx.textAlign = "center";
      ctx.fillStyle = "rgba(30,20,10,0.75)"; ctx.fillRect(20 * TS, 10 * TS - 9, 8 * TS, 9);
      ctx.fillStyle = "#fde68a"; ctx.fillText("Flower patch: " + FLOWER_COST + "g", 24 * TS, 10 * TS - 2);
    }
    // floats
    ctx.font = "bold 7px monospace"; ctx.textAlign = "center";
    floats.forEach(fl => { ctx.globalAlpha = Math.max(0, 1 - fl.t / 1.3); ctx.fillStyle = "#1c1917"; ctx.fillText(fl.text, fl.x + 0.5, fl.y + 0.5); ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y); });
    ctx.globalAlpha = 1;
    // HUD action hint
    drawHint();
    if (toast.t > 0) {
      ctx.font = "bold 8px monospace"; ctx.textAlign = "center";
      const tw = ctx.measureText(toast.text).width + 12;
      ctx.fillStyle = "rgba(28,20,12,0.82)"; ctx.fillRect((W - tw) / 2, H - 16, tw, 12);
      ctx.fillStyle = "#fef3c7"; ctx.fillText(toast.text, W / 2, H - 7);
    }
  }
  function drawPlayer() {
    const d = player.dir;
    let im;
    if (player.act) {
      const fr = Math.min(2, Math.floor((0.36 - player.actT) / 0.12));
      im = images["f_" + player.act + "_" + d + "_" + fr];
    } else if (player.moving) im = images["f_walk_" + d + "_" + (Math.floor(player.anim * 8) % 4)];
    else im = images["f_idle_" + d + "_" + (Math.floor(player.anim * 2) % 2)];
    // shadow
    ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.fillRect(Math.round(player.x) - 5, Math.round(player.y) - 2, 10, 3);
    ctx.drawImage(im, Math.round(player.x - im.width / 2), Math.round(player.y - im.height + 1));
  }
  function drawHint() {
    const f = facingTile();
    let txt = "";
    const p = plotAt(f.x, f.y) || plotAt(ptx(), pty());
    if (shopAt(f.x, f.y)) txt = !state.flowerUnlocked ? "Market: unlock flower patch (" + FLOWER_COST + "g)" : !state.upgrade ? "Market: golden watering can (" + UPGRADE_COST + "g)" : "Market stall";
    else if (p) {
      if (p.field === "flower" && !state.flowerUnlocked) txt = "Locked flower patch (" + FLOWER_COST + "g)";
      else if (!p.tilled) txt = "Action: till";
      else if (!p.crop) txt = "Action: plant " + CROPS[state.seed].name.toLowerCase();
      else if (p.stage >= 5) txt = "Action: harvest (+" + CROPS[p.crop].price + "g)";
      else if (!p.watered) txt = "Action: water";
      else txt = CROPS[p.crop].name + " growing (" + p.stage + "/5)";
    }
    // seed icon top-left
    ctx.fillStyle = "rgba(28,20,12,0.7)"; ctx.fillRect(3, 3, 20, 20);
    const ic = images["item_" + state.seed]; if (ic) ctx.drawImage(ic, 5, 5);
    if (txt) {
      ctx.font = "bold 7px monospace"; ctx.textAlign = "left";
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = "rgba(28,20,12,0.72)"; ctx.fillRect(26, 3, tw + 8, 12);
      ctx.fillStyle = "#fef3c7"; ctx.fillText(txt, 30, 12);
    }
  }

  // ---------- loop ----------
  let last = performance.now(), loaded = false, frames = 0, fps = 0, fpsT = 0;
  function ready() {
    if (loaded) return;
    loaded = true;
    document.getElementById("loading").classList.add("hidden");
    say("Welcome! Till a plot, plant, water, then harvest.", 3.5);
    requestAnimationFrame(loop);
  }
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw();
    frames++; fpsT += dt; if (fpsT >= 1) { fps = frames / fpsT; frames = 0; fpsT = 0; }
    requestAnimationFrame(loop);
  }
  syncUI();
  setTimeout(() => { if (!loaded && pending === 0) ready(); }, 8000);

  window.__cozyfarm = {
    get ready() { return loaded; },
    get failed() { return failed.slice(); },
    state() {
      const ps = Object.values(plots);
      return { gold: state.gold, harvested: state.harvested, seed: state.seed, flowerUnlocked: state.flowerUnlocked, upgrade: state.upgrade,
        player: { x: player.x, y: player.y, tx: ptx(), ty: pty(), dir: player.dir },
        tilled: ps.filter(p => p.tilled).length, planted: ps.filter(p => p.crop).length, watered: ps.filter(p => p.watered).length,
        ripe: ps.filter(p => p.stage >= 5).length, musicOn, muted, fps: Math.round(fps), toast: toast.text };
    },
    plot(x, y) { const p = plotAt(x, y); return p ? Object.assign({}, p) : null; },
    plots() { return Object.values(plots).map(p => Object.assign({}, p)); },
    teleport(tx, ty, dir) { player.x = tx * TS + 8; player.y = ty * TS + 14; if (dir) player.dir = dir; target = null; },
    interact, reset,
    solidAt(x, y) { return solid[y][x]; }
  };
})();
