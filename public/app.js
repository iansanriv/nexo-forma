'use strict';
<<<<<<< Updated upstream
(()=>{
 const el=id=>document.getElementById(id),panel=el('display-panel');if(!panel)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let mode='weather',ride=0,frame=0,paused=reduced.matches,lastCycle=Date.now(),weatherPage=0;
 const slides=[['sunrise',0,'Sunrise'],['sun',0,'Sunny palms & birds'],['sun',1,'Current readings'],['rain',0,'Passing showers'],['storm',0,'Thunderstorm'],['sunset',0,'Sunset'],['night',0,'Night sky'],['rain',2,'Hourly rain forecast']];let slide=0,sportsSnapshot=0,sportsTicks=0;
 const tabs=[...document.querySelectorAll('[data-mode]')];
 function populateTeams(){el('sports-team').replaceChildren(...NexoMatrix.sportsTeams[el('sports-league').value].map((team,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=team[1];return option;}));}
 populateTeams();
 const today=new Date(),dateString=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 el('trip-date').min=dateString(today);el('trip-date').max='2099-12-31';el('trip-date').value=dateString(new Date(today.getFullYear(),today.getMonth(),today.getDate()+50));
 function days(){const raw=el('trip-date').value;if(!raw||!el('trip-date').validity.valid)return '--';const p=raw.split('-').map(Number),n=new Date();return Math.max(0,Math.round((Date.UTC(p[0],p[1]-1,p[2])-Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()))/86400000));}
 function render(){
  const state={mode,ride,frame,palette:panel.dataset.palette,condition:el('weather-condition').value,page:weatherPage,days:days(),now:new Date(),league:el('sports-league').value,team:el('sports-team').value,sportsSnapshot,sportsView:el('sports-view').value};
  NexoMatrix.draw(el('led-canvas'),state);
  NexoMatrix.draw(el('hero-matrix'),{...state,mode:'weather',condition:mode==='weather'?state.condition:'sun',page:0});
  NexoMatrix.draw(el('weather-card-matrix'),{...state,mode:'weather',condition:'rain',page:0});
  NexoMatrix.draw(el('park-card-matrix'),{...state,mode:'rides',ride:0});
  const descriptions={weather:`Local time ${state.now.toLocaleTimeString()}. Weather sample: ${state.condition}. ${['Current conditions','Feels like, humidity and wind','Rain probability for the next four hours','Today'][weatherPage]}.`,rides:`${['Space Mountain: 35','Jungle Cruise: 20','Big Thunder Mountain: 45'][ride]} minute sample wait.`,countdown:state.days==='--'?'Choose a valid future date.':`${state.days} days until your selected date.`,sports:`${state.league} concept for ${NexoMatrix.sportsTeams[state.league][state.team][1]}. ${state.sportsView==='offseason'?'Offseason team record and next-season view with sample data.':state.sportsView+' with fictional sample data.'}`};
  el('led-canvas').setAttribute('aria-label','64 by 32 LED matrix. '+descriptions[mode]);
 }
 function setMode(next){mode=next;lastCycle=Date.now();panel.dataset.mode=mode;panel.setAttribute('aria-labelledby','tab-'+mode);for(const tab of tabs){const active=tab.dataset.mode===mode;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}for(const name of ['weather','rides','countdown','sports'])el(name+'-controls').hidden=name!==mode;
  const copy={weather:['A forecast with a little character.','Watch the full weather slideshow, or select a scene. Sunrise, birds, swaying palms, showers, storms, and night skies bring the matrix to life.'],rides:['A little closer to the magic.','A star trail, a river cruise, a runaway train. Tiny pixel scenes beside sample attraction wait times.'],countdown:['Make the waiting part fun.','Pick your date. A tiny castle and pixel fireworks give your next adventure a place to shine.'],sports:['Your team. Your little scoreboard.','Your team colors, a clear score, and the latest reported game status. Between seasons, keep your team and its season record on display.']};el('mode-heading').textContent=copy[mode][0];el('mode-description').textContent=copy[mode][1];el('demo-status').textContent=tabs.find(t=>t.dataset.mode===mode).textContent+' preview selected.';render();
 }
 tabs.forEach((tab,i)=>{tab.addEventListener('click',()=>setMode(tab.dataset.mode));tab.addEventListener('keydown',e=>{const next={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];if(next!==undefined){e.preventDefault();tabs[next].focus();setMode(tabs[next].dataset.mode);}});});
 document.querySelectorAll('[data-open-mode]').forEach(a=>a.addEventListener('click',()=>setMode(a.dataset.openMode)));
 el('ride-picker').addEventListener('change',()=>{ride=Number(el('ride-picker').value);lastCycle=Date.now();render();});
 el('trip-date').addEventListener('input',render);
 function updateSports(){frame=0;sportsSnapshot=0;sportsTicks=0;const view=el('sports-view').value;el('sports-update').hidden=view!=='game';el('sports-description').textContent={game:'Sample score snapshots arrive every 15 seconds, then hold after the fourth update. The game clock stays at its reported value between updates, including stoppages.',next:'Between games: show the next scheduled matchup and local start time. This preview uses a fictional time.',final:'After the game: keep the final result on display. Sample result shown.',offseason:'Your team stays on screen: a sample season record alternates with the next-season view. Unannounced dates show as TBA.'}[view];render();}
 el('sports-update').addEventListener('click',()=>{sportsSnapshot=(sportsSnapshot+1)%4;sportsTicks=0;render();});
 el('sports-league').addEventListener('change',()=>{populateTeams();updateSports();});el('sports-team').addEventListener('change',updateSports);el('sports-view').addEventListener('change',updateSports);
 updateSports();
 function showSlide(index){frame=0;slide=(index+slides.length)%slides.length;const [condition,page,label]=slides[slide];el('weather-condition').value=condition;weatherPage=page;el('weather-slide-label').textContent=`${slide+1} / ${slides.length} - ${label}`;lastCycle=Date.now();render();}
 el('weather-prev').addEventListener('click',()=>{el('weather-page').value='tour';showSlide(slide-1);});el('weather-next').addEventListener('click',()=>{el('weather-page').value='tour';showSlide(slide+1);});
 el('weather-condition').addEventListener('change',()=>{el('weather-page').value='0';weatherPage=0;el('weather-slide-label').textContent='Manual weather preview';lastCycle=Date.now();render();});
 el('weather-page').addEventListener('change',()=>{if(el('weather-page').value==='tour'){showSlide(0);return;}el('weather-slide-label').textContent='Selected weather views';weatherPage=el('weather-page').value==='auto'?0:Number(el('weather-page').value);lastCycle=Date.now();render();});
 document.querySelectorAll('button[data-palette]').forEach(button=>button.addEventListener('click',()=>{panel.dataset.palette=button.dataset.palette;document.querySelectorAll('button[data-palette]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));render();}));
 function updateMotion(){panel.classList.toggle('is-paused',paused);el('motion-toggle').setAttribute('aria-pressed',String(paused));el('motion-toggle').textContent=paused?'Play animation':'Pause animation';}
 el('motion-toggle').addEventListener('click',()=>{paused=!paused;lastCycle=Date.now();updateMotion();});reduced.addEventListener('change',e=>{paused=e.matches;updateMotion();});
 setInterval(()=>{if(document.hidden)return;if(!paused){frame++;if(mode==='sports'&&el('sports-view').value==='game'){sportsTicks++;if(sportsTicks>=120){sportsSnapshot=Math.min(3,sportsSnapshot+1);sportsTicks=0;}}if(Date.now()-lastCycle>=10000){if(mode==='rides'){ride=(ride+1)%3;el('ride-picker').value=String(ride);}if(mode==='weather'&&el('weather-page').value==='tour')showSlide(slide+1);if(mode==='weather'&&el('weather-page').value==='auto')weatherPage=(weatherPage+1)%4;lastCycle=Date.now();}}render();},125);
 showSlide(0);updateMotion();render();
=======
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
  const HERO = [['yabucoa', 'sunrise'], ['anchorage', 'snow'], ['phoenix', 'sun'], ['nyc', 'night'], ['wichita', 'storm'], ['vegas', 'sunset'], ['anchorage', 'night']];
  const minis = [...document.querySelectorAll('canvas[data-place]')];
  function drawStatic(t, palette) {
    const heroIdx = Math.floor(t / 6) % HERO.length, heroT = t % 6;
    M.draw(el('hero-matrix'), { mode: 'weather', place: HERO[heroIdx][0], condition: HERO[heroIdx][1], t, sceneT: heroT + 3, page: 0, palette, now: new Date() });
    for (const c of minis) {
      if (!visible.has(c) && painted.has(c)) continue;
      painted.add(c);
      M.draw(c, { mode: 'weather', place: c.dataset.place, condition: c.dataset.condition, t: t + Number(c.dataset.offset || 0), sceneT: 9, page: 0, palette, now: new Date() });
    }
    const once = c => { if (!c || (painted.has(c) && !visible.has(c))) return false; painted.add(c); return true; };
    if (once(el('weather-card-matrix'))) M.draw(el('weather-card-matrix'), { mode: 'weather', place: 'anchorage', condition: 'snow', t, sceneT: 9, page: 0, palette, now: new Date() });
    if (once(el('park-card-matrix'))) M.draw(el('park-card-matrix'), { mode: 'park', parkView: 'parkday', ride: Math.floor(t / 7) % 4, rideT: t % 7, t, waits: [35, 20, 45, 25], palette });
  }
  // Only animate canvases that are on screen.
  const visible = new Set(), painted = new WeakSet();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))) : null;
  for (const c of [...minis, el('weather-card-matrix'), el('park-card-matrix')]) { if (!c) continue; if (io) io.observe(c); else visible.add(c); }

  const panel = el('display-panel');
  if (!panel) { const loop = () => { drawStatic(tick(), 'cosmic'); requestAnimationFrame(loop); }; requestAnimationFrame(loop); return; }

  // ------------------------------------------------------------ main demo state
  let mode = 'weather', describeAt = 0;
  const tabs = [...document.querySelectorAll('[data-mode]')];

  // Weather
  const SLIDES = [
    ['yabucoa', 'sunrise', 0, 'Sunrise on the coast · Yabucoa, PR'],
    ['phoenix', 'sun', 0, 'Desert sun · Phoenix, AZ'],
    ['anchorage', 'snow', 0, 'Snowfall · Anchorage, AK'],
    ['nyc', 'rain', 0, 'Rain in the city · New York, NY'],
    ['wichita', 'storm', 0, 'Prairie thunderstorm · Wichita, KS'],
    ['vegas', 'sunset', 0, 'Desert sunset · Las Vegas, NV'],
    ['anchorage', 'night', 0, 'Northern lights · Anchorage, AK'],
    ['chicago', 'fog', 0, 'Morning fog · Chicago, IL'],
    ['honolulu', 'cloudy', 0, 'Clouds over the beach · Honolulu, HI'],
    ['yabucoa', 'sun', 1, 'Feels like, humidity & wind'],
    ['nyc', 'rain', 2, 'Rain chances, next four hours'],
    ['denver', 'sun', 3, 'Today’s high & low']
  ];
  const W = { slide: 0, place: 'yabucoa', condition: 'sunrise', page: 0, sceneAt: 0, pageAt: 0, cycleAt: 0, view: 'tour' };
  const placeSel = el('weather-place'), condSel = el('weather-condition'), viewSel = el('weather-page');
  placeSel.replaceChildren(...Object.entries(M.PLACES).map(([k, p]) => new Option(`${p.label} · ${M.SCENES[p.scene]}`, k)));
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
  const SP = { snapshot: 0, ticks: 0, changeAt: -99 };
  function populateTeams() { el('sports-team').replaceChildren(...M.sportsTeams[el('sports-league').value].map((team, i) => new Option(team[1], String(i)))); }
  populateTeams();
  function updateSports() {
    SP.snapshot = 0; SP.ticks = clock; SP.changeAt = -99;
    const view = el('sports-view').value; el('sports-update').hidden = view !== 'game';
    el('sports-description').textContent = {
      game: 'A new reported score arrives every 15 seconds in this preview, then holds after the fourth update. The game clock stays at its reported value between updates.',
      next: 'Between games: the next matchup and local start time. This preview uses a fictional time.',
      final: 'After the game: the final result stays on display. Sample result shown.',
      offseason: 'Your team stays on screen: a sample season record alternates with the next-season view. Unannounced dates show as TBA.'
    }[view];
    describeSoon();
  }
  function nextScore() { if (SP.snapshot < 3) { SP.snapshot++; SP.changeAt = clock; } else { SP.snapshot = 0; SP.changeAt = -99; } SP.ticks = clock; describeSoon(); }
  el('sports-update').addEventListener('click', nextScore);
  el('sports-league').addEventListener('change', () => { populateTeams(); updateSports(); });
  el('sports-team').addEventListener('change', updateSports); el('sports-view').addEventListener('change', updateSports);
  updateSports();

  // ------------------------------------------------------------ tabs + copy
  const COPY = {
    weather: ['A forecast that feels like home.', 'Sunrise on the Caribbean, snowfall in Alaska, desert sun in Arizona. The scenery follows where the display lives, and the live weather plays on top.'],
    park: ['Count down. Then go.', 'One program for the whole trip. Before your visit it counts the days with fireworks and a spinning Ferris wheel. On park day it switches to ride waits, each with its own little animated scene.'],
    sports: ['Your team. Your little scoreboard.', 'Team colors, a clear score, and the latest reported game status. Scores flash when they change. Between seasons, your team and its record stay on display.']
  };
  function setMode(next) {
    mode = next; panel.dataset.mode = mode; panel.setAttribute('aria-labelledby', 'tab-' + mode);
    for (const tab of tabs) { const on = tab.dataset.mode === mode; tab.setAttribute('aria-selected', String(on)); tab.tabIndex = on ? 0 : -1; }
    for (const name of ['weather', 'park', 'sports']) el(name + '-controls').hidden = name !== mode;
    el('mode-heading').textContent = COPY[mode][0]; el('mode-description').textContent = COPY[mode][1];
    el('demo-status').textContent = tabs.find(t => t.dataset.mode === mode).textContent + ' preview selected.';
    if (mode === 'park') P.rideAt = clock;
    if (mode === 'sports') SP.ticks = clock;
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
      text = `Weather for ${p.label}, ${M.SCENES[p.scene]} scenery. ${M.CONDITIONS[W.condition]}, ${s.temp} degrees. ${['Current conditions', 'Feels like, humidity and wind', 'Rain chances for the next four hours', 'Today’s high and low'][W.page]}. Sample data.`;
    } else if (mode === 'park') {
      const v = parkView(), ms = msLeft();
      text = v === 'countdown' ? (ms == null ? 'Choose a date to start the countdown.' : `${Math.max(1, Math.ceil(ms / 86400000))} days until park day.`) : `${M.RIDES[P.ride]}: ${P.waits[P.ride]} minute sample wait.`;
    } else {
      const league = el('sports-league').value, team = M.sportsTeams[league][el('sports-team').value];
      text = `${league} scoreboard concept for ${team[1]}, ${el('sports-view').value} view, sample data.`;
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
      if (mode === 'sports' && el('sports-view').value === 'game' && SP.snapshot < 3 && t - SP.ticks >= 15) nextScore();
    }
    const base = { palette, t, now: new Date() };
    let state;
    if (mode === 'weather') {
      const prog = W.view === 'tour' ? (t - W.cycleAt) / 8 : W.view === 'auto' ? (t - W.cycleAt) / 7 : null;
      state = { ...base, mode, place: W.place, condition: W.condition, page: W.page, sceneT: t - W.sceneAt, pageT: t - W.pageAt, progress: prog == null ? null : Math.min(1, prog) };
    } else if (mode === 'park') {
      state = { ...base, mode, parkView: parkView(), msLeft: msLeft(), ride: P.ride, rideT: t - P.rideAt, waits: P.waits, prevWaits: P.prev, changeT: t - P.changeAt };
    } else {
      state = { ...base, mode, league: el('sports-league').value, team: el('sports-team').value, sportsView: el('sports-view').value, sportsSnapshot: SP.snapshot, sportsChangeT: t - SP.changeAt };
    }
    M.draw(el('led-canvas'), state);
    drawStatic(t, 'cosmic');
    if (now - describeAt > 1500) { describeAt = now; describe(); }
  }

  showSlide(0); updateMotion(); setMode('weather');
  requestAnimationFrame(frame);
>>>>>>> Stashed changes
})();
