'use strict';
window.NexoMatrix = (() => {
  const glyphs={
  '0':'111101101101111','1':'010110010010111','2':'111001111100111','3':'111001111001111','4':'101101111001001','5':'111100111001111','6':'111100111101111','7':'111001010010010','8':'111101111101111','9':'111101111001111',
  A:'010101111101101',B:'110101110101110',C:'111100100100111',D:'110101101101110',E:'111100110100111',F:'111100110100100',G:'111100101101111',H:'101101111101101',I:'111010010010111',J:'001001001101111',K:'101101110101101',L:'100100100100111',M:'101111111101101',N:'101111111111101',O:'111101101101111',P:'111101111100100',Q:'111101101111001',R:'110101110101101',S:'111100111001111',T:'111010010010010',U:'101101101101111',V:'101101101101010',W:'101101111111101',X:'101101010101101',Y:'101101010010010',Z:'111001010100111',':':'000010000010000','-':'000000111000000',' ':'000000000000000','+':'000010111010000','%':'101001010100101','.':'000000000000010','/':'001001010100100'};
const samples={sun:{temp:78,feels:80,humidity:58,wind:6,hi:82,lo:68,prob:10,rain:'0.0',condition:'SUNNY'},rain:{temp:69,feels:68,humidity:87,wind:12,hi:72,lo:63,prob:85,rain:'1.8',condition:'SHOWERS'},storm:{temp:74,feels:76,humidity:91,wind:19,hi:79,lo:67,prob:95,rain:'4.2',condition:'T-STORM'},night:{temp:65,feels:64,humidity:65,wind:4,hi:76,lo:61,prob:5,rain:'0.0',condition:'CLEAR'}};
const hourlyRain={sun:[10,5,5,15],rain:[85,75,50,30],storm:[95,90,70,45],night:[5,10,10,5]};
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
 function weatherIcon(kind,x,y){if(kind==='sun'){sun(x+8,y+8);return;}if(kind==='night'){circle(x+8,y+8,6,'#e9e6b3');circle(x+11,y+5,5,'#071020');px(x+1,y+2,f%8<4?'#b5ceff':'#49618b');px(x+16,y+14,'#95b5ff');return;}cloud(x,y+1);for(let i=0;i<4;i++){let yy=(f+i*3)%9;line(x+2+i*4,y+10+yy,x+1+i*4,y+12+yy,'#368fff');}if(kind==='storm'&&f%24<6){line(x+9,y+10,x+6,y+14,'#ffe568');line(x+6,y+14,x+10,y+14,'#ffe568');line(x+10,y+14,x+7,y+18,'#ffe568');}}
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
   weatherIcon(s.condition||'sun',1,7);txt(w.temp,24,9,temperature(w.temp),2);rect(40,9,2,2,temperature(w.temp));txt('F',45,10,temperature(w.temp));
   const readings=['FEELS '+w.feels+'F','HUMID '+w.humidity+'%','WIND '+w.wind+'MPH'];
   rect(0,25,64,7,'#0c1b2c');centered(readings[Math.floor(f/24)%3],26,secondary);
  }
  if(page===1){[['FEELS',w.feels+'F',temperature(w.feels)],['HUMID',w.humidity+'%', '#50aaff'],['WIND',w.wind+'MPH','#78e6a0']].forEach((r,i)=>{txt(r[0],2,9+i*8,'#a9b8cb');txt(r[1],34,9+i*8,r[2]);});}
  if(page===2){
   const probs=hourlyRain[s.condition]||hourlyRain.sun;
   probs.forEach((prob,i)=>{const x=i*16,h=Math.max(1,Math.round(prob/100*9));txt(prob+'%',x+1,8,'#79d6ff');rect(x+3,24-h,9,h,'#228ad1');rect(x+3,24-h,9,1,'#8beaff');txt('+'+(i+1)+'H',x+2,26,'#b8cce4');});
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
 }else{
  const now=s.now||new Date();header('MAKE A MOMENT');const time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');txt(time,13,11,'#ffffff',2);footer(['SUN','MON','TUE','WED','THU','FRI','SAT'][now.getDay()]+' '+now.getDate());
  for(let i=0;i<8;i++){const h=2+Math.round(3*(1+Math.sin(f/4+i)));rect(i<4?i*2:56+(i-4)*2,23-h,1,h,i%2?accent:secondary);}
 }
}
return {draw,samples};
})();
