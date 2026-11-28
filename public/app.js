'use strict';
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
})();
