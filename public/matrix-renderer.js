'use strict';
/*
 * Nexo Forma 64x32 LED matrix renderer.
 *
 * Everything here draws onto a real 64x32 pixel canvas, one canvas pixel per LED.
 * Animations are time based (state.t, in seconds) so they stay smooth at any frame rate.
 *
 * Programs:
 *   weather  - clock, regional scenery (follows where the display lives) + live weather on top
 *   park     - one program for the whole trip: countdown before, ride waits on park day
 *   sports   - team scoreboard
 */
window.NexoMatrix = (() => {
  const W = 64, H = 32;

  // ---------------------------------------------------------------- fonts
  // 3x5 font, rows top to bottom.
  const glyphs = {
    '0':'111101101101111','1':'010110010010111','2':'111001111100111','3':'111001111001111','4':'101101111001001',
    '5':'111100111001111','6':'111100111101111','7':'111001010010010','8':'111101111101111','9':'111101111001111',
    A:'010101111101101',B:'110101110101110',C:'011100100100011',D:'110101101101110',E:'111100110100111',F:'111100110100100',
    G:'011100101101011',H:'101101111101101',I:'111010010010111',J:'001001001101010',K:'101101110101101',L:'100100100100111',
    M:'101111111101101',N:'110101101101101',O:'010101101101010',P:'110101110100100',Q:'010101101110011',R:'110101110101101',
    S:'011100010001110',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',
    Y:'101101010010010',Z:'111001010100111',
    ':':'000010000010000','-':'000000111000000',' ':'000000000000000','+':'000010111010000','%':'101001010100101',
    '.':'000000000000010','/':'001001010100100','!':'010010010000010','?':'110001010000010',"'":'010010000000000',
    '^':'010111010010010','v':'010010010111010','*':'000010000000000','&':'010101010101011','>':'100010001010100'
  };
  // Bold 5x9 digits (drawn 6 wide) for the big numbers.
  const big = {
    '0':['.###.','#...#','#...#','#...#','#...#','#...#','#...#','#...#','.###.'],
    '1':['..#..','.##..','#.#..','..#..','..#..','..#..','..#..','..#..','#####'],
    '2':['.###.','#...#','....#','....#','...#.','..#..','.#...','#....','#####'],
    '3':['.###.','#...#','....#','....#','..##.','....#','....#','#...#','.###.'],
    '4':['...#.','..##.','.#.#.','#..#.','#..#.','#####','...#.','...#.','...#.'],
    '5':['#####','#....','#....','####.','....#','....#','....#','#...#','.###.'],
    '6':['.###.','#....','#....','####.','#...#','#...#','#...#','#...#','.###.'],
    '7':['#####','....#','....#','...#.','...#.','..#..','..#..','..#..','..#..'],
    '8':['.###.','#...#','#...#','#...#','.###.','#...#','#...#','#...#','.###.'],
    '9':['.###.','#...#','#...#','#...#','.####','....#','....#','....#','.###.'],
    '-':['.....','.....','.....','.....','####.','.....','.....','.....','.....'],
    ':':['..','..','##','##','..','..','##','##','..']
  };

  // ---------------------------------------------------------------- color + math helpers
  const hexCache = new Map();
  function rgb(h) {
    let v = hexCache.get(h);
    if (!v) { const n = parseInt(h.slice(1, 7), 16); v = [n >> 16 & 255, n >> 8 & 255, n & 255]; hexCache.set(h, v); }
    return v;
  }
  function mix(a, b, k) {
    const A = rgb(a), B = rgb(b); k = k < 0 ? 0 : k > 1 ? 1 : k;
    return '#' + [0, 1, 2].map(i => Math.round(A[i] + (B[i] - A[i]) * k).toString(16).padStart(2, '0')).join('');
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const ease = k => { k = clamp(k, 0, 1); return 1 - Math.pow(1 - k, 3); };
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const wrap = (v, m) => ((v % m) + m) % m;

  // ---------------------------------------------------------------- painter
  function painter(c) {
    const P = {};
    P.rect = (x, y, w, h, col, a = 1) => {
      if (a <= 0.01 || w <= 0 || h <= 0) return;
      c.globalAlpha = a > 1 ? 1 : a; c.fillStyle = col;
      c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
      c.globalAlpha = 1;
    };
    P.px = (x, y, col, a = 1) => P.rect(x, y, 1, 1, col, a);
    P.line = (x0, y0, x1, y1, col, a = 1) => {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      for (let i = 0; i < 200; i++) {
        P.px(x0, y0, col, a); if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
      }
    };
    P.disc = (cx, cy, r, col, a = 1) => {
      cx = Math.round(cx); cy = Math.round(cy);
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) P.px(cx + x, cy + y, col, a);
    };
    P.textW = s => String(s).length * 4 - 1;
    P.text = (str, x, y, col, a = 1, scale = 1) => {
      for (const ch of String(str)) {
        const g = glyphs[ch] || glyphs[ch.toUpperCase()] || glyphs[' '];
        for (let r = 0; r < 5; r++) for (let q = 0; q < 3; q++) if (g[r * 3 + q] === '1') P.rect(x + q * scale, y + r * scale, scale, scale, col, a);
        x += 4 * scale;
      }
    };
    P.center = (str, y, col, a = 1, x0 = 0, w = W) => P.text(str, x0 + Math.floor((w - P.textW(str)) / 2), y, col, a);
    P.bigW = s => { let w = 0; for (const ch of String(s)) w += ch === ':' ? 3 : 7; return w - 1; };
    P.big = (str, x, y, top, bottom, a = 1) => {
      for (const ch of String(str)) {
        const g = big[ch], thin = ch === ':';
        if (g) for (let r = 0; r < 9; r++) {
          const col = mix(top, bottom, r / 8);
          for (let q = 0; q < g[r].length; q++) if (g[r][q] === '#') P.rect(x + q, y + r, thin ? 1 : 2, 1, col, a);
        }
        x += thin ? 3 : 7;
      }
    };
    P.clip = (x, y, w, h, fn) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); fn(); c.restore(); };
    return P;
  }

  // ---------------------------------------------------------------- places + samples
  // On the real display the owner's location chooses the scenery pack.
  const PLACES = {
    miami:     { label: 'Miami, Florida', coast: 'Atlantic coast',       tag: 'MIAMI FL',     scene: 'tropical' },
    honolulu:  { label: 'Honolulu, Hawaii', coast: 'Pacific coast',     tag: 'HONOLULU HI',  scene: 'tropical' },
    anchorage: { label: 'Anchorage, Alaska',    tag: 'ANCHORAGE AK', scene: 'north' },
    denver:    { label: 'Denver, Colorado',     tag: 'DENVER CO',    scene: 'north' },
    phoenix:   { label: 'Phoenix, Arizona',     tag: 'PHOENIX AZ',   scene: 'desert' },
    vegas:     { label: 'Las Vegas, Nevada',    tag: 'LAS VEGAS NV', scene: 'desert' },
    nyc:       { label: 'New York, New York',   tag: 'NEW YORK NY',  scene: 'city' },
    chicago:   { label: 'Chicago, Illinois',    tag: 'CHICAGO IL',   scene: 'city' },
    wichita:   { label: 'Wichita, Kansas',      tag: 'WICHITA KS',   scene: 'country' }
  };
  const SCENES = { tropical: 'Palm-lined coast', north: 'Snowy mountains', desert: 'Desert', city: 'City skyline', country: 'Countryside' };
  const CONDITIONS = { sunrise: 'Sunrise', sun: 'Sunny', cloudy: 'Cloudy', rain: 'Rain showers', storm: 'Thunderstorm', snow: 'Snow', fog: 'Fog', sunset: 'Sunset', night: 'Clear night' };
  const LABEL = { sunrise: 'SUNRISE', sun: 'SUNNY', cloudy: 'CLOUDY', rain: 'SHOWERS', storm: 'T-STORM', snow: 'SNOW', fog: 'FOG', sunset: 'SUNSET', night: 'CLEAR' };
  const BASE = { tropical: 84, north: 26, desert: 94, city: 58, country: 66 };
  const DELTA = { sunrise: -7, sun: 0, cloudy: -3, rain: -7, storm: -5, fog: -6, sunset: -3, night: -11 };
  const HUMID = { sunrise: 78, sun: 55, cloudy: 66, rain: 88, storm: 92, snow: 84, fog: 97, sunset: 62, night: 70 };
  const WIND = { sunrise: 4, sun: 7, cloudy: 10, rain: 12, storm: 22, snow: 9, fog: 2, sunset: 6, night: 3 };
  const RAIN = { sunrise: [5, 15, 20, 10], sun: [5, 0, 0, 10], cloudy: [20, 30, 25, 15], rain: [85, 70, 50, 30], storm: [95, 90, 65, 40], snow: [80, 85, 60, 35], fog: [10, 10, 5, 0], sunset: [10, 5, 0, 0], night: [0, 5, 10, 5] };
  function sample(place, cond) {
    const scene = (PLACES[place] || PLACES.anchorage).scene;
    const temp = cond === 'snow' ? Math.min(BASE[scene] - 12, 29) : BASE[scene] + (DELTA[cond] || 0);
    const hum = scene === 'desert' ? Math.round(HUMID[cond] * 0.45) : HUMID[cond];
    const feels = temp + (temp > 80 ? Math.round(hum / 25) : temp < 40 ? -Math.round(WIND[cond] / 2) : 1);
    const probs = RAIN[cond];
    return { temp, feels, humidity: hum, wind: WIND[cond], hi: temp + 5, lo: temp - 9, prob: Math.max(...probs), probs, condition: LABEL[cond] };
  }
  const tempColor = t => t < 33 ? '#bfe9ff' : t < 55 ? '#5ab0ff' : t < 72 ? '#4fe0a0' : t < 86 ? '#ffc23d' : '#ff6a3d';

  // ---------------------------------------------------------------- weather lighting
  const LIGHT = {
    sunrise: { sky: ['#2c3674', '#c06d97', '#ffc07c'], dark: .22 },
    sun:     { sky: ['#155fae', '#3a98d6', '#a3def3'], dark: 0 },
    cloudy:  { sky: ['#4b6383', '#6f87a4', '#aebfd0'], dark: .12, clouds: 5, cloud: '#e6edf4' },
    rain:    { sky: ['#222f46', '#3a4961', '#66768d'], dark: .3, clouds: 4, cloud: '#8996aa', rain: 18 },
    storm:   { sky: ['#0d1326', '#1f2840', '#3a4260'], dark: .45, clouds: 5, cloud: '#4b546c', rain: 30 },
    snow:    { sky: ['#53658a', '#8091ae', '#c6d1e2'], dark: .1, clouds: 2, cloud: '#dbe3ee', snow: 34 },
    fog:     { sky: ['#77838f', '#97a2ae', '#c0c8d0'], dark: .08 },
    sunset:  { sky: ['#291e5c', '#ad4a6c', '#ff9858'], dark: .3 },
    night:   { sky: ['#040720', '#0b1234', '#1a2350'], dark: .62 }
  };
  const SCENE_TOP = 7, GROUND = 24;

  function weather(P, s) {
    const t = s.t || 0, cond = LIGHT[s.condition] ? s.condition : 'sun', L = LIGHT[cond];
    const place = PLACES[s.place] ? s.place : 'anchorage', scene = PLACES[place].scene;
    const sceneT = s.sceneT ?? t, page = s.page || 0, pageT = s.pageT ?? t;
    const w = sample(place, cond), [accent, secondary] = s.colors;
    const night = cond === 'night', wet = cond === 'rain' || cond === 'storm';
    const skyAt = y => { const k = clamp((y - SCENE_TOP) / (GROUND - SCENE_TOP), 0, 1); return k < .5 ? mix(L.sky[0], L.sky[1], k * 2) : mix(L.sky[1], L.sky[2], (k - .5) * 2); };
    // Foreground colors are darkened by the light, and pulled toward grey in fog.
    const S = col => { let o = mix(col, '#050816', L.dark); if (cond === 'fog') o = mix(o, '#aab3bd', .35); return o; };
    const flash = L.rain === 30 ? lightning(t) : 0;

    // clock bar
    P.rect(0, 0, W, 7, '#0d1729');
    const now = s.now || new Date();
    const hh = String(now.getHours()).padStart(2, '0'), mm = String(now.getMinutes()).padStart(2, '0'), ss = String(now.getSeconds()).padStart(2, '0');
    P.text(hh, 1, 1, '#e8f4ff'); P.text(mm, 11, 1, '#e8f4ff'); P.text(ss, 21, 1, '#8fa6c2');
    const blink = now.getMilliseconds() < 500 ? 1 : .35;
    P.px(9, 2, '#e8f4ff', blink); P.px(9, 4, '#e8f4ff', blink); P.px(19, 2, '#8fa6c2', blink); P.px(19, 4, '#8fa6c2', blink);
    const tab = ['NOW', 'DETAIL', 'RAIN', 'TODAY'][page];
    P.text(tab, W - P.textW(tab) - 1, 1, secondary);
    if (s.progress != null) P.rect(0, 6, Math.round(W * s.progress), 1, accent, .55);

    if (page === 0) {
      // sky
      for (let y = SCENE_TOP; y <= GROUND; y++) P.rect(0, y, W, 1, skyAt(y));
      if (night) stars(P, t, scene === 'north');
      sunMoon(P, t, cond, sceneT, skyAt);
      P.clip(0, SCENE_TOP, W, GROUND - SCENE_TOP + 1, () => {
        if (L.clouds) clouds(P, t, L, cond === 'snow' ? .4 : .55);
        // scenery
        ({ tropical, north, desert, city, country })[scene](P, t, cond, S, sceneT);
        if (cond === 'snow' && scene !== 'north') { P.rect(0, 23, W, 2, S('#e9eff7'), .9); for (let x = 0; x < W; x += 3) P.px(x + (x % 2), 22, S('#e9eff7'), .6); }
        // weather on top
        if (L.rain) rain(P, t, L.rain);
        if (L.snow) snow(P, t, L.snow);
        if (cond === 'fog') fog(P, t);
        if (flash) { P.rect(0, SCENE_TOP, W, GROUND - SCENE_TOP + 1, '#dfe8ff', flash * .45); bolt(P, t); }
      });

      // temperature card
      P.rect(41, 8, 23, 14, '#07101e', .74);
      P.rect(41, 8, 23, 1, tempColor(w.temp), .5);
      const tc = tempColor(w.temp), digits = String(w.temp);
      const tx = 41 + Math.floor((19 - P.bigW(digits)) / 2);
      P.big(digits, tx, 11, mix(tc, '#ffffff', .35), tc);
      const dx = tx + P.bigW(digits) + 1;
      P.px(dx + 1, 11, tc); P.px(dx, 12, tc); P.px(dx + 2, 12, tc); P.px(dx + 1, 13, tc);
      P.text('F', dx, 15, tc, .85);

      // footer: location, condition, then readings, cross-fading
      P.rect(0, 25, W, 7, '#0a1525');
      const items = [PLACES[place].tag, w.condition + ' ' + w.hi + '/' + w.lo, 'FEELS ' + w.feels + 'F', 'HUMID ' + w.humidity + '%', 'WIND ' + w.wind + 'MPH'];
      const slot = 2.6, k = Math.floor(t / slot) % items.length, local = t % slot;
      P.center(items[k], 26, k === 0 ? '#ffffff' : secondary, Math.min(1, local * 5, (slot - local) * 5));
      return;
    }

    const rowIn = i => { const k = ease((pageT - i * .12) * 3); return { x: Math.round((1 - k) * 14), a: k }; };
    if (page === 1 || page === 3) {
      const rows = page === 1
        ? [['FEELS', w.feels + 'F', tempColor(w.feels), 'temp'], ['HUMID', w.humidity + '%', '#5ab0ff', 'drop'], ['WIND', w.wind + 'MPH', '#78e6a0', 'wind']]
        : [['HIGH', w.hi + 'F', tempColor(w.hi), 'up'], ['LOW', w.lo + 'F', tempColor(w.lo), 'down'], ['RAIN', w.prob + '%', '#5ab0ff', 'drop']];
      rows.forEach((r, i) => {
        const m = rowIn(i), y = 9 + i * 8;
        icon(P, r[3], 2 + m.x, y, r[2], m.a, t);
        P.text(r[0], 8 + m.x, y, '#9fb0c6', m.a);
        P.text(r[1], W - 2 - P.textW(r[1]) + m.x, y, r[2], m.a);
      });
    }
    if (page === 2) {
      w.probs.forEach((prob, i) => {
        const x = i * 16, hFull = Math.round(prob / 100 * 15), h = Math.round(hFull * ease((pageT - i * .15) * 1.6));
        P.rect(x + 3, 24 - h, 10, h, '#1f7fc4');
        if (h) { P.rect(x + 3, 24 - h, 10, 1, '#8beaff'); for (let d = 0; d < 3; d++) { const yy = 24 - wrap(t * 9 + d * 5 + i * 3, Math.max(1, h)); if (h > 2) P.px(x + 5 + d * 3, yy, '#bdf3ff', .6); } }
        const label = prob + '%';
        P.text(label, x + 8 - Math.floor(P.textW(label) / 2), Math.max(8, 23 - h - 5), '#f1faff', ease((pageT - i * .15) * 1.6));
        P.line(x + 3, 24, x + 12, 24, '#4d6584');
        P.text('+' + (i + 1) + 'H', x + 2, 26, '#b8cce4');
      });
    }
  }

  function icon(P, kind, x, y, col, a, t) {
    if (kind === 'temp') { P.rect(x + 1, y, 1, 4, col, a); P.rect(x, y + 3, 3, 2, col, a); }
    if (kind === 'drop') { P.px(x + 1, y, col, a); P.rect(x, y + 1, 3, 3, col, a); P.px(x + 1, y + 4, col, a * .6); }
    if (kind === 'wind') { const o = Math.round(Math.sin(t * 3)); P.rect(x + o, y + 1, 3, 1, col, a); P.rect(x - o, y + 3, 4, 1, col, a * .7); }
    if (kind === 'up') { P.text('^', x, y, col, a); }
    if (kind === 'down') { P.text('v', x, y, col, a); }
  }

  // ---------------------------------------------------------------- sky pieces
  function stars(P, t, aurora) {
    if (aurora) {
      for (let x = 0; x < W; x++) for (let k = 0; k < 2; k++) {
        const y0 = 9 + k * 2 + Math.sin(x / 9 + t * .7 + k * 1.7) * 2;
        const a = .28 * (.45 + .55 * Math.sin(x / 5 + t * 1.2 + k * 2.3));
        for (let d = 0; d < 5; d++) P.px(x, y0 + d, mix('#6bffb8', '#3d7bff', d / 4 + k * .2), a * (1 - d / 6));
      }
    }
    for (let i = 0; i < 20; i++) {
      const x = Math.floor(rnd(i) * W), y = SCENE_TOP + 1 + Math.floor(rnd(i + 40) * 11);
      P.px(x, y, '#dbe5ff', .25 + .75 * (.5 + .5 * Math.sin(t * (1.5 + rnd(i + 9)) + i * 3)));
    }
    const k = t % 9;
    if (k < .8) { const x = 6 + k * 40, y = 8 + k * 6; for (let j = 0; j < 4; j++) P.px(x - j * 1.6, y - j * .3, '#e8f2ff', (1 - j / 4) * (1 - k / .8)); }
  }

  function sunMoon(P, t, cond, sceneT, skyAt) {
    const X = 30;
    if (cond === 'night') {
      P.disc(X, 11, 4, '#ffffff', .08); P.disc(X, 11, 3, '#f4ecc6'); P.disc(X + 2, 10, 3, skyAt(10));
      return;
    }
    if (cond === 'rain' || cond === 'storm' || cond === 'snow' || cond === 'fog') {
      if (cond === 'fog') { P.disc(X, 12, 4, '#f6f1dc', .35); }
      return;
    }
    let y = 12, col = '#ffe07a', core = '#fff6c8';
    if (cond === 'sunrise') { y = 22 - 9 * ease(sceneT / 9); col = '#ffb45a'; core = '#ffe0a0'; }
    if (cond === 'sunset') { y = 13 + 10 * ease(sceneT / 9); col = '#ff8c48'; core = '#ffc48a'; }
    P.disc(X, y, 6, col, .14); P.disc(X, y, 5, col, .22);
    P.disc(X, y, 4, col); P.disc(X - 1, y - 1, 2, core);
    if (cond === 'sun' || cond === 'cloudy') {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + t * .35, r0 = 6, r1 = 7.5 + Math.sin(t * 3 + i) * .8;
        P.line(X + Math.cos(a) * r0, y + Math.sin(a) * r0, X + Math.cos(a) * r1, y + Math.sin(a) * r1, '#ffb43a', .8);
      }
    }
  }

  function cloud(P, x, y, col, a) {
    const shade = mix(col, '#203048', .3), hi = mix(col, '#ffffff', .4);
    P.disc(x + 3, y + 3, 2, col, a); P.disc(x + 7, y + 2, 3, col, a); P.disc(x + 11, y + 3, 2, col, a);
    P.rect(x + 1, y + 3, 13, 3, col, a); P.rect(x + 2, y + 5, 11, 1, shade, a);
    P.px(x + 6, y, hi, a); P.px(x + 7, y, hi, a * .6); P.px(x + 3, y + 1, hi, a * .6);
  }
  function clouds(P, t, L, a) {
    for (let i = 0; i < L.clouds; i++) {
      const sp = 1.2 + rnd(i + 3) * 1.6, x = wrap(t * sp + rnd(i) * 90, 86) - 18, y = 6 + Math.floor(rnd(i + 7) * 5);
      cloud(P, x, y, L.cloud, a + rnd(i + 11) * .25);
    }
  }
  function rain(P, t, n) {
    for (let i = 0; i < n; i++) {
      const sp = 26 + rnd(i) * 12, y = SCENE_TOP + wrap(t * sp + rnd(i + 50) * 30, 18), x = wrap(rnd(i + 20) * 70 - (y - SCENE_TOP) * .35, W);
      P.px(x, y, '#8fd0ff', .85); P.px(x + .4, y - 1, '#8fd0ff', .45); P.px(x + .8, y - 2, '#8fd0ff', .2);
      if (y > GROUND - 1.5) { P.px(x - 1, GROUND, '#cbe9ff', .5); P.px(x + 1, GROUND, '#cbe9ff', .5); }
    }
  }
  function snow(P, t, n) {
    for (let i = 0; i < n; i++) {
      const sp = 3 + rnd(i) * 4, y = SCENE_TOP + wrap(t * sp + rnd(i + 50) * 40, 18), x = wrap(rnd(i + 20) * W + Math.sin(t * 1.4 + i) * 1.6, W);
      const big = rnd(i + 77) > .75;
      P.px(x, y, '#ffffff', big ? 1 : .7);
      if (big) { P.px(x - 1, y, '#ffffff', .35); P.px(x + 1, y, '#ffffff', .35); P.px(x, y - 1, '#ffffff', .35); P.px(x, y + 1, '#ffffff', .35); }
    }
  }
  function fog(P, t) {
    [12, 17, 21].forEach((yc, i) => {
      for (let x = 0; x < W; x++) P.rect(x, yc - 1, 1, 3, '#dfe4ea', .22 + .16 * Math.sin(x / 7 + t * (.5 + i * .15) + i * 2));
    });
  }
  function lightning(t) { const k = t % 4.6; return k < .08 ? 1 : k < .16 ? .3 : k > .24 && k < .32 ? .7 : 0; }
  function bolt(P, t) {
    const seed = Math.floor(t / 4.6); let x = 12 + Math.floor(rnd(seed) * 22), y = SCENE_TOP + 1;
    while (y < GROUND - 3) { const nx = x + Math.round((rnd(seed * 7 + y) - .5) * 4); P.line(x, y, nx, y + 2, '#fff6b0'); P.px(x + 1, y, '#ffffff', .5); x = nx; y += 2; }
  }

  // ---------------------------------------------------------------- scenery packs
  function birds(P, t, n, y0) {
    for (let i = 0; i < n; i++) {
      const x = wrap(t * (4 + i) + i * 23, 80) - 8, y = y0 + i * 3 + Math.sin(t * 1.3 + i) * 1.2, flap = Math.floor(t * 5 + i) % 2 ? 1 : 0;
      P.px(x - 1, y - flap, '#22344a'); P.px(x, y, '#22344a'); P.px(x + 1, y - flap, '#22344a');
    }
  }

  function palm(P, bx, by, h, sway, S, scale = 1) {
    const cx = bx + 4 * scale + sway, cy = by - h;
    for (let i = 0; i <= h; i++) {
      const k = i / h, x = bx + (cx - bx) * k * k + Math.sin(k * 3) * .4, y = by - i;
      P.rect(x, y, scale > .8 ? 2 : 1, 1, S(i % 2 ? '#8a5f3a' : '#6b4527'));
    }
    const fronds = [[-2.7, 1], [-2.2, .9], [-1.6, .7], [-.9, .8], [-.3, .9], [.4, 1]];
    for (const [ang, len] of fronds) {
      const n = Math.round(8 * scale * len);
      for (let i = 1; i <= n; i++) {
        const x = cx + Math.cos(ang) * i * 1.2 + sway * i * .08, y = cy + Math.sin(ang) * i * .8 + i * i * .07;
        P.px(x, y, S('#34a35a')); if (i > 2) P.px(x, y + 1, S('#1f6f3d'), .9);
      }
    }
    P.px(cx, cy + 1, S('#5a3a1e')); P.px(cx + 1, cy + 1, S('#6b4527'));
  }

  function tropical(P, t, cond, S, sceneT) {
    const night = cond === 'night', sunny = cond === 'sun' || cond === 'sunrise' || cond === 'sunset' || cond === 'cloudy';
    // sea
    for (let y = 19; y <= GROUND; y++) P.rect(0, y, W, 1, S(mix('#3aa7c9', '#0d4a6e', (y - 19) / 5)));
    P.rect(0, 19, W, 1, S('#7fd0e3'), .8);
    for (let i = 0; i < 14; i++) { const x = wrap(rnd(i) * W + t * (i % 2 ? 2.5 : -2), W), y = 20 + i % 5; P.rect(x, y, 2, 1, '#d8f6ff', (.25 + .35 * Math.sin(t * 2 + i)) * (night ? .5 : 1)); }
    if (cond === 'sunrise' || cond === 'sunset' || cond === 'sun' || night) {
      const col = night ? '#f4ecc6' : cond === 'sun' ? '#fff3c0' : '#ffc27a';
      for (let y = 20; y <= GROUND; y++) P.rect(29 + Math.round(Math.sin(t * 5 + y * 1.7) * 1.2) - (y - 19) * .3, y, 2 + (y - 19) * .6, 1, col, .55 - (y - 20) * .06);
    }
    // sailboat on the horizon
    const bx = wrap(46 - t * 1.1, 70) - 3;
    P.rect(bx, 18, 5, 1, S('#f2efe6')); P.line(bx + 2, 13, bx + 2, 17, S('#d9d4c6')); P.line(bx + 3, 14, bx + 4, 17, S('#ffffff')); P.px(bx + 3, 15, S('#ffffff')); P.px(bx + 3, 16, S('#ffffff'));
    // beach
    for (let x = 0; x < 26; x++) { const top = 21 + Math.floor(Math.max(0, x - 8) / 6); P.rect(x, top, 1, GROUND - top + 1, S('#ecc98f')); P.px(x, top, S('#f7dfb0')); }
    for (let x = 0; x < 26; x++) { const top = 21 + Math.floor(Math.max(0, x - 8) / 6); const foam = Math.sin(t * 1.4 + x * .3) > .55; if (foam) P.px(x + 1, top, '#ffffff', .55); }
    // palms
    const wind = cond === 'storm' ? 2.2 : cond === 'rain' ? 1.4 : .9;
    palm(P, 5, 23, 11, Math.sin(t * 1.1) * wind, S, 1);
    palm(P, 16, 23, 7, Math.sin(t * 1.1 + 1) * wind * .8, S, .7);
    if (sunny && cond !== 'cloudy') birds(P, t, 2, 9);
  }

  function pine(P, x, base, h, S, snowy) {
    P.rect(x, base - 1, 1, 2, S('#5b3a23'));
    for (let i = 0; i < h; i++) {
      const y = base - 2 - i, half = Math.max(0, Math.floor((h - i) * .42) - (i % 3 === 2 ? 1 : 0));
      P.rect(x - half, y, half * 2 + 1, 1, S(i % 3 === 0 ? '#1d5a45' : '#256b52'));
      if (snowy && i % 3 === 2) { P.px(x - half, y, S('#eef4fb')); P.px(x + half, y, S('#eef4fb')); if (half > 1) P.px(x - half + 1, y, S('#eef4fb'), .6); }
    }
    if (snowy) P.px(x, base - 2 - h, S('#ffffff'));
  }

  function north(P, t, cond, S) {
    const night = cond === 'night';
    const peaks = [[4, 13], [17, 10], [31, 14], [46, 11], [60, 13]];
    for (let x = 0; x < W; x++) {
      let top = 99; for (const [px, py] of peaks) top = Math.min(top, py + Math.abs(x - px) * .8);
      top = Math.round(top);
      for (let y = top; y <= 21; y++) {
        const peakY = peaks.reduce((m, [px, py]) => Math.abs(x - px) < 6 ? Math.min(m, py) : m, 99);
        const snowLine = y < peakY + 4 + Math.round(Math.sin(x * 1.3) );
        P.px(x, y, S(snowLine ? (x % 3 ? '#eef3fb' : '#d5deec') : mix('#4e6288', '#3a4c6d', (y - top) / 8)));
      }
    }
    for (let y = 21; y <= GROUND; y++) P.rect(0, y, W, 1, S(y === 21 ? '#f4f8fd' : '#dfe7f2'));
    for (let x = 0; x < W; x += 5) P.px(x + 2, 22 + x % 2, S('#c4d1e4'));
    pine(P, 3, 23, 9, S, true); pine(P, 9, 23, 12, S, true); pine(P, 15, 23, 8, S, true);
    pine(P, 36, 23, 7, S, true); pine(P, 61, 23, 9, S, true);
    // cabin with smoke
    P.rect(22, 18, 9, 5, S('#7b4a2e')); for (let y = 19; y < 23; y += 2) P.rect(22, y, 9, 1, S('#6a3e25'));
    for (let i = 0; i < 5; i++) P.rect(21 + i, 17 - i, 11 - i * 2, 1, S(i === 0 ? '#eef4fb' : '#3b2a2a'));
    P.rect(21, 17, 11, 1, S('#f4f8fd'));
    const glow = night ? 1 : cond === 'storm' || cond === 'snow' ? .9 : .55;
    P.rect(24, 19, 2, 2, '#ffd27a', glow); P.rect(28, 20, 2, 3, S('#4a2c1a'));
    if (night) P.rect(23, 18, 4, 4, '#ffd27a', .12);
    P.rect(28, 13, 2, 3, S('#5b4a48'));
    for (let i = 0; i < 6; i++) {
      const age = wrap(t * .45 + i / 6, 1), x = 28.5 + age * 5 + Math.sin(age * 6 + t) * .8, y = 12 - age * 7;
      P.px(x, y, '#d6dde7', (1 - age) * .55); if (age > .4) P.px(x + 1, y, '#d6dde7', (1 - age) * .3);
    }
  }

  function desert(P, t, cond, S) {
    const sunny = cond === 'sun' || cond === 'cloudy' || cond === 'sunrise' || cond === 'sunset';
    // far butte and mesa
    for (let x = 44; x < 58; x++) { const top = 15 + Math.max(0, Math.abs(x - 51) - 4); P.rect(x, top, 1, 21 - top, S('#a85a48')); }
    for (let x = 17; x < 42; x++) {
      const top = x < 20 ? 13 + (20 - x) * 2 : x > 38 ? 13 + (x - 38) * 2 : 13;
      for (let y = top; y < 21; y++) P.px(x, y, S((y - 13) % 3 === 2 ? '#a24f3c' : y === top ? '#e08a64' : '#bd6448'));
    }
    for (let x = 0; x < W; x++) { const top = 19 + Math.round(Math.sin(x / 8) * 1.2); P.rect(x, top, 1, 3, S('#d4935a')); }
    for (let y = 21; y <= GROUND; y++) P.rect(0, y, W, 1, S(mix('#efbb7c', '#d99a5c', (y - 21) / 3)));
    for (let i = 0; i < 12; i++) P.px(rnd(i) * W, 22 + i % 3, S('#c78a50'));
    if (cond === 'sun') for (let x = 0; x < W; x += 2) P.px(x, 20, '#fff3d6', .12 + .12 * Math.sin(t * 7 + x));
    // saguaro
    const g = '#3f9152', hi = '#62b46f', dk = '#2a6a39';
    P.rect(7, 11, 3, 13, S(g)); P.rect(8, 11, 1, 13, S(hi)); P.rect(9, 12, 1, 12, S(dk)); P.px(7, 11, S(dk), .4); P.px(9, 11, S(dk), .4);
    P.rect(4, 17, 3, 2, S(g)); P.rect(4, 13, 2, 5, S(g)); P.px(4, 13, S(hi));
    P.rect(10, 15, 3, 2, S(g)); P.rect(11, 11, 2, 5, S(g)); P.px(11, 11, S(hi));
    // barrel cactus and rocks
    P.rect(30, 21, 3, 3, S(g)); P.px(31, 20, S('#ff6f8e')); P.px(30, 21, S(hi));
    P.rect(22, 23, 3, 1, S('#8d6b55')); P.px(23, 22, S('#a2806a'));
    // tumbleweed and hawk
    if (cond !== 'rain' && cond !== 'night' && cond !== 'snow') {
      const k = wrap(t * 9, 110) - 12, y = 22 - Math.abs(Math.sin(t * 5)) * 2.5, a = t * 6;
      for (let i = 0; i < 8; i++) P.px(k + Math.cos(a + i) * 2, y + Math.sin(a + i) * 1.6, S('#b18452'));
      P.px(k, y, S('#8d6538'));
    }
    if (sunny) { const a = t * .7, x = 24 + Math.cos(a) * 7, y = 10 + Math.sin(a) * 2, f = Math.floor(t * 3) % 2; P.px(x - 1, y - f, '#3a2a22'); P.px(x, y, '#3a2a22'); P.px(x + 1, y - f, '#3a2a22'); }
  }

  const BUILDINGS = [[0, 6, 9], [6, 5, 13], [11, 7, 7], [18, 4, 15], [22, 8, 10], [30, 6, 12], [36, 6, 8], [42, 5, 14], [47, 8, 9], [55, 9, 11]];
  function city(P, t, cond, S) {
    const night = cond === 'night', dim = night || cond === 'storm' || cond === 'rain' || cond === 'fog' || cond === 'sunset';
    // distant layer
    for (let x = 0; x < W; x += 3) { const h = 4 + Math.floor(rnd(x + 300) * 6); P.rect(x, 22 - h - 2, 3, h + 2, S('#55678a'), .7); }
    BUILDINGS.forEach(([x, w, h], i) => {
      const top = 22 - h, body = ['#34445f', '#2b3953', '#40506f'][i % 3];
      P.rect(x, top, w, h + 1, S(body));
      P.rect(x, top, w, 1, S(mix(body, '#9fb6d6', .35)));
      for (let wy = top + 2; wy < 21; wy += 2) for (let wx = x + 1; wx < x + w - 1; wx += 2) {
        const id = i * 97 + wx * 13 + wy * 7, lit = rnd(id) > (night ? .45 : .7);
        if (dim) { if (lit) P.px(wx, wy, rnd(id + Math.floor(t / 4)) > .96 ? '#fff2c4' : '#ffd27e', night ? .95 : .7); }
        else if (rnd(id + 5) > .45) P.px(wx, wy, '#b9dcf7', .18 + (rnd(id) > .85 ? .3 : 0));
      }
    });
    // antenna light
    P.line(20, 7, 20, 6, S('#7c8aa3')); P.px(20, 6, '#ff3b3b', Math.floor(t) % 2 ? 1 : .15);
    // street
    P.rect(0, 23, W, 2, S('#262b36')); for (let x = 0; x < W; x += 6) P.rect(wrap(x - t * 3, W), 24, 3, 1, '#c9b77a', .45);
    for (let i = 0; i < 3; i++) {
      const dir = i % 2 ? -1 : 1, x = dir > 0 ? wrap(t * 13 + i * 30, 84) - 10 : 74 - wrap(t * 11 + i * 25, 84);
      const col = ['#e05a4f', '#4fb6e0', '#f2c14e'][i];
      P.rect(x, 23, 4, 1, S(col)); P.px(x + (dir > 0 ? 3 : 0), 23, '#fff6cf', dim ? 1 : .6); P.px(x + (dir > 0 ? 0 : 3), 23, '#ff3b3b', .8);
      if (dim) P.rect(x + (dir > 0 ? 4 : -3), 23, 3, 1, '#fff6cf', .18);
    }
    if (cond === 'rain' || cond === 'storm') for (let x = 0; x < W; x += 4) P.px(x + 1, 24, '#ffd27e', .25 + .2 * Math.sin(t * 4 + x));
  }

  function country(P, t, cond, S) {
    const wind = cond === 'storm' ? 3.2 : cond === 'rain' || cond === 'cloudy' ? 1.8 : 1.1;
    for (let x = 0; x < W; x++) { const top = Math.round(17 + Math.sin(x / 9) * 2); P.rect(x, top, 1, GROUND - top + 1, S('#5f9e57')); }
    for (let x = 0; x < W; x++) {
      const top = Math.round(21 + Math.sin(x / 7 + 2) * 1.5);
      for (let y = top; y <= GROUND; y++) P.px(x, y, S((y + Math.floor(x / 4)) % 2 ? '#3f7f42' : '#4b8c49'));
    }
    // wheat field shimmer
    for (let x = 34; x < W; x++) P.px(x, 22 + Math.round(Math.sin(x * .9 + t * 2) * .5), S('#d9c46a'), .55);
    // barn and silo
    P.rect(3, 17, 9, 6, S('#b33a32')); for (let i = 0; i < 4; i++) P.rect(3 + i, 16 - i, 9 - i * 2, 1, S('#6e2722'));
    P.rect(5, 19, 5, 4, S('#f1e6d6')); P.line(5, 19, 9, 22, S('#b33a32')); P.line(9, 19, 5, 22, S('#b33a32'));
    P.px(7, 15, cond === 'night' ? '#ffd27a' : S('#f1e6d6'));
    P.rect(13, 13, 3, 10, S('#cdc5b8')); P.rect(13, 12, 3, 1, S('#8f959e')); P.px(14, 11, S('#8f959e'));
    for (let y = 14; y < 23; y += 3) P.rect(13, y, 3, 1, S('#b2aa9c'));
    // fence
    for (let x = 25; x < 41; x += 3) P.rect(x, 21, 1, 2, S('#8b6a48'));
    P.rect(25, 21, 16, 1, S('#a07b54'));
    // wind turbine
    const hx = 22, hy = 11;
    P.line(hx, 22, hx, hy + 1, S('#e9eef3'));
    for (let i = 0; i < 3; i++) { const a = t * wind + i * Math.PI * 2 / 3; P.line(hx, hy, hx + Math.cos(a) * 6, hy + Math.sin(a) * 6, S('#f6f9fc')); }
    P.px(hx, hy, S('#c8d0d8'));
    if (cond === 'sun' || cond === 'sunrise') birds(P, t, 2, 9);
  }

  // ---------------------------------------------------------------- park day program
  const RIDES = [
    { name: 'SPACE MOUNTAIN', color: '#9b8cff', scene: space },
    { name: 'JUNGLE CRUISE', color: '#4fdc93', scene: jungle },
    { name: 'BIG THUNDER', color: '#ff9a5c', scene: mine },
    { name: 'HAUNTED MANSION', color: '#c48bff', scene: haunted }
  ];
  const waitColor = m => m <= 20 ? '#5be38a' : m <= 45 ? '#ffd25e' : '#ff6b6b';

  function fireworks(P, t, rate, region) {
    const [x0, y0, w, h] = region, period = 1.7 / rate;
    for (let back = 0; back < 3; back++) {
      const k = Math.floor(t / period) - back, start = k * period, age = t - start - .55;
      const cx = x0 + 3 + rnd(k) * (w - 6), cy = y0 + 2 + rnd(k + 5) * (h * .45), col = ['#ff7fa3', '#ffe27a', '#7fe9ff', '#b98cff', '#8dff9e'][Math.floor(rnd(k + 9) * 5)];
      if (age < 0) { const k2 = (age + .55) / .55; const ry = y0 + h - (y0 + h - cy) * ease(k2); P.px(cx, ry, '#fff4d0', .9); P.px(cx, ry + 1, '#ffb45a', .4); continue; }
      if (age > 1.5) continue;
      const n = 12, fade = 1 - age / 1.5;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + rnd(k) * 2, sp = 7 + rnd(k * 3 + i) * 3;
        const r = sp * (1 - Math.exp(-age * 3)) / 1.2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r + age * age * 3;
        P.px(x, y, col, fade); P.px(x - Math.cos(a) * .9, y - Math.sin(a) * .9, mix(col, '#ffffff', .4), fade * .4);
      }
      if (age < .12) P.disc(cx, cy, 1, '#ffffff', 1 - age / .12);
    }
  }

  function ferris(P, t, cx, cy, R) {
    P.line(cx, cy, cx - 6, cy + R + 4, '#5d69ad'); P.line(cx, cy, cx + 6, cy + R + 4, '#5d69ad'); P.line(cx - 7, cy + R + 4, cx + 7, cy + R + 4, '#4a548f');
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; P.px(cx + Math.cos(a) * R, cy + Math.sin(a) * R, '#7f8de0', .9); }
    const th = t * .45;
    for (let i = 0; i < 8; i++) { const a = th + i * Math.PI / 4; P.line(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, '#46518f', .9); }
    for (let i = 0; i < 16; i++) {
      const a = th + i * Math.PI / 8, chase = (Math.floor(t * 8) + i) % 4 === 0;
      P.px(cx + Math.cos(a) * R, cy + Math.sin(a) * R, chase ? '#fff6c0' : ['#ff7fa3', '#ffe27a', '#7fe9ff'][i % 3], chase ? 1 : .55);
    }
    for (let i = 0; i < 8; i++) {
      const a = th + i * Math.PI / 4 + Math.PI / 8, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, sw = Math.round(Math.sin(t * 2 + i) * .4);
      P.rect(x - 1 + sw, y + 1, 3, 2, ['#ff6b8a', '#ffd25e', '#5fd8ff', '#8dff9e'][i % 4]); P.px(x + sw, y + 1, '#ffffff', .5);
    }
    P.disc(cx, cy, 1, '#e3e7ff');
  }

  function coaster(P, t, y0) {
    const track = x => y0 + Math.round(2.4 * Math.sin(x / 6) + 1.2 * Math.sin(x / 2.7 + 1));
    for (let x = 0; x < W; x++) { P.px(x, track(x), '#ff8a5c', .9); if (x % 4 === 0) P.line(x, track(x) + 1, x, H - 1, '#5c3a52', .7); }
    const head = wrap(t * 22, W + 30) - 10;
    for (let k = 0; k < 3; k++) {
      const x = head - k * 5, y = track(Math.round(x)) - 2;
      P.rect(x, y, 4, 2, k === 0 ? '#ffd25e' : '#ff6b8a'); P.px(x + 1, y - 1, '#ffe9d0'); P.px(x + 3, y - 1, '#ffe9d0', .7);
      if (k === 2) for (let j = 1; j < 5; j++) P.px(x - j, track(Math.round(x - j)) - 1, '#ffffff', .25 / j);
    }
  }

  function rolling(P, str, x, y, prevStr, k, top, bottom) {
    // Digits that changed slide up out of the slot while the new digit arrives from below.
    let cx = x;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i], old = prevStr[i], wch = ch === ':' ? 3 : 7;
      if (ch !== old && k < 1 && old != null) {
        const off = Math.round(ease(k) * 10);
        P.clip(cx, y, wch, 9, () => { P.big(old, cx, y - off, top, bottom); P.big(ch, cx, y + 10 - off, top, bottom); });
      } else P.big(ch, cx, y, top, bottom);
      cx += wch;
    }
  }

  function park(P, s) {
    const t = s.t || 0, accent = mix(s.colors[0], '#ffbd5f', .78), secondary = '#ffdf99', view = s.parkView || 'countdown';
    P.rect(0, 0, W, H, '#250f30');
    if (view === 'countdown') {
      const rem = s.msLeft;
      if (rem == null || !isFinite(rem) || rem < 0) {
        P.rect(0, 0, W, 7, '#462044'); P.center('PARK DAY', 1, accent);
        P.center('PICK A DATE', 13, '#ffffff'); P.center('TO START', 20, secondary); return;
      }
      const days = Math.floor(rem / 86400000), hrs = Math.floor(rem / 3600000) % 24, min = Math.floor(rem / 60000) % 60, sec = Math.floor(rem / 1000) % 60;
      const cal = Math.ceil(rem / 86400000) || 1, milestone = [100, 50, 30, 14, 7, 3, 2, 1].includes(cal);
      const sub = Math.floor(t / 7) % 2;
      // Marquee bulbs anchor the countdown and ride board in a carnival palette.
      for (let x = 2; x < 64; x += 4) P.px(x, 31, '#ffbd5f', .45 + .5 * Math.sin(t * 3 + x) ** 2);
      // shared sky
      for (let i = 0; i < 16; i++) P.px(rnd(i) * W, 1 + rnd(i + 30) * 18, '#9fb2ff', .15 + .35 * (.5 + .5 * Math.sin(t * 2 + i)));
      if (sub === 0) {
        fireworks(P, t, milestone ? 2.4 : 1.3, [16, 0, 48, 18]);
        ferris(P, t, 50, 15, 9);
        P.rect(0, 0, 36, 7, '#462044', .9);
        const title = cal === 1 ? 'TOMORROW!' : 'PARK DAY IN';
        P.text(title, 2, 1, accent);
        const n = String(Math.min(cal, 9999));
        const top = mix(accent, '#ffffff', .55);
        P.big(n, 2, 10, top, accent);
        P.text(cal === 1 ? 'SLEEP!' : 'DAYS', 2, 22, secondary);
        const pulse = .5 + .5 * Math.sin(t * 3);
        P.px(2 + P.bigW(n) + 2, 10, '#fff6c0', pulse); P.px(2 + P.bigW(n) + 3, 11, '#fff6c0', pulse * .5);
      } else {
        P.rect(0, 0, W, 7, '#462044');
        P.center(days > 0 ? (days + ' DAYS  +') : 'FINAL HOURS', 1, accent);
        const str = [hrs, min, sec].map(v => String(v).padStart(2, '0')).join(':');
        const pr = rem + 1000, ph = Math.floor(pr / 3600000) % 24, pm = Math.floor(pr / 60000) % 60, ps = Math.floor(pr / 1000) % 60;
        const prev = [ph, pm, ps].map(v => String(v).padStart(2, '0')).join(':');
        const k = ((s.now || new Date()).getMilliseconds()) / 260;
        rolling(P, str, Math.floor((W - P.bigW(str)) / 2), 9, prev, k, '#ffffff', mix(accent, '#ffffff', .2));
        P.text('HRS', 6, 19, secondary, .7); P.text('MIN', 26, 19, secondary, .7); P.text('SEC', 47, 19, secondary, .7);
        coaster(P, t, 27);
      }
      return;
    }

    // park day: ride waits, one at a time
    const idx = s.ride || 0, ride = RIDES[idx % RIDES.length], rideT = s.rideT ?? t, waits = s.waits || [35, 20, 45, 25], prev = s.prevWaits || waits;
    const cur = waits[idx], before = prev[idx], ch = s.changeT ?? 99;
    P.clip(36, 7, 28, 18, () => ride.scene(P, t, 36, 7));
    P.rect(35, 7, 1, 18, '#250f30');
    // header
    P.rect(0, 0, W, 7, '#462044'); P.rect(0, 0, 2, 7, ride.color);
    const nw = P.textW(ride.name);
    if (nw <= 59) P.text(ride.name, 4, 1, '#ffffff');
    else P.clip(4, 0, 60, 7, () => { const o = wrap(rideT * 12, nw + 16); P.text(ride.name, 4 - o, 1, '#ffffff'); P.text(ride.name, 4 - o + nw + 16, 1, '#ffffff'); });
    // wait number with update animation
    const shown = ch < .9 ? Math.round(before + (cur - before) * ease(ch / .9)) : cur, col = waitColor(shown);
    if (ch < 1.4) P.rect(1, 9, 33, 12, col, (1 - ch / 1.4) * .22);
    const n = String(shown), nx = 3;
    P.big(n, nx, 10, mix(col, '#ffffff', .45), col);
    P.text('MIN', nx + P.bigW(n) + 2, 15, '#cdd8e6');
    const d = cur - before;
    if (d) { const up = d > 0, ac = up ? '#ff8a7a' : '#5be38a'; P.text((up ? '^' : 'v') + Math.abs(d), nx + P.bigW(n) + 2, 9, ac, ch < 6 ? 1 : .6); }
    P.text('WAIT', 3, 21 - 1, '#7f93ad', .9);
    // dots: which ride of the list
    RIDES.forEach((r, i) => P.rect(20 + i * 3, 21, 2, 1, i === idx ? r.color : '#33445e'));
    // ticker
    P.rect(0, 25, W, 7, '#3a1838');
    let best = 0; waits.forEach((v, i) => { if (v < waits[best]) best = i; });
    const tick = 'SHORTEST NOW: ' + RIDES[best].name + ' ' + waits[best] + ' MIN  *  PARK OPEN 9AM-10PM  *  ';
    const tw = P.textW(tick) + 4, o = wrap(t * 13, tw);
    P.text(tick, 2 - o, 26, secondary); P.text(tick, 2 - o + tw, 26, secondary);
    // wipe in on ride change
    if (rideT < .55) {
      const wx = Math.round(ease(rideT / .55) * W);
      P.rect(wx, 0, W - wx, H, '#250f30');
      for (let y = 0; y < H; y++) P.px(wx, y, ride.color, rnd(y + Math.floor(t * 20)) > .5 ? 1 : .35);
    }
  }

  // ride scenes, drawn in a 28x18 window at (ox, oy)
  function space(P, t, ox, oy) {
    for (let y = 0; y < 18; y++) P.rect(ox, oy + y, 28, 1, mix('#080a26', '#24145a', y / 17));
    for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 9; i++) {
      const sp = [4, 10, 24][layer], x = ox + wrap(rnd(i + layer * 20) * 28 - t * sp, 28), y = oy + rnd(i + layer * 40 + 5) * 18;
      P.px(x, y, '#ffffff', [.35, .6, .9][layer]); if (layer === 2) { P.px(x + 1, y, '#ffffff', .4); P.px(x + 2, y, '#ffffff', .15); }
    }
    const px0 = ox + 22, py0 = oy + 4;
    P.disc(px0, py0, 3, '#c98bff'); P.disc(px0 + 1, py0 - 1, 1, '#e7c8ff'); P.px(px0 - 2, py0 + 1, '#8a54c8');
    P.line(px0 - 5, py0 + 1, px0 + 5, py0 - 1, '#ffd27a', .8);
    const x = ox + 6 + (Math.sin(t * .9) * .5 + .5) * 12, y = oy + 10 + Math.sin(t * 1.8) * 3.5;
    for (let k = 1; k < 7; k++) { const tk = t - k * .05, tx = ox + 6 + (Math.sin(tk * .9) * .5 + .5) * 12 - k * 1.3, ty = oy + 10 + Math.sin(tk * 1.8) * 3.5; P.px(tx, ty + 1, '#7fe9ff', .5 - k * .07); }
    const fl = Math.floor(t * 12) % 2;
    P.rect(x - 2 - fl, y, 2 + fl, 1, '#ffb347'); P.px(x - 3 - fl, y, '#ff6b3d', .8);
    P.rect(x, y - 1, 5, 2, '#e8eef8'); P.px(x + 5, y, '#ff6b6b'); P.px(x + 2, y - 1, '#57eaff'); P.px(x + 1, y + 1, '#9aa8c4');
  }

  function jungle(P, t, ox, oy) {
    for (let y = 0; y < 12; y++) P.rect(ox, oy + y, 28, 1, mix('#0d3a2c', '#2d7a55', y / 11));
    for (let i = 0; i < 10; i++) P.disc(ox + rnd(i) * 28, oy + 8 + rnd(i + 3) * 4, 2, mix('#1c5a3c', '#2f8a58', rnd(i + 6)), .9);
    // waterfall
    P.rect(ox + 24, oy, 4, 13, '#9fe4f5', .8); for (let i = 0; i < 6; i++) P.px(ox + 24 + i % 4, oy + wrap(t * 14 + i * 3, 13), '#ffffff', .8);
    for (let y = 12; y < 18; y++) P.rect(ox, oy + y, 28, 1, mix('#2a8fa6', '#145a73', (y - 12) / 5));
    for (let x = 0; x < 28; x++) if (Math.sin(x / 2.5 + t * 2.4) > .55) P.px(ox + x, oy + 12 + (x % 3 === 0 ? 1 : 0), '#a8ecf5', .8);
    // boat
    const bx = ox + 6 + Math.sin(t * .5) * 5, by = oy + 11 + Math.round(Math.sin(t * 2.2) * .6);
    P.rect(bx, by, 11, 2, '#e2b46d'); P.rect(bx, by + 1, 11, 1, '#b5763f'); P.px(bx - 1, by, '#e2b46d');
    P.line(bx + 1, by - 1, bx + 1, by - 4, '#f4e2b0'); P.line(bx + 9, by - 1, bx + 9, by - 4, '#f4e2b0');
    P.rect(bx, by - 5, 11, 1, '#2fb38a'); for (let i = 0; i < 11; i += 2) P.px(bx + i, by - 4, '#f4e2b0');
    P.px(bx + 4, by - 1, '#ffd2a0'); P.px(bx + 6, by - 1, '#c98a5a'); P.px(bx + 8, by - 1, '#ffd2a0');
    // vines
    for (let i = 0; i < 4; i++) { const vx = ox + 2 + i * 6, len = 3 + Math.floor(rnd(i + 12) * 5); for (let j = 0; j < len; j++) P.px(vx + Math.round(Math.sin(t * 1.5 + i + j * .5) * .6), oy + j, j % 2 ? '#56c46d' : '#2f8a48'); }
    // parrot
    const age = wrap(t, 7);
    if (age < 3) { const x = ox + 30 - age * 12, y = oy + 4 + Math.sin(age * 5) * 1.3, f = Math.floor(t * 8) % 2; P.rect(x, y, 2, 1, '#ff4d4d'); P.px(x - 1, y, '#ffd25e'); P.px(x + 1, y - 1 + f * 2, '#3d8bff'); P.px(x + 2, y, '#ffd25e', .7); }
  }

  function mine(P, t, ox, oy) {
    for (let y = 0; y < 18; y++) P.rect(ox, oy + y, 28, 1, mix('#ff9f5a', '#ffd9a0', y / 17));
    P.disc(ox + 22, oy + 5, 3, '#fff1c0', .9);
    for (let x = 0; x < 28; x++) { const top = oy + 7 + Math.round(Math.abs(Math.sin(x / 6 + 1)) * 3); P.rect(ox + x, top, 1, oy + 18 - top, '#b5543a'); P.px(ox + x, top, '#d9744e'); }
    const track = x => oy + 11 + Math.round(3 * Math.sin((x - ox) / 4.2 + .6));
    for (let x = ox; x < ox + 28; x++) { P.px(x, track(x), '#4a2b1e'); if ((x - ox) % 3 === 0) P.line(x, track(x) + 1, x, oy + 17, '#7a5236', .8); }
    const head = ox + wrap(t * 11, 44) - 8;
    for (let k = 0; k < 3; k++) {
      const x = head - k * 5, y = track(Math.round(x + 1)) - 2;
      if (k === 0) { P.rect(x, y, 4, 2, '#2f3a4a'); P.px(x + 1, y - 1, '#2f3a4a'); P.px(x + 4, y, '#ffe27a'); const sm = wrap(t * 2, 1); P.px(x + 1 - sm * 3, y - 2 - sm * 2, '#e8e2d6', 1 - sm); }
      else { P.rect(x, y, 4, 2, '#d94f3d'); P.px(x, y, '#ffd25e'); P.px(x + 3, y, '#ffd25e'); P.px(x + 1, y - 1, '#ffd2a0'); }
    }
    for (let i = 0; i < 5; i++) { const a = wrap(t * 2 + i / 5, 1), x = head - 14 - a * 6; P.px(x, track(Math.round(x)) - 1 - a * 2, '#f0c896', (1 - a) * .6); }
    P.rect(ox + 1, oy + 13, 1, 4, '#3f9152'); P.px(ox, oy + 14, '#3f9152'); P.px(ox + 2, oy + 15, '#3f9152');
  }

  function haunted(P, t, ox, oy) {
    for (let y = 0; y < 18; y++) P.rect(ox, oy + y, 28, 1, mix('#0b0920', '#2c1d4e', y / 17));
    P.disc(ox + 22, oy + 4, 4, '#f4f0c8', .1); P.disc(ox + 22, oy + 4, 3, '#f4f0c8');
    P.px(ox + 21, oy + 3, '#d9d3a6'); P.px(ox + 23, oy + 5, '#d9d3a6');
    const m = '#150f2a';
    P.rect(ox + 3, oy + 8, 14, 10, m); P.rect(ox + 5, oy + 4, 3, 4, m); P.rect(ox + 12, oy + 5, 3, 3, m);
    P.px(ox + 6, oy + 3, m); P.px(ox + 13, oy + 4, m); for (let i = 0; i < 7; i++) P.rect(ox + 3 + i, oy + 8 - i * .5, 14 - i * 2, 1, m);
    for (let i = 0; i < 6; i++) { const wx = ox + 5 + (i % 3) * 4, wy = oy + 10 + Math.floor(i / 3) * 4; P.rect(wx, wy, 2, 2, '#ffcf5a', rnd(i + Math.floor(t * 2)) > .25 ? .85 : .2); }
    for (let k = 0; k < 2; k++) {
      const gx = ox + 14 + Math.sin(t * .7 + k * 2.5) * 8, gy = oy + 6 + k * 4 + Math.sin(t * 1.6 + k * 2) * 2, a = .55 + .3 * Math.sin(t * 2 + k);
      P.rect(gx, gy, 4, 4, '#eef2ff', a); P.px(gx + 1, gy - 1, '#eef2ff', a); P.px(gx + 2, gy - 1, '#eef2ff', a);
      for (let i = 0; i < 4; i++) if ((i + Math.floor(t * 4)) % 2) P.px(gx + i, gy + 4, '#eef2ff', a * .7);
      P.px(gx + 1, gy + 1, '#1b1240'); P.px(gx + 3, gy + 1, '#1b1240');
    }
    const age = wrap(t * .8, 4);
    if (age < 2.2) { const x = ox - 2 + age * 15, y = oy + 3 + Math.sin(age * 6) * 1.5, f = Math.floor(t * 9) % 2; P.px(x - 1, y - f, '#08061a'); P.px(x, y, '#08061a'); P.px(x + 1, y - f, '#08061a'); }
    for (let x = 0; x < 28; x++) P.px(ox + x, oy + 17, '#9a8fc4', .25 + .2 * Math.sin(x / 3 + t));
  }

  // ---------------------------------------------------------------- sports
  // [abbr, full name, primary, secondary, nickname]
  const sportsTeams = {
    NBA: [['LAL', 'Los Angeles Lakers', '#ffc95b', '#a678ff', 'LAKERS'], ['BOS', 'Boston Celtics', '#4fdc8f', '#ffffff', 'CELTICS'], ['GSW', 'Golden State Warriors', '#5aa8ff', '#ffd25e', 'WARRIORS'], ['MIA', 'Miami Heat', '#ff5a6e', '#ffb04a', 'HEAT']],
    MLB: [['NYY', 'New York Yankees', '#a9c2f0', '#ffffff', 'YANKEES'], ['LAD', 'Los Angeles Dodgers', '#4f9bff', '#ffffff', 'DODGERS'], ['NYM', 'New York Mets', '#ff9a4a', '#5a8fff', 'METS'], ['BOS', 'Boston Red Sox', '#ff5a64', '#8fb0ff', 'RED SOX']],
    NFL: [['KC', 'Kansas City Chiefs', '#ff5a64', '#ffd25e', 'CHIEFS'], ['DAL', 'Dallas Cowboys', '#8fc4ff', '#d8dde6', 'COWBOYS'], ['PHI', 'Philadelphia Eagles', '#3ddc9c', '#c8d2dc', 'EAGLES'], ['SF', 'San Francisco 49ers', '#ff6a5a', '#ffcc6a', '49ERS']]
  };
  // Reported snapshots. Left score is always the owner's team.
  const SNAP = {
    NBA: [{ s: [98, 96], st: 'Q4 2:18' }, { s: [101, 96], st: 'Q4 2:11' }, { s: [101, 96], st: 'Q4 1:59' }, { s: [101, 98], st: 'Q4 1:44' }],
    NFL: [{ s: [21, 17], st: 'Q4 2:18 1ST&10' }, { s: [21, 17], st: 'Q4 2:04 3RD&2' }, { s: [28, 17], st: 'Q4 1:58' }, { s: [28, 20], st: 'Q4 0:41' }],
    MLB: [
      { s: [3, 2], inn: 7, top: true, bases: [1, 0, 0], b: 1, k: 1, o: 1 },
      { s: [3, 2], inn: 7, top: true, bases: [1, 1, 0], b: 0, k: 0, o: 1 },
      { s: [6, 2], inn: 7, top: true, bases: [0, 0, 0], b: 0, k: 0, o: 1, word: ['HOME', 'RUN!'] },
      { s: [6, 2], inn: 7, top: true, bases: [0, 0, 0], b: 2, k: 2, o: 2 }
    ]
  };
  const FINAL = { NBA: { s: [108, 102], st: 'FINAL' }, MLB: { s: [7, 3], st: 'FINAL', inn: 9, top: false, bases: [0, 0, 0], b: 0, k: 0, o: 3 }, NFL: { s: [28, 20], st: 'FINAL' } };
  function scoreWord(league, d, snap) {
    if (snap.word) return snap.word;
    if (league === 'NBA') return d >= 3 ? ['3', 'POINTER!'] : ['BUCKET!'];
    if (league === 'NFL') return d >= 6 ? ['TOUCH', 'DOWN!'] : d === 3 ? ['FIELD', 'GOAL!'] : d === 2 ? ['2 POINTS'] : ['EXTRA', 'POINT!'];
    return d > 1 ? [d + ' RUNS', 'SCORE!'] : ['RUN', 'SCORES!'];
  }
  const SCORE_BG = '#060912', SCORE_PANEL = '#111a29', SCORE_LINE = '#243249';
  const SPORTS_STAGE = {
    MLB: { bg: '#091120', deck: '#182d40', rail: '#496a80', floor: '#263b4a', line: '#a6bac8' },
    NBA: { bg: '#190e20', deck: '#332240', rail: '#6f4d76', floor: '#7c442b', line: '#ffd095' },
    NFL: { bg: '#0d1021', deck: '#232b4b', rail: '#55638a', floor: '#292957', line: '#a7aada' },
  };
  const SCORE_SPARKS = [-6, 3, -2, 6, -4, 1, 5, -1];
  const ATHLETE = [
    '..HH...', '..HH...', '...J...', '.JJJJS.', 'S.JJ...', '..JJ...',
    '..PPP..', '..P.P..', '.P..P..', '.P...P.', 'SS...SS',
  ];

  function athlete(P, x, y, col, stride) {
    const ink = { H: '#efbc96', J: col, P: '#a4aec1', S: '#f4e7d3' };
    ATHLETE.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const tone = ink[row[dx]];
        if (tone) P.px(x + dx + (dy > 7 ? stride * (dx < 3 ? -1 : 1) : 0), y + dy, tone);
      }
    });
  }

  function arena(P, league, frame, col, col2) {
    const stage = SPORTS_STAGE[league];
    P.rect(0, 0, W, H, stage.bg);
    P.rect(0, 9, W, 13, stage.deck);
    P.rect(0, 13, W, 1, stage.rail);
    P.rect(0, 20, W, 1, stage.rail);
    for (let i = 0; i < 40; i++) {
      const x = (i * 19) % W, y = 10 + (i * 7) % 10;
      P.px(x, y, i % 3 ? stage.rail : col2, (i + frame) % 9 === 0 ? .8 : .35);
    }
    P.rect(0, 22, W, 10, stage.floor);
    P.line(0, 23, 63, 23, stage.line, .6);
    for (let x = 4; x < W; x += 12) P.line(x, 25, x - 4, 31, stage.line, .35);
    P.rect(0, 8, 11, 1, col);
    P.rect(53, 8, 11, 1, col2);
  }

  // Big words: 3x5 font at double size, one or two lines, centered.
  function shout(P, lines, y0, col, a) {
    lines.forEach((ln, i) => {
      const sc = ln.length * 8 - 2 <= 62 ? 2 : 1, w = sc === 2 ? ln.length * 8 - 2 : P.textW(ln);
      const x = Math.floor((W - w) / 2), y = y0 + i * 11;
      P.text(ln, x + 1, y + 1, '#000000', a * .8, sc); P.text(ln, x, y, col, a, sc);
    });
  }
  function teamBar(P, t, team, text) {
    const [, , col, col2] = team;
    P.rect(0, 0, W, 7, SCORE_PANEL);
    P.rect(0, 0, 2, 6, col); P.rect(W - 2, 0, 2, 6, col2);
    P.rect(0, 6, W, 1, SCORE_LINE);
    P.rect(Math.floor(t * 16) % (W - 4), 6, 5, 1, col);
    P.center(text, 1, '#f5f7ff');
  }

  function diamond(P, t, snap) {
    const cx = 51, cy = 16, bases = [[cx + 7, cy], [cx, cy - 7], [cx - 7, cy]];
    // base paths
    const path = [[cx, cy + 7], ...bases, [cx, cy + 7]];
    for (let i = 0; i < 4; i++) P.line(path[i][0], path[i][1], path[i + 1][0], path[i + 1][1], '#3a4f6a');
    P.px(cx, cy + 7, '#e8eef6'); P.px(cx - 1, cy + 7, '#e8eef6', .6); P.px(cx + 1, cy + 7, '#e8eef6', .6);
    P.disc(cx, cy, 1, '#2a3a50');
    bases.forEach(([x, y], i) => {
      const on = snap.bases[i], pulse = (Math.floor(t * 5) + i) % 4 === 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (on && d <= 2) P.px(x + dx, y + dy, d === 0 || pulse ? '#fff3b0' : '#ffd23f');
        else if (d === 2) P.px(x + dx, y + dy, '#4a5f7c');
      }
    });
  }

  // One fixed-size effect per sport. Frame positions use integer steps so the
  // same animation can be drawn with HUB75 pixel, line and rectangle calls.
  function scoringPlay(P, league, frame, col, col2) {
    arena(P, league, frame, col, col2);
    if (league === 'MLB') {
      P.rect(52, 15, 12, 8, '#152232');
      P.rect(52, 15, 12, 1, '#ffc16d');
      P.line(57, 7, 57, 15, '#ffc16d');
      P.line(8, 29, 42, 23, '#e4d5ad', .8);
      athlete(P, 5, 16, col, 0);
      const flight = Math.max(0, frame - 3), x = 13 + flight * 2;
      const y = 9 + Math.floor((flight - 14) ** 2 / 20);
      P.line(10, 21, frame < 4 ? 8 : 16, frame < 4 ? 14 : 18, '#e9aa65');
      if (frame >= 3) {
        P.line(x - 5, y + (flight < 14 ? 2 : -1), x, y, col);
        P.disc(x, y, 1, '#fff5dd');
      }
    } else if (league === 'NBA') {
      P.rect(47, 23, 17, 8, '#934c4c');
      P.line(46, 23, 46, 31, '#f9d9ab');
      athlete(P, 8, 17 - (frame < 6 ? Math.min(frame, 6 - frame) : 0), col, 0);
      P.line(54, 11, 54, 19, '#e5ddea');
      P.line(45, 17, 54, 17, '#ff8051');
      P.line(45, 18, 48, 22, '#d3c5d9');
      P.line(53, 18, 50, 22, '#d3c5d9');
      P.line(48, 22, 50, 22, '#d3c5d9');
      const x = Math.min(49, 13 + frame * 2);
      const y = frame < 23 ? 9 + Math.floor((frame - 9) ** 2 / 10) : 29 - (frame - 23);
      P.disc(x, y, 2, '#f89b55'); P.line(x - 1, y + 1, x + 1, y - 1, '#783027');
    } else {
      P.rect(50, 23, 14, 9, '#47365d');
      P.line(50, 23, 50, 31, '#ffffff');
      for (let x = 53; x < 63; x += 4) P.line(x, 28, x + 2, 25, col2, .6);
      const x = Math.min(52, 4 + frame * 2), stride = Math.floor(frame / 2) % 2;
      athlete(P, Math.max(0, x - 15), 18, '#8896ba', 1 - stride);
      athlete(P, x, 17 - stride, col, stride);
      P.rect(x + 5, 20 - stride, 5, 3, '#b97048');
      P.line(x + 6, 21 - stride, x + 8, 21 - stride, '#fff5dd');
    }
  }

  function scoreBurst(P, frame, col, col2) {
    for (let i = 0; i < SCORE_SPARKS.length; i++) {
      const dx = (frame * (i % 3 + 1) + i * 3) % 26;
      const y = 15 + Math.floor(SCORE_SPARKS[i] * (4 + frame) / 9);
      P.rect(28 - dx, y, 2, 1, col); P.rect(34 + dx, 30 - y, 2, 1, col2);
    }
  }

  function sports(P, s) {
    const t = s.sportsReducedMotion ? 0 : s.t || 0;
    const league = s.league || 'NBA', teams = sportsTeams[league], idx = Number(s.team) || 0, team = teams[idx], opp = teams[(idx + 1) % teams.length], view = s.sportsView || 'game';
    const [ab, , col, col2, nick] = team, teamT = s.sportsTeamT ?? 99;
    P.rect(0, 0, W, H, SCORE_BG);

    // Team intro: plays when the owner picks a team.
    if (!s.sportsReducedMotion && view === 'game' && teamT < 1.2) {
      arena(P, league, Math.floor(teamT * 20), col, col2);
      teamBar(P, t, team, league + ' / ' + ab);
      P.rect(0, 11, W, 12, SCORE_BG);
      shout(P, [nick], 12, col, 1);
      const width = Math.min(60, Math.floor(teamT * 100));
      P.rect(2, 26, width, 1, col); P.rect(W - 2 - width, 28, width, 1, col2);
      return;
    }

    if (view === 'offseason') {
      teamBar(P, t, team, league + ' OFFSEASON');
      const k = t % 8, a = s.sportsReducedMotion ? 1 : Math.min(1, (k % 4) * 4, (4 - k % 4) * 4);
      if (k < 4) { shout(P, [nick], 10, col, a); P.center({ NBA: '48-34 RECORD', MLB: '92-70 RECORD', NFL: '11-6 RECORD' }[league], 24, col2, a); }
      else { P.center('SEE YOU', 10, '#ffffff', a); P.center('NEXT SEASON', 17, col, a); P.center('DATE TBA', 24, col2, a * .8); }
      return;
    }
    if (view === 'next') {
      teamBar(P, t, team, league + ' NEXT GAME');
      P.center('SAT 7:30PM', 10, '#ffffff');
      const vs = 'VS ' + opp[0], vx = Math.floor((W - P.textW(vs)) / 2);
      P.text('VS', vx, 17, '#8fa3bd'); P.text(opp[0], vx + 12, 17, opp[2]);
      P.rect(0, 25, W, 7, SCORE_PANEL);
      const tick = 'GAME DAY IN 2 DAYS  *  ' + nick + ' VS ' + opp[4] + '  *  ', tw = P.textW(tick) + 4, o = wrap(t * 13, tw);
      P.text(tick, 2 - o, 26, col); P.text(tick, 2 - o + tw, 26, col);
      return;
    }

    const step = Math.min(s.sportsSnapshot || 0, 3), list = SNAP[league];
    const snap = view === 'final' ? FINAL[league] : list[step], before = view === 'game' && step > 0 ? list[step - 1] : snap;
    const ch = s.sportsReducedMotion ? 99 : s.sportsChangeT ?? 99;
    const mine = snap.s[0] - before.s[0], theirs = snap.s[1] - before.s[1];
    const won = view === 'final' && snap.s[0] > snap.s[1];
    if (view === 'game' && mine > 0 && ch < 3.2) {
      if (ch < 1.4) {
        scoringPlay(P, league, Math.floor(ch * 20), col, col2);
        teamBar(P, t, team, league + ' / ' + ab);
      } else {
        const frame = Math.floor((ch - 1.4) * 20);
        const word = scoreWord(league, mine, snap);
        P.rect(0, 0, W, H, SPORTS_STAGE[league].bg);
        scoreBurst(P, frame, col, col2);
        P.rect(4, 2, 56, 23, SPORTS_STAGE[league].deck);
        const rail = Math.min(W, frame * 6 + 6);
        P.rect(0, 0, rail, 1, col); P.rect(W - rail, 31, rail, 1, col2);
        shout(P, word, word.length === 1 ? 10 : 3, '#f5f7ff', 1);
        P.center('GO ' + nick + '!', 26, col);
      }
      return;
    }
    const stage = SPORTS_STAGE[league];
    P.rect(0, 0, W, H, stage.bg);
    teamBar(P, t, team, view === 'final' ? (won ? nick + ' WIN!' : 'FINAL') : league + ' SCOREBOARD');

    if (league === 'MLB') {
      // Stadium-style board: two score rows, the diamond, and the count.
      const row = (y, tm, v, b, me) => {
        const flash = v !== b && ch < 2.5 ? (1 - ch / 2.5) : 0;
        P.rect(0, y - 1, 37, 9, stage.deck);
        P.rect(0, y - 1, 37, 9, tm[2], (me ? .15 : .05) + flash * .3);
        P.rect(0, y - 1, 2, 10, tm[2], me ? 1 : .45);
        P.text(tm[0], 4, y + 2, me ? tm[2] : mix(tm[2], '#5d6b7d', .5));
        const str = String(v); P.big(str, 35 - P.bigW(str), y, me ? '#ffffff' : '#9aa7b8', me ? tm[2] : '#5d6b7d');
      };
      row(8, team, snap.s[0], before.s[0], true); row(18, opp, snap.s[1], before.s[1], false);
      P.line(38, 8, 38, 30, '#1c2a3d');
      P.rect(40, 8, 24, 18, stage.deck);
      diamond(P, t, snap);
      // inning + count
      P.rect(0, 27, 37, 5, SCORE_PANEL);
      const inn = view === 'final' ? 'FINAL' : (snap.top ? '^' : 'v') + snap.inn;
      P.text(inn, 40, 1 + 26, view === 'final' ? '#ffffff' : col);
      if (view !== 'final') {
        P.text('B', 2, 27 + 0, '#8fa3bd'); for (let i = 0; i < 3; i++) P.rect(6 + i * 3, 28, 2, 3, i < snap.b ? '#5be38a' : '#1f2d40');
        P.text('S', 17, 27, '#8fa3bd'); for (let i = 0; i < 2; i++) P.rect(21 + i * 3, 28, 2, 3, i < snap.k ? '#ffd25e' : '#1f2d40');
        P.text('O', 28, 27, '#8fa3bd'); for (let i = 0; i < 2; i++) P.rect(32 + i * 3, 28, 2, 3, i < snap.o ? '#ff5a5a' : '#1f2d40');
        P.disc(61, 29, 1, '#ff3b3b', .55 + .45 * Math.sin(t * 4));
      }
    } else {
      const half = (x0, tm, v, b, me) => {
        const flash = v !== b && ch < 2.5 ? (1 - ch / 2.5) : 0;
        P.rect(x0, 8, 31, 17, stage.deck);
        P.rect(x0, 8, 31, 17, tm[2], (me ? .21 : .12) + flash * .3);
        P.rect(x0 + 3, 8, 25, 1, tm[2], .8);
        const str = String(v), bx = x0 + Math.floor((31 - P.bigW(str)) / 2);
        P.big(str, bx, 10, '#ffffff', mix('#ffffff', tm[2], .5));
        P.text(tm[0], x0 + Math.floor((31 - P.textW(tm[0])) / 2), 20, tm[2]);
      };
      half(0, team, snap.s[0], before.s[0], true); half(33, opp, snap.s[1], before.s[1], false);
      P.rect(31, 8, 2, 17, SCORE_LINE);
      P.rect(0, 25, W, 7, league === 'NBA' ? '#4c2933' : '#283450');
      if (view === 'game') { P.disc(3, 28, 1, '#ff3b3b', .55 + .45 * Math.sin(t * 4)); P.text(snap.st, 7, 26, '#cbd9e7'); }
      else P.center(snap.st, 26, '#cbd9e7');
      if (view === 'game' && theirs > 0 && ch < 1.5) {
        P.rect(0, 25, W, 7, SCORE_PANEL);
        P.center(opp[0] + ' +' + theirs, 26, opp[2]);
      }
    }
  }

  const stations = {
    clark: ['Clark/Lake', [['Blue', "O'Hare", 3], ['Green', 'Harlem', 7], ['Brown', 'Kimball', 11]]],
    belmont: ['Belmont', [['Red', 'Howard', 2], ['Purple', 'Linden', 5], ['Brown', 'Kimball', 9]]],
    roosevelt: ['Roosevelt', [['Red', '95th/Dan Ryan', 4], ['Orange', 'Midway', 8], ['Green', 'Cottage Grove', 12]]],
  };
  const lineColors = { Blue: '#75bdff', Green: '#8ae0a6', Brown: '#e0b99c', Red: '#ff9296', Purple: '#cfabff', Orange: '#ffb57c' };

  const airportRoutes = {
    ORD: [['DEN','BOS','DTW','SEA'],['LGA','MSP','PHX','SFO']],
    JFK: [['LHR','MIA','LAX','BOS'],['SFO','CDG','ATL','SEA']],
    MIA: [['ATL','DFW','LGA','BOG'],['ORD','PTY','BOS','JFK']],
    LAX: [['HNL','PHX','ORD','SFO'],['SEA','DEN','JFK','SLC']],
  };
  const cities = { DEN:'Denver', BOS:'Boston', DTW:'Detroit', SEA:'Seattle', LGA:'New York',
    MSP:'Minneapolis', PHX:'Phoenix', SFO:'San Francisco', LHR:'London', MIA:'Miami',
    LAX:'Los Angeles', CDG:'Paris', ATL:'Atlanta', DFW:'Dallas', BOG:'Bogotá',
    ORD:'Chicago', PTY:'Panama City', JFK:'New York', HNL:'Honolulu', SLC:'Salt Lake City' };

  // Each sample holds still for ten seconds. The canvas and its caption share one record.
  function travelRecord(s) {
    const frame = Math.floor((s.t || 0) / 10);
    if (s.mode === 'transit') {
      const [station, trains] = stations[s.station] || stations.clark;
      const [line, destination, minutes] = trains[frame % trains.length];
      return { station, line, destination, minutes,
        caption: `Sample · ${station}: ${line} Line to ${destination} in ${minutes} min` };
    }
    const airport = Object.hasOwn(airportRoutes, s.airport) ? s.airport : 'ORD';
    const departing = s.direction === 'departures';
    const index = frame % 4;
    const route = airportRoutes[airport][departing ? 1 : 0][index];
    const flight = ['UA120','AA239','DL358','UA477'][index];
    const status = (departing ? ['Boarding','On time','Delayed','Boarding'] : ['Landed','On time','Delayed','Landed'])[index];
    return { airport, departing, route, flight, status,
      caption: `Sample · ${flight} ${departing ? 'to' : 'from'} ${cities[route]} · ${status}` };
  }

  function transit(P, s) {
    const { line, destination, minutes, station } = travelRecord(s);
    const t = s.t || 0;
    const phase = t % 10;
    const stripe = lineColors[line];
    // A narrow band of warm sky silhouettes the Loop behind the elevated track.
    for (let y = 7; y < 25; y++) {
      P.rect(0, y, W, 1, mix('#70537f', '#f3b183', (y - 7) / 17));
    }
    P.disc(48, 12, 3, '#ffc291');
    for (const [x, roof, width] of [[0,13,6],[6,16,4],[10,10,5],[15,14,6],
      [23,11,4],[28,15,8],[38,14,5],[44,16,8],[55,12,6],[61,15,3]]) {
      P.rect(x, roof, width, 21 - roof, '#594c69');
      for (let wx = x + 1; wx < x + width - 1; wx += 3) P.px(wx, roof + 2, '#c59083');
    }
    P.rect(17, 10, 5, 10, '#393b52');
    P.rect(18, 8, 3, 2, '#393b52');
    P.px(18, 7, '#393b52'); P.px(20, 7, '#393b52');
    P.rect(0, 20, W, 5, '#273347');
    for (let x = -4; x < W; x += 10) {
      P.line(x, 21, x + 5, 25, '#88675e');
      P.line(x + 5, 25, x + 10, 21, '#88675e');
    }
    P.rect(0, 21, W, 1, '#e0a770');

    // Two stainless-steel cars ease into the station, dwell, then pull away.
    const x = Math.round(phase < 3 ? 25 + 10 * ease(phase / 3) :
      phase < 6 ? 35 : 35 + 47 * ((phase - 6) / 4) ** 2);
    for (const car of [x - 28, x]) {
      P.rect(car + 1, 13, 24, 1, '#e3e6db');
      P.rect(car, 14, 26, 6, '#b1c1c6');
      P.rect(car + 1, 15, 24, 2, '#253c50');
      for (const window of [2, 6, 14, 18]) {
        P.rect(car + window, 15, 3, 2, '#ffdaa2');
        P.px(car + window, 15, '#faefd1');
      }
      P.rect(car + 10, 14, 3, 5, '#768c98');
      P.rect(car + 10, 15, 2, 2, '#344b5e');
      P.rect(car, 18, 26, 1, stripe);
      P.rect(car + 2, 20, 3, 1, '#111c2b');
      P.rect(car + 21, 20, 3, 1, '#111c2b');
    }
    P.px(x + 25, 17, '#fff0ab');
    const eta = minutes + ' MIN';
    P.rect(0, 0, W, 7, '#111c29');
    P.text(station, 1, 1, '#f1f5fa');
    P.text(eta, 63 - P.textW(eta), 1, '#ffe1a0');
    P.rect(0, 25, W, 7, '#121d2c');
    P.rect(1, 27, 3, 3, stripe);
    const label = destination.length > 11 ? destination : 'TO ' + destination;
    P.text(label, 7, 26, '#ffffff');
  }

  // Side profile, with a swept tail, cockpit glazing, wing and underwing engine.
  const jetSprite = [
    '...t.............................',
    '...tt............................',
    '...ttt..........ww...............',
    '....ttt..........www.............',
    '....tttt..........wwww...........',
    '..wwttttwwwwwwwwwwwwwwwwwww......',
    'wwwwwwwwwwwwwwwwwwwwwwwwwwwkk....',
    '..sssskskskskskskskskskssssswww..',
    '....aaaaaaaaaaaaawwwwwaaaaaaaaaaw',
    '.......ssssssswwwwwssssssssss....',
    '............wwwww................',
    '..........wwww.kkk...............',
    '........www....ss................',
  ];
  const jetInk = { w:'#fff1da', s:'#abbfc6', a:'#679fbb', t:'#ef815b', k:'#29485f' };

  function airport(P, s) {
    const { airport, departing, route, flight, status } = travelRecord(s);
    const t = s.t || 0, phase = (t % 10) / 10;
    for (let y = 7; y < 25; y++) {
      P.rect(0, y, W, 1, mix('#283d67', '#e5a294', (y - 7) / 17));
    }
    P.disc(52, 12, 2, '#ffdcc0');
    P.rect(0, 22, W, 3, '#293951');
    // Terminal concourse and a backlit control tower on the far runway.
    P.rect(0, 19, 21, 4, '#39465e');
    P.line(0, 18, 13, 18, '#6b6377');
    for (let x = 1; x < 20; x += 3) P.rect(x, 20, 2, 1, '#e3b791');
    P.rect(54, 15, 2, 7, '#505066');
    P.rect(52, 13, 6, 2, '#69a7b9');
    P.rect(51, 12, 8, 1, '#34455d');
    P.px(55, 11, '#ffc397');
    for (let x = 1; x < W; x += 6) P.px(x, 24, '#a1dae5');
    const left = Math.round(7 + 23 * phase);
    const top = Math.round(departing ? 11 - 4 * phase : 7 + 4 * phase);
    jetSprite.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ink = jetInk[row[x]];
        if (ink) P.px(left + x, top + y, ink);
      }
    });
    P.rect(0, 0, W, 7, '#111b30');
    P.text(flight, 1, 1, '#fff4de');
    P.text(status, 63 - P.textW(status), 1, '#ffe2aa');
    P.rect(0, 25, W, 7, '#131d30');
    P.text(departing ? airport : route, 5, 26, '#ffffff');
    P.line(21, 28, 41, 28, '#8191a9');
    P.line(39, 26, 41, 28, '#f7ca98');
    P.line(39, 30, 41, 28, '#f7ca98');
    P.text(departing ? route : airport, 47, 26, '#ffffff');
  }

  // ---------------------------------------------------------------- entry
  const schemes = { cosmic: ['#bf91ff', '#57eaff'], sunset: ['#ff9960', '#ffe27e'], lagoon: ['#54edbc', '#88d7ff'] };
  function draw(canvas, s) {
    if (!canvas) return;
    const c = canvas.getContext('2d'); c.imageSmoothingEnabled = false;
    const P = painter(c), st = { ...s, colors: schemes[s.palette] || schemes.cosmic };
    if (st.t == null) st.t = (s.frame || 0) / 8;
    P.rect(0, 0, W, H, '#060c1d');
    if (st.mode === 'weather') weather(P, st);
    else if (st.mode === 'park') park(P, st);
    else if (st.mode === 'sports') sports(P, st);
    else if (st.mode === 'transit') transit(P, st);
    else if (st.mode === 'airport') airport(P, st);
  }
  return { draw, sample, travelRecord, PLACES, SCENES, CONDITIONS, RIDES: RIDES.map(r => r.name), sportsTeams };
})();
