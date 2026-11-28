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
  let drawMatrix = () => {};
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
    drawMatrix();
  }
  function setMode(next) {
    mode=next;lastRotation=Date.now();panel.setAttribute('aria-labelledby','tab-'+mode);
    for(const tab of tabs){const active=tab.dataset.mode===mode;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;}
    for(const name of ['rides','countdown','clock'])el(name+'-controls').hidden=name!==mode;
    const copy={rides:['A little closer to the magic.','Sample ride names, wait times, and pixel animations on a 64×32 canvas.'],countdown:['Make the waiting part fun.','Pick your date and give your next adventure a place on your desk.'],clock:['Even an ordinary minute can shine.','A colorful clock that keeps up with the time on your device.']};
    el('mode-heading').textContent=copy[mode][0];el('mode-description').textContent=copy[mode][1];render();
    el('demo-status').textContent=tabs.find(t=>t.dataset.mode===mode).textContent+' preview selected.';
  }
  tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>setMode(tab.dataset.mode));tab.addEventListener('keydown',e=>{const next={ArrowRight:(index+1)%tabs.length,ArrowLeft:(index+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];if(next!==undefined){e.preventDefault();tabs[next].focus();setMode(tabs[next].dataset.mode);}});});
  el('ride-picker').addEventListener('change',()=>{ride=Number(el('ride-picker').value);lastRotation=Date.now();render();});
  el('trip-date').addEventListener('input',render);
  document.querySelectorAll('button[data-palette]').forEach(button=>button.addEventListener('click',()=>{panel.dataset.palette=button.dataset.palette;document.querySelectorAll('button[data-palette]').forEach(b=>{if(b.tagName==='BUTTON')b.setAttribute('aria-pressed',String(b===button));});drawMatrix();}));
  function updateMotion(){panel.classList.toggle('is-paused',paused);el('motion-toggle').setAttribute('aria-pressed',String(paused));el('motion-toggle').textContent=paused?'Play animation':'Pause animation';}
  el('motion-toggle').addEventListener('click',()=>{paused=!paused;lastRotation=Date.now();updateMotion();});
  reduced.addEventListener('change',e=>{paused=e.matches;updateMotion();});
  setInterval(()=>{if(document.hidden)return;if(mode==='rides'&&!paused&&Date.now()-lastRotation>=8000){ride=(ride+1)%rides.length;el('ride-picker').value=String(ride);lastRotation=Date.now();}render();},1000);
  const canvas=el('led-canvas'),ctx=canvas.getContext('2d');
  const glyphs={
  '0':'111101101101111','1':'010110010010111','2':'111001111100111','3':'111001111001111','4':'101101111001001','5':'111100111001111','6':'111100111101111','7':'111001010010010','8':'111101111101111','9':'111101111001111',
  A:'010101111101101',B:'110101110101110',C:'111100100100111',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'111100101101111',H:'101101111101101',I:'111010010010111',J:'001001001101111',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'101111111111101',O:'111101101101111',P:'111101111100100',Q:'111101101111001',R:'110101110101101',S:'111100111001111',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111',':':'000010000010000','-':'000000111000000',' ':'000000000000000'};
  let frame=0;
  function text(str,x,y,color,scale=1){ctx.fillStyle=color;for(const char of String(str).toUpperCase()){const g=glyphs[char]||glyphs[' '];for(let r=0;r<5;r++)for(let c=0;c<3;c++)if(g[r*3+c]==='1')ctx.fillRect(x+c*scale,y+r*scale,scale,scale);x+=4*scale;}}
  drawMatrix=()=>{
    const colors={cosmic:['#c28aff','#4ee7ff'],sunset:['#ff8052','#ffd65e'],lagoon:['#51edb6','#67d6ff']}[panel.dataset.palette];
    ctx.fillStyle='#05090e';ctx.fillRect(0,0,64,32);ctx.fillStyle=colors[0];ctx.fillRect(0,7,64,1);
    if(mode==='rides'){
      text(['SPACE MOUNTAIN','JUNGLE CRUISE','BIG THUNDER'][ride],2,1,colors[0]);text(rides[ride].wait,3,11,'#ffffff',2);text('MIN',23,17,colors[1]);text('SAMPLE WAIT',2,26,colors[1]);
      ctx.fillStyle=colors[0];const heights=[[1,3,5,8,11,8,5,3,1],[5,8,4,10,6,12,4,7,3],[3,9,7,13,10,5,8,6,2]][ride];heights.forEach((h,i)=>ctx.fillRect(43+i*2,23-h,2,h));
      ctx.fillStyle=colors[1];ctx.fillRect(44+(frame%15),10+(frame%3),1,1);
    }else if(mode==='countdown'){
      text('ADVENTURE IN',2,1,colors[0]);const days=el('preview-value').firstChild.textContent;const scale=days.length>3?1:2;text(days,3,11,'#ffffff',scale);text('DAYS',3,26,colors[1]);
      ctx.fillStyle=colors[0];ctx.fillRect(43,17,18,9);ctx.fillRect(44,11,3,7);ctx.fillRect(50,8,3,10);ctx.fillRect(57,12,3,6);ctx.fillStyle='#05090e';ctx.fillRect(50,22,3,4);
      ctx.fillStyle=colors[1];const r=frame%4+1;[[0,-r],[r,0],[0,r],[-r,0]].forEach(([x,y])=>ctx.fillRect(39+x,12+y,1,1));
    }else{
      text('YOUR LOCAL TIME',2,1,colors[0]);const now=new Date(),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');text(clock,13,12,'#ffffff',2);text(['SUN','MON','TUE','WED','THU','FRI','SAT'][now.getDay()]+' '+String(now.getDate()).padStart(2,'0'),19,26,colors[1]);
    }
    canvas.setAttribute('aria-label',`64 by 32 LED matrix: ${el('preview-name').textContent}, ${el('preview-value').textContent}. ${mode==='rides'?'Sample data.':'Software preview.'}`);
  };
  setInterval(()=>{if(!paused&&!document.hidden){frame++;drawMatrix();}},250);
  updateMotion();render();
})();
