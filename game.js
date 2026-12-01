import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js";

const socket=io();
const $=id=>document.getElementById(id);
const scene=new THREE.Scene(); scene.background=new THREE.Color(0x8fc8e8); scene.fog=new THREE.Fog(0x8fc8e8,150,520);
const camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,1200);
camera.position.set(-290,22,34);
const renderer=new THREE.WebGLRenderer({antialias:true}); renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
$("game").appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd9f4ff,0x39402a,2.1));
const sun=new THREE.DirectionalLight(0xfff1d0,2.8);sun.position.set(-80,130,90);sun.castShadow=true;scene.add(sun);
const mat=(color,rough=.8,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
const groundMat=[0x4c9b50,0x9ed9ef,0xd7ad58,0x24734b,0x2484bb,0xa84532,0x8d65c7,0x25254f];
const biomeNames=["GRASSLAND","SNOWLAND","DESERT","JUNGLE","OCEAN","VOLCANO","CRYSTAL","GALAXY"];
const biomeX=[-280,-200,-120,-40,40,120,200,280];
const grounds=[],eggMeshes=new Map(),remotePlayers=new Map(),guardianMeshes=new Map();
const floor=new THREE.Mesh(new THREE.PlaneGeometry(760,100),mat(0x253448));floor.rotation.x=-Math.PI/2;floor.position.y=-.2;scene.add(floor);
for(let i=0;i<8;i++){
  const g=new THREE.Mesh(new THREE.BoxGeometry(74,1,70),mat(groundMat[i]));g.position.set(biomeX[i],-.7,0);g.receiveShadow=true;scene.add(g);grounds.push(g);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(30,.35,8,64),new THREE.MeshStandardMaterial({color:0xffffff,emissive:groundMat[i],emissiveIntensity:.35}));ring.rotation.x=Math.PI/2;ring.position.set(biomeX[i],.05,0);scene.add(ring);
  const label=makeText(biomeNames[i]);label.position.set(biomeX[i],10,-28);scene.add(label);
  for(let t=0;t<9;t++){const h=3+Math.random()*10;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(1+Math.random()*2),mat(i===1?0xd9f6ff:i===5?0x54251f:0x314b43));rock.position.set(biomeX[i]+(Math.random()-.5)*62,h/2-0.1,(Math.random()-.5)*54);rock.scale.y=h/3;rock.castShadow=true;scene.add(rock);}
}
function makeText(text){const c=document.createElement("canvas");c.width=512;c.height=96;const x=c.getContext("2d");x.fillStyle="#ffffff";x.font="bold 42px Arial";x.textAlign="center";x.shadowColor="#000";x.shadowBlur=8;x.fillText(text,256,60);const tex=new THREE.CanvasTexture(c);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true}));s.scale.set(35,7,1);return s;}
const safe=new THREE.Mesh(new THREE.CylinderGeometry(18,18,.25,64),new THREE.MeshStandardMaterial({color:0x53eaff,emissive:0x0a8cff,emissiveIntensity:1,transparent:true,opacity:.65}));safe.position.set(0,.05,0);scene.add(safe);
const safeLabel=makeText("SAFEZONE");safeLabel.position.set(0,7,-20);scene.add(safeLabel);
const base=new THREE.Mesh(new THREE.BoxGeometry(25,8,22),mat(0x1c263e,.35,.4));base.position.set(0,4,0);base.castShadow=true;scene.add(base);
const baseTop=new THREE.Mesh(new THREE.BoxGeometry(28,.7,25),mat(0x57dfff,.3,.6));baseTop.position.set(0,8.2,0);scene.add(baseTop);

function makeAvatar(color=0x3de1ff){
 const group=new THREE.Group();const body=new THREE.Mesh(new THREE.CapsuleGeometry(1.2,2,4,8),mat(color,.45,.15));body.position.y=2.4;body.castShadow=true;group.add(body);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.85,16,12),mat(0xf0c7a2));head.position.y=4.2;head.castShadow=true;group.add(head);
 const visor=new THREE.Mesh(new THREE.BoxGeometry(1.2,.25,.2),mat(0x101b35,.2,.5));visor.position.set(0,4.25,.78);group.add(visor);
 const legs=[];for(let s of [-.55,.55]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.55,1.5,.6),mat(0x17273b));leg.position.set(s,.8,0);leg.castShadow=true;group.add(leg);legs.push(leg);}
 group.userData.legs=legs;return group;
}
const me=makeAvatar(0x31d7ff);scene.add(me);
const guardian=makeAvatar(0x9a36d9);guardian.scale.set(1.7,1.7,1.7);guardian.visible=false;scene.add(guardian);
const rival=makeAvatar(0xff4c55);rival.scale.set(1.05,1.05,1.05);rival.visible=false;scene.add(rival);
let introStart=0;
const eggGeo=new THREE.SphereGeometry(1.2,20,16);const rarityColors={NORMAL:0xdde2e8,RARE:0x35aaff,LEGENDARY:0xffb82e,SECRET:0xa64bff,ETERNAL:0xff54b5,DIVINE:0xffef77};
const mutationColors={GOLDEN:0xffd52a,RAINBOW:0xff5ce8,VOID:0x31115c,ELECTRIC:0x43efff,COSMIC:0x7e61ff,DIAMOND:0xb9faff};
function eggMesh(e){const m=new THREE.Mesh(new THREE.SphereGeometry(1.2,20,16),new THREE.MeshStandardMaterial({color:mutationColors[e.mutation]||rarityColors[e.rarity]||0xffffff,metalness:.25,roughness:.25,emissive:mutationColors[e.mutation]||rarityColors[e.rarity]||0xffffff,emissiveIntensity:.25}));m.scale.set(.82,1.25,.82);m.position.set(e.x,1.6,e.z);m.castShadow=true;m.userData.egg=e;scene.add(m);const halo=new THREE.Mesh(new THREE.TorusGeometry(1.65,.08,8,32),mat(m.material.color));halo.rotation.x=Math.PI/2;m.add(halo);return m;}
let myId=null,myName="Player",world={players:[],eggs:[],season:{number:1,title:"THE GUARDIAN AWAKENS"},safeZone:{min:-18,max:18}},myX=-280,myZ=0,runSpeed=12,carrying=null,keys={},lastMove=0,guardianPos=null,cutscenePlayed=false;
function syncEggs(list){const ids=new Set(list.map(e=>e.id));for(const [id,m] of eggMeshes)if(!ids.has(id)){scene.remove(m);eggMeshes.delete(id);}for(const e of list){if(e.state==="world"||e.state==="dropped"){if(!eggMeshes.has(e.id))eggMeshes.set(e.id,eggMesh(e));else{const m=eggMeshes.get(e.id);m.position.set(e.x,1.6,e.z);}}else if(eggMeshes.has(e.id)){scene.remove(eggMeshes.get(e.id));eggMeshes.delete(e.id);}}}
function syncPlayers(list){const ids=new Set(list.filter(p=>p.id!==myId).map(p=>p.id));for(const [id,m] of remotePlayers)if(!ids.has(id)){scene.remove(m);remotePlayers.delete(id);}for(const p of list){if(p.id===myId)continue;let m=remotePlayers.get(p.id);if(!m){m=makeAvatar(0xffbd4a);scene.add(m);remotePlayers.set(p.id,m);}m.position.set(p.x,0,p.z);m.rotation.y=p.rotation||0;}}
socket.on("world",w=>{world=w;syncEggs(w.eggs||[]);syncPlayers(w.players||[]);$("players").textContent=(w.players||[]).length;const p=(w.players||[]).find(x=>x.id===myId);if(p){runSpeed=p.speed||12;$("coins").textContent=p.coins;$("speed").textContent=p.speed;$("biome").textContent=p.biome<0?"SAFEZONE":biomeNames[p.biome];$("carrying").textContent=p.carrying?(w.eggs.find(e=>e.id===p.carrying)?.rarity||"EGG"):"None";carrying=p.carrying;const e=w.eggs.find(e=>e.id===p.carrying);guardianPos=e?.guardian||null;guardian.visible=!!(p.carrying&&guardianPos);if(guardianPos)guardian.position.set(guardianPos.x,0,guardianPos.z);}});
socket.on("joined",d=>{myId=d.id;});
socket.on("notice",d=>toast(d.text));
socket.on("broadcast",d=>{const el=$("broadcast");el.textContent="📢 "+d.message;el.classList.remove("hidden");setTimeout(()=>el.classList.add("hidden"),8000);});
socket.on("seasonUpdate",s=>toast("🌟 "+s.update));
socket.on("adminEvent",d=>{toast("⚡ ADMIN ABUSE: "+d.event);adminMusic();});
socket.on("eggSpawn",e=>{if(!world.eggs.some(x=>x.id===e.id)){world.eggs.push(e);syncEggs(world.eggs);}});
socket.on("adminAuth",d=>{if(d.ok){$("adminLogin").classList.add("hidden");$("adminControls").classList.remove("hidden");toast("Admin access granted");}else alert(d.error);});

function toast(text){const n=document.createElement("div");n.className="toast";n.textContent=text;$("notice").appendChild(n);setTimeout(()=>n.remove(),3800);}
function adminMusic(){try{const ctx=new AudioContext();const now=ctx.currentTime;[110,164.8,220,164.8].forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type="sawtooth";o.frequency.value=f;g.gain.setValueAtTime(.0001,now+i*.17);g.gain.exponentialRampToValueAtTime(.08,now+i*.17+.03);g.gain.exponentialRampToValueAtTime(.0001,now+i*.17+.3);o.connect(g);g.connect(ctx.destination);o.start(now+i*.17);o.stop(now+i*.17+.32);});}catch(e){}}
function playIntro(){if(cutscenePlayed)return;cutscenePlayed=true;const modal=$("intro");modal.classList.remove("hidden");const start=performance.now(),duration=180000;introStart=start;rival.visible=true;function frame(t){if(modal.classList.contains("hidden")){rival.visible=false;return;}const p=Math.min(1,(t-start)/duration);$("introBar").style.width=(p*100)+"%";const remain=Math.ceil((duration-(t-start))/1000);$("introTimer").textContent=`${String(Math.floor(remain/60)).padStart(2,"0")}:${String(remain%60).padStart(2,"0")}`;const lines=["A new world rises from the unknown…","Eight biomes. Six egg rarities. One dangerous chase.","The Guardian has awakened.","A challenger arrives: THEGAMERadept.","The battle begins! Protect your egg and reach the Safezone.","Season 1 starts now. What will you steal?"];const idx=Math.min(lines.length-1,Math.floor(p*lines.length));$("introLine").textContent=lines[idx];if(p<1)requestAnimationFrame(frame);else {modal.classList.add("hidden");rival.visible=false;myX=-280;myZ=0;me.position.set(myX,0,myZ);}}requestAnimationFrame(frame);}
$("skipIntro").onclick=()=>$("intro").classList.add("hidden");

$("playBtn").onclick=()=>{myName=$("nameInput").value.trim()||"Player";$("playerName").textContent=myName.toUpperCase();socket.emit("join",{name:myName});$("join").classList.add("hidden");playIntro();};
$("nameInput").addEventListener("keydown",e=>{if(e.key==="Enter")$("playBtn").click();});
addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==="e")tryPickup();if(e.key.toLowerCase()==="g")socket.emit("drop");});
addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
function tryPickup(){let best=null,dist=14;for(const [id,m] of eggMeshes){const d=Math.hypot(myX-m.position.x,myZ-m.position.z);if(d<dist){dist=d;best=id;}}if(best)socket.emit("pickup",best);else if(Math.abs(myX)<=18&&carrying)socket.emit("deposit");else toast("Move closer to an egg (E)");}
for(const b of document.querySelectorAll("[data-speed]"))b.onclick=()=>socket.emit("treadmill",Number(b.dataset.speed));
$("adminOpen").onclick=()=>$("admin").classList.remove("hidden");$("adminClose").onclick=()=>$("admin").classList.add("hidden");
$("adminLoginBtn").onclick=()=>socket.emit("adminAuth",$("adminPassword").value);
$("broadcastBtn").onclick=()=>socket.emit("adminAction",{type:"broadcast",message:$("broadcastText").value});
for(const b of document.querySelectorAll("[data-event]"))b.onclick=()=>socket.emit("adminAction",{type:"event",event:b.dataset.event});
$("spawnBtn").onclick=()=>socket.emit("adminAction",{type:"spawnEgg",rarity:$("spawnRarity").value,biome:$("spawnBiome").value,mutation:$("spawnMutation").value});
$("seasonBtn").onclick=()=>socket.emit("adminAction",{type:"season",update:$("seasonText").value});

function animate(t){
 requestAnimationFrame(animate);
 const dt=Math.min(.05,(t-(animate.last||t))/1000);animate.last=t;
 if(myId){
   if(!$("intro").classList.contains("hidden")){
     const phase=(t-introStart)/1000;
     const cx=-280;
     const approach=Math.min(1,phase/18);
     me.position.set(cx-3,0,0);
     rival.position.set(cx+3,0,-2);
     me.rotation.y=Math.PI/2+Math.sin(t*.003)*.25;
     rival.rotation.y=-Math.PI/2+Math.sin(t*.004)*.25;
     const fight=phase>20;
     me.userData.legs.forEach((l,i)=>l.rotation.x=fight?Math.sin(t*.012+i*Math.PI)*.75:0);
     rival.userData.legs.forEach((l,i)=>l.rotation.x=fight?Math.sin(t*.012+i*Math.PI+1)*.75:0);
     me.position.y=fight&&Math.floor(t/900)%7===0?1.5:0;
     rival.position.y=fight&&Math.floor(t/1100)%6===0?1.2:0;
     camera.position.lerp(new THREE.Vector3(cx-4,14,38),.045);camera.lookAt(cx,3,0);
   } else {
   let dx=0,dz=0;if(keys.w||keys.arrowup)dx+=1;if(keys.s||keys.arrowdown)dx-=1;if(keys.a||keys.arrowleft)dz+=1;if(keys.d||keys.arrowright)dz-=1;
   const len=Math.hypot(dx,dz)||1;if(dx||dz){myX+=dx/len*runSpeed*dt;myZ+=dz/len*runSpeed*dt;myX=Math.max(-340,Math.min(340,myX));myZ=Math.max(-30,Math.min(30,myZ));me.rotation.y=Math.atan2(dz,dx);me.userData.legs.forEach((l,i)=>l.rotation.x=Math.sin(t*.018+i*Math.PI)*.55);}
   me.position.set(myX,0,myZ);
   if(t-lastMove>90){socket.emit("move",{x:myX,z:myZ,rotation:me.rotation.y,speed:runSpeed});lastMove=t;}
   if(carrying&&guardianPos){guardian.position.y=.2+Math.sin(t*.01)*.3;guardian.rotation.y+=.02;}
   }
 }
 if($("intro").classList.contains("hidden")){const target=new THREE.Vector3(myX,12,myZ+23);camera.position.lerp(new THREE.Vector3(myX-18,20,myZ+36),.07);camera.lookAt(target);}
 for(const [id,m] of eggMeshes){m.rotation.y+=.012;m.position.y=1.6+Math.sin(t*.002+Number(id.split("_")[1]))*.22;}
 safe.rotation.y+=.004;
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
