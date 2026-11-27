'use strict';
const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const portrait = matchMedia('(orientation: portrait)');
const levels = [
  {name:'落日峡谷', towers:[[335,1],[393,2]]},
  {name:'赤岩哨站', towers:[[308,2],[367,1],[424,2]]},
  {name:'暮色山脊', towers:[[300,3],[358,2],[423,3]]}
];
const anchor = {x:79,y:147}, ground=178;
let level=0, ammo, score, bird, blocks, enemies, dust, trail, dragging=null;
let panel='', sound=false, audio, last=0, mode='media';
const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)};
function polygon(points,c){
  ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();
}
function blocked(){return mode==='size'?innerWidth<=innerHeight:portrait.matches}
function cancelDrag(){dragging=null;if(bird && !bird.flying) Object.assign(bird,anchor)}
function orient(){cancelDrag();document.body.classList.toggle('locked',blocked());last=0}
portrait.addEventListener('change',orient);window.addEventListener('resize',orient);
document.addEventListener('visibilitychange',()=>{cancelDrag();last=0});
function hud(){
  $('lv').textContent=String(level+1).padStart(2,'0');$('name').textContent=levels[level].name;
  $('points').textContent=String(score).padStart(4,'0');$('birds').textContent='◆'.repeat(ammo)+'◇'.repeat(5-ammo);
  $('targets').textContent=enemies.length+' / '+levels[level].towers.length;
}
function ready(){bird={...anchor,vx:0,vy:0,flying:false};trail=[]}
function start(){
  panel='';$('panel').hidden=true;dragging=null;ammo=5;score=0;blocks=[];enemies=[];dust=[];
  for(const [x,n] of levels[level].towers){
    for(let k=0;k<n;k++){
      const y=ground-22*k;
      blocks.push({x:x-11,y:y-18,w:5,h:18},{x:x+7,y:y-18,w:5,h:18},{x:x-15,y:y-22,w:31,h:4});
    }
    enemies.push({x,y:ground-22*n-7,vy:0});
  }
  ready();hud();
}
function dialog(kind,title,label){
  panel=kind;$('panel').hidden=false;$('title').textContent=title;$('options').hidden=kind!=='settings';$('action').textContent=label;
}
function beep(freq,duration){
  if(!sound||!audio)return;
  const osc=audio.createOscillator(),gain=audio.createGain();osc.type='triangle';osc.frequency.value=freq;
  gain.gain.setValueAtTime(.09,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);
  osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration);
}
$('sound').onclick=()=>{if(blocked())return;sound=!sound;if(sound){audio??=new AudioContext();audio.resume();beep(650,.1)}$('sound').textContent='声音 '+(sound?'开':'关');$('sound').ariaLabel=sound?'关闭声音':'打开声音'};
$('restart').onclick=()=>{if(!blocked())start()};
$('settings').onclick=()=>{if(blocked()||panel)return;cancelDrag();dialog('settings','游戏选项','继续游戏')};
$('mode').onchange=async e=>{
  mode=e.target.value;orient();$('feedback').textContent='';
  if(mode==='lock'){
    try{if(!document.fullscreenElement) await document.documentElement.requestFullscreen();await screen.orientation.lock('landscape');$('feedback').textContent='已锁定横屏'}
    catch{$('feedback').textContent='浏览器未允许锁定，将使用横屏提示'}
  }else if(document.fullscreenElement){screen.orientation?.unlock?.();await document.exitFullscreen()}
};
$('action').onclick=()=>{if(blocked())return;if(panel==='settings'){panel='';$('panel').hidden=true;return}
  if(panel==='win')level=(level+1)%levels.length;start()};
function position(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*480/r.width,y:(e.clientY-r.top)*220/r.height}}
canvas.onpointerdown=e=>{
  if(blocked()||panel||bird.flying||dragging!==null)return;const p=position(e);
  if(Math.hypot(p.x-bird.x,p.y-bird.y)>20)return;
  dragging=e.pointerId;canvas.setPointerCapture(dragging);
};
function pull(e){if(e.pointerId!==dragging||blocked())return;const p=position(e);
  const dx=Math.min(0,p.x-anchor.x),dy=p.y-anchor.y,scale=Math.min(1,35/(Math.hypot(dx,dy)||1));
  bird.x=anchor.x+dx*scale;bird.y=anchor.y+dy*scale;
}
canvas.onpointermove=pull;
canvas.onpointerup=e=>{
  if(e.pointerId!==dragging)return;if(blocked()){cancelDrag();return}pull(e);dragging=null;
  bird.vx=(anchor.x-bird.x)*7;bird.vy=(anchor.y-bird.y)*7;
  if(bird.vx<12){ready();return}bird.flying=true;ammo--;beep(440,.15);hud();
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===dragging)cancelDrag()};
function burst(x,y,color){
  for(let i=0;i<10;i++)dust.push({x,y,vx:(Math.random()-.5)*70,vy:-Math.random()*65,t:.45,c:color});
}
function step(dt){
  for(const d of dust){d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=110*dt;d.t-=dt}dust=dust.filter(d=>d.t>0);
  for(const enemy of enemies){
    const base=Math.min(ground,...blocks.filter(b=>enemy.x>=b.x&&enemy.x<=b.x+b.w&&b.y>=enemy.y+6).map(b=>b.y));
    enemy.vy+=100*dt;enemy.y=Math.min(base-7,enemy.y+enemy.vy*dt);if(enemy.y===base-7)enemy.vy=0;
  }
  if(!bird.flying)return;
  bird.x+=bird.vx*dt;bird.y+=bird.vy*dt;bird.vy+=115*dt;
  if(!trail.length||Math.hypot(bird.x-trail.at(-1).x,bird.y-trail.at(-1).y)>5){trail.push({x:bird.x,y:bird.y});if(trail.length>14)trail.shift()}
  blocks=blocks.filter(b=>{
    if(bird.x+6<b.x||bird.x-6>b.x+b.w||bird.y+6<b.y||bird.y-6>b.y+b.h)return true;
    burst(b.x,b.y,'#a16840');score+=25;bird.vx*=.94;hud();return false;
  });
  enemies=enemies.filter(e=>{if(Math.hypot(bird.x-e.x,bird.y-e.y)>14)return true;burst(e.x,e.y,'#63995a');score+=250;beep(730,.12);return false});hud();
  if(!enemies.length){dialog('win','峡谷已清空',level===2?'再玩一轮':'下一关');return}
  if(bird.y>=ground-4||bird.x>491){if(ammo)ready();else dialog('lose','小鸟用完了','再试一次')}
}
const scenery=document.createElement('canvas');scenery.width=480;scenery.height=220;
function landscape(){
  const sky=ctx.createLinearGradient(0,0,0,175);sky.addColorStop(0,'#f69d8b');sky.addColorStop(.52,'#ffd29a');sky.addColorStop(1,'#ffe6ae');ctx.fillStyle=sky;ctx.fillRect(0,0,480,220);
  for(let y=-19;y<=19;y++){const w=Math.floor(Math.sqrt(390-y*y));rect(267-w,61+y,w*2,1,'#fff0ba')}
  for(const [x,y,w] of [[8,50,34],[116,26,43],[166,57,24],[298,20,35],[377,48,53],[236,85,21]]){
    rect(x,y,w,2,'#ffdfb0');rect(x+8,y-3,w*.58,3,'#ffe2b4');rect(x+15,y-5,w*.25,2,'#ffe5b9');
  }
  function ridge(points,base,shade){
    const outline=[];for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],[xx,yy]=points[i];
      for(let j=x;j<xx;j+=3){const h=Math.round((y+(yy-y)*(j-x)/(xx-x))/2)*2;outline.push([j,h],[Math.min(j+3,xx),h])}
    }
    polygon([...outline,[480,180],[0,180]],base);
    for(let i=1;i<points.length-1;i++){const [x,y]=points[i];if(y<points[i-1][1]&&y<points[i+1][1])polygon([[x,y+1],[x+4,y+12],[x+1,y+18],[x+9,y+20],[x+11,y+31],[x+23,y+38],[points[i+1][0],160]],shade)}
  }
  ridge([[0,100],[36,67],[68,105],[114,65],[148,101],[180,80],[211,105],[242,86],[278,105],[323,65],[347,86],[378,63],[421,111],[454,80],[480,94]],'#e9aa89','#d69a83');
  ridge([[0,100],[25,86],[65,124],[103,97],[135,125],[165,106],[205,137],[245,102],[263,116],[295,83],[334,115],[376,92],[417,126],[455,96],[480,113]],'#bf9693','#a9868b');
  ridge([[0,125],[24,112],[60,140],[97,117],[144,144],[184,127],[229,146],[267,125],[300,137],[334,118],[366,143],[406,120],[442,141],[480,107]],'#848a94','#737e89');
  function pine(x,y,h,c){rect(x-1,y-h,2,h,c);for(let i=0;i<4;i++){const top=y-h+i*h*.16,w=h*(.13+i*.04);polygon([[x,top],[x+w,top+h*.38],[x-w,top+h*.38]],c)}}
  for(let i=0;i<100;i++){const x=i*5,y=155+Math.sin(i*.17)*6;pine(x,y,7+(i*7%12),'#687f80');rect(x,y,5,180-y,'#687f80')}
  for(let i=0;i<46;i++){const x=i*11,y=170+Math.sin(i*.49)*4;pine(x,y,10+(i*17%18),'#4c6967');rect(x,y,11,180-y,'#4c6967')}
  rect(0,ground,480,42,'#784e44');rect(0,ground,480,4,'#d6b562');rect(0,ground+4,480,4,'#a67b4e');rect(0,ground+8,480,3,'#5b4943');
  for(let i=0;i<160;i++){const x=i*79%480,y=192+i*19%28;rect(x,y,3+i%8,2,i%3?'#94644f':'#634a44')}
  for(let i=0;i<56;i++){const x=i*73%480;rect(x,ground-2,2,3,'#aaa658');rect(x+2,ground-3-i%3,1,5,'#beb366')}
  scenery.getContext('2d').drawImage(canvas,0,0);
}
const birdArt=['   kk       ','  krrkkkk   ',' kkrrrooekk ','krrrrrroofk ','krrdrrkoofyy','kkddrrwwwyy ',' kdddwwwwk  ','  kkkkkkk   '];
const enemyArt=[' kk    kk ','kgGkkkkGgk','kGGGGGGGGk','kGweGGweGk','kgGGggGGgk',' kggkkggk ','  kkkkkk  '];
const colors={k:'#383843',r:'#e55347',d:'#ad4146',o:'#fff2ca',e:'#472e32',f:'#362e33',y:'#e9a650',w:'#fff0d7',g:'#629057',G:'#97bf68'};
function sprite(art,x,y,s){art.forEach((row,j)=>[...row].forEach((v,i)=>{if(colors[v])rect(x+i*s,y+j*s,s,s,colors[v])}))}
function line(x,y,xx,yy,c,w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke()}
function draw(){
  ctx.drawImage(scenery,0,0);
  for(const b of blocks){rect(b.x,b.y,b.w,b.h,'#604741');rect(b.x+1,b.y+1,b.w-2,b.h-2,'#c98a53');rect(b.x+1,b.y+1,b.w-2,1,'#f4bd72');rect(b.x+2,b.y+2,1,1,'#634a40')}
  for(const e of enemies)sprite(enemyArt,e.x-10,e.y-7,2);
  line(77,177,78,157,'#513b39',6);line(78,158,85,144,'#67463b',5);
  line(78,176,79,157,'#b57849',2);
  const pouch=bird.flying?anchor:bird;line(85,145,pouch.x,pouch.y,'#54383e',2);
  if(dragging!==null){for(let t=.12;t<1.5;t+=.13){const x=bird.x+(anchor.x-bird.x)*7*t,y=bird.y+(anchor.y-bird.y)*7*t+57.5*t*t;if(y<ground)rect(x,y,2,2,'#fff5cd')}}
  for(const p of trail)rect(p.x,p.y,2,2,'#ffdfad');
  sprite(birdArt,bird.x-10,bird.y-8,2);
  line(72,144,pouch.x,pouch.y,'#694047',2);line(78,160,71,143,'#604139',5);line(78,158,72,145,'#d99b5e',2);rect(69,143,5,3,'#69454a');
  for(let i=0;i<Math.min(3,ammo-(bird.flying?0:1));i++)sprite(birdArt,48-i*14,170,1);
  for(const d of dust)rect(d.x,d.y,2,2,d.c);
}
function frame(now){
  if(!blocked()&&!document.hidden){
    if(!panel){let elapsed=last?Math.min((now-last)/1000,.05):0;while(elapsed>0&&!panel){const dt=Math.min(elapsed,1/120);step(dt);elapsed-=dt}}
    draw();last=now;
  }else last=0;
  requestAnimationFrame(frame);
}
landscape();start();orient();requestAnimationFrame(frame);
