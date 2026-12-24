import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

(() => {
  const $ = id => document.getElementById(id);
  const host = $('game');
  const scene = new THREE.Scene();
  const palette = [
    {name:'MOSS CAVERNS',fog:0x0a1718,rock:0x263a36,trim:0x577d6c,glow:0x8fffc1},
    {name:'CRYSTAL MINES',fog:0x101426,rock:0x282d46,trim:0x6672a8,glow:0x9fc8ff},
    {name:'THE ABYSS',fog:0x1b1012,rock:0x3b2929,trim:0x9b6557,glow:0xffb17d}
  ];
  let level = 0;
  scene.background = new THREE.Color(palette[0].fog);
  scene.fog = new THREE.FogExp2(palette[0].fog,0.032);
  const camera = new THREE.PerspectiveCamera(76,16/9,.1,125);
  camera.rotation.order = 'YXZ';
  const renderer = new THREE.WebGLRenderer({antialias:false,alpha:false,stencil:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.15));
  renderer.setSize(host.clientWidth || 960,host.clientHeight || 540,false);
  renderer.shadowMap.enabled = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  host.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0x9bb9c5,0x18221f,1.45));
  const caveLight = new THREE.PointLight(0x8ce5bd,15,24);
  caveLight.position.set(0,4,-8);scene.add(caveLight);
  const playerLight = new THREE.PointLight(0xb8f5d5,2.1,8);
  scene.add(playerLight);

  const material = (color,roughness=.95,metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
  const rockMat=material(0x263a36),topMat=material(0x577d6c),darkMat=material(0x111c24),spikeMat=material(0x9b7770);
  const crystalMat=new THREE.MeshStandardMaterial({color:0xcaffdf,emissive:0x7de9b1,emissiveIntensity:1.8,roughness:.3});
  const creatureMat=material(0x30443e),creatureHeadMat=material(0x9bb7a4),eyeMat=new THREE.MeshBasicMaterial({color:0xd8ffe8}),mouthMat=material(0x9a615b);
  const colliders=[],clickers=[],collectibles=[],bullets=[],hazards=[],portals=[];
  const worldRoot=new THREE.Group();scene.add(worldRoot);
  const keys={forward:false,back:false,left:false,right:false,jump:false};
  const player={x:0,y:1.7,z:4,speed:4.7};
  const wish=new THREE.Vector3(),forward=new THREE.Vector3(),right=new THREE.Vector3(),lookDir=new THREE.Vector3(),bulletOrigin=new THREE.Vector3(),tmpVec=new THREE.Vector3();
  let active=false,paused=false,ended=false,soundOn=true,hp=100,shards=0,yaw=0,pitch=0,last=0,velocityY=0,onGround=true,shootCooldown=0,hurtCooldown=0,audio=null,levelMarkers=[-56,-112,-168];
  camera.position.set(player.x,player.y,player.z);

  function sound(freq=300,duration=.07,type='sine',volume=.02){if(!soundOn)return;try{audio ||= new (window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=freq;g.gain.value=volume;o.connect(g);g.connect(audio.destination);o.start();g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.stop(audio.currentTime+duration)}catch{}}
  function setLevel(n){level=Math.max(0,Math.min(2,n));const p=palette[level];scene.background.setHex(p.fog);scene.fog.color.setHex(p.fog);rockMat.color.setHex(p.rock);topMat.color.setHex(p.trim);crystalMat.color.setHex(p.glow);crystalMat.emissive.setHex(p.glow);caveLight.color.setHex(p.glow);playerLight.color.setHex(p.glow);$('chapter').textContent='LEVEL 0'+(level+1)+'  ·  '+p.name;}
  function box(w,h,d,mat,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);worldRoot.add(m);return m;}
  function addPlatform(x,z,w,d,y){
    colliders.push({x,z,w,d,top:y});
    // Give every collision platform visible geometry: a solid rock body and a lighter walkable cap.
    box(w,.48,d,rockMat,x,y-.24,z);
    box(w-.12,.12,d-.12,topMat,x,y+.03,z);
  }
  function addClicker(x,z,ground){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(.31,.39,3,6),creatureMat);body.position.y=.53;g.add(body);const head=new THREE.Mesh(new THREE.SphereGeometry(.27,8,7),creatureHeadMat);head.position.y=.94;g.add(head);for(const ex of [-.1,.1]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.042,6,5),eyeMat);eye.position.set(ex,1,-.23);g.add(eye)}const mouth=new THREE.Mesh(new THREE.BoxGeometry(.2,.04,.03),mouthMat);mouth.position.set(0,.79,-.26);g.add(mouth);g.position.set(x,ground,z);worldRoot.add(g);clickers.push({group:g,hp:50,homeX:x,homeZ:z,ground,alive:true,phase:Math.random()*6});}
  // Repeated cave monster. Keep source materials/textures and animate the whole model procedurally.
  function addMonster(x,z,ground){
    addClicker(x,z,ground);
    const enemy=clickers[clickers.length-1];
    enemy.isMonster=true;
    enemy.visual=null;
    new GLTFLoader().load('./boo-optimized-0.18.glb',gltf=>{
      if(!enemy.alive)return;
      const model=gltf.scene;
      const bounds=new THREE.Box3().setFromObject(model);
      const size=bounds.getSize(new THREE.Vector3());
      model.scale.setScalar(2.15/(size.y||1));
      const fitted=new THREE.Box3().setFromObject(model);
      const center=fitted.getCenter(new THREE.Vector3());
      model.position.set(-center.x,-fitted.min.y,-center.z);
      model.traverse(o=>{
        if(o.isMesh){
          const wasArray=Array.isArray(o.material);
          const mats=wasArray?o.material:[o.material];
          const cloned=mats.map(m=>{
            const copy=m.clone();
            copy.roughness=Math.max(copy.roughness??.8,.78);
            if(copy.color)copy.color.multiply(new THREE.Color(0xc5d8c8));
            if(copy.emissive)copy.emissive.setHex(0x07150e);
            return copy;
          });
          o.material=wasArray?cloned:cloned[0];
          o.castShadow=false;o.receiveShadow=false;
        }
      });
      const visual=new THREE.Group();
      visual.add(model);
      enemy.group.clear();
      enemy.group.add(visual);
      enemy.visual=visual;
    },undefined,error=>console.error('Monster model failed to load:',error));
  }
  function addLight(x,y,z){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(.14,0),crystalMat);m.position.set(x,y,z);worldRoot.add(m);collectibles.push({mesh:m,baseY:y,phase:Math.random()*6,taken:false});}
  function addPortal(z,y,color){const g=new THREE.Group();const ring=new THREE.Mesh(new THREE.TorusGeometry(1.05,.11,6,20),new THREE.MeshBasicMaterial({color}));ring.position.y=1.55;g.add(ring);const core=new THREE.Mesh(new THREE.CircleGeometry(.94,20),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.16,side:THREE.DoubleSide}));core.position.set(0,1.55,0);g.add(core);g.position.set(0,y,z);worldRoot.add(g);portals.push(g);}
  function addRocks(){
    // A single instanced batch replaces dozens of separate rock draw calls.
    const geo=new THREE.DodecahedronGeometry(1,0),count=120;
    const rocks=new THREE.InstancedMesh(geo,darkMat,count),dummy=new THREE.Object3D();
    for(let i=0;i<count;i++){const z=9-i*1.52;const side=i%2?1:-1;dummy.position.set(side*(6.6+Math.sin(i*1.7)*.35),1.2+(i%5)*.7,z);dummy.rotation.set(i*.31,i*.71,i*.17);dummy.scale.set(1.0+(i%3)*.3,1.3+(i%4)*.35,1.1+(i%2)*.45);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix)}
    rocks.instanceMatrix.needsUpdate=true;worldRoot.add(rocks);
  }
  // CC0 Kenney rocks, loaded once and reused as lightweight decorative props.
  function loadFreeModels(){
    const loader=new GLTFLoader();
    const assets=[
      {url:'https://3d.verdagris.com/assets/rock-small-g/model.glb',scale:1.5},
      {url:'https://3d.verdagris.com/assets/rock-tall-b/model.glb',scale:1.35}
    ];
    assets.forEach((asset,index)=>loader.load(asset.url,gltf=>{
      const base=gltf.scene;
      // Normalize unknown source-model dimensions so the downloaded props are actually visible.
      const bounds=new THREE.Box3().setFromObject(base),size=bounds.getSize(new THREE.Vector3());
      const largest=Math.max(size.x,size.y,size.z)||1;
      base.scale.multiplyScalar(asset.scale*2.4/largest);
      const normalizedBounds=new THREE.Box3().setFromObject(base);
      base.position.y-=normalizedBounds.min.y;
      for(let i=0;i<12;i++){
        const clone=base.clone(true),z=-7-i*13-(index*4);
        clone.position.set((i%2?1:-1)*(5.2+(i%3)*.25),-.02,z);
        clone.rotation.y=i*.83;
        clone.scale.multiplyScalar(.85+(i%4)*.12);
        worldRoot.add(clone);
      }
    },undefined,()=>{}));
  }
  function buildWorld(){
    worldRoot.clear();colliders.length=0;clickers.length=0;collectibles.length=0;portals.length=0;bullets.forEach(b=>scene.remove(b.mesh));bullets.length=0;hazards.length=0;
    addPlatform(0,4,13,13,0);
    // Three distinct level zones, each with its own colour palette and portal.
    for(let i=0;i<36;i++){
      const z=-5-i*4.8,x=Math.sin(i*.82)*2.7,zone=Math.floor(i/12);
      const y=-zone*.65-Math.floor((i%12)/4)*.12;
      addPlatform(x,z,5.2,5.15,y);
      if(i%2===0)addLight(x+(i%4===0?1:-1),y+1.2,z);
      if(i%6===0)addMonster(x+1.05,z-.35,y+.28);
      else if(i%5===3)addClicker(x+1.05,z-.35,y+.28);
      if(i%7===5){const spike=new THREE.Mesh(new THREE.ConeGeometry(.35,.68,4),spikeMat);spike.position.set(x-1,y+.34,z+.6);worldRoot.add(spike);hazards.push(spike)}
      if(i===11||i===23||i===35)addPortal(z-1,y,zone===0?0x8fffc1:zone===1?0x9fc8ff:0xffb17d);
    }
    addPlatform(0,-178,12,12,-1.5);
    addRocks();loadFreeModels();
    setLevel(0);
  }
  function updateHud(){$('depth').textContent=String(Math.max(0,Math.floor(-player.z/2))).padStart(3,'0')+' m';$('shards').textContent=shards;$('health').textContent=hp;$('healthFill').style.width=hp+'%';$('healthFill').style.background=hp<=30?'#ed7777':'#a7e8ce'}
  function end(win){if(ended)return;ended=true;active=false;document.exitPointerLock?.();$('endOverlay').classList.remove('hidden');$('endTitle').textContent=win?'YOU FOUND THE LIGHT.':'THE DEEP GOT YOU.';$('endText').textContent=win?'You crossed all three levels. There is always more below.':'The cave is still waiting. Try a different route.';$('retryBtn').textContent=win?'DESCEND AGAIN ↻':'TRY AGAIN ↻';sound(win?660:100,.25,'triangle',.035)}
  function reset(){buildWorld();player.x=0;player.y=1.7;player.z=4;velocityY=0;onGround=true;yaw=0;pitch=0;hp=100;shards=0;shootCooldown=0;hurtCooldown=0;camera.position.set(0,1.7,4);camera.rotation.set(0,0,0);setLevel(0);updateHud();ended=false;paused=false}
  function shoot(){if(!active||paused||ended||shootCooldown>0)return;shootCooldown=.24;camera.getWorldDirection(lookDir);bulletOrigin.copy(camera.position).addScaledVector(lookDir,.65);const mesh=new THREE.Mesh(new THREE.SphereGeometry(.045,6,5),new THREE.MeshBasicMaterial({color:0xffd58a}));mesh.position.copy(bulletOrigin);scene.add(mesh);bullets.push({mesh,dir:lookDir.clone().multiplyScalar(23),life:1.1});sound(390,.05,'square',.02)}
  function hurt(){if(hurtCooldown>0)return;hp=Math.max(0,hp-10);hurtCooldown=.85;updateHud();sound(105,.12,'sawtooth',.03);if(hp<=0)end(false)}
  function start(){reset();$('overlay').classList.add('hidden');$('pauseOverlay').classList.add('hidden');$('endOverlay').classList.add('hidden');active=true;last=performance.now();renderer.domElement.requestPointerLock?.();sound(330,.12);requestAnimationFrame(loop)}
  function pause(){if(!active||ended)return;paused=!paused;$('pauseOverlay').classList.toggle('hidden',!paused);if(paused)document.exitPointerLock?.();else{last=performance.now();renderer.domElement.requestPointerLock?.();requestAnimationFrame(loop)}}
  function move(dt){
    const step=Math.min(dt/1000,.033);
    forward.set(-Math.sin(yaw),0,-Math.cos(yaw));right.set(Math.cos(yaw),0,-Math.sin(yaw));wish.set(0,0,0);
    if(keys.forward)wish.add(forward);if(keys.back)wish.sub(forward);if(keys.right)wish.add(right);if(keys.left)wish.sub(right);
    if(wish.lengthSq()>0){wish.normalize().multiplyScalar(player.speed*step);player.x+=wish.x;player.z+=wish.z}
    player.x=THREE.MathUtils.clamp(player.x,-5.4,5.4);
    if(keys.jump&&onGround){velocityY=6;onGround=false;sound(230,.06,'triangle')}keys.jump=false;
    velocityY-=15*step;player.y+=velocityY*step;
    let ground=-99;for(const p of colliders){if(Math.abs(player.x-p.x)<p.w/2-.28&&Math.abs(player.z-p.z)<p.d/2-.28)ground=Math.max(ground,p.top+1.7)}
    if(player.y<=ground){player.y=ground;velocityY=0;onGround=true}
    if(player.y<-7){end(false);return}
    camera.position.set(player.x,player.y,player.z);camera.rotation.set(pitch,yaw,0,'YXZ');playerLight.position.copy(camera.position);playerLight.position.y-=.1;
    if(hurtCooldown>0)hurtCooldown-=step;if(shootCooldown>0)shootCooldown-=step;
    const now=performance.now()*.001;
    for(const c of clickers){
      if(c.isMonster&&c.visual){
        const moving=Math.hypot(player.x-c.group.position.x,player.z-c.group.position.z)<9;
        const rate=moving?7.2:2.1;
        const phase=now*rate+c.phase;
        c.visual.position.y=Math.abs(Math.sin(phase))*(moving ? 0.13 : 0.045);
        c.visual.rotation.z=Math.sin(phase*.5)*(moving ? 0.075 : 0.025);
        c.visual.rotation.x=Math.sin(phase*.7)*(moving ? 0.045 : 0.018);
        const breathe=1+Math.sin(now*2.4+c.phase)*.018;
        c.visual.scale.set(breathe,1+Math.sin(now*2.4+c.phase+1)*.025,breathe);
      }
    }
    for(const c of collectibles){if(c.taken)continue;c.mesh.position.y=c.baseY+Math.sin(now*2+c.phase)*.12;c.mesh.rotation.y=now*.7;if(c.mesh.position.distanceTo(camera.position)<1.25){c.taken=true;c.mesh.visible=false;shards++;updateHud();sound(680+shards*20,.1,'sine',.03)}}
    for(const c of clickers){if(!c.alive)continue;const dx=player.x-c.group.position.x,dz=player.z-c.group.position.z,dist=Math.hypot(dx,dz);if(dist<10){c.group.position.x+=THREE.MathUtils.clamp(dx*.85*step,-1.15*step,1.15*step);c.group.position.z+=THREE.MathUtils.clamp(dz*.85*step,-1.15*step,1.15*step);c.group.position.x=THREE.MathUtils.clamp(c.group.position.x,c.homeX-1.45,c.homeX+1.45);c.group.position.z=THREE.MathUtils.clamp(c.group.position.z,c.homeZ-1.25,c.homeZ+1.25);c.group.rotation.y=Math.atan2(dx,dz);c.phase+=step*4}if(dist<.95)hurt()}
    for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.mesh.position.addScaledVector(b.dir,step);b.life-=step;let hit=false;for(const c of clickers){if(!c.alive)continue;tmpVec.set(c.group.position.x,c.group.position.y+.8,c.group.position.z);if(b.mesh.position.distanceTo(tmpVec)<.68){c.hp-=20;sound(150,.08,'sawtooth',.025);if(c.hp<=0){c.alive=false;c.group.visible=false;sound(125,.16,'triangle',.025)}hit=true;break}}if(hit||b.life<=0){scene.remove(b.mesh);bullets.splice(i,1)}}
    for(const h of hazards){if(Math.abs(player.x-h.position.x)<.55&&Math.abs(player.z-h.position.z)<.7&&Math.abs(player.y-(h.position.y+1))<1.4)hurt()}
    if(player.z<levelMarkers[0]&&level===0)setLevel(1);if(player.z<levelMarkers[1]&&level===1)setLevel(2);
    if(player.z<-176&&Math.abs(player.x)<4)end(true);
    updateHud();
  }
  function loop(t){if(!active||paused||ended)return;const dt=Math.min(t-last,33);last=t;move(dt);renderer.render(scene,camera);if(active&&!paused&&!ended)requestAnimationFrame(loop)}
  function onResize(){const w=host.clientWidth||960,h=host.clientHeight||540;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}
  window.addEventListener('resize',onResize);
  document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement&&active&&!paused){yaw-=e.movementX*.0025;pitch-=e.movementY*.0025;pitch=THREE.MathUtils.clamp(pitch,-1.35,1.35);camera.rotation.set(pitch,yaw,0,'YXZ')}});
  renderer.domElement.addEventListener('click',()=>{if(active&&!paused&&document.pointerLockElement!==renderer.domElement)renderer.domElement.requestPointerLock?.();else shoot()});
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['w','a','s','d',' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='w'||k==='arrowup')keys.forward=true;if(k==='s'||k==='arrowdown')keys.back=true;if(k==='a'||k==='arrowleft')keys.left=true;if(k==='d'||k==='arrowright')keys.right=true;if(k===' '||k==='spacebar')keys.jump=true;if(k==='f'||k==='j')shoot();if(k==='escape'&&active)pause()});
  window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k==='w'||k==='arrowup')keys.forward=false;if(k==='s'||k==='arrowdown')keys.back=false;if(k==='a'||k==='arrowleft')keys.left=false;if(k==='d'||k==='arrowright')keys.right=false});
  $('startBtn').addEventListener('click',start);$('retryBtn').addEventListener('click',start);$('controlsBtn').addEventListener('click',()=>{$('menuDetails').classList.toggle('hidden');$('controlsBtn').textContent=$('menuDetails').classList.contains('hidden')?'HOW TO PLAY':'CLOSE GUIDE';});$('pauseBtn').addEventListener('click',pause);$('resumeBtn').addEventListener('click',pause);
  $('soundBtn').addEventListener('click',()=>{soundOn=!soundOn;$('soundBtn').innerHTML=soundOn?'♫ <span>ON</span>':'♫ <span>OFF</span>';if(soundOn)sound(500,.07)});
  document.querySelectorAll('.touch-controls [data-key]').forEach(btn=>{const k=btn.dataset.key;const down=e=>{e.preventDefault();keys[k]=true},up=e=>{e.preventDefault();keys[k]=false};btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointerleave',up);btn.addEventListener('pointercancel',up)});
  $('shootBtn').addEventListener('pointerdown',e=>{e.preventDefault();shoot()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&!paused)pause()});
  buildWorld();renderer.render(scene,camera);onResize();
})();