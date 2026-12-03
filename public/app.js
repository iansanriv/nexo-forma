'use strict';
(() => {
  const el = id => document.getElementById(id);
  const M = window.NexoMatrix;
  if (!M) return;

  // ------------------------------------------------------------ animation clock
  // One shared clock that only advances while motion is allowed and the tab is visible.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches, clock = 0, lastReal = performance.now();
  const tick = () => { const now = performance.now(), dt = Math.min(.1, (now - lastReal) / 1000); lastReal = now; if (!paused && !document.hidden) clock += dt; return clock; };

  // ------------------------------------------------------------ small canvases around the page
  // [canvas id, state] - each one animates on its own.
  const HERO = [['anchorage', 'snow'], ['honolulu', 'sunrise'], ['phoenix', 'sun'], ['nyc', 'night'], ['wichita', 'storm'], ['vegas', 'sunset'], ['anchorage', 'night']];
  const minis = [...document.querySelectorAll('canvas[data-place]')];
  let heroMode = 'weather';
  let heroStarted = 0;
  const heroDetails = {
    weather: ['Weather Display', 'Animated scenery and conditions'],
    park: ['Park Day', 'Trip countdown with fireworks'],
    sports: ['Sports Fan', 'MLB / NBA / NFL sample games'],
    transit: ['Chicago Trains', 'Next trains by line'],
    airport: ['Airport', 'Arrivals and departures'],
  };
  const heroButtons = [...document.querySelectorAll('[data-hero-mode]')];
  for (const button of heroButtons) {
    button.addEventListener('click', () => {
      heroMode = button.dataset.heroMode;
      heroStarted = clock;
      for (const item of heroButtons) item.setAttribute('aria-pressed', String(item === button));
      const [title, detail] = heroDetails[heroMode];
      const caption = document.createElement('span');
      caption.textContent = detail;
      el('hero-caption').replaceChildren(title, caption);
      const link = el('hero-preview-link');
      link.dataset.openMode = heroMode;
      link.setAttribute('aria-label', 'Try ' + title);
    });
  }
  const SPORTS_REEL = ['MLB', 'NBA', 'NFL'];
  function sportsReel(t, league = SPORTS_REEL[Math.floor(t / 12) % SPORTS_REEL.length]) {
    const age = t % 12;
    const scoreAt = league === 'NBA' ? 1 : 2;
    const times = scoreAt === 1 ? [0, 4, 8, 10] : [0, 2, 5, 10];
    const snapshot = age >= times[3] ? 3 : age >= times[2] ? 2 : age >= times[1] ? 1 : 0;
    return {
      mode: 'sports', league, team: 0, t: age, sportsSnapshot: snapshot,
      sportsChangeT: snapshot && !paused ? age - times[snapshot] : 99,
      sportsReducedMotion: paused
    };
  }
  function drawStatic(t, palette) {
    const once = canvas => {
      if (!canvas || (painted.has(canvas) && !visible.has(canvas))) return false;
      painted.add(canvas);
      return true;
    };
    const heroTime = t - heroStarted;
    const heroIdx = Math.floor(heroTime / 6) % HERO.length;
    const carnival = { mode: 'park', parkView: 'countdown', msLeft: 24 * 86400000 - t % 60 * 1000, t: t % 7, palette };
    const heroState = {
      weather: { ...window.NexoWeatherPreview(heroTime), t, palette },
      park: { ...carnival, t: heroTime % 7 },
      sports: sportsReel(heroTime),
      transit: { mode: 'transit', station: 'clark', t: heroTime },
      airport: { mode: 'airport', airport: 'ORD', direction: 'arrivals', t: heroTime },
    };
    if (once(el('hero-matrix'))) {
      const state = heroState[heroMode];
      M.draw(el('hero-matrix'), state);
      if (heroMode === 'transit' || heroMode === 'airport') {
        const caption = el('hero-caption').querySelector('span');
        const detail = M.travelRecord(state).caption;
        if (caption.textContent !== detail) caption.textContent = detail;
      }
    }
    for (const c of minis) {
      if (!visible.has(c) && painted.has(c)) continue;
      painted.add(c);
      M.draw(c, { mode: 'weather', place: c.dataset.place, condition: c.dataset.condition, t: t + Number(c.dataset.offset || 0), sceneT: 9, page: 0, palette, now: new Date() });
    }
    if (once(el('weather-card-matrix'))) M.draw(el('weather-card-matrix'), { mode: 'weather', place: 'anchorage', condition: 'snow', t, sceneT: 9, page: 0, palette, now: new Date() });
    if (once(el('park-card-matrix'))) M.draw(el('park-card-matrix'), carnival);
    if (once(el('sports-card-matrix'))) M.draw(el('sports-card-matrix'), sportsReel(t));
  }
  // Only animate canvases that are on screen.
  const visible = new Set(), painted = new WeakSet();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))) : null;
  for (const c of [...minis, el('hero-matrix'), el('weather-card-matrix'), el('park-card-matrix'), el('sports-card-matrix')]) { if (!c) continue; if (io) io.observe(c); else visible.add(c); }

  const panel = el('display-panel');
  if (!panel) { const loop = () => { drawStatic(tick(), 'cosmic'); requestAnimationFrame(loop); }; requestAnimationFrame(loop); return; }

  // ------------------------------------------------------------ main demo state
  let mode = 'weather', describeAt = 0;
  const tabs = [...document.querySelectorAll('[data-mode]')];

  // Weather
  const SLIDES = [
    ['anchorage', 'snow', 0, 'Snowfall · Anchorage, AK'],
    ['phoenix', 'sun', 0, 'Desert sun · Phoenix, AZ'],
    ['honolulu', 'sunrise', 0, 'Sunrise on the coast · Honolulu, HI'],
    ['nyc', 'rain', 0, 'Rain in the city · New York, NY'],
    ['wichita', 'storm', 0, 'Prairie thunderstorm · Wichita, KS'],
    ['vegas', 'sunset', 0, 'Desert sunset · Las Vegas, NV'],
    ['anchorage', 'night', 0, 'Northern lights · Anchorage, AK'],
    ['chicago', 'fog', 0, 'Morning fog · Chicago, IL'],
    ['honolulu', 'cloudy', 0, 'Clouds over the beach · Honolulu, HI'],
    ['honolulu', 'sun', 1, 'Feels like, humidity & wind'],
    ['nyc', 'rain', 2, 'Rain chances, next four hours'],
    ['denver', 'sun', 3, 'Today’s high & low']
  ];
  const W = { slide: 0, place: 'anchorage', condition: 'snow', page: 0, sceneAt: 0, pageAt: 0, cycleAt: 0, view: 'tour' };
  const placeSel = el('weather-place'), condSel = el('weather-condition'), viewSel = el('weather-page');
  placeSel.replaceChildren(...Object.entries(M.PLACES).map(([k, p]) => new Option(`${p.label} · ${p.coast || M.SCENES[p.scene]}`, k)));
  condSel.replaceChildren(...Object.entries(M.CONDITIONS).map(([k, v]) => new Option(v, k)));
  function syncWeatherControls() { placeSel.value = W.place; condSel.value = W.condition; }
  function showSlide(i) {
    W.slide = (i + SLIDES.length) % SLIDES.length;
    const [place, condition, page, label] = SLIDES[W.slide];
    if (place !== W.place || condition !== W.condition) W.sceneAt = clock;
    Object.assign(W, { place, condition, page, pageAt: clock, cycleAt: clock });
    el('weather-slide-label').textContent = `${W.slide + 1} / ${SLIDES.length} · ${label}`;
    syncWeatherControls(); describeSoon();
  }
  el('weather-prev').addEventListener('click', () => { viewSel.value = 'tour'; W.view = 'tour'; showSlide(W.slide - 1); });
  el('weather-next').addEventListener('click', () => { viewSel.value = 'tour'; W.view = 'tour'; showSlide(W.slide + 1); });
  function manual(label) {
    if (W.view === 'tour') { W.view = 'auto'; viewSel.value = 'auto'; W.page = 0; }
    W.sceneAt = clock; W.pageAt = clock; W.cycleAt = clock;
    el('weather-slide-label').textContent = label; describeSoon();
  }
  placeSel.addEventListener('change', () => { W.place = placeSel.value; const p = M.PLACES[W.place]; manual(`${p.label} gets the ${M.SCENES[p.scene].toLowerCase()} scenery`); });
  condSel.addEventListener('change', () => { W.condition = condSel.value; manual(`${M.CONDITIONS[W.condition]} · ${M.PLACES[W.place].label}`); });
  viewSel.addEventListener('change', () => {
    W.view = viewSel.value;
    if (W.view === 'tour') { showSlide(0); return; }
    W.page = W.view === 'auto' ? 0 : Number(W.view); W.pageAt = clock; W.cycleAt = clock;
    el('weather-slide-label').textContent = 'Your weather, your view'; describeSoon();
  });

  // Park Day (countdown + wait times in one program)
  const P = { view: 'auto', ride: 0, rideAt: 0, waits: [35, 20, 45, 25], prev: [35, 20, 45, 25], changeAt: -99, updated: false };
  const dateIn = el('trip-date'), parkViewSel = el('park-view'), ridePick = el('ride-picker');
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = new Date();
  dateIn.min = ymd(today); dateIn.max = '2099-12-31'; dateIn.value = ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 50));
  ridePick.replaceChildren(...M.RIDES.map((n, i) => new Option(n.replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase()), String(i))));
  function msLeft() {
    if (!dateIn.value || !dateIn.validity.valid) return null;
    const [y, m, d] = dateIn.value.split('-').map(Number);
    return new Date(y, m - 1, d).getTime() - Date.now();
  }
  function parkView() {
    if (P.view !== 'auto') return P.view;
    const ms = msLeft(); return ms != null && ms <= 0 ? 'parkday' : 'countdown';
  }
  function showRide(i) { P.ride = (i + 4) % 4; P.rideAt = clock; P.updated = false; ridePick.value = String(P.ride); describeSoon(); }
  dateIn.addEventListener('input', describeSoon);
  parkViewSel.addEventListener('change', () => { P.view = parkViewSel.value; P.rideAt = clock; describeSoon(); });
  ridePick.addEventListener('change', () => { if (P.view === 'countdown') { P.view = 'parkday'; parkViewSel.value = 'parkday'; } showRide(Number(ridePick.value)); });

  // Sports
  const leagueInput = el('sports-league'), teamInput = el('sports-team'), sportViewInput = el('sports-view');
  const bundleInputs = [...document.querySelectorAll('[data-extra-program]')];
  const programNames = { MLB: 'MLB', NBA: 'NBA', NFL: 'NFL', weather: 'Weather', park: 'Park Day' };
  const bundle = { programs: [], started: 0, offset: 0 };
  const favoriteTeams = {};
  const SP = { snapshot: 0, ticks: 0, changeAt: -99, teamAt: -99 };
  function populateTeams() {
    teamInput.replaceChildren(...M.sportsTeams[leagueInput.value].map((team, i) => new Option(team[1], String(i))));
    teamInput.value = favoriteTeams[leagueInput.value] || '0';
  }
  populateTeams();
  function syncBundle() {
    const primary = leagueInput.value;
    for (const input of bundleInputs) input.disabled = input.dataset.extraProgram === primary;
    bundle.programs = [primary, ...bundleInputs.filter(input => input.checked && !input.disabled).map(input => input.dataset.extraProgram)];
    bundle.started = clock;
    bundle.offset = 0;
    el('sports-next-program').hidden = bundle.programs.length < 2;
    el('sports-update').hidden = sportViewInput.value !== 'game' || bundle.programs.length > 1;
  }
  function activeProgram(t) {
    const elapsed = t - bundle.started;
    const index = (bundle.offset + Math.floor(elapsed / 12)) % bundle.programs.length;
    return { id: bundle.programs[index], index, age: elapsed % 12 };
  }
  function bundleState(base, program) {
    const { id, age } = program;
    if (id === 'weather') return { ...base, mode: 'weather', place: W.place, condition: W.condition, sceneT: age, page: W.page };
    if (id === 'park') return { ...base, mode: 'park', parkView: parkView(), msLeft: msLeft() ?? 24 * 86400000, ride: P.ride, rideT: age, waits: P.waits, prevWaits: P.waits };
    const view = id === leagueInput.value ? sportViewInput.value : 'game';
    return { ...base, ...sportsReel(age, id), sportsView: view, team: favoriteTeams[id] || 0, sportsTeamT: age };
  }
  for (const input of bundleInputs) input.addEventListener('change', syncBundle);
  el('sports-next-program').addEventListener('click', () => {
    bundle.offset = (activeProgram(clock).index + 1) % bundle.programs.length;
    bundle.started = clock;
    describeSoon();
  });
  function updateSports() {
    SP.snapshot = 0; SP.ticks = clock; SP.changeAt = -99;
    const view = sportViewInput.value;
    el('sports-description').textContent = {
      game: 'Your team leads the board in its colors. Watch for a home run, a three-pointer, or a touchdown. Use Next score update to advance the sample game.',
      next: 'Between games: the next matchup and local start time. This preview uses a fictional time.',
      final: 'After the game: the final result stays on display. Sample result shown.',
      offseason: 'Your team stays on screen: a sample season record alternates with the next-season view. Unannounced dates show as TBA.'
    }[view];
    syncBundle();
    describeSoon();
  }
  function nextScore() { if (SP.snapshot < 3) { SP.snapshot++; SP.changeAt = clock; } else { SP.snapshot = 0; SP.changeAt = -99; } SP.ticks = clock; describeSoon(); }
  el('sports-update').addEventListener('click', nextScore);
  leagueInput.addEventListener('change', () => { populateTeams(); updateSports(); SP.teamAt = clock; });
  teamInput.addEventListener('change', () => { favoriteTeams[leagueInput.value] = teamInput.value; updateSports(); SP.teamAt = clock; });
  sportViewInput.addEventListener('change', updateSports);
  updateSports();

  const travelState = () => ({
    station: el('transit-station').value,
    airport: el('airport-code').value,
    direction: el('airport-view').value,
  });
  for (const id of ['transit-station', 'airport-code', 'airport-view']) {
    el(id).addEventListener('change', describeSoon);
  }

  // ------------------------------------------------------------ tabs + copy
  const COPY = {
    weather: ['A forecast that feels like home.', 'Explore sample weather on the Pacific coast of Hawaii, in snowy Alaska, and under the Arizona sun.'],
    park: ['Count down. Then go.', 'One program for the whole trip. Before your visit it counts the days with fireworks and a spinning Ferris wheel. On park day it switches to ride waits, each with its own little animated scene.'],
    sports: ['Your team. Your colors. Your scoreboard.', 'Choose MLB, NBA, or NFL. Follow the game on the scoreboard, then watch it come alive when your team scores.'],
    transit: ['The next train at a glance.', "Choose a station to see each train's line, destination and arrival time."],
    airport: ['A flight board for your desk.', 'Choose an airport and arrivals or departures. Each sample shows one flight, its route and its status.']
  };
  function setMode(next) {
    mode = next; panel.dataset.mode = mode; panel.setAttribute('aria-labelledby', 'tab-' + mode);
    for (const tab of tabs) { const on = tab.dataset.mode === mode; tab.setAttribute('aria-selected', String(on)); tab.tabIndex = on ? 0 : -1; }
    for (const name of ['weather', 'park', 'sports', 'transit', 'airport']) el(name + '-controls').hidden = name !== mode;
    el('mode-heading').textContent = COPY[mode][0]; el('mode-description').textContent = COPY[mode][1];
    el('demo-status').textContent = tabs.find(t => t.dataset.mode === mode).textContent + ' preview selected.';
    if (mode === 'park') P.rideAt = clock;
    if (mode === 'sports') { SP.ticks = clock; SP.teamAt = clock; syncBundle(); }
    describeSoon();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
    tab.addEventListener('keydown', e => {
      const n = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
      if (n !== undefined) { e.preventDefault(); tabs[n].focus(); setMode(tabs[n].dataset.mode); }
    });
  });
  document.querySelectorAll('[data-open-mode]').forEach(a => a.addEventListener('click', () => {
    setMode(a.dataset.openMode);
    if (a.dataset.openPlace) { W.place = a.dataset.openPlace; W.condition = a.dataset.openCondition || W.condition; manual(`${M.PLACES[W.place].label} · ${M.CONDITIONS[W.condition]}`); syncWeatherControls(); }
  }));
  document.querySelectorAll('button[data-palette]').forEach(b => b.addEventListener('click', () => {
    panel.dataset.palette = b.dataset.palette;
    document.querySelectorAll('button[data-palette]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  }));
  function updateMotion() {
    panel.classList.toggle('is-paused', paused);
    el('motion-toggle').setAttribute('aria-pressed', String(paused));
    el('motion-toggle').textContent = paused ? 'Play animation' : 'Pause animation';
  }
  el('motion-toggle').addEventListener('click', () => { paused = !paused; updateMotion(); });
  reduced.addEventListener('change', e => { paused = e.matches; updateMotion(); });

  // ------------------------------------------------------------ screen-reader description (throttled)
  function describeSoon() { describeAt = 0; }
  function describe() {
    const canvas = el('led-canvas'); let text = '';
    if (mode === 'weather') {
      const s = M.sample(W.place, W.condition), p = M.PLACES[W.place];
      text = `Weather for ${p.label}, ${p.coast || M.SCENES[p.scene]} scenery. ${M.CONDITIONS[W.condition]}, ${s.temp} degrees. ${['Current conditions', 'Feels like, humidity and wind', 'Rain chances for the next four hours', 'Today’s high and low'][W.page]}. Sample data.`;
    } else if (mode === 'park') {
      const v = parkView(), ms = msLeft();
      text = v === 'countdown' ? (ms == null ? 'Choose a date to start the countdown.' : `${Math.max(1, Math.ceil(ms / 86400000))} days until park day.`) : `${M.RIDES[P.ride]}: ${P.waits[P.ride]} minute sample wait.`;
    } else if (mode === 'transit' || mode === 'airport') {
      text = M.travelRecord({ mode, ...travelState(), t: clock }).caption;
    } else {
      const { id } = activeProgram(clock);
      const team = M.sportsTeams[id]?.[favoriteTeams[id] || 0];
      text = team ? `${id} scoreboard for ${team[1]}, sample data.` : `${programNames[id]} bundle preview, sample data.`;
    }
    canvas.setAttribute('aria-label', '64 by 32 LED matrix. ' + text);
  }

  // ------------------------------------------------------------ frame loop (~30 fps)
  let lastDraw = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastDraw < 32) return; lastDraw = now;
    const t = tick(), palette = panel.dataset.palette;
    // timed behaviour
    if (!paused) {
      if (mode === 'weather') {
        if (W.view === 'tour' && t - W.cycleAt >= 8) showSlide(W.slide + 1);
        else if (W.view === 'auto' && t - W.cycleAt >= 7) { W.page = (W.page + 1) % 4; W.pageAt = t; W.cycleAt = t; }
      }
      if (mode === 'park' && parkView() === 'parkday') {
        const rt = t - P.rideAt;
        if (!P.updated && rt > 3.5) {
          // A sample "live" update on the ride being shown.
          P.updated = true; P.prev = P.waits.slice();
          const d = (Math.random() < .5 ? -1 : 1) * 5; P.waits[P.ride] = Math.max(5, Math.min(90, P.waits[P.ride] + d)); P.changeAt = t;
        }
        if (rt > 8) showRide(P.ride + 1);
      }
      if (mode === 'sports' && bundle.programs.length === 1 && sportViewInput.value === 'game' && SP.snapshot < 3 && t - SP.ticks >= 6) nextScore();
    }
    const base = { palette, t, now: new Date() };
    let state;
    if (mode === 'weather') {
      const prog = W.view === 'tour' ? (t - W.cycleAt) / 8 : W.view === 'auto' ? (t - W.cycleAt) / 7 : null;
      state = { ...base, mode, place: W.place, condition: W.condition, page: W.page, sceneT: t - W.sceneAt, pageT: t - W.pageAt, progress: prog == null ? null : Math.min(1, prog) };
    } else if (mode === 'park') {
      state = { ...base, mode, parkView: parkView(), msLeft: msLeft(), ride: P.ride, rideT: t - P.rideAt, waits: P.waits, prevWaits: P.prev, changeT: t - P.changeAt };
    } else if (mode === 'transit' || mode === 'airport') {
      state = { ...base, mode, ...travelState() };
    } else {
      const program = activeProgram(t);
      const inBundle = bundle.programs.length > 1;
      const status = inBundle ? `Showing ${programNames[program.id]} (${program.index + 1} of ${bundle.programs.length})` : '';
      const statusEl = el('sports-program-status');
      if (statusEl.textContent !== status) statusEl.textContent = status;
      state = inBundle ? bundleState(base, program) : {
        ...base, mode, league: leagueInput.value, team: teamInput.value, sportsView: sportViewInput.value,
        sportsSnapshot: SP.snapshot, sportsChangeT: t - SP.changeAt, sportsTeamT: t - SP.teamAt, sportsReducedMotion: paused
      };
    }
    M.draw(el('led-canvas'), state);
    drawStatic(t, 'cosmic');
    if (now - describeAt > 1500) { describeAt = now; describe(); }
  }

  showSlide(0); updateMotion(); setMode('weather');
  requestAnimationFrame(frame);
})();
