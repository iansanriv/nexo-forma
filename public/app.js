'use strict';
(() => {
  const el = id => document.getElementById(id);
  const panel = el('display-panel');
  if (!panel) return;
  const rides = [{name:'Space Mountain',wait:35,kicker:'NEXT STOP: ADVENTURE'},{name:'Jungle Cruise',wait:20,kicker:'TAKE THE SCENIC ROUTE'},{name:'Big Thunder Mountain',wait:45,kicker:'A LITTLE WILD. A LOT OF FUN.'}];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mode = 'rides', ride = 0, paused = reduced.matches, lastRotation = Date.now();
  const tabs = [...document.querySelectorAll('[data-mode]')];
  const today = new Date();
  const dateString = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const initialTrip = new Date(today.getFullYear(),today.getMonth(),today.getDate()+50);
  el('trip-date').min = dateString(today);
  el('trip-date').max = '2099-12-31';
  el('trip-date').value = dateString(initialTrip);
  function value(text, unit='') { el('preview-value').replaceChildren(document.createTextNode(text)); const span=document.createElement('span');span.textContent=unit;el('preview-value').appendChild(span); }
  function render() {
    const now=new Date();
    el('demo-time').textContent = new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',hour12:false}).format(now);
    panel.dataset.mode=mode;panel.dataset.ride=String(ride);
    if(mode==='rides') {
      const r=rides[ride];el('preview-name').textContent=r.name;value(String(r.wait),'min');el('preview-kicker').textContent=r.kicker;el('preview-detail').textContent='Sample standby wait';el('preview-badge').textContent='SAMPLE DATA';el('screen-location').textContent='MAGIC KINGDOM';el('screen-mode-label').textContent='WAIT TIMES';
    } else if(mode==='countdown') {
      const raw=el('trip-date').value;const parts=raw.split('-').map(Number);
      const days=raw&&el('trip-date').validity.valid?Math.max(0,Math.round((Date.UTC(parts[0],parts[1]-1,parts[2])-Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))/86400000)):null;
      el('preview-name').textContent=days===0?'Today is the day!':'Your next adventure';value(days===null?'—':String(days),days===1?'day':'days');el('preview-kicker').textContent='SOMETHING GOOD IS COMING';el('preview-detail').textContent=days===null?'Choose a valid future date':new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'}).format(new Date(parts[0],parts[1]-1,parts[2]));el('preview-badge').textContent='YOUR DATE';el('screen-location').textContent='ADVENTURE AWAITS';el('screen-mode-label').textContent='COUNTDOWN';
    } else {
      el('preview-name').textContent='Make a little moment.';value(new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',hour12:false}).format(now));el('preview-kicker').textContent='RIGHT HERE. RIGHT NOW.';el('preview-detail').textContent=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'short',day:'numeric'}).format(now);el('preview-badge').textContent='LOCAL TIME';el('screen-location').textContent='YOUR EVERYDAY';el('screen-mode-label').textContent='CLOCK';
    }
  }
  function setMode(next) {
    mode=next;lastRotation=Date.now();panel.setAttribute('aria-labelledby','tab-'+mode);
    for(const tab of tabs){const active=tab.dataset.mode===mode;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}
    for(const name of ['rides','countdown','clock'])el(name+'-controls').hidden=name!==mode;
    const copy={rides:['A little closer to the magic.','Watch sample attractions rotate, with colorful scenes and wait times at a glance.'],countdown:['Make the waiting part fun.','Pick your date and give your next adventure a place on your desk.'],clock:['Even an ordinary minute can shine.','A colorful clock that keeps up with the time on your device.']};
    el('mode-heading').textContent=copy[mode][0];el('mode-description').textContent=copy[mode][1];render();
    el('demo-status').textContent=tabs.find(t=>t.dataset.mode===mode).textContent+' preview selected.';
  }
  tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>setMode(tab.dataset.mode));tab.addEventListener('keydown',e=>{const next={ArrowRight:(index+1)%tabs.length,ArrowLeft:(index+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];if(next!==undefined){e.preventDefault();tabs[next].focus();setMode(tabs[next].dataset.mode);}});});
  el('ride-picker').addEventListener('change',()=>{ride=Number(el('ride-picker').value);lastRotation=Date.now();render();});
  el('trip-date').addEventListener('input',render);
  document.querySelectorAll('button[data-palette]').forEach(button=>button.addEventListener('click',()=>{panel.dataset.palette=button.dataset.palette;document.querySelectorAll('button[data-palette]').forEach(b=>{if(b.tagName==='BUTTON')b.setAttribute('aria-pressed',String(b===button));});}));
  function updateMotion(){panel.classList.toggle('is-paused',paused);el('motion-toggle').setAttribute('aria-pressed',String(paused));el('motion-toggle').textContent=paused?'Play animation':'Pause animation';}
  el('motion-toggle').addEventListener('click',()=>{paused=!paused;lastRotation=Date.now();updateMotion();});
  reduced.addEventListener('change',e=>{paused=e.matches;updateMotion();});
  setInterval(()=>{if(document.hidden)return;if(mode==='rides'&&!paused&&Date.now()-lastRotation>=8000){ride=(ride+1)%rides.length;el('ride-picker').value=String(ride);lastRotation=Date.now();}render();},1000);
  updateMotion();render();
})();
