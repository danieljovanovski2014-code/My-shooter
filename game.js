import * as THREE from 'three';

(() => {
  const host=document.getElementById('game');
  const $=id=>document.getElementById(id);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x080e16);scene.fog=new THREE.FogExp2(0x080e16,.035);
  const camera=new THREE.PerspectiveCamera(76,16/9,.08,180);camera.rotation.order='YXZ';
  const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(host.clientWidth||960,host.clientHeight||540);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;host.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0x9bb9c5,0x18221f,1.25));
  const keyLight=new THREE.PointLight(0x8ce5bd,22,28);keyLight.position.set(0,5,-9);scene.add(keyLight);
  const playerLight=new THREE.PointLight(0xb8f5d5,3.2,10);scene.add(playerLight);
  const mat=(color,roughness=.9,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const rock=mat(0x26343a),rockDark=mat(0x111c24),topMat=mat(0x526c65),metal=mat(0x28343b,.45,.55),glowMat=new THREE.MeshStandardMaterial({color:0xcaffdf,emissive:0x7de9b1,emissiveIntensity:2.6}),spikeMat=mat(0x9b7770);
  const floorMat=mat(0x1a292e);
  const colliders=[],clickers=[],collectibles=[],bullets=[];
  const keys={forward:false,back:false,left:false,right:false,jump:false};
  let active=false,paused=false,ended=false,soundOn=true,hp=100,shards=0,depth=0,velocityY=0,onGround=true,yaw=0,pitch=0,last=0,shootCooldown=0,hurtCooldown=0,audio=null,walkTime=0;
  const player={x:0,y:1.7,z:4,speed:4.5};
  camera.position.set(player.x,player.y,player.z);
  function sound(freq=300,duration=.07,type='sine',volume=.02){if(!soundOn)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=freq;g.gain.value=volume;o.connect(g);g.connect(audio.destination);o.start();g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.stop(audio.currentTime+duration)}catch{}}
  function box(w,h,d,material,x,y,z,cast=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m}
  function platform(x,z,w,d,y=0){const mesh=box(w,.55,d,rock,x,y-.275,z);box(w,.08,d,topMat,x,y+.015,z,false);colliders.push({x,z,w,d,top:y,mesh});return mesh}
  function addRock(x,y,z,sx,sy,sz){const m=new THREE.Mesh(new THREE.DodecahedronGeometry(1,0),rockDark);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(Math.random(),Math.random(),Math.random());m.castShadow=true;scene.add(m)}
  function addClicker(x,z,ground=0){const group=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.42,4,7),mat(0x30443e));body.position.y=.56;body.castShadow=true;group.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.29,12,10),mat(0x9bb7a4));head.position.y=.98;group.add(head);const eyeMat=new THREE.MeshStandardMaterial({color:0xd8ffe8,emissive:0x8dffbd,emissiveIntensity:2});for(const ex of [-.105,.105]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.045,8,8),eyeMat);eye.position.set(ex,1.02,-.245);group.add(eye)}const mouth=new THREE.Mesh(new THREE.BoxGeometry(.22,.045,.035),mat(0x9a615b));mouth.position.set(0,.83,-.275);group.add(mouth);group.position.set(x,ground,z);scene.add(group);const bar=new THREE.Group();const bg=new THREE.Mesh(new THREE.BoxGeometry(.8,.07,.035),mat(0x281d20));const fg=new THREE.Mesh(new THREE.BoxGeometry(.78,.045,.045),mat(0xe98d80));fg.position.z=-.025;bar.add(bg,fg);bar.position.y=1.55;group.add(bar);clickers.push({group,hp:50,bar:fg,barMax:.78,homeX:x,homeZ:z,ground,phase:Math.random()*6,alive:true});}
  function addLight(x,y,z){const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(.14,1),glowMat);orb.position.set(x,y,z);scene.add(orb);const l=new THREE.PointLight(0x8fffc1,1.5,3);l.position.copy(orb.position);scene.add(l);collectibles.push({mesh:orb,light:l,baseY:y,phase:Math.random()*6,taken:false})}
  function buildWorld(){
    for(const o of [...colliders])scene.remove(o.mesh);colliders.length=0;clickers.forEach(c=>scene.remove(c.group));clickers.length=0;collectibles.forEach(c=>{scene.remove(c.mesh);scene.remove(c.light)});collectibles.length=0;
    // Long descending cave corridor, with staggered ledges and a deep glowing exit.
    platform(0,4,13,13,0);
    for(let i=0;i<28;i++){const z=-5-i*5.1;const x=Math.sin(i*.82)*3.1;const y=-Math.min(1.1,Math.floor(i/5)*.17);platform(x,z,5.1,4.3,y);if(i%2===0)addLight(x+(i%4===0?1:-1),y+1.25,z);if(i%4===2)addClicker(x+1.25,z-.5,y+.28);if(i%5===4){const spike=new THREE.Mesh(new THREE.ConeGeometry(.42,.9,5),spikeMat);spike.position.set(x-1,y+.48,z+.7);spike.castShadow=true;scene.add(spike);spike.userData.hazard=true;}}
    platform(0,-153,12,12,-1.25);
    const portal=new THREE.Group();const ring=new THREE.Mesh(new THREE.TorusGeometry(1.3,.13,10,32),glowMat);ring.position.y=1.6;portal.add(ring);const core=new THREE.Mesh(new THREE.CircleGeometry(1.18,32),new THREE.MeshBasicMaterial({color:0x70dca8,transparent:true,opacity:.25,side:THREE.DoubleSide}));core.position.set(0,1.6,0);portal.add(core);portal.position.set(0,-1.25,-157);scene.add(portal);portal.userData.exit=true;
    // Cave walls, ceiling teeth and scattered boulders frame the route.
    for(let i=0;i<42;i++){const z=8-i*4.2;addRock(-7.4+Math.sin(i)*.5,1.3,z,1.2,2.3,2);addRock(7.4+Math.cos(i*.7)*.5,1.4,z,1.3,2.5,2.1);if(i%2===0){const x=Math.sin(i*1.4)*4;addRock(x,5.3,z,1.3,.7,1.4)}}
    // A few luminous cave crystals.
    for(let i=0;i<18;i++){const z=-i*8-4;const x=(i%2?1:-1)*5.4;const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.5+Math.random()*.45),glowMat);crystal.position.set(x,1.8,z);crystal.rotation.z=.3;scene.add(crystal)}
    keyLight.position.set(0,3,-12);
  }
  function updateHud(){$('depth').textContent=String(Math.max(0,Math.floor(-player.z/2))).padStart(3,'0')+' m';$('shards').textContent=shards;$('health').textContent=hp;$('healthFill').style.width=hp+'%';$('healthFill').style.background=hp<=30?'#ed7777':'#a7e8ce'}
  function end(win){if(ended)return;ended=true;active=false;document.exitPointerLock?.();$('endOverlay').classList.remove('hidden');$('endTitle').textContent=win?'YOU FOUND THE LIGHT.':'THE DEEP GOT YOU.';$('endText').textContent=win?'There is more below. There is always more.':'The cave is still waiting. Every descent teaches you something.';$('retryBtn').textContent=win?'DESCEND AGAIN ↻':'TRY AGAIN ↻';sound(win?660:100,.3,'triangle',.04)}
  function reset(){buildWorld();player.x=0;player.y=1.7;player.z=4;velocityY=0;onGround=true;yaw=0;pitch=0;hp=100;shards=0;depth=0;shootCooldown=0;hurtCooldown=0;bullets.splice(0);camera.position.set(0,1.7,4);camera.rotation.set(0,0,0);updateHud();ended=false;paused=false}
  function shoot(){if(!active||paused||ended||shootCooldown>0)return;shootCooldown=.24;const dir=new THREE.Vector3();camera.getWorldDirection(dir);const origin=camera.position.clone().addScaledVector(dir,.65);const bullet=new THREE.Mesh(new THREE.SphereGeometry(.055,8,8),new THREE.MeshBasicMaterial({color:0xffd58a}));bullet.position.copy(origin);scene.add(bullet);const light=new THREE.PointLight(0xffc878,1.5,2);bullet.add(light);bullets.push({mesh:bullet,dir:dir.multiplyScalar(23),life:1.2});sound(390,.055,'square',.025)}
  function hurt(){if(hurtCooldown>0)return;hp=Math.max(0,hp-10);hurtCooldown=1;updateHud();sound(105,.13,'sawtooth',.035);if(hp<=0)end(false)}
  function start(){reset();$('overlay').classList.add('hidden');$('pauseOverlay').classList.add('hidden');$('endOverlay').classList.add('hidden');active=true;last=performance.now();renderer.domElement.requestPointerLock?.();sound(330,.15);requestAnimationFrame(loop)}
  function pause(){if(!active||ended)return;paused=!paused;$('pauseOverlay').classList.toggle('hidden',!paused);if(paused)document.exitPointerLock?.();else{last=performance.now();renderer.domElement.requestPointerLock?.();requestAnimationFrame(loop)}}
  function move(dt){const step=Math.min(dt/1000,.04);const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));const wish=new THREE.Vector3();if(keys.forward)wish.add(forward);if(keys.back)wish.sub(forward);if(keys.right)wish.add(right);if(keys.left)wish.sub(right);if(wish.lengthSq())wish.normalize().multiplyScalar(player.speed*step);player.x+=wish.x;player.z+=wish.z;
    // Keep the player within the cave corridor.
    player.x=THREE.MathUtils.clamp(player.x,-5.7,5.7);
    if(keys.jump&&onGround){velocityY=6.2;onGround=false;sound(230,.07,'triangle')}keys.jump=false;velocityY-=15*step;player.y+=velocityY*step;
    let ground=-99;for(const p of colliders){if(Math.abs(player.x-p.x)<p.w/2-.3&&Math.abs(player.z-p.z)<p.d/2-.3)ground=Math.max(ground,p.top+1.7)}
    if(player.y<=ground){player.y=ground;velocityY=0;onGround=true}
    if(player.y<-7){end(false);return}
    camera.position.set(player.x,player.y,player.z);camera.rotation.set(pitch,yaw,0,'YXZ');playerLight.position.copy(camera.position);playerLight.position.y-=.1;
    walkTime+=step*(wish.lengthSq()?9:0);
    if(hurtCooldown>0)hurtCooldown-=step;if(shootCooldown>0)shootCooldown-=step;
    // Collect nearby cave lights.
    for(const c of collectibles){if(c.taken)continue;c.mesh.position.y=c.baseY+Math.sin(performance.now()*.002+c.phase)*.15;c.mesh.rotation.y+=step;if(c.mesh.position.distanceTo(camera.position)<1.35){c.taken=true;c.mesh.visible=false;c.light.visible=false;shards++;updateHud();sound(690+shards*25,.12,'sine',.035)}}
    // Clickers pursue the player but stay close to their home ledge.
    for(const c of clickers){if(!c.alive)continue;const dx=player.x-c.group.position.x,dz=player.z-c.group.position.z,dist=Math.hypot(dx,dz);if(dist<12){c.group.position.x+=THREE.MathUtils.clamp(dx*.8*step,-1.4*step,1.4*step);c.group.position.z+=THREE.MathUtils.clamp(dz*.8*step,-1.4*step,1.4*step);c.group.position.x=THREE.MathUtils.clamp(c.group.position.x,c.homeX-1.65,c.homeX+1.65);c.group.position.z=THREE.MathUtils.clamp(c.group.position.z,c.homeZ-1.4,c.homeZ+1.4);c.group.rotation.y=Math.atan2(dx,dz);c.phase+=step*5;if(Math.random()<step*.8&&soundOn&&dist<3)sound(75,.12,'sawtooth',.008)}if(dist<1.05)hurt()}
    // Bullets hit the first Clicker along their path.
    for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.mesh.position.addScaledVector(b.dir,step);b.life-=step;let hit=false;for(const c of clickers){if(!c.alive)continue;if(b.mesh.position.distanceTo(c.group.position.clone().add(new THREE.Vector3(0,.8,0)))<.72){c.hp-=20;c.bar.scale.x=Math.max(0,c.hp/50);c.bar.position.x=-(1-c.hp/50)*.39;sound(155,.09,'sawtooth',.03);if(c.hp<=0){c.alive=false;c.group.visible=false;sound(125,.2,'triangle',.03)}hit=true;break}}if(hit||b.life<=0){scene.remove(b.mesh);bullets.splice(i,1)}}
    // Portal is the end of this descent.
    if(player.z<-155&&Math.abs(player.x)<3&&player.y<3)end(true);
    updateHud();
  }
  function loop(t){if(!active||paused||ended)return;const dt=Math.min(t-last,40);last=t;move(dt);renderer.render(scene,camera);if(active&&!paused&&!ended)requestAnimationFrame(loop)}
  function onResize(){const w=host.clientWidth||960,h=host.clientHeight||540;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7))}
  window.addEventListener('resize',onResize);
  document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement&&active&&!paused){yaw-=e.movementX*.0022;pitch-=e.movementY*.0022;pitch=THREE.MathUtils.clamp(pitch,-1.35,1.35)}});
  renderer.domElement.addEventListener('click',()=>{if(active&&!paused&&document.pointerLockElement!==renderer.domElement)renderer.domElement.requestPointerLock?.();else shoot()});
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['w','a','s','d',' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='w'||k==='arrowup')keys.forward=true;if(k==='s'||k==='arrowdown')keys.back=true;if(k==='a'||k==='arrowleft')keys.left=true;if(k==='d'||k==='arrowright')keys.right=true;if(k===' '||k==='spacebar')keys.jump=true;if(k==='f'||k==='j')shoot();if(k==='escape'&&active)pause()});
  window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k==='w'||k==='arrowup')keys.forward=false;if(k==='s'||k==='arrowdown')keys.back=false;if(k==='a'||k==='arrowleft')keys.left=false;if(k==='d'||k==='arrowright')keys.right=false});
  $('startBtn').addEventListener('click',start);$('retryBtn').addEventListener('click',start);$('pauseBtn').addEventListener('click',pause);$('resumeBtn').addEventListener('click',pause);$('soundBtn').addEventListener('click',()=>{soundOn=!soundOn;$('soundBtn').innerHTML=soundOn?'♫ <span>ON</span>':'♫ <span>OFF</span>';if(soundOn)sound(500,.08)});
  document.querySelectorAll('.touch-controls [data-key]').forEach(btn=>{const k=btn.dataset.key;const down=e=>{e.preventDefault();keys[k]=true};const up=e=>{e.preventDefault();keys[k]=false};btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointerleave',up);btn.addEventListener('pointercancel',up)});
  $('shootBtn').addEventListener('pointerdown',e=>{e.preventDefault();shoot()});
  buildWorld();renderer.render(scene,camera);onResize();
})();