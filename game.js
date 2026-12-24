(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const $ = id => document.getElementById(id);
  const overlay = $('overlay'), pauseOverlay = $('pauseOverlay'), endOverlay = $('endOverlay');
  const keys = {left:false,right:false,jump:false};
  let running=false, paused=false, ended=false, soundOn=true, last=0, camera=0, depth=0, collected=0, world=[], particles=[], stars=[];
  let audioCtx=null;
  const player={x:70,y:390,vx:0,vy:0,w:24,h:34,onGround:false,glow:0};
  const rand=(a,b)=>a+Math.random()*(b-a);
  function tone(freq=440,duration=.08,type='sine',volume=.025){
    if(!soundOn)return;
    try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.value=volume;o.connect(g);g.connect(audioCtx.destination);o.start();g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.stop(audioCtx.currentTime+duration)}catch(e){}
  }
  function makeWorld(){
    world=[];particles=[];camera=0;depth=0;collected=0;
    world.push({x:-100,y:455,w:380,h:100,type:'ground'});
    let x=250,y=425;
    for(let i=0;i<28;i++){
      x+=rand(105,175);y+=rand(-55,65);y=Math.max(250,Math.min(470,y));
      world.push({x,y,w:rand(95,155),h:22,type:'platform'});
      if(i%2===0)world.push({x:x+rand(20,85),y:y-28,w:13,h:13,type:'light',taken:false});
      if(i%4===3)world.push({x:x+rand(55,100),y:y+24,w:rand(22,34),h:12,type:'spike'});
    }
    world.push({x:x+180,y:Math.max(260,y-80),w:150,h:28,type:'exit'});
    for(let i=0;i<90;i++)stars.push({x:rand(0,W),y:rand(0,H),r:rand(.4,1.7),a:rand(.1,.6),p:rand(0,6.28)});
    player.x=70;player.y=390;player.vx=0;player.vy=0;player.glow=0;
    updateHud();
  }
  function updateHud(){$('depth').textContent=String(Math.max(0,Math.floor(camera/9))).padStart(3,'0')+' m';$('shards').textContent=collected}
  function rects(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
  function burst(x,y,color,n=9){for(let i=0;i<n;i++)particles.push({x,y,vx:rand(-2.2,2.2),vy:rand(-2.8,1),life:rand(20,42),max:42,color,size:rand(1,3)})}
  function finish(win){ended=true;running=false;pauseOverlay.classList.add('hidden');endOverlay.classList.remove('hidden');$('endTitle').textContent=win?'YOU FOUND THE LIGHT.':'YOU FELL.';$('endText').textContent=win?'There is more below. There is always more.':'The cave is still waiting. Every descent teaches you something.';$('retryBtn').textContent=win?'DESCEND AGAIN ↻':'TRY AGAIN ↻';tone(win?660:110,.3,'triangle',.04)}
  function update(dt){
    const step=Math.min(dt/16.67,2.2);
    const accel=.62*step, max=4.2;
    if(keys.left)player.vx-=accel;if(keys.right)player.vx+=accel;
    if(!keys.left&&!keys.right)player.vx*=Math.pow(.78,step);
    player.vx=Math.max(-max,Math.min(max,player.vx));
    if(keys.jump&&player.onGround){player.vy=-10.5;player.onGround=false;tone(230,.07,'triangle')}
    keys.jump=false;
    player.vy+=.48*step;player.vy=Math.min(player.vy,12);
    player.x+=player.vx*step;player.y+=player.vy*step;
    player.onGround=false;
    const box={x:player.x,y:player.y,w:player.w,h:player.h};
    for(const o of world){
      if(o.type==='platform'||o.type==='ground'||o.type==='exit'){
        const prevBottom=player.y+player.h-player.vy*step;
        if(player.vy>=0&&box.x+box.w>o.x&&box.x<o.x+o.w&&prevBottom<=o.y+5&&box.y+box.h>=o.y&&box.y+box.h<=o.y+22){
          player.y=o.y-player.h;player.vy=0;player.onGround=true;
          if(o.type==='exit'){finish(true);return}
        }
      }else if(o.type==='spike'&&rects(box,o)){finish(false);return}
      else if(o.type==='light'&&!o.taken&&rects(box,{x:o.x-5,y:o.y-5,w:o.w+10,h:o.h+10})){
        o.taken=true;collected++;player.glow=1;burst(o.x+6,o.y+6,'#baf5d7',16);tone(680+collected*35,.12,'sine',.035)
      }
    }
    if(player.y>H+camera+80||player.x<camera-100){finish(false);return}
    player.glow=Math.max(0,player.glow-.012*step);
    const target=Math.max(0,player.x-W*.32);camera+=(target-camera)*.09*step;
    depth=camera/9;updateHud();
    for(const p of particles){p.x+=p.vx*step;p.y+=p.vy*step;p.vy+=.025*step;p.life-=step}
    particles=particles.filter(p=>p.life>0);
  }
  function draw(){
    const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#111f2b');bg.addColorStop(.55,'#0a1420');bg.addColorStop(1,'#050a12');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    for(const s of stars){const x=((s.x-camera*.12)%W+W)%W;ctx.globalAlpha=s.a*(.7+.3*Math.sin(performance.now()*.001+s.p));ctx.fillStyle='#b9d9d0';ctx.fillRect(x,s.y,s.r,s.r)}ctx.globalAlpha=1;
    // distant cave silhouettes
    ctx.fillStyle='#101d27';ctx.beginPath();ctx.moveTo(0,0);for(let x=0;x<=W;x+=35)ctx.lineTo(x,rand(25,90));ctx.lineTo(W,0);ctx.fill();
    ctx.save();ctx.translate(-camera,0);
    for(const o of world){
      if(o.type==='platform'||o.type==='ground'||o.type==='exit'){
        ctx.fillStyle=o.type==='exit'?'#28483e':'#1b2b35';ctx.fillRect(o.x,o.y,o.w,o.h);
        ctx.fillStyle=o.type==='exit'?'#9ce7c4':'#55736b';ctx.fillRect(o.x,o.y,o.w,3);
        ctx.fillStyle='#0b121b';for(let i=0;i<o.w;i+=23){ctx.fillRect(o.x+i+6,o.y+8,2,2);ctx.fillRect(o.x+i+14,o.y+15,1,1)}
        if(o.type==='exit'){ctx.shadowColor='#a8f0cb';ctx.shadowBlur=24;ctx.strokeStyle='#a8f0cb';ctx.strokeRect(o.x+o.w/2-14,o.y-45,28,45);ctx.shadowBlur=0}
      }else if(o.type==='spike'){
        ctx.fillStyle='#9b7770';ctx.beginPath();ctx.moveTo(o.x,o.y+o.h);ctx.lineTo(o.x+o.w/2,o.y);ctx.lineTo(o.x+o.w,o.y+o.h);ctx.fill();
      }else if(o.type==='light'&&!o.taken){
        const pulse=1+Math.sin(performance.now()*.006+o.x)*.18;ctx.shadowColor='#b8f4d3';ctx.shadowBlur=18*pulse;ctx.fillStyle='#d6ffe5';ctx.beginPath();ctx.arc(o.x+6,o.y+6,5*pulse,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
      }
    }
    // player shadow and lantern
    ctx.fillStyle='#03070b88';ctx.beginPath();ctx.ellipse(player.x+12,player.y+36,15,4,0,0,Math.PI*2);ctx.fill();
    const glow=player.glow;const light=ctx.createRadialGradient(player.x+12,player.y+20,3,player.x+12,player.y+20,100+glow*45);light.addColorStop(0,'#b8f5d52a');light.addColorStop(1,'#b8f5d500');ctx.fillStyle=light;ctx.fillRect(player.x-100,player.y-100,224,240);
    ctx.fillStyle='#d7e6df';ctx.fillRect(player.x+5,player.y+2,15,14);ctx.fillStyle='#8db6a5';ctx.fillRect(player.x+3,player.y+16,19,17);ctx.fillStyle='#1c3430';ctx.fillRect(player.x+4,player.y+29,7,7);ctx.fillRect(player.x+15,player.y+29,7,7);ctx.fillStyle='#101a1d';ctx.fillRect(player.x+15,player.y+7,2,2);
    ctx.fillStyle='#d4f8e2';ctx.shadowColor='#b8f5d5';ctx.shadowBlur=12;ctx.beginPath();ctx.arc(player.x+24,player.y+19,3+glow*2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    ctx.restore();
    for(const p of particles){ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.fillRect(p.x-camera,p.y,p.size,p.size)}ctx.globalAlpha=1;
    // subtle scanline texture
    ctx.fillStyle='#d5fff9';ctx.globalAlpha=.025;for(let y=0;y<H;y+=4)ctx.fillRect(0,y,W,1);ctx.globalAlpha=1;
  }
  function loop(t){if(!running)return;const dt=t-last||16.67;last=t;if(!paused&&!ended)update(dt);draw();if(running)requestAnimationFrame(loop)}
  function start(){makeWorld();overlay.classList.add('hidden');pauseOverlay.classList.add('hidden');endOverlay.classList.add('hidden');paused=false;ended=false;running=true;last=performance.now();tone(330,.15,'sine');requestAnimationFrame(loop)}
  function setKey(k,v){keys[k]=v}
  window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp',' ','a','d','A','D','w','W'].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a')setKey('left',true);if(e.key==='ArrowRight'||e.key.toLowerCase()==='d')setKey('right',true);if(e.key===' '||e.key==='ArrowUp'||e.key.toLowerCase()==='w')setKey('jump',true);if(e.key==='Escape'&&running)togglePause()});
  window.addEventListener('keyup',e=>{if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a')setKey('left',false);if(e.key==='ArrowRight'||e.key.toLowerCase()==='d')setKey('right',false)});
  function togglePause(){if(!running||ended)return;paused=!paused;pauseOverlay.classList.toggle('hidden',!paused);if(!paused){last=performance.now();requestAnimationFrame(loop)}}
  $('startBtn').addEventListener('click',start);$('retryBtn').addEventListener('click',start);$('pauseBtn').addEventListener('click',togglePause);$('resumeBtn').addEventListener('click',togglePause);
  $('soundBtn').addEventListener('click',()=>{soundOn=!soundOn;$('soundBtn').innerHTML=soundOn?'♫ <span>ON</span>':'♫ <span>OFF</span>';if(soundOn)tone(500,.08)});
  document.querySelectorAll('.touch-controls button').forEach(btn=>{const k=btn.dataset.key;const down=e=>{e.preventDefault();setKey(k,true)};const up=e=>{e.preventDefault();setKey(k,false)};btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointerleave',up);btn.addEventListener('pointercancel',up)});
  makeWorld();draw();
})();