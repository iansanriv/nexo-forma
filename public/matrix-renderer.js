'use strict';
window.NexoMatrix = (() => {
  const glyphs={
  '0':'111101101101111','1':'010110010010111','2':'111001111100111','3':'111001111001111','4':'101101111001001','5':'111100111001111','6':'111100111101111','7':'111001010010010','8':'111101111101111','9':'111101111001111',
  A:'010101111101101',B:'110101110101110',C:'111100100100111',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'111100101101111',H:'101101111101101',I:'111010010010111',J:'001001001101111',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'101111111111101',O:'111101101101111',P:'111101111100100',Q:'111101101111001',R:'110101110101101',S:'111100111001111',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111',':':'000010000010000','-':'000000111000000',' ':'000000000000000','+':'000010111010000','%':'101001010100101','.':'000000000000010','/':'001001010100100'};
const samples={sun:{temp:78,feels:80,humidity:58,wind:6,hi:82,lo:68,prob:10,rain:'0.0',condition:'SUNNY'},rain:{temp:69,feels:68,humidity:87,wind:12,hi:72,lo:63,prob:85,rain:'1.8',condition:'SHOWERS'},storm:{temp:74,feels:76,humidity:91,wind:19,hi:79,lo:67,prob:95,rain:'4.2',condition:'T-STORM'},night:{temp:65,feels:64,humidity:65,wind:4,hi:76,lo:61,prob:5,rain:'0.0',condition:'CLEAR'}};
samples.sunrise={...samples.sun,temp:70,feels:71,condition:'SUNRISE'};samples.sunset={...samples.sun,temp:76,feels:78,condition:'SUNSET'};
const hourlyRain={sun:[10,5,0,20],rain:[85,75,50,30],storm:[95,90,70,45],night:[0,10,20,5],sunrise:[5,15,30,10],sunset:[20,10,5,0]};
const sportsTeams={NBA:[['LAL','Los Angeles Lakers','#ffc95b'],['BOS','Boston Celtics','#58da96'],['GSW','Golden State Warriors','#6ab6ff'],['MIA','Miami Heat','#ff7784']],MLB:[['NYY','New York Yankees','#afc4ec'],['LAD','Los Angeles Dodgers','#6daaff'],['NYM','New York Mets','#ffad63'],['BOS','Boston Red Sox','#ff7f89']],NFL:[['KC','Kansas City Chiefs','#ff7784'],['DAL','Dallas Cowboys','#94c9ff'],['PHI','Philadelphia Eagles','#5bddb0'],['SF','San Francisco 49ers','#ffb476']]};
const schemes={cosmic:['#bf91ff','#57eaff'],sunset:['#ff9960','#ffe27e'],lagoon:['#54edbc','#88d7ff']};
function draw(canvas,s){
 if(!canvas)return;const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
 const f=s.frame||0,[accent,secondary]=schemes[s.palette]||schemes.cosmic;
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
 function px(x,y,color){rect(x,y,1,1,color);}
 function line(x0,y0,x1,y1,color){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);let dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1,e=dx+dy;for(let i=0;i<160;i++){px(x0,y0,color);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx;}if(e2<=dx){e+=dx;y0+=sy;}}}
 function circle(x,y,r,color){for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)if(a*a+b*b<=r*r)px(x+a,y+b,color);}
 function txt(str,x,y,color,scale=1){for(const ch of String(str).toUpperCase()){const g=glyphs[ch]||glyphs[' '];for(let r=0;r<5;r++)for(let q=0;q<3;q++)if(g[r*3+q]==='1')rect(x+q*scale,y+r*scale,scale,scale,color);x+=4*scale;}}
 function centered(str,y,color,scale=1){txt(str,Math.floor((64-(String(str).length*4-1)*scale)/2),y,color,scale);}
 const temperature=t=>t<70?'#50a0ff':t<80?'#3cdc78':t<90?'#ffaa28':'#ff4632';
 function cloud(x,y){circle(x+3,y+4,3,'#8097b7');circle(x+8,y+2,4,'#c2d1e7');circle(x+13,y+5,3,'#a5b9d2');rect(x+2,y+4,13,4,'#b8cce4');rect(x+4,y+7,10,1,'#7691b7');}
 function sun(x,y){circle(x,y,4,'#ffcc35');circle(x-1,y-1,2,'#ffe781');for(let i=0;i<8;i++){const a=i*Math.PI/4+(f%32)/32*Math.PI/4;line(x+Math.cos(a)*6,y+Math.sin(a)*6,x+Math.cos(a)*8,y+Math.sin(a)*8,'#ff9c31');}}
 function weatherScene(kind){
  const dusk=kind==='sunset',dawn=kind==='sunrise',night=kind==='night',wet=kind==='rain'||kind==='storm';
  const sky=night?['#101638','#24244f','#3b3567']:wet?['#28364f','#465872','#697790']:dusk?['#593464','#c65f68','#ffac65']:dawn?['#49416f','#dd8688','#ffc884']:['#16799b','#40b1c3','#8bd8cc'];
  for(let y=7;y<23;y++)rect(0,y,64,1,sky[Math.min(2,Math.floor((y-7)/6))]);
  if(night){for(let i=0;i<13;i++)px((i*17+3)%64,8+i%9,(f+i)%28<14?'#ccd9ff':'#7786b1');circle(28,12,4,'#f1e6bd');circle(30,10,4,sky[0]);const x=f%100;if(x<45)line(x,9,x+4,10,'#a2cfff');}
  else if(!wet){const phase=(f%80)/79;const sy=dawn?23-phase*12:dusk?11+phase*12:12;circle(27,sy,5,dusk?'#ffb951':'#ffe58b');}
  else {cloud((f/7)%80-15,8);cloud((f/11+27)%80-15,7);for(let i=0;i<16;i++){const x=(i*11-f)%68,y=9+(f+i*5)%15;line((x+68)%68,y,(x+67)%68,y+2,'#6cbfff');}if(kind==='storm'&&f%80<5){line(26,9,23,14,'#fff0a2');line(23,14,28,14,'#fff0a2');line(28,14,24,20,'#fff0a2');}}
  rect(0,23,64,2,night?'#28456b':dusk?'#925b78':'#276e86');
  for(let i=0;i<7;i++){const x=(f/3+i*13)%64;line(x,23+i%2,x+3,23+i%2,night?'#64719a':'#8dc8cc');}
  const sway=Math.round(Math.sin(f/12)*(wet?2:1)),crown=11+sway;
  line(8,24,9,17,'#243c40');line(9,17,crown,13,'#243c40');
  for(const tip of [[-7,1],[-5,-3],[0,-4],[5,-3],[7,1]]){line(crown,13,crown+tip[0],13+tip[1],night?'#142d38':'#174d45');line(crown+tip[0],13+tip[1],crown+tip[0],15+tip[1],'#174238');}
  if(!wet&&!night)for(let i=0;i<2;i++){const x=(f/3+i*22)%76-6,y=9+i*5,flap=Math.floor(f/3)%2?1:-1;line(x-2,y+flap,x,y,'#293d53');line(x,y,x+2,y+flap,'#293d53');}
 }
 function header(t){rect(0,0,64,8,'#14233c');centered(t,1,accent);}
 function footer(t){rect(0,25,64,7,'#0c1b2c');centered(t,26,secondary);}
 function stars(){for(let i=0;i<15;i++){const x=(i*19+7)%64,y=(i*11+3)%25;px(x,y,(f+i)%16<8?'#516697':'#233556');}}
 rect(0,0,64,32,'#071020');
 if(s.mode==='weather'){
  const w=samples[s.condition]||samples.sun,page=s.page||0,now=s.now||new Date();
  const time=[now.getHours(),now.getMinutes(),now.getSeconds()].map(n=>String(n).padStart(2,'0')).join(':');
  rect(0,0,64,7,'#101c30');txt(time,1,1,'#e5f4ff');txt(['NOW','DETAIL','RAIN','TODAY'][page],page===1?40:44,1,secondary);
  // A small moving marker adds motion without flashing or consuming data pixels.
  px(f%64,6,accent);
  if(page===0){
   weatherScene(s.condition||'sun');rect(40,8,24,13,'#101c30');txt(w.temp,42,10,temperature(w.temp),2);rect(58,9,2,2,temperature(w.temp));txt('F',60,15,temperature(w.temp));
   const readings=['FEELS '+w.feels+'F','HUMID '+w.humidity+'%','WIND '+w.wind+'MPH'];
   rect(0,25,64,7,'#0c1b2c');centered(readings[Math.floor(f/24)%3],26,secondary);
  }
  if(page===1){[['FEELS',w.feels+'F',temperature(w.feels)],['HUMID',w.humidity+'%', '#50aaff'],['WIND',w.wind+'MPH','#78e6a0']].forEach((r,i)=>{txt(r[0],2,9+i*8,'#a9b8cb');txt(r[1],34,9+i*8,r[2]);});}
  if(page===2){
   const probs=hourlyRain[s.condition]||hourlyRain.sun;
   probs.forEach((prob,i)=>{const x=i*16,h=Math.round(prob/100*17);rect(x+3,24-h,10,h,'#228ad1');if(h)rect(x+3,24-h,10,1,'#8beaff');txt(prob+'%',x+1,Math.max(8,23-h-5),'#f1faff');px(x+2,24,'#536a86');line(x+3,24,x+12,24,'#536a86');txt('+'+(i+1)+'H',x+2,26,'#b8cce4');});
  }
  if(page===3){[['HIGH',w.hi+'F',temperature(w.hi)],['LOW',w.lo+'F',temperature(w.lo)],['RAIN',w.prob+'%','#50aaff']].forEach((r,i)=>{txt(r[0],2,9+i*8,'#a9b8cb');txt(r[1],34,9+i*8,r[2]);});}
 }else if(s.mode==='rides'){
  const idx=s.ride||0,names=['SPACE MOUNTAIN','JUNGLE CRUISE','BIG THUNDER'],waits=[35,20,45];stars();header(names[idx]);
  if(idx===0){for(let y=12;y<=24;y++){const w=(y-10)*.65;rect(49-w,y,Math.ceil(w*2),1,y%3===0?'#8b86ce':'#4e4b8c');}line(48,11,44,24,'#bcb2f7');const x=40+f%20,y=10+Math.floor((f%20)/5);line(x-5,y+1,x,y,'#3d80a2');px(x,y,'#adf6ff');}
  if(idx===1){rect(38,22,26,3,'#15516c');for(let i=0;i<4;i++)line(39+(f+i*7)%21,23,42+(f+i*7)%21,23,'#51bcca');rect(43,9,1,11,'#6e583e');line(43,9,38,12,'#3abc89');line(43,9,48,12,'#3abc89');const x=46+Math.round(Math.sin(f/5)*4);rect(x,20,8,2,'#e7b06c');rect(x+1,18,5,2,'#af694d');}
  if(idx===2){for(let x=38;x<64;x++){const y=13+Math.round(5*Math.sin(x/5));rect(x,y,1,25-y,'#a6634a');}for(let x=37;x<64;x++)px(x,16+Math.round(5*Math.sin(x/6)),'#efbb76');let x=38+f%23,y=15+Math.round(5*Math.sin(x/6));rect(x,y-2,3,2,'#ffe178');}
  txt(waits[idx],2,11,'#fff',2);txt('MIN',20,17,secondary);footer('SAMPLE WAIT');
 }else if(s.mode==='countdown'){
  stars();header('ADVENTURE IN');const days=s.days??'--';txt(days,2,11,'#fff',String(days).length>3?1:2);txt('DAYS',2,26,secondary);
  rect(43,18,18,12,'#8170c3');rect(44,12,4,10,'#a695eb');rect(51,9,4,15,'#c6b3ff');rect(58,13,3,10,'#a695eb');line(43,12,46,8,'#deacff');line(46,8,49,12,'#deacff');rect(51,25,3,5,'#1e2143');px(52,16,'#ffe489');px(46,19,'#ffe489');
  const r=f%16/3;for(let i=0;i<8;i++){const a=i*Math.PI/4;px(40+Math.cos(a)*r,12+Math.sin(a)*r,['#ff899c','#ffe483','#70dfff'][i%3]);}if(f%24<12)px(59,6,'#ffabdc');
 }else if(s.mode==='sports'){
  const league=s.league||'NBA',teams=sportsTeams[league],idx=Number(s.team)||0,team=teams[idx],opponent=teams[(idx+1)%teams.length],view=s.sportsView||'game';
  // Discrete reported snapshots, including a stopped clock; never extrapolate game time.
  const step=Math.min(s.sportsSnapshot||0,3);
  const snapshots={NBA:[[98,96,'Q4 2:18'],[100,96,'Q4 2:11'],[100,96,'Q4 2:11'],[100,99,'Q4 1:59']],MLB:[[3,2,'TOP 7 1 OUT'],[3,2,'TOP 7 2 OUT'],[4,2,'TOP 7 2 OUT'],[4,2,'BOT 7 0 OUT']],NFL:[[21,17,'Q4 2:18'],[21,17,'Q4 2:04'],[21,17,'Q4 2:04'],[24,17,'Q4 1:58']]};
  if(view==='offseason'){
   header(league+' OFFSEASON');
   if(Math.floor(f/64)%2===0){centered(team[0],10,team[2],2);footer({NBA:'48-34 RECORD',MLB:'92-70 RECORD',NFL:'11-6 RECORD'}[league]);}
   else {centered('NEXT SEASON',11,team[2]);centered('DATE TBA',19,'#fff');rect(4,30,56,1,team[2]);}
   return;
  }
  // Two team columns: color strips, large scores, and a shared game-status line.
  rect(0,0,31,7,team[2]+'30');rect(33,0,31,7,opponent[2]+'30');
  rect(0,0,2,7,team[2]);rect(62,0,2,7,opponent[2]);
  txt(team[0],Math.floor((31-(team[0].length*4-1))/2),1,team[2]);
  txt(opponent[0],33+Math.floor((31-(opponent[0].length*4-1))/2),1,opponent[2]);
  if(view==='next'){centered('SAT 7:30PM',12,'#fff');footer('NEXT MATCHUP');}
  else {
   const score=view==='final'?{NBA:[108,102,'FINAL'],MLB:[5,3,'FINAL'],NFL:[28,24,'FINAL']}[league]:snapshots[league][step];
   line(31,10,31,20,'#273a50');
   txt(score[0],Math.floor((31-(String(score[0]).length*4-1)*2)/2),10,'#ffffff',2);
   txt(score[1],33+Math.floor((31-(String(score[1]).length*4-1)*2)/2),10,'#ffffff',2);
   rect(0,24,64,8,'#152437');centered(score[2],26,'#cbd9e7');
  }
 }

}
return {draw,samples,sportsTeams};
})();
