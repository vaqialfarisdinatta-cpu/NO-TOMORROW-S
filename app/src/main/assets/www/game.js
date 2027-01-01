"use strict";
/* NO TOMORROW'S v1.0 — survival zombie 3D third-person, kota Amerika luas.
   Original, terinspirasi mekanik Project Zomboid. Solo offline. */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const dist2=(x1,z1,x2,z2)=>{const dx=x1-x2,dz=z1-z2;return dx*dx+dz*dz};
function hash(x,z,s){let h=Math.sin(x*127.1+z*311.7+(s||0)*74.7)*43758.5453;return h-Math.floor(h)}
function rng(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const WORLD=800;            // dunia -800..800 (~1,6 km)
const BLOCK=64, ROAD=13;    // grid jalan tiap 64 m
const CHUNK=64;

/* ---------------- ITEM ---------------- */
const ITEMS={
 kaleng:{n:"Makanan Kaleng",w:.4,use:"food",v:38,d:"Mengurangi lapar"},
 roti:{n:"Roti",w:.3,use:"food",v:22,d:"Mengurangi lapar"},
 daging:{n:"Daging Kering",w:.3,use:"food",v:30,d:"Mengurangi lapar"},
 coklat:{n:"Cokelat",w:.1,use:"food",v:12,d:"Camilan manis"},
 air:{n:"Botol Air",w:.6,use:"water",v:45,d:"Mengurangi haus"},
 soda:{n:"Soda",w:.4,use:"water",v:25,d:"Segar, agak manis"},
 kopi:{n:"Kopi Kaleng",w:.3,use:"coffee",v:20,d:"Mengurangi lelah"},
 perban:{n:"Perban",w:.1,use:"bandage",d:"Menghentikan pendarahan"},
 obat:{n:"Obat Pereda Nyeri",w:.1,use:"pain",d:"Mengurangi rasa sakit"},
 antibiotik:{n:"Antibiotik",w:.1,use:"antibio",d:"Melawan infeksi"},
 kain:{n:"Kain",w:.1,d:"Bahan craft perban"},
 kayu:{n:"Kayu",w:1.2,d:"Bahan craft & bangunan"},
 papan:{n:"Papan",w:1.6,d:"Untuk barikade"},
 paku:{n:"Paku (kotak)",w:.3,d:"Untuk barikade & peti"},
 palu:{n:"Palu",w:.8,weapon:{dmg:16,range:1.9,cd:.55,noise:6},d:"Senjata + alat bangun"},
 bat:{n:"Tongkat Bisbol",w:1,weapon:{dmg:24,range:2.1,cd:.6,noise:7},d:"Senjata melee"},
 kapak:{n:"Kapak",w:1.6,weapon:{dmg:38,range:2,cd:.8,noise:8},d:"Senjata melee berat"},
 pisau:{n:"Pisau Dapur",w:.3,weapon:{dmg:18,range:1.6,cd:.38,noise:3},d:"Cepat dan senyap"},
 pistol:{n:"Pistol 9mm",w:.9,weapon:{dmg:55,range:60,cd:.42,noise:70,gun:true},d:"Berisik. Sangat berisik."},
 peluru:{n:"Peluru 9mm",w:.02,d:"Amunisi pistol"},
 baterai:{n:"Baterai",w:.1,use:"battery",d:"Isi ulang senter"},
 senter:{n:"Senter",w:.3,d:"Cahaya di kegelapan"},
 ransel:{n:"Ransel Besar",w:.8,use:"backpack",d:"+10 kg kapasitas"},
 bensin:{n:"Jerigen Bensin",w:3,use:"fuel",d:"Isi mobil terdekat"},
 rokok:{n:"Rokok",w:.05,use:"pain",d:"Menenangkan, sedikit"},
};
const LOOT={
 dapur:[["kaleng",.8],["roti",.6],["air",.6],["pisau",.25],["coklat",.4],["kopi",.3]],
 kulkas:[["daging",.6],["soda",.7],["air",.5],["roti",.4]],
 lemari:[["kain",.7],["perban",.35],["ransel",.18],["bat",.2],["senter",.25]],
 kamar:[["kain",.5],["coklat",.4],["obat",.3],["baterai",.4]],
 rak_toko:[["kaleng",.9],["air",.8],["roti",.7],["soda",.6],["coklat",.6],["kopi",.4]],
 medis:[["perban",.85],["obat",.7],["antibiotik",.45],["kain",.5]],
 polisi:[["peluru",.85],["pistol",.3],["perban",.4],["senter",.3]],
 bengkel:[["palu",.6],["paku",.8],["papan",.6],["kayu",.6],["baterai",.4],["bensin",.3]],
 gudang:[["papan",.8],["kayu",.8],["paku",.7],["kaleng",.4],["kapak",.25]],
 kantor:[["kopi",.6],["coklat",.5],["kain",.3],["baterai",.3]],
 mayat:[["kain",.4],["coklat",.3],["peluru",.25],["perban",.2]],
 mobil:[["air",.4],["coklat",.4],["baterai",.3],["palu",.2]],
};
const RECIPES=[
 {id:"perban",n:"Perban",need:{kain:2},out:{perban:1},d:"2 kain"},
 {id:"api",n:"Api Unggun (bangun)",need:{kayu:3},build:"campfire",d:"3 kayu — hangat, cahaya, masak suasana"},
 {id:"barikade",n:"Barikade Papan (bangun)",need:{papan:3,paku:1},build:"barricade",d:"3 papan + 1 paku, perlu palu"},
 {id:"peti",n:"Peti Penyimpanan (bangun)",need:{papan:4,paku:1},build:"crate",d:"4 papan + 1 paku, perlu palu"},
 {id:"tongkat",n:"Tongkat Kayu (senjata)",need:{kayu:2,kain:1},out:{bat:1},d:"2 kayu + 1 kain"},
];

/* ---------------- STATE ---------------- */
const DEFSET={quality:"rendah",sens:100,fps:false,sound:true};
let settings=Object.assign({},DEFSET,JSON.parse(localStorage.getItem("nt_settings")||"{}"));
let G=null; // game state saat main
function newState(){
 return {mode:"menu",time:8.2,day:1,kills:0,rain:0,rainT:180,
  p:{x:6,z:6,yaw:0,hp:100,food:82,water:78,stam:100,tired:12,bleed:0,infect:0,pain:0,
     crouch:false,run:false,light:false,battery:100,weapon:null,swing:0,atkCd:0,hurtT:0,stepT:0},
  inv:[],cap:12,looted:{},placed:[],cars:{},search:null,car:null,objective:0,dead:false,saveT:20};
}
function saveGame(){ if(!G||G.mode!=="play")return;
 const s={time:G.time,day:G.day,kills:G.kills,p:G.p,inv:G.inv,cap:G.cap,looted:G.looted,
  placed:G.placed,cars:G.cars,objective:G.objective};
 localStorage.setItem("nt_save",JSON.stringify(s)); }
function loadSave(){ try{return JSON.parse(localStorage.getItem("nt_save"))}catch(e){return null} }
function hasSave(){ return !!loadSave() }

/* ---------------- RENDERER / SCENE ---------------- */
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"high-performance"});
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;
renderer.outputColorSpace=THREE.SRGBColorSpace;
$("gl").appendChild(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9fc3dd);
scene.fog=new THREE.Fog(0x9fc3dd,60,190);
const camera=new THREE.PerspectiveCamera(58,1,.1,600);
function resize(){ const w=innerWidth,h=innerHeight;
 const pr=settings.quality==="sedang"?Math.min(devicePixelRatio||1,2):Math.min(devicePixelRatio||1,1.6);
 renderer.setPixelRatio(Math.max(pr,1.25)); // lantai resolusi: jangan burik
 renderer.setSize(w,h); camera.aspect=w/h; camera.updateProjectionMatrix(); }
addEventListener("resize",resize);

const hemi=new THREE.HemisphereLight(0xcfe5ff,0x5a5a48,.85); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe3b3,2.4);
sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-55,right:55,top:55,bottom:-55,near:1,far:220});
sun.shadow.bias=-0.0006; scene.add(sun); scene.add(sun.target);
const moon=new THREE.DirectionalLight(0x8fb0dd,.0); scene.add(moon); scene.add(moon.target);
const flash=new THREE.SpotLight(0xffe8c0,0,34,.62,.45,1.2); scene.add(flash); scene.add(flash.target);
// kubah langit gradien (shader ringan, warna di-update per jam)
const skyUni={top:{value:new THREE.Color(0x4a86c4)},bot:{value:new THREE.Color(0xcfe0ea)}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(480,16,10),new THREE.ShaderMaterial({
 side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyUni,
 vertexShader:"varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
 fragmentShader:"uniform vec3 top;uniform vec3 bot;varying vec3 vP;void main(){float h=clamp(normalize(vP).y*1.6+.12,0.,1.);gl_FragColor=vec4(mix(bot,top,pow(h,.75)),1.);}"}));
scene.add(sky);
// tanah dasar jauh
const groundMat=new THREE.MeshStandardMaterial({color:0x5d6b4a,roughness:1});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(2400,2400),groundMat);
ground.rotation.x=-Math.PI/2; ground.position.y=-.06; ground.receiveShadow=true; scene.add(ground);

/* merged-box builder: satu mesh per chunk, vertex colors */
const MAT_WORLD=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,metalness:.02});
const MAT_ROOF=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,transparent:true,opacity:1});
class Builder{
 constructor(){this.pos=[];this.nor=[];this.col=[];this.idx=[];this.n=0;this.c=new THREE.Color()}
 box(x,y,z,w,h,d,color,ry){
  const c=this.c.set(color),hw=w/2,hh=h/2,hd=d/2,cs=Math.cos(ry||0),sn=Math.sin(ry||0);
  const faces=[ // [normal, 4 corners]
   [[0,1,0],[-hw,hh,-hd],[hw,hh,-hd],[hw,hh,hd],[-hw,hh,hd]],
   [[0,-1,0],[-hw,-hh,hd],[hw,-hh,hd],[hw,-hh,-hd],[-hw,-hh,-hd]],
   [[0,0,1],[-hw,-hh,hd],[hw,-hh,hd],[hw,hh,hd],[-hw,hh,hd]],
   [[0,0,-1],[hw,-hh,-hd],[-hw,-hh,-hd],[-hw,hh,-hd],[hw,hh,-hd]],
   [[1,0,0],[hw,-hh,hd],[hw,-hh,-hd],[hw,hh,-hd],[hw,hh,hd]],
   [[-1,0,0],[-hw,-hh,-hd],[-hw,-hh,hd],[-hw,hh,hd],[-hw,hh,-hd]]];
  const shade=[1,.55,.82,.7,.9,.76];
  for(let f=0;f<6;f++){const[n,...vs]=faces[f];
   const nx=n[0]*cs+n[2]*sn,nz=-n[0]*sn+n[2]*cs;
   for(const v of vs){this.pos.push(x+v[0]*cs+v[2]*sn,y+v[1],z-v[0]*sn+v[2]*cs);
    this.nor.push(nx,n[1],nz);
    const s=shade[f];this.col.push(c.r*s,c.g*s,c.b*s);}
   const b=this.n;this.idx.push(b,b+1,b+2,b,b+2,b+3);this.n+=4;}
 }
 mesh(mat,shadow){const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(this.pos,3));
  g.setAttribute("normal",new THREE.Float32BufferAttribute(this.nor,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(this.col,3));
  g.setIndex(this.idx);
  const m=new THREE.Mesh(g,mat||MAT_WORLD);
  m.castShadow=shadow!==false;m.receiveShadow=true;return m;}
}
const signCache={};
function signMesh(text,bg,fg,w){
 const key=text+bg; let tex=signCache[key];
 if(!tex){const cv=document.createElement("canvas");cv.width=512;cv.height=96;
  const c=cv.getContext("2d");c.fillStyle=bg;c.fillRect(0,0,512,96);
  c.fillStyle=fg;c.font="900 52px Arial";c.textAlign="center";c.textBaseline="middle";
  c.fillText(text,256,52);
  tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;signCache[key]=tex;}
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*96/512),
  new THREE.MeshBasicMaterial({map:tex}));
 return m;
}

/* ---------------- DUNIA / CHUNK ---------------- */
const chunks=new Map(); let buildQueue=[];
const HOUSE_COLORS=[0xd8cfb8,0xc9b8a3,0xb7c0b2,0xd3b7a7,0xc4ccd4,0xe0d6c2,0xbfae94];
const ROOF_COLORS=[0x6b4a3a,0x4c4f55,0x7a5540,0x5d4438,0x3f4a4c];
const CAR_COLORS=[0x9e2b25,0x2e4a6b,0xc8c8c4,0x33383c,0x7a7f72,0xb08a3e,0x5b3a5e,0xdad4c4];
const COMMERCIAL=[
 {t:"supermarket",n:"FRESHMART",loot:"rak_toko",c:0xd8d2c0,sign:"#1d4d33"},
 {t:"polisi",n:"POLICE",loot:"polisi",c:0x9aa4ae,sign:"#1c2f4a"},
 {t:"klinik",n:"CLINIC",loot:"medis",c:0xe4e6e2,sign:"#7a1f1f"},
 {t:"hardware",n:"HARDWARE",loot:"bengkel",c:0xc7a06a,sign:"#5a3a14"},
 {t:"diner",n:"DINER",loot:"dapur",c:0xd9c9b8,sign:"#8c2b20"},
 {t:"gudang",n:"WAREHOUSE",loot:"gudang",c:0x8d9299,sign:"#33383c"},
 {t:"sekolah",n:"SCHOOL",loot:"kantor",c:0xb98a68,sign:"#4a3a20"},
 {t:"kantor",n:"OFFICES",loot:"kantor",c:0xaeb6ba,sign:"#2c3438"},
 {t:"pom",n:"GAS & GO",loot:"bengkel",c:0xdcd6c8,sign:"#a8321f"},
];
function blockInfo(bx,bz){
 const cx=bx*BLOCK+32,cz=bz*BLOCK+32,r=Math.hypot(cx,cz);
 if(bx===0&&bz===0)return{type:"spawn",cx,cz};
 if(r>WORLD-40)return{type:"forest",cx,cz};
 const h=hash(bx,bz,7);
 if(r>560)return{type:h<.55?"forest":h<.8?"houses":"park",cx,cz};
 const commP=r<220?.42:r<400?.26:.12;
 if(h<commP){const ci=Math.floor(hash(bx,bz,8)*COMMERCIAL.length);
  return{type:"commercial",com:COMMERCIAL[ci],cx,cz};}
 if(h<commP+.5)return{type:"houses",cx,cz};
 if(h<commP+.62)return{type:"park",cx,cz};
 if(h<commP+.72)return{type:"parking",cx,cz};
 return{type:"houses",cx,cz};
}
function tree(b,coll,x,z,s,R){
 b.box(x,1.1*s,z,.32*s,2.2*s,.32*s,0x5a4230);
 const g=[0x3f6034,0x4a6e38,0x36552e,0x55763c][Math.floor(R()*4)];
 b.box(x,3.1*s,z,2.2*s,2.4*s,2.2*s,g,R()*.8);
 b.box(x+.5*s,4.2*s,z-.3*s,1.5*s,1.6*s,1.5*s,g,R()*.8);
 coll.push({x1:x-.3,z1:z-.3,x2:x+.3,z2:z+.3});
}
function carMesh(color){
 const b=new Builder();
 b.box(0,.55,0,1.85,.62,4.3,color);
 b.box(0,1.12,-.15,1.65,.58,2.1,0x1c2126);
 for(const[wx,wz]of[[-.85,1.4],[.85,1.4],[-.85,-1.4],[.85,-1.4]])
  b.box(wx,.34,wz,.26,.68,.68,0x14171a);
 b.box(0,.62,2.16,1.5,.16,.06,0xfff2c8);
 b.box(0,.62,-2.16,1.5,.16,.06,0x8c2b20);
 const g=new THREE.Group();g.add(b.mesh(MAT_WORLD));return g;
}
/* bangunan bisa dimasuki: dinding+celah pintu, atap terpisah, interior via callback */
function building(ch,b,rb,cx,cz,w,d,h,wall,roof,doorSide,interior){
 const t=.32,hw=w/2,hd=d/2;
 b.box(cx,.09,cz,w,.18,d,0x8a7f6e); // lantai
 const seg=(x,z,sw,sd)=>{b.box(x,h/2,z,sw,h,sd,wall);
  ch.colliders.push({x1:x-sw/2,z1:z-sd/2,x2:x+sw/2,z2:z+sd/2});};
 const wallRun=(horizontal,fixed,from,to,doorAt)=>{
  const gap=1.35;
  const parts=doorAt===null?[[from,to]]:[[from,doorAt-gap/2],[doorAt+gap/2,to]];
  for(const[a,bb]of parts){if(bb-a<.2)continue;const mid=(a+bb)/2,len=bb-a;
   if(horizontal)seg(mid,fixed,len,t);else seg(fixed,mid,t,len);}
  if(doorAt!==null){ // ambang atas pintu
   if(horizontal)b.box(doorAt,h-.35,fixed,gap,.7,t,wall);
   else b.box(fixed,h-.35,doorAt,t,.7,gap,wall);}
 };
 wallRun(true,cz-hd,cx-hw,cx+hw,doorSide==="n"?cx:null);
 wallRun(true,cz+hd,cx-hw,cx+hw,doorSide==="s"?cx:null);
 wallRun(false,cx-hw,cz-hd,cz+hd,doorSide==="w"?cz:null);
 wallRun(false,cx+hw,cz-hd,cz+hd,doorSide==="e"?cz:null);
 // jendela (visual, kaca gelap memantulkan langit)
 const winC=0x2c3e4a;
 for(let i=-1;i<=1;i++){if(i===0&&doorSide==="s")continue;
  b.box(cx+i*w/3.4,h*.58,cz+hd+.03,1.3,1.25,.07,winC);
  b.box(cx+i*w/3.4,h*.58,cz-hd-.03,1.3,1.25,.07,winC);}
 for(let i=-1;i<=1;i+=2){
  b.box(cx+hw+.03,h*.58,cz+i*d/3.4,.07,1.25,1.3,winC);
  b.box(cx-hw-.03,h*.58,cz+i*d/3.4,.07,1.25,1.3,winC);}
 // trim + atap berundak (low-poly)
 b.box(cx,h+.08,cz,w+.5,.18,d+.5,0xe8e2d4);
 if(w<=16){rb.box(cx,h+.55,cz,w+.7,.8,d+.7,roof);
  rb.box(cx,h+1.25,cz,w*.72,.75,d*.72,roof);
  rb.box(cx,h+1.9,cz,w*.42,.7,d*.42,roof);}
 else rb.box(cx,h+.3,cz,w+.7,.5,d+.7,roof);
 ch.roofs.push({x1:cx-hw,z1:cz-hd,x2:cx+hw,z2:cz+hd});
 if(interior)interior(cx,cz,w,d);
}
function furniture(ch,b,x,z,w,d,h,color,collide){
 b.box(x,h/2+.15,z,w,h,d,color);
 if(collide!==false)ch.colliders.push({x1:x-w/2,z1:z-d/2,x2:x+w/2,z2:z+d/2});
}
function addContainer(ch,x,z,type,name,id){
 ch.containers.push({x,z,type,name,id});
}
function houseInterior(ch,b,cx,cz,w,d,R,prefix){
 const id=s=>prefix+"_"+s;
 // dapur
 furniture(ch,b,cx-w/2+1.6,cz-d/2+.7,2.6,1,1,0xb8b0a0);
 furniture(ch,b,cx-w/2+.7,cz-d/2+2,1,1.4,1.9,0xd8dcda);
 addContainer(ch,cx-w/2+1.6,cz-d/2+1.5,"dapur","Lemari Dapur",id("dapur"));
 addContainer(ch,cx-w/2+1.6,cz-d/2+2.2,"kulkas","Kulkas",id("kulkas"));
 // ruang tengah: sofa, meja, tv
 furniture(ch,b,cx+1,cz+1.4,2.6,1,.8,0x6b5a4e);
 furniture(ch,b,cx+1,cz+.1,1.6,.8,.45,0x7a6248);
 furniture(ch,b,cx+1,cz-d/2+.5,2,.4,1.1,0x2c2c2e);
 addContainer(ch,cx+2.6,cz+1.4,"kamar","Laci Meja",id("laci"));
 // kamar tidur: kasur bisa tidur + lemari
 furniture(ch,b,cx+w/2-1.5,cz+d/2-1.3,1.7,2.6,.65,0x8a9bb0);
 b.box(cx+w/2-1.5,.62,cz+d/2-2.2,1.5,.18,.7,0xe8e6da);
 ch.beds.push({x:cx+w/2-1.5,z:cz+d/2-1.3});
 furniture(ch,b,cx+w/2-.7,cz+d/2-3.6,.9,1.8,2.1,0x7a6248);
 addContainer(ch,cx+w/2-1.7,cz+d/2-3.6,"lemari","Lemari Pakaian",id("lemari"));
 addContainer(ch,cx-w/2+1,cz+d/2-1,"kamar","Kotak di Kamar Mandi",id("mandi"));
 if(R()<.5)addContainer(ch,cx-1,cz+d/2-1.2,"gudang","Kotak Perkakas",id("tools"));
}
function buildChunk(bx,bz){
 const info=blockInfo(bx,bz),R=rng((bx*73856093)^(bz*19349663)^0x9e3779b9);
 const b=new Builder(),rb=new Builder();
 const ch={bx,bz,group:new THREE.Group(),colliders:[],containers:[],beds:[],roofs:[],cars:[],info};
 const x0=bx*BLOCK,z0=bz*BLOCK,cx=info.cx,cz=info.cz;
 // tanah blok + jalan barat & utara + trotoar + garis
 const grass=[0x5d6b4a,0x647550,0x55663f,0x6a7a52][Math.floor(R()*4)];
 b.box(cx,-.04,cz,BLOCK,.08,BLOCK,grass);
 b.box(x0,.0,cz,ROAD,.1,BLOCK,0x33373b);
 b.box(cx,.0,z0,BLOCK,.1,ROAD,0x33373b);
 b.box(x0+ROAD/2+.7,.02,cz,1.4,.14,BLOCK,0x9a968c);
 b.box(cx,.02,z0+ROAD/2+.7,BLOCK,.14,1.4,0x9a968c);
 for(let i=0;i<8;i++){b.box(x0,.07,z0+4+i*8,.28,.03,3,0xd8c86a);
  b.box(x0+4+i*8,.07,z0,3,.03,.28,0xd8c86a);}
 // lampu jalan
 for(const[lx,lz]of[[x0+ROAD/2+1,z0+16],[x0+16,z0+ROAD/2+1]]){
  b.box(lx,2.6,lz,.18,5.2,.18,0x3c4248);b.box(lx,5.25,lz,.7,.18,.35,0xf5e6b8);
  ch.colliders.push({x1:lx-.2,z1:lz-.2,x2:lx+.2,z2:lz+.2});}
 const parkCar=(x,z,ry)=>{
  const id="car_"+bx+"_"+bz+"_"+ch.cars.length;
  const saved=G&&G.cars[id];
  const car={id,x:saved?saved.x:x,z:saved?saved.z:z,ry:saved?saved.ry:ry,
   fuel:saved?saved.fuel:25+R()*60,hp:saved?saved.hp:100,
   color:CAR_COLORS[Math.floor(R()*CAR_COLORS.length)],speed:0,mesh:null};
  car.mesh=carMesh(car.color);car.mesh.position.set(car.x,0,car.z);car.mesh.rotation.y=car.ry;
  ch.group.add(car.mesh);ch.cars.push(car);return car;};
 const dumpster=(x,z)=>{furniture(ch,b,x,z,2.2,1.2,1.3,0x3d5a44);
  addContainer(ch,x,z+1.1,"gudang","Tempat Sampah Besar","dump_"+bx+"_"+bz+"_"+x.toFixed(0));};

 if(info.type==="spawn"||info.type==="houses"){
  const lots=info.type==="spawn"?[[0,0]]:[[-13,-13],[13,-13],[-13,13],[13,13]];
  lots.forEach(([ox,oz],i)=>{
   if(info.type!=="spawn"&&R()<.12){ // lahan kosong berpohon
    for(let k=0;k<5;k++)tree(b,ch.colliders,cx+ox-8+R()*16,cz+oz-8+R()*16,.9+R()*.5,R);return;}
   const hx=cx+ox,hz=cz+oz,w=11+R()*2,d=9+R()*2;
   const wall=HOUSE_COLORS[Math.floor(R()*HOUSE_COLORS.length)];
   const roof=ROOF_COLORS[Math.floor(R()*ROOF_COLORS.length)];
   b.box(hx,.03,hz+ (oz<0?-1:1)*(d/2+4),4.4,.06,8,0x8f8b82); // driveway
   building(ch,b,rb,hx,hz,w,d,3.3,wall,roof,oz<0?"n":"s",
    (ix,iz,iw,id2)=>houseInterior(ch,b,ix,iz,iw,id2,R,"h_"+bx+"_"+bz+"_"+i));
   // pagar + pohon + mobil kadang
   for(let fx=-9;fx<=9;fx+=3)if(Math.abs(fx)>2)
    b.box(hx+fx,.5,hz+(oz<0?-1:1)*(d/2+7.5),2.8,1,.12,0xd8d2c2);
   tree(b,ch.colliders,hx-8.5,hz-6,1+R()*.4,R);
   if(R()<.55)parkCar(hx+3.4,hz+(oz<0?-1:1)*(d/2+4.5),oz<0?Math.PI:0);
  });
  if(info.type==="spawn"){ // lingkungan rumah spawn tetap hidup
   for(const[ox,oz]of[[-20,-16],[20,-14],[-19,17],[21,15]])
    tree(b,ch.colliders,cx+ox,cz+oz,1.1,R);
   parkCar(cx+12,cz+9,Math.PI/2);
  }
 } else if(info.type==="commercial"){
  const com=info.com,big=com.t==="supermarket"||com.t==="gudang"||com.t==="sekolah";
  const w=big?34:26,d=big?22:18,h=com.t==="kantor"?7:4.6;
  b.box(cx,.03,cz+d/2+9,w+8,.06,13,0x3c4045); // parkiran
  for(let i=0;i<8;i++)b.box(cx-w/2+2+i*4.4,.08,cz+d/2+13,.16,.03,4.6,0xd8d8d0);
  building(ch,b,rb,cx,cz,w,d,h,com.c,0x4c4f55,"s",(ix,iz,iw,id2)=>{
   const rows=big?4:3;
   for(let rI=0;rI<rows;rI++)for(let sI=0;sI<3;sI++){
    const sx=ix-iw/2+5+sI*(iw-10)/2,sz=iz-id2/2+4+rI*(id2-8)/Math.max(1,rows-1);
    furniture(ch,b,sx,sz,5.4,1.1,1.9,com.t==="gudang"?0x7a6a52:0x9aa2a8);
    addContainer(ch,sx,sz+1.2,com.loot,"Rak "+com.n,"com_"+bx+"_"+bz+"_"+rI+"_"+sI);}
   furniture(ch,b,ix,iz+id2/2-2.2,7,1.1,1.1,0x6b5a4e);
   addContainer(ch,ix+4.6,iz+id2/2-2.2,com.loot,"Di Balik Kasir","com_"+bx+"_"+bz+"_kasir");
   if(com.t==="klinik"){furniture(ch,b,ix-iw/2+2.4,iz+id2/2-2.4,1.2,2.4,.7,0xdde4e2);
    ch.beds.push({x:ix-iw/2+2.4,z:iz+id2/2-2.4});}
  });
  const sign=signMesh(com.n,com.sign,"#f2ecdc",Math.min(16,w*.62));
  sign.position.set(cx,h+.1,cz+d/2+.45);ch.group.add(sign);
  if(com.t==="pom"){ // kanopi + pompa
   for(const[px,pz]of[[-7,0],[7,0],[-7,8],[7,8]]){
    b.box(cx+px,2.4,cz+d/2+5+pz,.4,4.8,.4,0xb8bcc0);
    ch.colliders.push({x1:cx+px-.3,z1:cz+d/2+4.7+pz,x2:cx+px+.3,z2:cz+d/2+5.3+pz});}
   rb.box(cx,5.1,cz+d/2+9,19,.5,12,0xe8e2d4);
   ch.roofs.push({x1:cx-9,z1:cz+d/2+3,x2:cx+9,z2:cz+d/2+15});
   for(let i=-1;i<=1;i++){furniture(ch,b,cx+i*5,cz+d/2+9,.9,.7,1.5,0xa8321f);
    addContainer(ch,cx+i*5,cz+d/2+10.2,"bengkel","Pompa Bensin","pom_"+bx+"_"+bz+"_"+i);}
  }
  const nCar=2+Math.floor(R()*4);
  for(let i=0;i<nCar;i++)parkCar(cx-w/2+4+R()*(w-8),cz+d/2+13,0);
  dumpster(cx+w/2+3,cz-d/2+2);
 } else if(info.type==="park"){
  b.box(cx,.03,cz,44,.06,4,0xb8a888);b.box(cx,.03,cz,4,.06,44,0xb8a888);
  for(let i=0;i<14;i++){const tx=cx-22+R()*44,tz=cz-22+R()*44;
   if(Math.abs(tx-cx)>4&&Math.abs(tz-cz)>4)tree(b,ch.colliders,tx,tz,.9+R()*.7,R);}
  for(let i=0;i<4;i++)furniture(ch,b,cx-14+i*9,cz+3.4,2.2,.7,.6,0x7a6248);
  b.box(cx+10,1.6,cz-10,.3,3.2,.3,0xa8321f);b.box(cx+10,3.3,cz-10,4.4,.25,.3,0xa8321f);
  b.box(cx-12,.5,cz+12,3.4,1,3.4,0xd8c8a0); // bak pasir
  addContainer(ch,cx-12,cz+14.4,"kamar","Tas Tertinggal di Taman","park_"+bx+"_"+bz);
 } else if(info.type==="parking"){
  b.box(cx,.03,cz,46,.06,40,0x3c4045);
  for(let i=0;i<10;i++){b.box(cx-20+i*4.4,.08,cz-14,.16,.03,5,0xd8d8d0);
   b.box(cx-20+i*4.4,.08,cz+14,.16,.03,5,0xd8d8d0);}
  const n=5+Math.floor(R()*6);
  for(let i=0;i<n;i++)parkCar(cx-19+R()*38,cz+(R()<.5?-14:14),R()<.5?0:Math.PI);
  dumpster(cx+20,cz);dumpster(cx-20,cz+6);
  tree(b,ch.colliders,cx,cz,1.1,R);
 } else { // forest
  for(let i=0;i<42;i++)tree(b,ch.colliders,cx-29+R()*58,cz-29+R()*58,.9+R()*.9,R);
  for(let i=0;i<6;i++)b.box(cx-26+R()*52,.35,cz-26+R()*52,1+R()*1.6,.7,1+R(),0x7d7f78,R());
  if(R()<.4)addContainer(ch,cx,cz,"gudang","Peti di Hutan","forest_"+bx+"_"+bz);
 }
 // mobil liar di jalan kadang + reruntuhan
 if(R()<.4)parkCar(x0+3,cz-18+R()*36,R()<.5?0:Math.PI);
 if(R()<.3){b.box(x0-3,.4,cz+10+R()*20,1.6,.8,2.6,0x4a3a30,R());} // puing

 const worldMesh=b.mesh(MAT_WORLD);ch.group.add(worldMesh);
 ch.roofMesh=rb.mesh(MAT_ROOF);ch.group.add(ch.roofMesh);
 scene.add(ch.group);
 return ch;
}
function chunkRadius(){return settings.quality==="sedang"?3:2}
function updateChunks(px,pz){
 const cbx=Math.floor(px/BLOCK),cbz=Math.floor(pz/BLOCK),rad=chunkRadius();
 const need=[];
 for(let dx=-rad;dx<=rad;dx++)for(let dz=-rad;dz<=rad;dz++){
  const bx=cbx+dx,bz=cbz+dz,key=bx+","+bz;
  if(Math.abs(bx*BLOCK+32)>WORLD+64||Math.abs(bz*BLOCK+32)>WORLD+64)continue;
  if(!chunks.has(key))need.push([dx*dx+dz*dz,bx,bz]);}
 need.sort((a,b2)=>a[0]-b2[0]);buildQueue=need;
 for(const[key,ch]of chunks){
  if(Math.abs(ch.bx-cbx)>rad+1||Math.abs(ch.bz-cbz)>rad+1){
   scene.remove(ch.group);
   ch.group.traverse(o=>{if(o.geometry)o.geometry.dispose()});
   chunks.delete(key);}}
 // atap transparan bila pemain di dalam bangunan chunk itu
 for(const ch of chunks.values()){
  let inside=false;
  for(const r of ch.roofs)if(px>r.x1&&px<r.x2&&pz>r.z1&&pz<r.z2){inside=true;break}
  if(ch.roofMesh)ch.roofMesh.visible=!inside;}
}
function processBuildQueue(budgetMs){
 const t0=performance.now();
 while(buildQueue.length&&performance.now()-t0<budgetMs){
  const[,bx,bz]=buildQueue.shift(),key=bx+","+bz;
  if(!chunks.has(key))chunks.set(key,buildChunk(bx,bz));}
}
function nearbyChunks(x,z){
 const cbx=Math.floor(x/BLOCK),cbz=Math.floor(z/BLOCK),out=[];
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
  const ch=chunks.get((cbx+dx)+","+(cbz+dz));if(ch)out.push(ch);}
 return out;
}
/* collision lingkaran vs AABB, geser keluar */
function collide(x,z,r){
 for(const ch of nearbyChunks(x,z))for(const c of ch.colliders){
  const nx=clamp(x,c.x1,c.x2),nz=clamp(z,c.z1,c.z2);
  let dx=x-nx,dz=z-nz;const d2=dx*dx+dz*dz;
  if(d2<r*r){if(d2<1e-6){x=c.x2+r;continue}
   const d=Math.sqrt(d2);x=nx+dx/d*r;z=nz+dz/d*r;}}
 for(const c of placedColliders){
  const nx=clamp(x,c.x1,c.x2),nz=clamp(z,c.z1,c.z2);
  let dx=x-nx,dz=z-nz;const d2=dx*dx+dz*dz;
  if(d2<r*r&&d2>1e-6){const d=Math.sqrt(d2);x=nx+dx/d*r;z=nz+dz/d*r;}}
 return[x,z];
}

/* ---------------- KARAKTER ---------------- */
const GEO={torso:new THREE.BoxGeometry(.52,.72,.3),head:new THREE.BoxGeometry(.34,.38,.34),
 arm:new THREE.BoxGeometry(.16,.66,.16),leg:new THREE.BoxGeometry(.2,.9,.2),
 hair:new THREE.BoxGeometry(.37,.14,.37)};
function humanoid(shirt,pants,skin,hair,zombie){
 const g=new THREE.Group();
 const M=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9});
 const torso=new THREE.Mesh(GEO.torso,M(shirt));torso.position.y=1.28;g.add(torso);
 const head=new THREE.Mesh(GEO.head,M(skin));head.position.y=1.86;g.add(head);
 const hairM=new THREE.Mesh(GEO.hair,M(hair));hairM.position.y=2.06;g.add(hairM);
 const mkLimb=(geo,color,x,y)=>{const p=new THREE.Group();p.position.set(x,y,0);
  const m=new THREE.Mesh(geo,M(color));m.position.y=-geo.parameters.height/2;p.add(m);g.add(p);return p};
 const armL=mkLimb(GEO.arm,shirt,-.36,1.58),armR=mkLimb(GEO.arm,shirt,.36,1.58);
 const legL=mkLimb(GEO.leg,pants,-.15,.94),legR=mkLimb(GEO.leg,pants,.15,.94);
 // senjata di tangan kanan
 const weapons={};
 const wdefs={bat:[.09,.85,.09,0x9a7648],kapak:[.08,.8,.3,0x7a6248],pisau:[.05,.4,.1,0xb8bcc0],
  palu:[.07,.5,.22,0x6b6f72],pistol:[.08,.16,.34,0x24282c]};
 for(const k in wdefs){const[w,h,d,c]=wdefs[k];
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),M(c));
  m.position.set(0,-.72,0);m.rotation.x=k==="pistol"?Math.PI/2:.5;m.visible=false;
  armR.add(m);weapons[k]=m;}
 g.traverse(o=>{o.castShadow=true});
 if(zombie){armL.rotation.x=-1.25;armR.rotation.x=-1.35;torso.rotation.x=.14;head.rotation.z=.18;}
 return{g,armL,armR,legL,legR,torso,head,weapons};
}
function animateHumanoid(m,phase,speedAmt,crouch,attackT,zombie){
 const s=Math.sin(phase)*.75*speedAmt;
 m.legL.rotation.x=s;m.legR.rotation.x=-s;
 if(zombie){m.armL.rotation.x=-1.25+Math.sin(phase*.7)*.14;
  m.armR.rotation.x=-1.35+Math.cos(phase*.6)*.14;}
 else if(attackT>0){const t=1-attackT; // ayunan 0..1
  m.armR.rotation.x=-2.4*Math.sin(t*Math.PI);m.armL.rotation.x=-s*.7;}
 else{m.armL.rotation.x=-s*.8;m.armR.rotation.x=s*.8;}
 m.g.position.y=crouch?-.34:Math.abs(Math.sin(phase))*.06*speedAmt;
 m.torso.rotation.x=crouch?.42:(zombie?.14:.06*speedAmt);
}
const playerModel=humanoid(0x4a5d43,0x3a3f4a,0xd9a37e,0x2c2018,false);
scene.add(playerModel.g);

/* ---------------- ZOMBIE ---------------- */
const ZOMBIE_SKINS=[0x9aa583,0x8a9478,0xa8a58c],ZOMBIE_SHIRTS=[0x5d5348,0x4a4f5d,0x6b4a42,0x555f4a,0x71665a];
const zombies=[];
for(let i=0;i<36;i++){
 const m=humanoid(ZOMBIE_SHIRTS[i%5],0x3c3a36,ZOMBIE_SKINS[i%3],0x241c14,true);
 m.g.visible=false;scene.add(m.g);
 zombies.push({m,x:0,z:0,yaw:0,hp:60,active:false,dead:false,state:"wander",
  tx:0,tz:0,atkCd:0,phase:Math.random()*6,speed:1.5+Math.random()*.8,corpseT:0,groanT:Math.random()*8,hitT:0});
}
function zombieTargetCount(){
 if(!G)return 0;
 const info=blockInfo(Math.floor(G.p.x/BLOCK),Math.floor(G.p.z/BLOCK));
 let base=info.type==="commercial"?16:info.type==="forest"?5:info.type==="park"?8:11;
 const night=(G.time<5.5||G.time>19.5);
 if(night)base*=1.5;
 if(settings.quality==="sedang")base*=1.3;
 return Math.min(30,Math.round(base));
}
function spawnZombie(z){
 const a=Math.random()*Math.PI*2,d=42+Math.random()*38;
 z.x=clamp(G.p.x+Math.cos(a)*d,-WORLD,WORLD);
 z.z=clamp(G.p.z+Math.sin(a)*d,-WORLD,WORLD);
 z.hp=55+Math.random()*45;z.active=true;z.dead=false;z.state="wander";
 z.tx=z.x;z.tz=z.z;z.m.g.visible=true;z.m.g.rotation.set(0,0,0);z.corpseT=0;
}
function makeNoise(x,z,radius){
 for(const zb of zombies){if(!zb.active||zb.dead)continue;
  if(dist2(zb.x,zb.z,x,z)<radius*radius){zb.state="chase";zb.tx=x;zb.tz=z;}}
}
function losBlocked(x1,z1,x2,z2){
 const d=Math.hypot(x2-x1,z2-z1),steps=Math.floor(d/1.2);
 for(let i=2;i<steps-1;i++){const t=i/steps,px=lerp(x1,x2,t),pz=lerp(z1,z2,t);
  for(const ch of nearbyChunks(px,pz))for(const c of ch.colliders)
   if(px>c.x1&&px<c.x2&&pz>c.z1&&pz<c.z2)return true;}
 return false;
}
const dynamicContainers=[]; // mayat zombie dll
function damageZombie(z,dmg,fromX,fromZ){
 z.hp-=dmg;z.hitT=.18;z.state="chase";z.tx=fromX;z.tz=fromZ;
 playSound("hit");
 if(z.hp<=0&&!z.dead){z.dead=true;z.corpseT=90;G.kills++;
  z.m.g.rotation.x=-Math.PI/2;z.m.g.position.y=.25;
  dynamicContainers.push({x:z.x,z:z.z,type:"mayat",name:"Mayat Zombie",
   id:"corpse_"+Date.now()+"_"+G.kills,corpse:z});
  toast("Zombie tumbang. Total: "+G.kills);playSound("die");}
}

/* ---------------- OBJEK DIBANGUN ---------------- */
let placedGroup=null,placedColliders=[];
const fireLights=[];
for(let i=0;i<4;i++){const L=new THREE.PointLight(0xff8a3c,0,13,1.6);scene.add(L);fireLights.push(L);}
function rebuildPlaced(){
 if(placedGroup){scene.remove(placedGroup);
  placedGroup.traverse(o=>{if(o.geometry)o.geometry.dispose()});}
 placedGroup=new THREE.Group();placedColliders=[];
 const b=new Builder();
 for(const p of (G?G.placed:[])){
  if(p.type==="barricade"){
   for(let i=0;i<4;i++)b.box(p.x,.45+i*.55,p.z,2.2,.42,.14,0x8a6a48,p.ry);
   b.box(p.x,1.1,p.z,.18,2.2,.2,0x6e543a,p.ry);
   const c=Math.abs(Math.cos(p.ry)),s=Math.abs(Math.sin(p.ry));
   placedColliders.push({x1:p.x-(1.1*c+.15),z1:p.z-(1.1*s+.15),x2:p.x+(1.1*c+.15),z2:p.z+(1.1*s+.15),ref:p});
  }else if(p.type==="crate"){
   b.box(p.x,.45,p.z,1.1,.9,.8,0x9a7648,p.ry);
   b.box(p.x,.95,p.z,1.16,.12,.86,0x7a5c38,p.ry);
   placedColliders.push({x1:p.x-.6,z1:p.z-.5,x2:p.x+.6,z2:p.z+.5,ref:p});
  }else if(p.type==="campfire"){
   for(let i=0;i<6;i++){const a=i/6*Math.PI*2;
    b.box(p.x+Math.cos(a)*.55,.16,p.z+Math.sin(a)*.55,.34,.3,.34,0x7d7f78);}
   b.box(p.x,.14,p.z,.9,.22,.24,0x5a4230,.6);b.box(p.x,.14,p.z,.9,.22,.24,0x4c3626,-.7);
   const flame=new THREE.Mesh(new THREE.ConeGeometry(.34,.95,7),
    new THREE.MeshStandardMaterial({color:0xff8a3c,emissive:0xff6a1a,emissiveIntensity:2.2,transparent:true,opacity:.92}));
   flame.position.set(p.x,.62,p.z);flame.name="flame";placedGroup.add(flame);
  }
 }
 placedGroup.add(b.mesh(MAT_WORLD));
 scene.add(placedGroup);
}

/* ---------------- AUDIO PROSEDURAL ---------------- */
let AC=null,rainGain=null;
function ensureAudio(){
 if(AC||!settings.sound)return;
 try{AC=new(window.AudioContext||window.webkitAudioContext)();
  const len=AC.sampleRate*2,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=Math.random()*2-1;
  const src=AC.createBufferSource();src.buffer=buf;src.loop=true;
  const f=AC.createBiquadFilter();f.type="lowpass";f.frequency.value=900;
  rainGain=AC.createGain();rainGain.gain.value=0;
  src.connect(f).connect(rainGain).connect(AC.destination);src.start();
 }catch(e){}
}
function playSound(kind){
 if(!AC||!settings.sound)return;
 const t=AC.currentTime;
 const noise=(dur,freq,gain,type)=>{const len=AC.sampleRate*dur,buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const s=AC.createBufferSource();s.buffer=buf;
  const f=AC.createBiquadFilter();f.type=type||"lowpass";f.frequency.value=freq;
  const g=AC.createGain();g.gain.value=gain;
  s.connect(f).connect(g).connect(AC.destination);s.start();};
 const tone=(f0,f1,dur,gain,type)=>{const o=AC.createOscillator(),g=AC.createGain();
  o.type=type||"sine";o.frequency.setValueAtTime(f0,t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  g.gain.setValueAtTime(gain,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g).connect(AC.destination);o.start();o.stop(t+dur);};
 if(kind==="step")noise(.07,500,.05);
 else if(kind==="hit"){noise(.12,700,.22);tone(90,45,.14,.2,"triangle");}
 else if(kind==="gun"){noise(.28,3200,.5,"highpass");tone(140,40,.25,.35,"square");}
 else if(kind==="hurt")tone(220,110,.2,.18,"sawtooth");
 else if(kind==="groan")tone(75+Math.random()*40,55,.7,.07,"sawtooth");
 else if(kind==="die")tone(120,35,.6,.16,"sawtooth");
 else if(kind==="pickup")tone(660,880,.09,.08,"triangle");
 else if(kind==="eat")noise(.18,900,.1);
 else if(kind==="craft"){noise(.1,1200,.15);setTimeout(()=>noise(.1,1000,.15),130);}
 else if(kind==="car")tone(70,50,.3,.12,"square");
 else if(kind==="crash"){noise(.35,600,.4);tone(60,30,.4,.3,"triangle");}
}

/* ---------------- INVENTORY / LOOT ---------------- */
function invWeight(){return G.inv.reduce((s,i)=>s+ITEMS[i.id].w*i.qty,0)}
function countItem(id){const i=G.inv.find(x=>x.id===id);return i?i.qty:0}
function addItem(id,qty,dur){
 qty=qty||1;
 if(invWeight()+ITEMS[id].w*qty>G.cap)return false;
 const ex=G.inv.find(x=>x.id===id&&!ITEMS[id].weapon);
 if(ex)ex.qty+=qty;
 else G.inv.push({id,qty,dur:dur!==undefined?dur:(ITEMS[id].weapon?100:undefined)});
 return true;
}
function removeItem(id,qty){
 const i=G.inv.findIndex(x=>x.id===id);if(i<0)return false;
 G.inv[i].qty-=qty;if(G.inv[i].qty<=0){
  if(G.p.weapon===id)G.p.weapon=null;G.inv.splice(i,1);}return true;
}
function rollLoot(type){
 const table=LOOT[type]||LOOT.kamar,out=[];
 for(const[id,p]of table)if(Math.random()<p){
  let qty=1;
  if(id==="peluru")qty=4+Math.floor(Math.random()*10);
  if(id==="kain"||id==="paku")qty=1+Math.floor(Math.random()*3);
  if(id==="kayu"||id==="papan")qty=1+Math.floor(Math.random()*3);
  out.push([id,qty]);}
 if(!out.length&&Math.random()<.6)out.push(["kain",1]);
 return out;
}

/* ---------------- INPUT ---------------- */
const input={ix:0,iz:0,keys:{},attackHeld:false};
let camYaw=Math.PI,camPitch=.42,camDist=7.5,paused=false,openPanel=null;
function toast(msg,ms){const t=$("toast");t.textContent=msg;t.classList.remove("hidden");
 clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.add("hidden"),ms||2600);}
(function(){
 const joy=$("joy"),knob=$("joyKnob");let joyId=null;
 const setKnob=(dx,dy)=>{knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`};
 joy.addEventListener("pointerdown",e=>{joyId=e.pointerId;joy.setPointerCapture(joyId);move(e)});
 joy.addEventListener("pointermove",e=>{if(e.pointerId===joyId)move(e)});
 const end=e=>{if(e.pointerId===joyId){joyId=null;input.ix=0;input.iz=0;setKnob(0,0)}};
 joy.addEventListener("pointerup",end);joy.addEventListener("pointercancel",end);
 function move(e){const r=joy.getBoundingClientRect();
  let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
  const d=Math.hypot(dx,dy),max=r.width/2-8;
  if(d>max){dx*=max/d;dy*=max/d}
  setKnob(dx,dy);input.ix=dx/max;input.iz=-dy/max;}
 // drag kamera di canvas
 let dragId=null,lx=0,ly=0,moved=0,downT=0;
 const el=renderer.domElement;
 el.addEventListener("pointerdown",e=>{dragId=e.pointerId;lx=e.clientX;ly=e.clientY;moved=0;downT=performance.now();ensureAudio()});
 el.addEventListener("pointermove",e=>{if(e.pointerId!==dragId)return;
  const dx=e.clientX-lx,dy=e.clientY-ly;lx=e.clientX;ly=e.clientY;moved+=Math.abs(dx)+Math.abs(dy);
  const s=.0052*(settings.sens/100);
  camYaw-=dx*s;camPitch=clamp(camPitch+dy*s*.8,.06,1.25);});
 el.addEventListener("pointerup",e=>{if(e.pointerId===dragId){
  if(moved<6&&performance.now()-downT<260&&G&&G.mode==="play"&&!paused)attack();
  dragId=null;}});
 const bindBtn=(id,fn,hold)=>{const b=$(id);
  b.addEventListener("pointerdown",e=>{e.preventDefault();ensureAudio();fn(true)});
  if(hold){b.addEventListener("pointerup",()=>fn(false));
   b.addEventListener("pointerleave",()=>fn(false));}};
 bindBtn("tbAttack",v=>{input.attackHeld=v;if(v&&!paused)attack()},true);
 bindBtn("tbInteract",()=>{if(!paused)interact()});
 bindBtn("tbRun",()=>{if(G){G.p.run=!G.p.run;$("tbRun").classList.toggle("on",G.p.run)}});
 bindBtn("tbCrouch",()=>{if(G){G.p.crouch=!G.p.crouch;$("tbCrouch").classList.toggle("on",G.p.crouch)}});
 bindBtn("tbLight",()=>toggleLight());
 bindBtn("tbWeapon",()=>cycleWeapon());
 addEventListener("keydown",e=>{input.keys[e.code]=true;ensureAudio();
  if(!G||G.mode!=="play")return;
  if(e.code==="KeyE"&&!paused)interact();
  if(e.code==="KeyF"&&!paused)attack();
  if(e.code==="KeyR")cycleWeapon();
  if(e.code==="KeyC"&&G){G.p.crouch=!G.p.crouch;$("tbCrouch").classList.toggle("on",G.p.crouch)}
  if(e.code==="KeyL")toggleLight();
  if(e.code==="Tab"){e.preventDefault();togglePanel("panelBag")}
  if(e.code==="KeyM")togglePanel("panelMap");
  if(e.code==="Escape")togglePanel("panelPause");
 });
 addEventListener("keyup",e=>input.keys[e.code]=false);
})();
function toggleLight(){
 if(!G)return;
 if(!G.p.light&&countItem("senter")<=0){toast("Kamu belum punya senter. Geledah lemari atau kantor polisi.");return}
 if(!G.p.light&&G.p.battery<=0){toast("Baterai senter habis.");return}
 G.p.light=!G.p.light;$("tbLight").classList.toggle("on",G.p.light);
}
function cycleWeapon(){
 if(!G)return;
 const ws=[null,...G.inv.filter(i=>ITEMS[i.id].weapon).map(i=>i.id)];
 const cur=ws.indexOf(G.p.weapon);
 G.p.weapon=ws[(cur+1)%ws.length];
 toast("Senjata: "+(G.p.weapon?ITEMS[G.p.weapon].n:"Tangan Kosong"),1400);
 updateWeaponHud();
}
function updateWeaponHud(){
 const w=G&&G.p.weapon;
 $("weaponName").textContent=w?ITEMS[w].n:"Tangan Kosong";
 if(w&&ITEMS[w].weapon.gun)$("weaponAmmo").textContent="Peluru: "+countItem("peluru");
 else if(w){const it=G.inv.find(i=>i.id===w);
  $("weaponAmmo").textContent="Kondisi: "+Math.max(0,Math.round(it?it.dur:0))+"%";}
 else $("weaponAmmo").textContent="";
 for(const k in playerModel.weapons)playerModel.weapons[k].visible=(k===w);
}

/* ---------------- INTERAKSI & COMBAT ---------------- */
let nearestInteract=null;
function scanInteract(){
 nearestInteract=null;if(!G||G.mode!=="play")return;
 const p=G.p;let best=2.6;
 if(G.car){nearestInteract={kind:"carExit",label:"AKSI: Keluar Mobil"};return}
 const consider=(d,obj)=>{if(d<best){best=d;nearestInteract=obj}};
 for(const ch of nearbyChunks(p.x,p.z)){
  for(const c of ch.containers){
   if(G.looted[c.id]===true)continue;
   consider(Math.hypot(c.x-p.x,c.z-p.z),{kind:"search",c,label:"AKSI: Geledah "+c.name});}
  for(const bd of ch.beds)
   consider(Math.hypot(bd.x-p.x,bd.z-p.z),{kind:"bed",label:"AKSI: Tidur di Kasur"});
  for(const car of ch.cars)
   consider(Math.hypot(car.x-p.x,car.z-p.z)-1,{kind:"car",car,
    label:"AKSI: Masuk Mobil (bensin "+Math.round(car.fuel)+"%)"});
 }
 for(const c of dynamicContainers)
  consider(Math.hypot(c.x-p.x,c.z-p.z),{kind:"search",c,label:"AKSI: Geledah "+c.name});
 for(const pl of G.placed){
  if(pl.type==="crate")consider(Math.hypot(pl.x-p.x,pl.z-p.z),
   {kind:"crate",pl,label:"AKSI: Buka Peti Penyimpanan"});
  if(pl.type==="campfire")consider(Math.hypot(pl.x-p.x,pl.z-p.z),
   {kind:"fire",pl,label:"AKSI: Istirahat di Api Unggun"});
 }
 const pr=$("prompt");
 if(nearestInteract&&!G.search){pr.textContent=nearestInteract.label;pr.classList.remove("hidden")}
 else pr.classList.add("hidden");
}
function interact(){
 if(!nearestInteract||G.search)return;
 const it=nearestInteract;
 if(it.kind==="search"||it.kind==="crate"){
  G.search={target:it,t:0,dur:it.kind==="crate"?.8:2.1};
  $("searchLbl").textContent=it.kind==="crate"?"MEMBUKA PETI...":"MENGELEDAH...";
  $("searchWrap").classList.remove("hidden");
 }else if(it.kind==="bed"){
  const hrs=G.p.tired>55?8:5;
  advanceTime(hrs);G.p.tired=Math.max(0,G.p.tired-hrs*13);
  G.p.hp=clamp(G.p.hp+hrs*2.2,0,100);G.p.food=clamp(G.p.food-hrs*1.6,0,100);
  G.p.water=clamp(G.p.water-hrs*2,0,100);
  toast("Kamu tidur "+hrs+" jam. Badan terasa lebih enak.");saveGame();
 }else if(it.kind==="fire"){
  advanceTime(.7);G.p.pain=Math.max(0,G.p.pain-25);G.p.tired=Math.max(0,G.p.tired-8);
  toast("Hangat di dekat api. Nyeri berkurang.");
 }else if(it.kind==="car"){
  if(it.car.fuel<=0){toast("Bensin habis. Cari jerigen bensin.");return}
  G.car=it.car;playSound("car");toast("Di dalam mobil. Joystick/WASD: gas & setir. AKSI: keluar.");
 }else if(it.kind==="carExit")exitCar();
}
function exitCar(){
 const car=G.car;if(!car)return;
 G.cars[car.id]={x:car.x,z:car.z,ry:car.ry,fuel:car.fuel,hp:car.hp};
 G.p.x=car.x+Math.cos(car.ry)*1.8;G.p.z=car.z-Math.sin(car.ry)*1.8;
 [G.p.x,G.p.z]=collide(G.p.x,G.p.z,.45);
 car.speed=0;G.car=null;saveGame();
}
function finishSearch(){
 const it=G.search.target;G.search=null;$("searchWrap").classList.add("hidden");
 let loot;
 if(it.kind==="crate"){loot=(it.pl.items||[]).map(x=>[x.id,x.qty]);it.pl.items=[];}
 else if(Array.isArray(G.looted[it.c.id]))loot=G.looted[it.c.id];
 else loot=rollLoot(it.c.type);
 const got=[],left=[];
 for(const[id,qty]of loot){
  if(addItem(id,qty))got.push(ITEMS[id].n+(qty>1?" x"+qty:""));
  else left.push([id,qty]);}
 if(it.kind==="crate"){it.pl.items=left.map(([id,qty])=>({id,qty}));}
 else G.looted[it.c.id]=left.length?left:true;
 if(it.c&&it.c.corpse){const i=dynamicContainers.indexOf(it.c);
  if(i>=0)dynamicContainers.splice(i,1);}
 playSound("pickup");
 toast(got.length?"Dapat: "+got.join(", "):(left.length?"Tas penuh!":"Tidak ada apa-apa."),3400);
 updateWeaponHud();checkObjective();
}
const tracerMat=new THREE.LineBasicMaterial({color:0xffe9a8,transparent:true,opacity:0});
const tracer=new THREE.Line(new THREE.BufferGeometry().setFromPoints(
 [new THREE.Vector3(),new THREE.Vector3()]),tracerMat);
scene.add(tracer);let tracerT=0;
function attack(){
 if(!G||G.mode!=="play"||G.dead||G.car||G.p.atkCd>0)return;
 const p=G.p,w=p.weapon?ITEMS[p.weapon].weapon:{dmg:10,range:1.7,cd:.42,noise:4};
 p.atkCd=w.cd;p.swing=1;
 const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
 if(w.gun){
  if(countItem("peluru")<=0){toast("Peluru habis!");playSound("craft");return}
  removeItem("peluru",1);playSound("gun");makeNoise(p.x,p.z,w.noise);
  let best=null,bestD=1e9;
  for(const z of zombies){if(!z.active||z.dead)continue;
   const dx=z.x-p.x,dz=z.z-p.z,d=Math.hypot(dx,dz);
   if(d>w.range)continue;
   const ang=Math.acos(clamp((dx*fx+dz*fz)/Math.max(d,.01),-1,1));
   if(ang<.14&&d<bestD&&!losBlocked(p.x,p.z,z.x,z.z)){best=z;bestD=d;}}
  const end=best?bestD:w.range;
  const pos=tracer.geometry.attributes.position;
  pos.setXYZ(0,p.x+fx*.5,1.45,p.z+fz*.5);
  pos.setXYZ(1,p.x+fx*end,1.3,p.z+fz*end);pos.needsUpdate=true;
  tracerMat.opacity=.95;tracerT=.07;
  flash.intensity=Math.max(flash.intensity,26);
  if(best)damageZombie(best,w.dmg,p.x,p.z);
 }else{
  playSound("hit");makeNoise(p.x,p.z,w.noise);
  let hits=0;
  const sorted=zombies.filter(z=>z.active&&!z.dead)
   .sort((a,b2)=>dist2(a.x,a.z,p.x,p.z)-dist2(b2.x,b2.z,p.x,p.z));
  for(const z of sorted){if(hits>=2)break;
   const dx=z.x-p.x,dz=z.z-p.z,d=Math.hypot(dx,dz);
   if(d>w.range+.45)continue;
   const ang=Math.acos(clamp((dx*fx+dz*fz)/Math.max(d,.01),-1,1));
   if(ang<1.15){damageZombie(z,w.dmg*(0.85+Math.random()*.4),p.x,p.z);hits++;
    z.x+=fx*.7;z.z+=fz*.7;}}
 }
 if(p.weapon){const it=G.inv.find(i=>i.id===p.weapon);
  if(it){it.dur-=w.gun?1.2:3.5;
   if(it.dur<=0){toast(ITEMS[p.weapon].n+" rusak dan hancur!");removeItem(p.weapon,1);}}}
 updateWeaponHud();
}

/* ---------------- CUACA / LANGIT ---------------- */
const rainGeo=new THREE.BufferGeometry();
{const N=700,pos=new Float32Array(N*3);
 for(let i=0;i<N;i++){pos[i*3]=(Math.random()-.5)*70;pos[i*3+1]=Math.random()*26;pos[i*3+2]=(Math.random()-.5)*70;}
 rainGeo.setAttribute("position",new THREE.BufferAttribute(pos,3));}
const rainPts=new THREE.Points(rainGeo,new THREE.PointsMaterial(
 {color:0xaec6d8,size:.14,transparent:true,opacity:0}));
rainPts.frustumCulled=false;scene.add(rainPts);
const SKY_KEYS=[ // jam, atas, bawah, matahari, hemi, fog
 [0,0x0a1424,0x16202e,0,.16],[4.8,0x0a1424,0x1a2432,0,.16],
 [6.2,0x5a7aa8,0xe8a56b,.9,.5],[8,0x4a86c4,0xcfe0ea,2.4,.85],
 [16.5,0x4a86c4,0xd8e2e2,2.3,.85],[18.6,0x546a9e,0xf0a05c,1.1,.55],
 [19.8,0x1a2742,0x4a3a44,.08,.24],[21,0x0a1424,0x16202e,0,.16],
 [24,0x0a1424,0x16202e,0,.16]];
const _c1=new THREE.Color(),_c2=new THREE.Color();
function advanceTime(hrs){G.time+=hrs;while(G.time>=24){G.time-=24;G.day++}}
function updateSky(dt){
 const t=G.time;
 let a=SKY_KEYS[0],b2=SKY_KEYS[SKY_KEYS.length-1];
 for(let i=0;i<SKY_KEYS.length-1;i++)
  if(t>=SKY_KEYS[i][0]&&t<=SKY_KEYS[i+1][0]){a=SKY_KEYS[i];b2=SKY_KEYS[i+1];break}
 const f=(t-a[0])/Math.max(.01,b2[0]-a[0]);
 skyUni.top.value.set(a[1]).lerp(_c1.set(b2[1]),f);
 skyUni.bot.value.set(a[2]).lerp(_c1.set(b2[2]),f);
 const sunI=lerp(a[3],b2[3],f)*(1-G.rain*.55);
 hemi.intensity=lerp(a[4],b2[4],f)*(1-G.rain*.3);
 hemi.color.copy(skyUni.bot.value).lerp(_c1.set(0xffffff),.35);
 const ang=(t-6)/12*Math.PI;
 const px=G.p.x,pz=G.p.z;
 sun.position.set(px+Math.cos(ang)*90,Math.max(4,Math.sin(ang)*95),pz+38);
 sun.target.position.set(px,0,pz);
 sun.intensity=sunI;
 sun.color.set(t<8||t>17.5?0xffb37a:0xffe3b3);
 moon.position.set(px-50,70,pz-40);moon.target.position.set(px,0,pz);
 moon.intensity=(t<5.5||t>19.5)?.32:0;
 const viewD=(settings.quality==="sedang"?245:175)*(1-G.rain*.35);
 scene.fog.color.copy(skyUni.bot.value);
 scene.fog.near=viewD*.42;scene.fog.far=viewD;
 scene.background.copy(skyUni.bot.value);
 sky.position.set(camera.position.x,0,camera.position.z);
 ground.position.x=px;ground.position.z=pz;
 // hujan
 G.rainT-=dt;
 if(G.rainT<=0){G.rainT=G.rain>0?140+Math.random()*240:200+Math.random()*300;
  G.rainTarget=G.rainTarget>0?0:.75+Math.random()*.25;}
 G.rain=lerp(G.rain,G.rainTarget||0,dt*.25);
 rainPts.material.opacity=G.rain*.75;
 rainPts.position.set(px,0,pz);
 if(G.rain>0.02){const pos=rainGeo.attributes.position;
  for(let i=0;i<pos.count;i++){let y=pos.getY(i)-dt*17;if(y<0)y=26;pos.setY(i,y);}
  pos.needsUpdate=true;}
 if(rainGain)rainGain.gain.value=settings.sound?G.rain*.09:0;
 // senter
 const p=G.p;
 if(p.light){p.battery=Math.max(0,p.battery-dt*.55);
  if(p.battery<=0){p.light=false;$("tbLight").classList.remove("on");toast("Baterai senter habis.");}}
 const flick=p.light&&p.battery<12?(Math.random()<.25?.4:1):1;
 flash.intensity=lerp(flash.intensity,p.light?30*flick:0,dt*14);
 flash.position.set(p.x,1.7,p.z);
 flash.target.position.set(p.x+Math.sin(p.yaw)*16,.6,p.z+Math.cos(p.yaw)*16);
 // api unggun: cahaya terdekat
 const fires=G.placed.filter(x=>x.type==="campfire")
  .sort((u,v)=>dist2(u.x,u.z,px,pz)-dist2(v.x,v.z,px,pz));
 fireLights.forEach((L,i)=>{const f=fires[i];
  if(f&&dist2(f.x,f.z,px,pz)<900){L.position.set(f.x,1,f.z);
   L.intensity=13+Math.sin(performance.now()*.012+i*2)*3.4;}
  else L.intensity=0;});
 if(placedGroup)placedGroup.traverse(o=>{if(o.name==="flame"){
  const s=1+Math.sin(performance.now()*.014+o.position.x)*.16;
  o.scale.set(s,1+Math.cos(performance.now()*.017)*.2,s);}});
}

/* ---------------- UPDATE PEMAIN ---------------- */
let walkPhase=0,spawnT=0;
function updatePlayer(dt){
 const p=G.p;
 let ix=input.ix,iz=input.iz;
 if(input.keys.KeyA)ix-=1;if(input.keys.KeyD)ix+=1;
 if(input.keys.KeyW)iz+=1;if(input.keys.KeyS)iz-=1;
 const mag=Math.hypot(ix,iz);
 if(mag>1){ix/=mag;iz/=mag}
 const sprint=(p.run||input.keys.ShiftLeft||input.keys.ShiftRight)&&!p.crouch&&p.stam>2&&mag>.1;
 if(G.car){updateCar(dt,ix,iz);return}
 let speed=p.crouch?1.7:sprint?6.4:3.6;
 if(p.hp<30||p.pain>65)speed*=.78;
 if(invWeight()>G.cap*.92)speed*=.8;
 const fx=-Math.sin(camYaw),fz=-Math.cos(camYaw);
 const rx=Math.cos(camYaw),rz=-Math.sin(camYaw);
 const mx=(fx*iz+rx*ix),mz=(fz*iz+rz*ix);
 const moving=mag>.12;
 if(moving){
  const targetYaw=Math.atan2(mx,mz);
  let dy=targetYaw-p.yaw;
  while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
  p.yaw+=dy*Math.min(1,dt*11);
  p.x=clamp(p.x+mx*speed*dt,-WORLD,WORLD);
  p.z=clamp(p.z+mz*speed*dt,-WORLD,WORLD);
  [p.x,p.z]=collide(p.x,p.z,.45);
  walkPhase+=dt*(sprint?11.5:p.crouch?6:8.2);
  p.stepT-=dt*(sprint?1.7:1);
  if(p.stepT<=0){p.stepT=.42;playSound("step");
   if(sprint)makeNoise(p.x,p.z,17);else if(!p.crouch)makeNoise(p.x,p.z,6);}
  if(G.search){G.search=null;$("searchWrap").classList.add("hidden");toast("Pencarian batal.",1200);}
 }
 if(sprint&&moving)p.stam=Math.max(0,p.stam-dt*15);
 else p.stam=Math.min(100,p.stam+dt*(moving?6:11));
 p.swing=Math.max(0,p.swing-dt*3.2);
 p.atkCd=Math.max(0,p.atkCd-dt);
 if((input.attackHeld||window.__padAttack)&&p.atkCd<=0)attack();
 playerModel.g.position.set(p.x,0,p.z);
 playerModel.g.rotation.y=p.yaw;
 playerModel.g.visible=true;
 animateHumanoid(playerModel,walkPhase,moving?1:0,p.crouch,p.swing,false);
 // kamera orbit + collision sederhana (mendekat bila terhalang)
 const wantDist=p.crouch?6:7.5;
 camDist=lerp(camDist,wantDist,dt*4);
 let d=camDist;
 const cxp=p.x+Math.sin(camYaw)*Math.cos(camPitch)*d;
 const czp=p.z+Math.cos(camYaw)*Math.cos(camPitch)*d;
 const cyp=1.7+Math.sin(camPitch)*d;
 // bila kamera di dalam collider bangunan, tarik mendekat
 for(let s=1;s>=.25;s-=.15){
  const tx=p.x+(cxp-p.x)*s,tz=p.z+(czp-p.z)*s;let blocked=false;
  for(const ch of nearbyChunks(tx,tz))for(const c of ch.colliders)
   if(tx>c.x1&&tx<c.x2&&tz>c.z1&&tz<c.z2){blocked=true;break}
  if(!blocked){d=camDist*s;break}
 }
 camera.position.set(p.x+Math.sin(camYaw)*Math.cos(camPitch)*d,
  Math.max(.6,1.7+Math.sin(camPitch)*d),p.z+Math.cos(camYaw)*Math.cos(camPitch)*d);
 camera.lookAt(p.x,1.55,p.z);
}
function updateCar(dt,ix,iz){
 const car=G.car,p=G.p;
 const accel=iz*13;
 car.speed+=accel*dt;
 car.speed-=car.speed*dt*.55;
 if(Math.abs(iz)<.05)car.speed-=car.speed*dt*1.4;
 car.speed=clamp(car.speed,-8,27);
 if(car.fuel<=0){car.speed-=car.speed*dt*2;if(Math.abs(car.speed)<.4)toast("Bensin habis! Keluar dan cari jerigen.",1800);}
 car.ry+=ix*dt*1.15*clamp(car.speed/7,-1,1)*(car.speed<0?-1:1)*-1;
 const nx=car.x+Math.sin(car.ry)*car.speed*dt;
 const nz=car.z+Math.cos(car.ry)*car.speed*dt;
 const[ccx,ccz]=collide(nx,nz,1.05);
 if(Math.hypot(ccx-nx,ccz-nz)>.25&&Math.abs(car.speed)>5){
  playSound("crash");car.hp-=Math.abs(car.speed)*1.4;car.speed*=.25;
  makeNoise(car.x,car.z,42);toast("Mobil menabrak! Kondisi "+Math.max(0,Math.round(car.hp))+"%");}
 car.x=clamp(ccx,-WORLD,WORLD);car.z=clamp(ccz,-WORLD,WORLD);
 car.mesh.position.set(car.x,0,car.z);car.mesh.rotation.y=car.ry;
 if(Math.abs(car.speed)>.5){car.fuel=Math.max(0,car.fuel-dt*.14*Math.abs(car.speed)/10);
  makeNoise(car.x,car.z,30+Math.abs(car.speed));
  if(Math.random()<dt*2)playSound("car");}
 p.x=car.x;p.z=car.z;p.yaw=car.ry;
 playerModel.g.visible=false;
 for(const z of zombies){if(!z.active||z.dead)continue;
  if(dist2(z.x,z.z,car.x,car.z)<5.3){
   if(Math.abs(car.speed)>4){damageZombie(z,85,car.x,car.z);car.speed*=.72;car.hp-=4;}
   else{z.state="chase";z.tx=car.x;z.tz=car.z;}}}
 const d=11.5;
 camera.position.set(p.x+Math.sin(camYaw)*Math.cos(camPitch)*d,
  2.2+Math.sin(camPitch)*d,p.z+Math.cos(camYaw)*Math.cos(camPitch)*d);
 camera.lookAt(p.x,1.3,p.z);
 p.atkCd=Math.max(0,p.atkCd-dt);
}
function updateZombies(dt){
 spawnT-=dt;
 const active=zombies.filter(z=>z.active&&!z.dead).length;
 if(spawnT<=0){spawnT=1.6;
  if(active<zombieTargetCount()){
   const free=zombies.find(z=>!z.active);
   if(free)spawnZombie(free);}}
 const p=G.p,night=(G.time<5.5||G.time>19.5);
 for(const z of zombies){
  if(!z.active)continue;
  const d=Math.hypot(p.x-z.x,p.z-z.z);
  if(z.dead){z.corpseT-=dt;
   if(z.corpseT<=0||d>130){z.active=false;z.m.g.visible=false;
    const i=dynamicContainers.findIndex(c=>c.corpse===z);
    if(i>=0)dynamicContainers.splice(i,1);}
   continue;}
  if(d>135){z.active=false;z.m.g.visible=false;continue}
  // persepsi
  if(z.state!=="chase"){
   let sight=night?(p.light?36:17):27;
   if(p.crouch)sight*=.55;
   if(d<sight){
    const ang=Math.atan2(p.x-z.x,p.z-z.z);
    let dy=ang-z.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
    if((Math.abs(dy)<1.15||d<5.5)&&!losBlocked(z.x,z.z,p.x,p.z)){
     z.state="chase";z.tx=p.x;z.tz=p.z;playSound("groan");}}
  }else{z.tx=p.x;z.tz=p.z;
   if(d>72)z.state="wander";}
  let tx,tz,spd;
  if(z.state==="chase"){tx=z.tx;tz=z.tz;spd=z.speed*(night?1.85:1.62);}
  else{spd=z.speed*.55;
   if(Math.hypot(z.tx-z.x,z.tz-z.z)<2||Math.random()<dt*.05){
    z.tx=z.x+(Math.random()-.5)*46;z.tz=z.z+(Math.random()-.5)*46;}
   tx=z.tx;tz=z.tz;}
  const dx=tx-z.x,dz=tz-z.z,dd=Math.hypot(dx,dz);
  z.atkCd-=dt;z.hitT=Math.max(0,z.hitT-dt);
  z.groanT-=dt;
  if(z.groanT<=0){z.groanT=5+Math.random()*9;if(d<34)playSound("groan");}
  if(z.state==="chase"&&d<1.65&&!G.car){
   z.yaw=Math.atan2(p.x-z.x,p.z-z.z);
   if(z.atkCd<=0){z.atkCd=1.05;hurtPlayer(7+Math.random()*8);}
  }else if(dd>.4){
   const targetYaw=Math.atan2(dx,dz);
   let dy=targetYaw-z.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
   z.yaw+=clamp(dy,-dt*2.6,dt*2.6);
   z.x+=Math.sin(z.yaw)*spd*dt;z.z+=Math.cos(z.yaw)*spd*dt;
   [z.x,z.z]=collide(z.x,z.z,.42);
   z.phase+=dt*(z.state==="chase"?8.5:5.5);
  }
  z.m.g.position.set(z.x,0,z.z);z.m.g.rotation.y=z.yaw;
  animateHumanoid(z.m,z.phase,1,false,z.atkCd>.75?1:0,true);
  z.m.torso.material.emissive.setHex(z.hitT>0?0x661111:0x000000);
 }
}
function hurtPlayer(dmg){
 const p=G.p;if(G.dead)return;
 p.hp-=dmg;p.pain=clamp(p.pain+dmg*1.6,0,100);p.hurtT=.5;
 if(Math.random()<.4&&p.bleed<=0){p.bleed=1;toast("Kamu berdarah! Pakai perban dari TAS.");}
 if(Math.random()<.13&&p.infect<=0){p.infect=8;toast("Lukamu terinfeksi... cari antibiotik.");}
 playSound("hurt");
 $("vignette").style.boxShadow="inset 0 0 130px rgba(150,10,5,.75)";
 setTimeout(()=>$("vignette").style.boxShadow="inset 0 0 120px rgba(120,0,0,0)",320);
 if(p.hp<=0)die();
}
function updateSurvival(dt){
 const p=G.p,h=dt/60; // 1 jam game = 60 detik nyata
 advanceTime(h);
 p.food=clamp(p.food-h*2.3,0,100);
 p.water=clamp(p.water-h*3.1,0,100);
 p.tired=clamp(p.tired+h*3.4,0,100);
 if(p.bleed>0)p.hp-=dt*.55;
 if(p.infect>0){p.infect=clamp(p.infect+h*2.4,0,100);
  if(p.infect>55)p.hp-=dt*.3;}
 p.pain=Math.max(0,p.pain-dt*.35);
 if(p.food>25&&p.water>25&&p.bleed<=0&&p.infect<40)
  p.hp=clamp(p.hp+dt*.32,0,100);
 if(p.food<=0||p.water<=0)p.hp-=dt*.45;
 if(p.tired>=100)p.hp-=dt*.2;
 if(p.hp<=0&&!G.dead)die();
 if(G.search){G.search.t+=dt;
  $("searchBar").firstElementChild.style.width=(G.search.t/G.search.dur*100)+"%";
  if(G.search.t>=G.search.dur)finishSearch();}
 G.saveT-=dt;
 if(G.saveT<=0){G.saveT=25;
  if(G.car)G.cars[G.car.id]={x:G.car.x,z:G.car.z,ry:G.car.ry,fuel:G.car.fuel,hp:G.car.hp};
  saveGame();}
}
function die(){
 G.dead=true;localStorage.removeItem("nt_save");
 $("deathStats").textContent="Bertahan "+G.day+" hari, membunuh "+G.kills+" zombie.";
 $("death").classList.remove("hidden");$("hud").classList.add("hidden");
}
const OBJECTIVES=[
 "Geledah dapur dan kulkas rumah ini (tombol AKSI).",
 "Cari senjata: lemari pakaian, garasi, atau rumah tetangga.",
 "Keluar rumah. Jelajahi kota — supermarket & kantor polisi penuh loot.",
 "Bangun barikade atau api unggun dari menu CRAFT sebelum malam.",
 ""];
function checkObjective(){
 if(!G)return;
 if(G.objective===0&&G.inv.length>=2)G.objective=1;
 if(G.objective===1&&G.inv.some(i=>ITEMS[i.id].weapon))G.objective=2;
 if(G.objective===2&&Math.hypot(G.p.x-32,G.p.z-32)>70)G.objective=3;
 if(G.objective===3&&G.placed.length>=1)G.objective=4;
 const el=$("objective"),txt=OBJECTIVES[G.objective];
 if(txt){el.textContent="Tujuan: "+txt;el.classList.remove("hidden")}
 else el.classList.add("hidden");
}

/* ---------------- HUD / PETA ---------------- */
let hudT=0;
function updateHud(dt){
 hudT-=dt;if(hudT>0)return;hudT=.18;
 const p=G.p;
 const set=(id,v)=>$(id).firstElementChild.style.width=clamp(v,0,100)+"%";
 set("barHp",p.hp);set("barFood",p.food);set("barWater",p.water);set("barStam",p.stam);
 const hh=Math.floor(G.time),mm=Math.floor((G.time-hh)*60);
 $("clockT").textContent=String(hh).padStart(2,"0")+":"+String(mm).padStart(2,"0");
 $("clockD").textContent="HARI "+G.day+(G.rain>.3?" · HUJAN":"");
 const st=[];
 if(p.bleed>0)st.push("BERDARAH");
 if(p.infect>0)st.push("INFEKSI "+Math.round(p.infect)+"%");
 if(p.pain>45)st.push("NYERI");
 if(p.food<22)st.push("LAPAR");
 if(p.water<22)st.push("HAUS");
 if(p.tired>78)st.push("NGANTUK BERAT");
 if(G.car)st.push("MOBIL "+Math.round(G.car.fuel)+"% BENSIN · "+Math.max(0,Math.round(G.car.hp))+"%");
 $("statusLine").textContent=st.join(" · ");
 // kompas
 const dirs="U · · · TL · · · T · · · TG · · · S · · · BD · · · B · · · BL · · · ";
 const strip=$("compassStrip");
 if(!strip.textContent)strip.textContent=dirs+dirs+dirs;
 const heading=((Math.atan2(-Math.sin(camYaw),-Math.cos(camYaw))*180/Math.PI)+360)%360;
 strip.style.left=(110-heading*1.55-620)+"px";
 drawMinimap();
}
function drawMinimap(){
 const cv=$("minimap"),c=cv.getContext("2d"),S=cv.width,scale=S/260;
 c.fillStyle="#20291e";c.fillRect(0,0,S,S);
 const px=G.p.x,pz=G.p.z;
 const cbx=Math.floor(px/BLOCK),cbz=Math.floor(pz/BLOCK);
 for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++){
  const info=blockInfo(cbx+dx,cbz+dz);
  const sx=S/2+(info.cx-px)*scale,sy=S/2+(info.cz-pz)*scale;
  c.fillStyle=info.type==="commercial"?"#c8b98a":info.type==="forest"?"#2e4a2c":
   info.type==="park"?"#3d6038":info.type==="parking"?"#565c60":"#8a927f";
  const w=info.type==="commercial"?16:10;
  c.fillRect(sx-w/2,sy-w/2,w,w);}
 c.strokeStyle="#3c4045";c.lineWidth=5;
 for(let i=-3;i<=3;i++){
  const rx=S/2+((cbx+i)*BLOCK-px)*scale,rz=S/2+((cbz+i)*BLOCK-pz)*scale;
  c.beginPath();c.moveTo(rx,0);c.lineTo(rx,S);c.stroke();
  c.beginPath();c.moveTo(0,rz);c.lineTo(S,rz);c.stroke();}
 c.fillStyle="#c33b2e";
 for(const z of zombies){if(!z.active||z.dead)continue;
  const sx=S/2+(z.x-px)*scale,sy=S/2+(z.z-pz)*scale;
  if(sx>0&&sx<S&&sy>0&&sy<S){c.beginPath();c.arc(sx,sy,3.4,0,7);c.fill();}}
 // pemain: panah arah hadap
 c.save();c.translate(S/2,S/2);c.rotate(Math.atan2(Math.sin(G.p.yaw),-Math.cos(G.p.yaw))+Math.PI);
 c.fillStyle="#fff";c.beginPath();c.moveTo(0,-8);c.lineTo(5.5,6);c.lineTo(-5.5,6);c.closePath();c.fill();
 c.restore();
}
function drawBigMap(){
 const cv=$("bigmap"),c=cv.getContext("2d"),W=cv.width,H=cv.height;
 c.fillStyle="#182114";c.fillRect(0,0,W,H);
 const scale=Math.min(W,H)/(WORLD*2.15);
 const X=x=>W/2+x*scale,Y=z=>H/2+z*scale;
 for(let bx=-13;bx<=12;bx++)for(let bz=-13;bz<=12;bz++){
  const info=blockInfo(bx,bz);
  c.fillStyle=info.type==="commercial"?"#a89468":info.type==="forest"?"#243d24":
   info.type==="park"?"#33522f":info.type==="parking"?"#4a4f52":"#6e7a63";
  c.fillRect(X(info.cx-26),Y(info.cz-26),52*scale,52*scale);
  if(info.type==="commercial"&&info.com){
   c.fillStyle="#f2ecdc";c.font="700 10px Arial";c.textAlign="center";
   c.fillText(info.com.n,X(info.cx),Y(info.cz)+3);}}
 c.strokeStyle="#2c3034";c.lineWidth=3;
 for(let i=-12;i<=13;i++){c.beginPath();c.moveTo(X(i*BLOCK),0);c.lineTo(X(i*BLOCK),H);c.stroke();
  c.beginPath();c.moveTo(0,Y(i*BLOCK));c.lineTo(W,Y(i*BLOCK));c.stroke();}
 c.fillStyle="#fff";c.beginPath();c.arc(X(G.p.x),Y(G.p.z),6,0,7);c.fill();
 c.strokeStyle="#c33b2e";c.lineWidth=3;c.beginPath();c.arc(X(G.p.x),Y(G.p.z),11,0,7);c.stroke();
 c.fillStyle="#c8b98a";c.font="900 15px Arial";c.textAlign="left";
 c.fillText("U",16,24);
}

/* ---------------- PANEL ---------------- */
function togglePanel(id){
 if(openPanel===id){closePanels();return}
 closePanels();openPanel=id;paused=true;
 $(id).classList.remove("hidden");
 if(id==="panelBag")renderBag();
 if(id==="panelCraft")renderCraft();
 if(id==="panelMap")drawBigMap();
 if(id==="panelPause")$("pauseHint").textContent=
  "Hari "+G.day+" · "+G.kills+" zombie tumbang · tersimpan otomatis.";
}
function closePanels(){
 document.querySelectorAll(".panel").forEach(p=>{if(p.id!=="death")p.classList.add("hidden")});
 openPanel=null;paused=false;
}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>{
 closePanels();
 if(G&&G.mode==="menu")$("menu").classList.remove("hidden");
}));
window.__ntBack=()=>{if(openPanel)closePanels();
 else if(G&&G.mode==="play")togglePanel("panelPause");};
function nearCrate(){
 if(!G)return null;
 return G.placed.find(pl=>pl.type==="crate"&&dist2(pl.x,pl.z,G.p.x,G.p.z)<9)||null;
}
function renderBag(){
 const crate=nearCrate();
 $("bagHint").textContent="Berat "+invWeight().toFixed(1)+" / "+G.cap+" kg"+
  (crate?" · Peti penyimpanan di dekatmu: tombol SIMPAN tersedia.":"");
 const list=$("bagList");list.innerHTML="";
 if(!G.inv.length)list.innerHTML='<div class="row">Tas kosong. Geledah sesuatu.</div>';
 G.inv.forEach((it,idx)=>{
  const def=ITEMS[it.id],row=document.createElement("div");row.className="row";
  let extra="";
  if(def.weapon)extra=" · kondisi "+Math.max(0,Math.round(it.dur))+"%";
  if(G.p.weapon===it.id)extra+=" · DIPAKAI";
  row.innerHTML=`<div class="nm">${def.n} ${it.qty>1?"x"+it.qty:""}<small>${def.d} · ${(def.w*it.qty).toFixed(1)} kg${extra}</small></div>`;
  const mk=(label,fn)=>{const b=document.createElement("button");b.textContent=label;
   b.onclick=()=>{fn();renderBag();updateWeaponHud();};row.appendChild(b);};
  if(def.weapon)mk(G.p.weapon===it.id?"LEPAS":"PAKAI",()=>{
   G.p.weapon=G.p.weapon===it.id?null:it.id;});
  else if(def.use)mk("PAKAI",()=>useItem(idx));
  if(crate)mk("SIMPAN",()=>{crate.items=crate.items||[];
   crate.items.push({id:it.id,qty:it.qty});G.inv.splice(idx,1);
   if(G.p.weapon===it.id)G.p.weapon=null;saveGame();});
  mk("BUANG",()=>{const id=it.id;G.inv.splice(idx,1);
   if(G.p.weapon===id)G.p.weapon=null;});
  list.appendChild(row);
 });
}
function useItem(idx){
 const it=G.inv[idx],def=ITEMS[it.id],p=G.p;
 if(!def.use)return;
 let ok=true,msg="";
 if(def.use==="food"){p.food=clamp(p.food+def.v,0,100);msg="Makan "+def.n+".";playSound("eat");}
 else if(def.use==="water"){p.water=clamp(p.water+def.v,0,100);msg="Minum "+def.n+".";playSound("eat");}
 else if(def.use==="coffee"){p.tired=Math.max(0,p.tired-def.v);p.water=clamp(p.water+8,0,100);msg="Kopi. Mata melek lagi.";}
 else if(def.use==="bandage"){if(p.bleed<=0&&p.hp>92){ok=false;msg="Belum perlu perban."}
  else{p.bleed=0;p.hp=clamp(p.hp+9,0,100);msg="Luka dibalut. Pendarahan berhenti.";}}
 else if(def.use==="pain"){p.pain=Math.max(0,p.pain-55);msg="Nyeri mereda.";}
 else if(def.use==="antibio"){if(p.infect<=0){ok=false;msg="Tidak ada infeksi."}
  else{p.infect=Math.max(0,p.infect-65);msg="Antibiotik bekerja.";}}
 else if(def.use==="battery"){p.battery=100;msg="Baterai senter penuh lagi.";}
 else if(def.use==="backpack"){G.cap+=10;msg="Ransel dipakai. Kapasitas +10 kg.";}
 else if(def.use==="fuel"){
  let car=G.car;
  if(!car)for(const ch of nearbyChunks(p.x,p.z))for(const c of ch.cars)
   if(dist2(c.x,c.z,p.x,p.z)<16)car=c;
  if(!car){ok=false;msg="Tidak ada mobil di dekatmu."}
  else{car.fuel=clamp(car.fuel+45,0,100);msg="Bensin diisi: "+Math.round(car.fuel)+"%.";playSound("car");}}
 if(ok){removeItem(it.id,1);playSound("pickup");}
 toast(msg);saveGame();
}
function renderCraft(){
 const list=$("craftList");list.innerHTML="";
 for(const r of RECIPES){
  const can=Object.entries(r.need).every(([id,q])=>countItem(id)>=q)&&
   (!r.build||r.id==="api"||countItem("palu")>0);
  const row=document.createElement("div");row.className="row";
  const need=Object.entries(r.need).map(([id,q])=>ITEMS[id].n+" "+countItem(id)+"/"+q).join(", ");
  row.innerHTML=`<div class="nm">${r.n}<small>${r.d} · bahan: ${need}${r.build&&r.id!=="api"?" · perlu Palu":""}</small></div>`;
  const b=document.createElement("button");b.textContent=r.build?"BANGUN":"BUAT";b.disabled=!can;
  b.onclick=()=>{craft(r);renderCraft();};
  row.appendChild(b);list.appendChild(row);
 }
}
function craft(r){
 for(const[id,q]of Object.entries(r.need))removeItem(id,q);
 playSound("craft");
 if(r.out){for(const id in r.out)addItem(id,r.out[id]);
  toast("Berhasil membuat "+r.n+".");}
 else{
  const p=G.p,fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
  const pl={type:r.build,x:p.x+fx*2.1,z:p.z+fz*2.1,ry:p.yaw,hp:160,items:[]};
  [pl.x,pl.z]=[clamp(pl.x,-WORLD,WORLD),clamp(pl.z,-WORLD,WORLD)];
  G.placed.push(pl);rebuildPlaced();
  toast(r.n+" terbangun di depanmu.");
  closePanels();
 }
 checkObjective();saveGame();
}

/* ---------------- MENU / FLOW ---------------- */
function startGame(fromSave){
 ensureAudio();
 G=newState();
 if(fromSave){const s=loadSave();if(s)Object.assign(G,s,{mode:"play",search:null,car:null,dead:false,rain:0,rainT:200,rainTarget:0});}
 else{G.mode="play";G.p.x=30;G.p.z=30.5;G.p.yaw=Math.PI;
  localStorage.removeItem("nt_save");}
 G.mode="play";
 camYaw=0;camPitch=.4;
 for(const ch of chunks.values())scene.remove(ch.group);chunks.clear();
 updateChunks(G.p.x,G.p.z);processBuildQueue(900);
 rebuildPlaced();updateWeaponHud();checkObjective();
 $("menu").classList.add("hidden");$("death").classList.add("hidden");
 $("hud").classList.remove("hidden");closePanels();
 toast(fromSave?"Selamat datang kembali. Bertahanlah.":"Kamu terbangun di rumah ini. Tangan kosong.",3600);
 saveGame();
}
$("btnNew").onclick=()=>{if(hasSave()&&!confirm("Mulai dunia baru? Save lama akan hilang."))return;startGame(false)};
$("btnContinue").onclick=()=>startGame(true);
$("btnSettings").onclick=()=>{$("menu").classList.add("hidden");togglePanel("panelSettings")};
$("btnHelp").onclick=()=>{$("menu").classList.add("hidden");togglePanel("panelHelp")};
$("btnPause").onclick=()=>togglePanel("panelPause");
$("btnBag").onclick=()=>togglePanel("panelBag");
$("btnCraft").onclick=()=>togglePanel("panelCraft");
$("btnMap").onclick=()=>togglePanel("panelMap");
$("btnPauseSettings").onclick=()=>togglePanel("panelSettings");
$("btnSaveNow").onclick=()=>{saveGame();toast("Tersimpan.");closePanels();};
$("btnQuitMenu").onclick=()=>{saveGame();location.reload();};
$("btnRespawn").onclick=()=>startGame(false);
$("btnDeathMenu").onclick=()=>location.reload();
/* pengaturan */
function applySettings(){
 $("setQuality").value=settings.quality;$("setSens").value=settings.sens;
 $("setFps").checked=settings.fps;$("setSound").checked=settings.sound;
 $("fps").classList.toggle("hidden",!settings.fps);
 resize();
 if(G)updateChunks(G.p.x,G.p.z);
 localStorage.setItem("nt_settings",JSON.stringify(settings));
}
$("setQuality").onchange=e=>{settings.quality=e.target.value;applySettings()};
$("setSens").oninput=e=>{settings.sens=+e.target.value;applySettings()};
$("setFps").onchange=e=>{settings.fps=e.target.checked;applySettings()};
$("setSound").onchange=e=>{settings.sound=e.target.checked;applySettings();if(settings.sound)ensureAudio()};

/* ---------------- GAMEPAD ---------------- */
let padPrev=[];
function pollGamepad(dt){
 const gp=navigator.getGamepads&&[...navigator.getGamepads()].find(g=>g&&g.connected);
 if(!gp||!G||G.mode!=="play")return;
 const dz=v=>Math.abs(v)<.16?0:v;
 if(!paused){input.ix=dz(gp.axes[0]||0);input.iz=-dz(gp.axes[1]||0);
  camYaw-=dz(gp.axes[2]||0)*dt*2.6*(settings.sens/100);
  camPitch=clamp(camPitch+dz(gp.axes[3]||0)*dt*1.9,.06,1.25);}
 const btn=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed);
 const edge=i=>btn(i)&&!padPrev[i];
 if(edge(0)&&!paused)interact();          // A
 if(edge(2)&&!paused)attack();            // X
 window.__padAttack=btn(2);
 if(btn(1))G.p.run=true;else if(padPrev[1])G.p.run=false; // B tahan = lari
 if(edge(3))togglePanel("panelBag");      // Y
 if(edge(4))toggleLight();                // LB
 if(edge(5))cycleWeapon();                // RB
 if(edge(9))togglePanel("panelPause");    // Start
 padPrev=gp.buttons.map(b=>b.pressed);
}

/* ---------------- LOOP ---------------- */
let lastT=performance.now(),fpsCount=0,fpsT=0,menuAngle=0;
function loop(now){
 requestAnimationFrame(loop);
 const dt=Math.min(.05,(now-lastT)/1000);lastT=now;
 if(settings.fps){fpsCount++;fpsT+=dt;
  if(fpsT>=.5){$("fps").textContent=Math.round(fpsCount/fpsT)+" FPS";fpsCount=0;fpsT=0;}}
 processBuildQueue(G&&G.mode==="play"?5:12);
 if(!G||G.mode==="menu"){
  menuAngle+=dt*.045;
  const cx=32,cz=32;
  camera.position.set(cx+Math.sin(menuAngle)*26,11+Math.sin(menuAngle*.7)*2.5,cz+Math.cos(menuAngle)*26);
  camera.lookAt(cx,2.2,cz);
  playerModel.g.visible=false;
  updateChunks(cx,cz);
  if(G)updateSky(dt);
 }else if(!paused&&!G.dead){
  pollGamepad(dt);
  updateChunks(G.p.x,G.p.z);
  updatePlayer(dt);
  updateZombies(dt);
  updateSurvival(dt);
  updateSky(dt);
  scanInteract();
  updateHud(dt);
  if(tracerT>0){tracerT-=dt;if(tracerT<=0)tracerMat.opacity=0;}
 }
 renderer.render(scene,camera);
}
/* ---------------- BOOT ---------------- */
G=newState();G.time=17.7;G.p.x=32;G.p.z=32;
resize();applySettings();
updateChunks(32,32);processBuildQueue(1200);
rebuildPlaced();
$("btnContinue").disabled=!hasSave();
$("loading").classList.add("hidden");
$("menu").classList.remove("hidden");
requestAnimationFrame(loop);
window.__nt={get G(){return G},startGame,attack,interact,chunks,zombies,
 setCam(y,p){camYaw=y;if(p!==undefined)camPitch=p},input,
 teleport(x,z){G.p.x=x;G.p.z=z;updateChunks(x,z);processBuildQueue(900)}};
