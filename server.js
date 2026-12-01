const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "change-me";
const SAVE_FILE = path.join(__dirname, "world-save.json");

const BIOMES = [
  { id:0, name:"GRASSLAND", x:-280, color:0x4c9b50 },
  { id:1, name:"SNOWLAND", x:-200, color:0x9ed9ef },
  { id:2, name:"DESERT", x:-120, color:0xd7ad58 },
  { id:3, name:"JUNGLE", x:-40, color:0x24734b },
  { id:4, name:"OCEAN", x:40, color:0x2484bb },
  { id:5, name:"VOLCANO", x:120, color:0xa84532 },
  { id:6, name:"CRYSTAL", x:200, color:0x8d65c7 },
  { id:7, name:"GALAXY", x:280, color:0x25254f }
];
const RARITIES = [
  { name:"NORMAL", weight:55, value:10 },
  { name:"RARE", weight:25, value:35 },
  { name:"LEGENDARY", weight:12, value:100 },
  { name:"SECRET", weight:5, value:350 },
  { name:"ETERNAL", weight:2, value:1000 },
  { name:"DIVINE", weight:1, value:5000 }
];
const MUTATIONS = ["NONE","GOLDEN","RAINBOW","VOID","ELECTRIC","COSMIC","DIAMOND"];
const players = new Map();
const eggs = new Map();
const broadcasts = [];
let season = { number:1, title:"THE GUARDIAN AWAKENS", update:"Season 1 is live!" };
let nextEggId = 1;

function randomRarity() {
  let r = Math.random()*100;
  for (const item of RARITIES) { r -= item.weight; if (r <= 0) return item; }
  return RARITIES[0];
}
function spawnEgg(biomeId, x) {
  const rarity = randomRarity();
  const mutation = Math.random() < 0.14 ? MUTATIONS[1 + Math.floor(Math.random()*(MUTATIONS.length-1))] : "NONE";
  const egg = { id:"egg_"+nextEggId++, biomeId, x, z:(Math.random()-.5)*20, rarity:rarity.name, value:rarity.value, mutation, state:"world", owner:null, guardian:null };
  eggs.set(egg.id, egg);
  return egg;
}
function loadSave() {
  try {
    if (!fs.existsSync(SAVE_FILE)) return;
    const data = JSON.parse(fs.readFileSync(SAVE_FILE,"utf8"));
    if (data.season) season = data.season;
    if (Array.isArray(data.eggs)) for (const e of data.eggs) eggs.set(e.id,e);
    nextEggId = Math.max(1, ...[...eggs.keys()].map(k => Number(k.split("_")[1])||0)) + 1;
  } catch(e) { console.error("Save load error",e); }
}
function save() {
  try {
    fs.writeFileSync(SAVE_FILE, JSON.stringify({season, eggs:[...eggs.values()].filter(e=>e.state!=="carried")},null,2));
  } catch(e) { console.error("Save error",e); }
}
loadSave();
if (!eggs.size) BIOMES.forEach((b)=>{ for(let i=0;i<5;i++) spawnEgg(b.id,b.x+(Math.random()-.5)*45); });

function biomeAt(x) {
  if (Math.abs(x) <= 18) return -1;
  let best = 0, dist = Infinity;
  for (const b of BIOMES) { const d=Math.abs(x-b.x); if(d<dist){dist=d;best=b.id;} }
  return best;
}
function publicPlayers() {
  return [...players.values()].map(p=>({id:p.id,name:p.name,x:p.x,z:p.z,rotation:p.rotation,speed:p.speed,carrying:p.carrying,coins:p.coins,biome:biomeAt(p.x),admin:p.admin===true}));
}
function snapshot() {
  return { players:publicPlayers(), eggs:[...eggs.values()], season, broadcasts:broadcasts.slice(-5), safeZone:{min:-18,max:18} };
}
function emitWorld() { io.emit("world",snapshot()); }

app.get("/health",(req,res)=>res.json({ok:true,game:"STEAL AN EGG",season:season.number,players:players.size}));
app.get("/api/status",(req,res)=>res.json({players:players.size,season,biomes:BIOMES.map(b=>b.name)}));
app.use(express.static(path.join(__dirname,"public")));
app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));

io.on("connection",(socket)=>{
  socket.emit("world",snapshot());
  socket.on("join",({name})=>{
    const clean=String(name||"Player").replace(/[<>]/g,"").slice(0,18) || "Player";
    const p={id:socket.id,name:clean,x:-280,z:0,rotation:0,speed:12,baseSpeed:12,carrying:null,coins:100,admin:false,authenticated:false};
    players.set(socket.id,p);
    socket.emit("joined",{id:socket.id});
    emitWorld();
  });
  socket.on("move",(data)=>{
    const p=players.get(socket.id); if(!p) return;
    p.x=Math.max(-340,Math.min(340,Number(data.x)||0));
    p.z=Math.max(-30,Math.min(30,Number(data.z)||0));
    p.rotation=Number(data.rotation)||0;
    p.speed=Math.max(4,Math.min(110,Number(data.speed)||p.baseSpeed));
    socket.broadcast.emit("playerMoved",{id:p.id,x:p.x,z:p.z,rotation:p.rotation,speed:p.speed});
  });
  socket.on("pickup",(eggId)=>{
    const p=players.get(socket.id), e=eggs.get(String(eggId));
    if(!p||!e||e.state!=="world"||p.carrying||Math.abs(p.x-e.x)>12||Math.abs(p.z-e.z)>12) return;
    e.state="carried"; e.owner=p.id; e.guardian={x:e.x,z:e.z};
    p.carrying=e.id;
    io.emit("notice",{text:`${p.name} picked up a ${e.rarity} egg! Guardian awakened!`,kind:"warn"});
    emitWorld();
  });
  socket.on("drop",( )=>{
    const p=players.get(socket.id); if(!p||!p.carrying)return;
    const e=eggs.get(p.carrying); if(e){e.state="dropped";e.owner=null;e.x=p.x;e.z=p.z;}
    p.carrying=null; emitWorld();
  });
  socket.on("treadmill",(mult)=>{
    const p=players.get(socket.id); if(!p)return;
    const m=[4,8,16,32].includes(Number(mult))?Number(mult):1;
    p.speed=p.baseSpeed*m; socket.emit("notice",{text:`${m}X RUN SPEED ACTIVATED!`,kind:"success"}); emitWorld();
  });
  socket.on("deposit",()=>{
    const p=players.get(socket.id); if(!p||!p.carrying||Math.abs(p.x)>18)return;
    const e=eggs.get(p.carrying); if(!e)return;
    p.coins += e.value; p.carrying=null; eggs.delete(e.id);
    socket.emit("notice",{text:`EGG SECURED! +${e.value} coins`,kind:"success"});
    setTimeout(()=>{ const b=BIOMES[Math.floor(Math.random()*BIOMES.length)]; const ne=spawnEgg(b.id,b.x+(Math.random()-.5)*45); io.emit("eggSpawn",ne); },3000);
    save(); emitWorld();
  });
  socket.on("adminAuth",(password)=>{
    const p=players.get(socket.id); if(!p)return;
    if(String(password)===ADMIN_PASSWORD && ADMIN_PASSWORD!=="change-me"){p.admin=true;p.authenticated=true;socket.emit("adminAuth",{ok:true});}
    else socket.emit("adminAuth",{ok:false,error:"Wrong password or ADMIN_PASSWORD is not configured on server."});
    emitWorld();
  });
  socket.on("adminAction",(a)=>{
    const p=players.get(socket.id); if(!p||!p.admin)return;
    if(a.type==="broadcast"){
      const msg=String(a.message||"").replace(/[<>]/g,"").slice(0,240);
      if(msg){broadcasts.push({message:msg,at:Date.now()});io.emit("broadcast",{message:msg});}
    }
    if(a.type==="event"){
      const event=String(a.event||"ADMIN ABUSE").slice(0,40);
      io.emit("adminEvent",{event,by:p.name});
      io.emit("notice",{text:`ADMIN ABUSE: ${event}!`,kind:"event"});
    }
    if(a.type==="coins"){
      const target=players.get(a.playerId);
      if(target) target.coins=Math.max(0,target.coins+Math.min(100000,Number(a.amount)||0));
    }
    if(a.type==="spawnEgg"){
      const b=BIOMES[Math.max(0,Math.min(7,Number(a.biome)||0))];
      const r=RARITIES.find(x=>x.name===a.rarity)||RARITIES[0];
      const e={id:"egg_"+nextEggId++,biomeId:b.id,x:b.x+(Math.random()-.5)*30,z:0,rarity:r.name,value:r.value,mutation:MUTATIONS.includes(a.mutation)?a.mutation:"NONE",state:"world",owner:null,guardian:null};
      eggs.set(e.id,e);io.emit("eggSpawn",e);
    }
    if(a.type==="season"){
      season={number:1,title:"THE GUARDIAN AWAKENS",update:String(a.update||"Season 1 update is live!").slice(0,180)};
      io.emit("seasonUpdate",season);
    }
    if(a.type==="speed"){
      const target=players.get(a.playerId);
      if(target) target.speed=[4,8,16,32].includes(Number(a.mult))?target.baseSpeed*Number(a.mult):target.baseSpeed;
    }
    save(); emitWorld();
  });
  socket.on("disconnect",()=>{
    const p=players.get(socket.id);
    if(p&&p.carrying){
      const e=eggs.get(p.carrying); if(e){e.state="dropped";e.owner=null;e.x=p.x;e.z=p.z;}
    }
    players.delete(socket.id);emitWorld();save();
  });
});

// Authoritative guardian chase and catch resolution.
setInterval(()=>{
  let changed=false;
  for(const p of players.values()){
    if(!p.carrying)continue;
    const e=eggs.get(p.carrying); if(!e)continue;
    if(Math.abs(p.x)<=18) { // Guardian cannot enter safezone.
      e.guardian=null;
      continue;
    }
    const origin=BIOMES[e.biomeId];
    const currentBiome=biomeAt(p.x);
    if(!e.guardian)e.guardian={x:origin.x,z:e.z};
    const dx=p.x-e.guardian.x, dz=p.z-e.guardian.z, d=Math.hypot(dx,dz);
    const step=1.65;
    if(d>1){e.guardian.x+=dx/d*step;e.guardian.z+=dz/d*step;}
    if(Math.hypot(p.x-e.guardian.x,p.z-e.guardian.z)<3.5){
      if(currentBiome===e.biomeId){
        e.state="world";e.owner=null;e.guardian=null;p.carrying=null;
        io.emit("notice",{text:`${p.name} was caught! Guardian returned the egg to its original biome.`,kind:"danger"});
      }else{
        e.state="dropped";e.owner=null;e.x=p.x;e.z=p.z;e.guardian=null;p.carrying=null;
        io.emit("notice",{text:`${p.name} was caught outside the egg's biome! Egg dropped on the ground.`,kind:"danger"});
      }
      changed=true;
    } else changed=true;
  }
  if(changed) emitWorld();
},100);

setInterval(save,15000);
server.listen(PORT,()=>console.log(`STEAL AN EGG listening on ${PORT}`));
