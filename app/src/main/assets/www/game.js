"use strict";
/* NO TOMORROW'S v1.9 — survival zombie 3D FIRST PERSON, kota Amerika luas.
   Original, terinspirasi mekanik Project Zomboid. Solo offline. */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const dist2=(x1,z1,x2,z2)=>{const dx=x1-x2,dz=z1-z2;return dx*dx+dz*dz};
function hash(x,z,s){let h=Math.sin(x*127.1+z*311.7+(s||0)*74.7)*43758.5453;return h-Math.floor(h)}
function rng(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
const WORLD=800;            // dunia -800..800 (~1,6 km)
const BLOCK=64, ROAD=13;    // grid jalan tiap 64 m
const CHUNK=64;
const ZOMBIES_ENABLED=true; // v1.5 zombie Blender hidup lagi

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
 kain:{n:"Kain",w:.1,d:"Bahan perban dan ikatan"},
 kayu:{n:"Kayu",w:1.2,d:"Bahan bangunan"},
 papan:{n:"Papan",w:1.6,d:"Untuk barikade"},
 paku:{n:"Paku (kotak)",w:.3,d:"Untuk barikade & peti"},
 palu:{n:"Palu",w:.8,weapon:{dmg:16,range:1.9,cd:.55,noise:6},d:"Senjata tumpul dan alat"},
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
 dapur:[["air",.6],["pisau",.25],["kopi",.3]],
 kulkas:[["soda",.7],["air",.5]],
 lemari:[["kain",.7],["perban",.35],["ransel",.18],["bat",.2],["senter",.25]],
 kamar:[["kain",.5],["coklat",.4],["obat",.3],["baterai",.4]],
 rak_toko:[["air",.8],["soda",.6],["kopi",.4]],
 medis:[["perban",.85],["obat",.7],["antibiotik",.45],["kain",.5]],
 polisi:[["peluru",.85],["pistol",.3],["perban",.4],["senter",.3]],
 bengkel:[["palu",.6],["paku",.8],["papan",.6],["kayu",.6],["baterai",.4],["bensin",.3]],
 gudang:[["papan",.8],["kayu",.8],["paku",.7],["kapak",.25]],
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

/* Katalog makanan v1.9: [id,nama,keluarga,warna,aksen,berat,lapar,haus,
   umur simpan hari,kelangkaan 1-5,loot k=kulkas d=dapur r=rak g=gudang,
   flag r=mentah i=bahan p=hewan,deskripsi] */
const FOOD_ROWS=[
["apel","Apel","fruit",0xb8322a,0x4a7a34,.15,14,6,14,2,"kdr","","Buah segar, manis asam"],
["jeruk","Jeruk","fruit",0xe07a1e,0x4a7a34,.18,13,10,14,2,"kdr","","Segar, banyak air"],
["pisang","Pisang","banana",0xe8c832,0x7a6234,.2,16,2,7,2,"kdr","","Cepat busuk, mengenyangkan"],
["pir","Pir","fruit",0xb8c86a,0x5a7a34,.16,13,7,12,3,"kdr","","Manis dan berair"],
["persik","Persik","fruit",0xe8a06a,0x5a7a34,.15,13,8,8,3,"kdr","","Lembut, cepat lembek"],
["beri","Buah Beri","berry",0x7a2a5a,0x3f6b2f,.1,9,5,5,3,"kd","","Segenggam beri liar"],
["stroberi","Stroberi","berry",0xc22a3a,0x3f6b2f,.12,10,6,5,3,"kdr","","Merah, manis asam"],
["blueberry","Blueberry","berry",0x3a4a8a,0x3f6b2f,.1,9,5,6,4,"kr","","Kecil, agak langka"],
["raspberry","Raspberry","berry",0xb02a4a,0x3f6b2f,.1,9,5,5,4,"kr","","Lembut dan asam"],
["semangka","Semangka","melon",0x2f7a3a,0x1e5226,4.5,26,42,14,3,"dr","","Besar, berat, penuh air"],
["melon","Melon","melon",0xc8b878,0xa8945a,1.6,20,28,12,3,"kdr","","Manis dan berair"],
["kentang","Kentang","veg",0xa8845a,0x7a6234,.2,12,1,30,1,"kdg","i","Bahan masak, jangan mentah"],
["wortel","Wortel","carrot",0xe07a1e,0x3f7a34,.12,11,4,21,2,"kdr","","Renyah, bisa langsung makan"],
["bawang","Bawang","veg",0xc8a878,0x8a9a5a,.12,5,2,30,2,"kdg","i","Bumbu dapur"],
["bawang_putih","Bawang Putih","veg",0xe4dcc8,0xb8a888,.08,4,1,45,2,"dg","i","Bumbu, awet lama"],
["kubis","Kubis","leafy",0x9ab87a,0x6a9a4f,.8,14,8,18,2,"kdr","","Sayur padat, awet"],
["selada","Selada","leafy",0x7ab84f,0x4f8a34,.3,8,10,6,2,"kr","","Segar, cepat layu"],
["tomat","Tomat","fruit",0xc23a2a,0x3f7a34,.15,10,8,10,2,"kdr","","Asam segar"],
["jagung","Jagung","corn",0xe8c832,0x5a8a3a,.3,15,3,10,2,"kdr","","Manis, mengenyangkan"],
["labu","Labu","pumpkin",0xd87a1e,0x5a6b34,2.2,22,8,30,3,"dg","i","Besar, perlu dimasak"],
["jamur","Jamur","mushroom",0xb89a78,0xe4dcc8,.12,10,3,7,3,"kd","","Jamur dapur, aman dimakan"],
["kacang","Kacang-kacangan","sack",0xb89a68,0x7a4a2a,.5,20,0,90,2,"drg","","Kering, awet, bergizi"],
["beras","Beras","sack",0xe4dcc8,0x9a3a2a,1.2,4,0,180,2,"drg","i","Bahan pokok, perlu dimasak"],
["tepung","Tepung","sack",0xf0ead8,0x6a7a8a,1,3,0,120,2,"drg","i","Untuk roti dan adonan"],
["gula","Gula","sack",0xf4f0e4,0xc85a7a,.6,8,0,180,2,"dr","","Manis, energi cepat"],
["garam","Garam","jar",0xf4f4f0,0x3a6a8a,.25,0,0,365,1,"dr","i","Bumbu dan pengawet"],
["merica","Merica","jar",0x4a4238,0x8a2a2a,.12,0,0,365,2,"dr","i","Bumbu pedas hangat"],
["oat","Oat","box",0xc8a878,0x7a5a34,.5,18,2,120,2,"dr","","Sereal gandum, awet"],
["pasta","Pasta Kering","box",0xe0c078,0xa83a2a,.5,5,0,180,2,"drg","i","Perlu direbus dulu"],
["mi","Mi Kering","box",0xe8d8a8,0xc85a1e,.18,14,2,90,1,"dr","","Bisa dikunyah kering"],
["roti","Roti","bread",0xc89454,0xa86a34,.3,22,1,9,1,"kdr","","Roti tawar, cepat basi"],
["biskuit","Biskuit","box",0xc8a068,0x8a4a6a,.25,16,0,60,1,"dr","","Kering dan awet"],
["kerupuk","Kerupuk","chips",0xe8d8b8,0xc85a1e,.12,9,0,45,2,"dr","","Renyah, ringan"],
["sereal","Sereal","cereal",0xd89a34,0xb02a2a,.45,19,1,90,2,"dr","","Sereal kotak sarapan"],
["kacang_kaleng","Kacang Kaleng","can",0xc8c4bc,0xa85a2a,.45,30,6,365,2,"drg","","Kacang merah dalam saus"],
["sup_kaleng","Sup Kaleng","can",0xc8c4bc,0xc23a2a,.45,32,14,365,1,"drg","","Sup siap santap"],
["sarden","Sarden Kaleng","can",0xc8c4bc,0x2a5a8a,.3,28,4,365,2,"drg","","Ikan kecil berminyak"],
["tuna","Tuna Kaleng","can",0xc8c4bc,0x3a7a8a,.3,30,4,365,2,"drg","","Protein awet"],
["polong_kaleng","Kacang Polong Kaleng","can",0xc8c4bc,0x4a8a3a,.45,26,8,365,2,"drg","","Sayur kaleng"],
["jagung_kaleng","Jagung Kaleng","can",0xc8c4bc,0xe0a81e,.45,27,9,365,2,"drg","","Jagung manis kaleng"],
["saus_tomat","Saus Tomat","bottle",0xb02a1e,0xe8dcc0,.35,6,4,180,2,"dr","i","Pelengkap masakan"],
["selai","Selai","jar",0xa62a4a,0xe8dcc0,.3,15,2,180,2,"dr","","Manis untuk roti"],
["madu","Madu","jar",0xd89a1e,0x8a5a1e,.35,17,1,365,3,"dr","","Manis, hampir tak basi"],
["minyak","Minyak Goreng","oil",0xd8b84a,0xe8dcc0,.9,2,0,180,2,"drg","i","Untuk menggoreng"],
["mentega","Mentega","butter",0xf0d878,0xe8e8e4,.25,12,0,30,2,"kr","","Lemak gurih, simpan dingin"],
["keju","Keju","cheese",0xf0be3a,0xd89a2a,.3,20,1,45,3,"kr","","Gurih, awet di kulkas"],
["susu_bubuk","Susu Bubuk","can",0xe8e4da,0x3a6aa8,.5,16,4,180,3,"dr","","Seduh dengan air"],
["susu_uht","Susu UHT","milk",0xf0f0ec,0x3a6aa8,.55,15,22,60,2,"kdr","","Susu kotak, segar"],
["telur","Telur","egg",0xece2c8,0xb89a68,.35,16,2,18,2,"kr","r","Mentah berisiko, masak dulu"],
["daging_mentah","Daging Mentah","meat",0xb84a42,0xece2cc,.5,10,2,4,3,"k","r","Jangan dimakan mentah"],
["daging_matang","Daging Matang","meat",0x8a5a3a,0xece2cc,.45,34,2,7,3,"kd","","Sudah dimasak, gurih"],
["ikan_mentah","Ikan Mentah","fish",0x8aa6b8,0x5a7284,.4,9,3,3,3,"k","r","Segar tapi mentah"],
["ikan_matang","Ikan Matang","fish",0xb89a68,0x8a6a42,.38,30,3,6,3,"kd","","Ikan bakar/goreng"],
["daging_asap","Daging Asap","meat",0x9a5a42,0xe4d4b8,.4,30,1,45,3,"kdr","","Diawetkan dengan asap"],
["daging","Daging Kering","meat",0x8a4a34,0xdcc8a8,.3,30,0,90,2,"drg","","Dendeng, awet lama"],
["siap_saji","Makanan Siap Saji","tray",0x9a9ea6,0xc2723a,.5,36,6,21,3,"kr","","Paket ransum lengkap"],
["coklat","Cokelat","choco",0x5a3420,0xa62a2a,.1,12,0,120,2,"dr","","Camilan manis"],
["permen","Permen","candy",0xd84a72,0xf0d86a,.06,7,1,180,2,"dr","","Gula-gula kecil"],
["keripik","Keripik","chips",0xd88a2a,0xb02a2a,.15,13,0,60,1,"dr","","Keripik kentang gurih"],
["makanan_hewan","Makanan Hewan","petfood",0x9a7450,0x4a74a8,1.4,6,0,180,3,"rg","p","Untuk hewan, bukan manusia"],
];
const RARITY_N=["","Umum","Biasa","Tidak umum","Langka","Sangat langka"];
for(const r of FOOD_ROWS){
 ITEMS[r[0]]={n:r[1],w:r[5],use:r[11].includes("i")||r[11].includes("p")?undefined:"food",
  v:r[6],vw:r[7],d:r[12],cat:"makanan",fam:r[2],col:r[3],acc:r[4],shelf:r[8],
  rar:r[9],lootTag:r[10],raw:r[11].includes("r"),ing:r[11].includes("i")};
}
Object.assign(ITEMS.kaleng,{cat:"makanan",fam:"can",col:0xc8c4bc,acc:0x7a8a3a,
 shelf:365,rar:1,lootTag:"drg",vw:8});
function nowDays(){return G?G.day+G.time/24:1}
function foodAge(it){return it&&typeof it.born==="number"?Math.max(0,nowDays()-it.born):0}
function foodState(it){const d=ITEMS[it.id];if(!d||!d.shelf)return"";
 const a=foodAge(it);if(a>d.shelf)return"basi";if(a>d.shelf*.7)return"hampir basi";
 return"segar"}

/* ---------------- STATE ---------------- */
const DEFSET={quality:"rendah",sens:100,fps:true,sound:true,bob:true};
let settings=Object.assign({},DEFSET,JSON.parse(localStorage.getItem("nt_settings")||"{}"));
if(settings.v!==12){settings.fps=true;settings.v=12;} // FPS tampil default utk laporan performa
let G=null; // game state saat main
function newState(){
 return {mode:"menu",time:8.2,day:1,kills:0,rain:0,rainT:180,
  p:{x:6,z:6,yaw:0,hp:100,food:82,water:78,stam:100,tired:12,bleed:0,infect:0,pain:0,
     crouch:false,run:false,light:false,battery:100,weapon:null,swing:0,atkCd:0,hurtT:0,stepT:0},
  inv:[],cap:12,looted:{},placed:[],drops:[],cars:{},search:null,car:null,objective:0,dead:false,saveT:20};
}
function saveGame(){ if(!G||G.mode!=="play")return;
 const s={time:G.time,day:G.day,kills:G.kills,p:G.p,inv:G.inv,cap:G.cap,looted:G.looted,
  placed:G.placed,drops:G.drops,cars:G.cars,objective:G.objective};
 localStorage.setItem("nt_save",JSON.stringify(s)); }
function loadSave(){ try{return JSON.parse(localStorage.getItem("nt_save"))}catch(e){return null} }
function hasSave(){ return !!loadSave() }

/* ---------------- RENDERER / SCENE ---------------- */
const renderer=new THREE.WebGLRenderer({antialias:false,stencil:false,powerPreference:"high-performance"});
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate=false; // bayangan di-update berkala, bukan tiap frame
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;
renderer.outputColorSpace=THREE.SRGBColorSpace;
$("gl").appendChild(renderer.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9fc3dd);
scene.fog=new THREE.Fog(0x9fc3dd,42,125);
const camera=new THREE.PerspectiveCamera(72,1,.08,420);
camera.rotation.order="YXZ";
scene.add(camera); // viewmodel senjata menempel di kamera
let dynPR=1; // resolusi dinamis: mulai 1.0, naik/turun mengikuti FPS nyata
function prRange(){return settings.quality==="sedang"?[.95,Math.min(devicePixelRatio||1,1.6)]:[.82,1.3];}
function resize(){ const w=innerWidth,h=innerHeight;
 const[rMin,rMax]=prRange();dynPR=clamp(dynPR,rMin,rMax);
 renderer.setPixelRatio(dynPR);
 renderer.setSize(w,h); camera.aspect=w/h; camera.updateProjectionMatrix(); }
addEventListener("resize",resize);

const hemi=new THREE.HemisphereLight(0xcfe5ff,0x5a5a48,.85); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe3b3,2.4);
sun.castShadow=true;
sun.shadow.mapSize.set(512,512);
Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:200});
sun.shadow.bias=-0.0006; scene.add(sun); scene.add(sun.target);
const moon=new THREE.DirectionalLight(0x8fb0dd,.0); scene.add(moon); scene.add(moon.target);
const flash=new THREE.SpotLight(0xffe8c0,0,34,.62,.45,1.2); scene.add(flash); scene.add(flash.target);
// kubah langit gradien (shader ringan, warna di-update per jam)
const skyUni={top:{value:new THREE.Color(0x4a86c4)},bot:{value:new THREE.Color(0xcfe0ea)}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(360,32,14),new THREE.ShaderMaterial({
 side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyUni,
 vertexShader:"varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
 fragmentShader:"uniform vec3 top;uniform vec3 bot;varying vec3 vP;void main(){float h=clamp(normalize(vP).y*1.6+.12,0.,1.);gl_FragColor=vec4(mix(bot,top,pow(h,.75)),1.);}"}));
sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
const sunDisc=new THREE.Mesh(new THREE.CircleGeometry(13,40),
 new THREE.MeshBasicMaterial({color:0xfff0c8,fog:false,transparent:true,opacity:.95,depthWrite:false}));
sunDisc.frustumCulled=false;sunDisc.renderOrder=-9;scene.add(sunDisc);
const moonDisc=new THREE.Mesh(new THREE.CircleGeometry(8,36),
 new THREE.MeshBasicMaterial({color:0xe8eef4,fog:false,transparent:true,opacity:0,depthWrite:false}));
moonDisc.frustumCulled=false;moonDisc.renderOrder=-9;scene.add(moonDisc);
/* ---------------- AWAN ----------------
   Dua lapisan InstancedMesh (2 draw call total): awan cerah yang selalu
   ada + awan mendung yang muncul saat hujan. Gumpalan pipih low-poly
   (sphere 7x5 segmen, flat shading), tanpa bayangan awan, material
   transparan murah. Awan hidup di koordinat dunia dalam kotak 480 m
   yang membungkus (wrap) mengelilingi pemain, jadi parallax terasa
   saat berjalan/menoleh dan tidak menempel kamera. Jarak terjauh
   sudut kotak ~340 m + tinggi 128 m masih di dalam far plane 420,
   jadi tidak ada potongan segi delapan seperti bug kubah v1.1. */
const CLOUD_BOX=520;
function makeCloudLayer(nCloud,puffsPer,y0,y1,w0,w1,seed){
 const geo=new THREE.SphereGeometry(1,10,7);
 const mat=new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.85,
  depthWrite:false,fog:false,flatShading:false,emissive:0x2a2a2a});
 const mesh=new THREE.InstancedMesh(geo,mat,nCloud*puffsPer);
 mesh.frustumCulled=false;mesh.renderOrder=-8;
 mesh.castShadow=false;mesh.receiveShadow=false;
 const R=rng(seed),clouds=[],col=new THREE.Color();let idx=0;
 for(let i=0;i<nCloud;i++){
  const c={x:(R()-.5)*CLOUD_BOX,z:(R()-.5)*CLOUD_BOX,
   y:y0+R()*(y1-y0),w:w0+R()*(w1-w0),rot:R()*Math.PI,drift:.7+R()*.65,puffs:[]};
  for(let j=0;j<puffsPer;j++){
   const ox=(R()-.5)*.92,oz=(R()-.5)*.40;
   const puff={ox,oz,oy:(R()-.5)*.09-Math.abs(ox)*.055,
    s:.20+R()*.20,rot:(R()-.5)*.9};
   // gumpalan bawah/tengah sedikit lebih gelap: kesan volume tanpa tekstur
   const shade=clamp(.86+R()*.16-Math.abs(ox)*.10+puff.oy*1.4,.62,1);
   mesh.setColorAt(idx++,col.setScalar(shade));
   c.puffs.push(puff);
  }
  clouds.push(c);
 }
 if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
 scene.add(mesh);
 return {mesh,mat,clouds};
}
const cloudFair=makeCloudLayer(15,9,155,195,80,140,7717); // cerah: tinggi, jauh, pipih
const cloudOver=makeCloudLayer(11,10,125,155,100,160,9911); // mendung: lebar di langit
cloudOver.mesh.visible=false;cloudOver.mat.opacity=0;
const _cm4=new THREE.Matrix4(),_cq=new THREE.Quaternion(),_ce=new THREE.Euler(),
 _cv=new THREE.Vector3(),_cs=new THREE.Vector3(),_cloudCol=new THREE.Color(),
 _cloudCol2=new THREE.Color();
const CLOUD_DAY=new THREE.Color(0xffffff),CLOUD_DUSK=new THREE.Color(0xffab84),
 CLOUD_NIGHT=new THREE.Color(0x46536b),CLOUD_RAIN=new THREE.Color(0x646e7a);
const cloudState={t:0,tint:"",dayF:0,duskF:0,fair:cloudFair,over:cloudOver};
function layoutCloudLayer(L,px,pz,wx,wz,dt,grow){
 let idx=0;
 for(const c of L.clouds){
  c.x+=wx*c.drift*dt;c.z+=wz*c.drift*dt;
  // wrap mengelilingi pemain: awan jauh di belakang muncul lagi di depan
  while(c.x-px>CLOUD_BOX/2)c.x-=CLOUD_BOX;
  while(c.x-px<-CLOUD_BOX/2)c.x+=CLOUD_BOX;
  while(c.z-pz>CLOUD_BOX/2)c.z-=CLOUD_BOX;
  while(c.z-pz<-CLOUD_BOX/2)c.z+=CLOUD_BOX;
  for(const p of c.puffs){
   _ce.set(0,c.rot+p.rot,0);_cq.setFromEuler(_ce);
   _cv.set(c.x+p.ox*c.w,c.y+p.oy*c.w,c.z+p.oz*c.w);
   const sw=c.w*p.s*grow;
   _cs.set(sw,sw*.17,sw*.55);
   _cm4.compose(_cv,_cq,_cs);
   L.mesh.setMatrixAt(idx++,_cm4);
  }
 }
 L.mesh.instanceMatrix.needsUpdate=true;
}
function updateClouds(dt,t){
 cloudState.t+=dt;
 const px=G.p.x,pz=G.p.z;
 const wind=1.5+G.rain*2.6,wx=wind*.86,wz=wind*.50; // angin menguat saat hujan
 layoutCloudLayer(cloudFair,px,pz,wx,wz,dt,1);
 layoutCloudLayer(cloudOver,px,pz,wx*1.15,wz*1.15,dt,.55+.45*G.rain);
 // warna mengikuti waktu: putih siang, oranye senja, biru gelap malam,
 // abu gelap saat hujan; sedikit dicampur warna horizon agar menyatu
 const sd=Math.sin((t-6)/12*Math.PI);
 const dayF=clamp(sd*2.2,0,1);
 const duskF=clamp(1-Math.abs(sd)*2.8,0,1)*(t>5&&t<20.5?1:0);
 _cloudCol.copy(CLOUD_NIGHT).lerp(CLOUD_DAY,dayF).lerp(CLOUD_DUSK,duskF*.75);
 _cloudCol.lerp(CLOUD_RAIN,G.rain*.72).lerp(skyUni.bot.value,.16);
 cloudState.tint=_cloudCol.getHexString();cloudState.dayF=dayF;cloudState.duskF=duskF;
 cloudFair.mat.color.copy(_cloudCol);
 cloudFair.mat.emissive.copy(_cloudCol).multiplyScalar(.26);
 cloudFair.mat.opacity=clamp(lerp(.48,.72,dayF)+G.rain*.08,0,.82);
 _cloudCol2.copy(_cloudCol).lerp(CLOUD_RAIN,.55).multiplyScalar(.78);
 cloudOver.mat.color.copy(_cloudCol2);
 cloudOver.mat.emissive.copy(_cloudCol2).multiplyScalar(.20);
 cloudOver.mat.opacity=G.rain*.96;
 cloudOver.mesh.visible=G.rain>.03;cloudState.overVisible=G.rain>.03;
}
layoutCloudLayer(cloudFair,32,32,0,0,0,1);
layoutCloudLayer(cloudOver,32,32,0,0,0,.55);

// tanah dasar jauh
function noiseTex(base,speck,n){const cv=document.createElement("canvas");cv.width=cv.height=128;
 const c=cv.getContext("2d");c.fillStyle=base;c.fillRect(0,0,128,128);
 let sd=12345;const rnd=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296};
 for(let i=0;i<n;i++){c.fillStyle=speck[i%speck.length];c.globalAlpha=.12+rnd()*.3;
  c.fillRect(rnd()*128,rnd()*128,1+rnd()*3,1+rnd()*3);}
 c.globalAlpha=1;const t=new THREE.CanvasTexture(cv);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;
 t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return t;}
const grassTex=noiseTex("#5d6b4a",["#4c5c3c","#6d7f55","#7a8a5c","#55663f"],2600);grassTex.repeat.set(180,180);
const grainTex=noiseTex("#ffffff",["#e6e6e6","#dcdcdc","#f4f4f4","#d2d2d2"],1100);
const groundMat=new THREE.MeshLambertMaterial({map:grassTex});
const ground=new THREE.Mesh(new THREE.PlaneGeometry(2400,2400),groundMat);
ground.rotation.x=-Math.PI/2; ground.position.y=-.06; ground.receiveShadow=true; scene.add(ground);

/* merged-box builder: satu mesh per chunk, vertex colors */
const MAT_WORLD=new THREE.MeshLambertMaterial({vertexColors:true,map:grainTex});
const MAT_ROOF=new THREE.MeshLambertMaterial({vertexColors:true,map:grainTex});
class Builder{
 constructor(){this.pos=[];this.nor=[];this.col=[];this.uv=[];this.idx=[];this.n=0;this.c=new THREE.Color()}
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
   for(const v of vs){const wx=x+v[0]*cs+v[2]*sn,wz=z-v[0]*sn+v[2]*cs;
    this.pos.push(wx,y+v[1],wz);
    this.nor.push(nx,n[1],nz);
    // UV planar ter-jangkar dunia per arah muka: tidak ada garis diagonal/moire
    if(f<2)this.uv.push(wx*.16,wz*.16);
    else if(f<4)this.uv.push(wx*.16,(y+v[1])*.16);
    else this.uv.push(wz*.16,(y+v[1])*.16);
    const s=shade[f];this.col.push(c.r*s,c.g*s,c.b*s);}
   const b=this.n;this.idx.push(b,b+1,b+2,b,b+2,b+3);this.n+=4;}
 }
 prism(x,y,z,w,h,d,color){ // atap pelana: bubungan sejajar sumbu x
  const c=this.c.set(color),hw=w/2,hd=d/2;
  const A=[x-hw,y,z-hd],B=[x+hw,y,z-hd],C=[x+hw,y,z+hd],D=[x-hw,y,z+hd];
  const E=[x-hw,y+h,z],F=[x+hw,y+h,z];
  const quads=[[[0,.62,-.78],A,B,F,E,.95],[[0,.62,.78],C,D,E,F,.85],
   [[-1,0,0],D,A,E,E,.72],[[1,0,0],B,C,F,F,.8],[[0,-1,0],D,C,B,A,.5]];
  for(const[n,...vs]of quads){const sh=vs.pop();
   for(const v of vs){this.pos.push(v[0],v[1],v[2]);this.nor.push(n[0],n[1],n[2]);
    this.uv.push(v[0]*.14,v[2]*.14);
    this.col.push(c.r*sh,c.g*sh,c.b*sh);}
   const b=this.n;this.idx.push(b,b+1,b+2,b,b+2,b+3);this.n+=4;}
 }
 mesh(mat,shadow){const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(this.pos,3));
  g.setAttribute("normal",new THREE.Float32BufferAttribute(this.nor,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(this.col,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(this.uv,2));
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
/* Distrik: tiap wilayah punya palet, bentuk, prop, zombie & loot khas.
   pusat (komersial) · civic utara (polisi/klinik/sekolah/kantor) ·
   industri timur (gudang/hardware/pom) · perumahan selatan/barat ·
   pinggiran (peternakan/hutan). */
const DISTRICTS={
 pusat:{grass:0x5a6848,house:[0xd8cfb8,0xcbb59a,0xb7c0b2],roof:[0x5d4438,0x4c4f55],
  pool:["supermarket","diner","kantor","hardware"],zombie:1.35,trees:.7},
 civic:{grass:0x5f7050,house:[0xdde2e0,0xc9d2d8,0xd8cfb8],roof:[0x3f4a55,0x54606e],
  pool:["polisi","klinik","sekolah","kantor"],zombie:1.15,trees:.9},
 industri:{grass:0x66684e,house:[0xb8a888,0x9aa0a4,0xc7a06a],roof:[0x4c4f55,0x6b4a3a],
  pool:["gudang","hardware","pom","gudang"],zombie:1.0,trees:.45},
 perumahan:{grass:0x5d6b4a,house:HOUSE_COLORS,roof:ROOF_COLORS,
  pool:["diner","supermarket","hardware"],zombie:.85,trees:1.15},
 pinggiran:{grass:0x68784e,house:[0xe0d6c2,0xc4a888,0xb7c0b2],roof:[0x7a5540,0x6b4a3a],
  pool:["pom","diner"],zombie:.55,trees:1.5},
};
function districtOf(cx,cz){
 const r=Math.hypot(cx,cz);
 if(r<230)return"pusat";
 if(r>540)return"pinggiran";
 const a=Math.atan2(cz,cx); // -z = utara
 if(cz<-120&&Math.abs(cx)<420)return"civic";
 if(cx>150)return"industri";
 return"perumahan";
}
function blockInfo(bx,bz){
 const cx=bx*BLOCK+32,cz=bz*BLOCK+32,r=Math.hypot(cx,cz);
 const district=districtOf(cx,cz);
 if(bx===0&&bz===0)return{type:"spawn",cx,cz,district:"perumahan"};
 if(r>WORLD-40)return{type:"forest",cx,cz,district};
 const h=hash(bx,bz,7);
 if(r>560)return{type:h<.5?"forest":h<.78?"houses":h<.9?"park":"parking",cx,cz,district};
 const commP=district==="pusat"?.5:district==="civic"?.42:district==="industri"?.4:r<400?.2:.1;
 if(h<commP){
  const pool=DISTRICTS[district].pool;
  const t=pool[Math.floor(hash(bx,bz,8)*pool.length)];
  const com=COMMERCIAL.find(c=>c.t===t)||COMMERCIAL[0];
  return{type:"commercial",com,cx,cz,district};}
 if(h<commP+.5)return{type:"houses",cx,cz,district};
 if(h<commP+.62)return{type:"park",cx,cz,district};
 if(h<commP+.72)return{type:"parking",cx,cz,district};
 return{type:"houses",cx,cz,district};
}
function tree(b,coll,x,z,s,R){
 const g=[0x3f6034,0x4a6e38,0x36552e,0x55763c,0x6b7a3c][Math.floor(R()*5)];
 if(R()<.42){ // pinus bertingkat
  b.box(x,.9*s,z,.3*s,1.8*s,.3*s,0x4c3626);
  b.box(x,2.2*s,z,2.3*s,1.5*s,2.3*s,g,R()*.6);
  b.box(x,3.4*s,z,1.7*s,1.4*s,1.7*s,g,R()*.6);
  b.box(x,4.5*s,z,1.05*s,1.3*s,1.05*s,g,R()*.6);
 }else{ // rindang
  b.box(x,1.15*s,z,.34*s,2.3*s,.34*s,0x5a4230);
  b.box(x+.35*s,2.2*s,z,.16*s,1.1*s,.16*s,0x5a4230,.5);
  b.box(x,3.25*s,z,2.5*s,2.1*s,2.5*s,g,R()*.8);
  b.box(x+.65*s,4.15*s,z-.35*s,1.6*s,1.5*s,1.6*s,g,R()*.8);
  b.box(x-.7*s,3.9*s,z+.45*s,1.3*s,1.2*s,1.3*s,g,R()*.8);
 }
 if(R()<.5)b.box(x+.9*s,.38*s,z+.7*s,1.1*s,.75*s,1.1*s,g,R()); // semak
 coll.push({x1:x-.3,z1:z-.3,x2:x+.3,z2:z+.3});
}
function bush(b,x,z,s,R){const g=[0x425c34,0x50683c,0x3a5230][Math.floor(R()*3)];
 b.box(x,.34*s,z,1.15*s,.68*s,1.15*s,g,R()*.9);
 b.box(x+.4*s,.55*s,z-.25*s,.8*s,.55*s,.8*s,g,R()*.9);}
function carMesh(color){
 const b=new Builder();
 b.box(0,.55,0,1.85,.62,4.3,color);
 b.box(0,.88,1.55,1.78,.14,1.15,color); // kap
 b.box(0,1.12,-.15,1.65,.58,2.1,0x27333e); // kaca kabin
 b.box(0,1.44,-.15,1.72,.09,2.2,color); // atap
 b.box(0,.34,2.18,1.9,.3,.14,0x2c3034);b.box(0,.34,-2.18,1.9,.3,.14,0x2c3034); // bemper
 b.box(-.98,.95,.75,.1,.22,.34,color);b.box(.98,.95,.75,.1,.22,.34,color); // spion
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
 // fondasi + lis bawah
 b.box(cx,.22,cz,w+.24,.44,d+.24,0x7d7668);
 // jendela berbingkai + palang tengah
 const winC=0x33485a,frameC=0xe8e2d4;
 const win=(x,z,vert)=>{const ww=vert?.09:1.34,dd=vert?1.34:.09;
  b.box(x,h*.58,z,ww,1.34,dd,frameC);
  b.box(x,h*.58,z,vert?.12:1.16,1.16,vert?1.16:.12,winC);
  b.box(x,h*.58,z,vert?.13:.07,1.16,vert?.07:.13,frameC);
  b.box(x,h*.58,z,vert?.13:1.16,.07,vert?1.16:.13,frameC);};
 for(let i=-1;i<=1;i++){
  if(!(i===0&&doorSide==="s"))win(cx+i*w/3.4,cz+hd+.04,false);
  if(!(i===0&&doorSide==="n"))win(cx+i*w/3.4,cz-hd-.04,false);}
 for(let i=-1;i<=1;i+=2){win(cx+hw+.04,cz+i*d/3.4,true);win(cx-hw-.04,cz+i*d/3.4,true);}
 // pintu + teras kecil di sisi pintu
 const ds=doorSide==="s"?1:-1;
 if(doorSide==="s"||doorSide==="n"){
  b.box(cx-1.05,1.15,cz+ds*(hd+.05),.16,2.3,.1,frameC);
  b.box(cx+1.05,1.15,cz+ds*(hd+.05),.16,2.3,.1,frameC);
  b.box(cx,.14,cz+ds*(hd+1.15),3.4,.28,2.3,0x9a8f7a); // lantai teras
  if(w<=16){ // atap teras + tiang (rumah)
   rb.box(cx,2.78,cz+ds*(hd+1.15),3.7,.16,2.6,roof);
   b.box(cx-1.6,1.35,cz+ds*(hd+2.1),.16,2.7,.16,frameC);
   b.box(cx+1.6,1.35,cz+ds*(hd+2.1),.16,2.7,.16,frameC);
   bush(b,cx-2.6,cz+ds*(hd+.8),1,Math.random);bush(b,cx+2.6,cz+ds*(hd+.8),.85,Math.random);
  }
 }
 // trim + atap: pelana utk rumah, datar berparapet utk komersial
 b.box(cx,h+.08,cz,w+.5,.18,d+.5,0xe8e2d4);
 if(w<=16){rb.prism(cx,h+.12,cz,w+1.1,1.9,d+1.1,roof);
  rb.box(cx+w*.28,h+1.7,cz,.55,1.5,.55,0x8a5a4a); // cerobong
  rb.box(cx+w*.28,h+2.5,cz,.7,.16,.7,0x6e4638);}
 else{rb.box(cx,h+.32,cz,w+.7,.5,d+.7,roof);
  rb.box(cx-w*.28,h+.85,cz-d*.2,2.2,.7,1.6,0x9aa0a4); // unit AC atap
  rb.box(cx+w*.3,h+.8,cz+d*.18,1.7,.6,1.4,0x8d9299);}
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
 const dist=DISTRICTS[info.district]||DISTRICTS.perumahan;
 const grass=[dist.grass,0x647550,0x55663f][Math.floor(R()*3)];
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
 // zebra cross di persimpangan barat-laut blok
 for(let i=0;i<5;i++){b.box(x0-4.4+i*2.2,.06,z0+ROAD/2+2.6,1.3,.03,3.4,0xdcd8cc);
  b.box(x0+ROAD/2+2.6,.06,z0-4.4+i*2.2,3.4,.03,1.3,0xdcd8cc);}
 // rambu stop + hidran + kotak pos
 const sx=x0+ROAD/2+1.6,sz=z0+ROAD/2+1.6;
 b.box(sx,1.5,sz,.12,3,.12,0x8d9299);b.box(sx,3.15,sz,1.05,1.05,.08,0xa8321f,.78);
 b.box(sx+2.2,.42,sz+.4,.42,.84,.42,0xb3402f);b.box(sx+2.2,.92,sz+.4,.55,.18,.55,0xd8d2c2);
 b.box(sx+.4,.55,sz+2.4,.75,.62,.55,0x2e4a6b);b.box(sx+.4,.24,sz+2.4,.16,.5,.16,0x3c4248);
 // tiang listrik sepanjang jalan barat
 for(let i=0;i<2;i++){const pz=z0+10+i*44;
  b.box(x0-ROAD/2-1.4,3.4,pz,.26,6.8,.26,0x4c3a2a);
  b.box(x0-ROAD/2-1.4,6.35,pz,2.4,.18,.18,0x4c3a2a);
  ch.colliders.push({x1:x0-ROAD/2-1.7,z1:pz-.3,x2:x0-ROAD/2-1.1,z2:pz+.3});}
 // tong & peti berserakan dekat trotoar
 for(let i=0;i<3;i++){if(R()<.55)continue;
  const px=x0+ROAD/2+2.6+R()*3,pz=z0+8+R()*48;
  if(R()<.5)b.box(px,.45,pz,.62,.9,.62,[0x5d6e72,0x7a5c38,0x4a5d43][i%3],R());
  else b.box(px,.35,pz,.85,.7,.85,0x9a7648,R());}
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

 // jalan setapak miring + rumpun sudut: blok tidak terasa perpetak kaku
 if(info.type!=="commercial"&&info.type!=="parking"){
  const pa=.5+hash(bx,bz,21)*.9;
  b.box(cx,.045,cz,3.2,.05,52,0xa99a7c,pa);
  if(R()<.7)for(let k=0;k<3;k++)tree(b,ch.colliders,cx+24+R()*5,cz+24+R()*5,.8+R()*.4,R);
  if(R()<.5)bush(b,cx-25,cz+22+R()*6,1.3,R);
 }
 if(info.type==="spawn"||info.type==="houses"){
  const lots=info.type==="spawn"?[[0,0]]:[[-13,-13],[13,-13],[-13,13],[13,13]];
  lots.forEach(([ox,oz],i)=>{
   if(info.type!=="spawn"&&R()<.12){ // lahan kosong
    if(info.district==="pinggiran"){ // peternakan: gudang merah, pagar, jerami
     building(ch,b,rb,cx+ox,cz+oz,10,8,4.2,0x9e3a2c,0x6e4638,"s",null);
     for(let fx=-10;fx<=10;fx+=2.5){b.box(cx+ox+fx,.55,cz+oz+9,2.4,.16,.12,0x8a6a48);
      b.box(cx+ox+fx,.95,cz+oz+9,2.4,.16,.12,0x8a6a48);}
     for(let k=0;k<4;k++)b.box(cx+ox-8+R()*16,.65,cz+oz+11+R()*4,1.5,1.3,1.5,0xd8c86a,R());
     addContainer(ch,cx+ox,cz+oz+5.4,"gudang","Gudang Peternakan","farm_"+bx+"_"+bz+"_"+i);
    }else for(let k=0;k<5;k++)tree(b,ch.colliders,cx+ox-8+R()*16,cz+oz-8+R()*16,.9+R()*.5,R);
    return;}
   const hx=cx+ox+(R()-.5)*4.5,hz=cz+oz+(R()-.5)*4.5,w=10+R()*3.6,d=8.4+R()*3.2;
   const wall=dist.house[Math.floor(R()*dist.house.length)];
   const roof=dist.roof[Math.floor(R()*dist.roof.length)];
   b.box(hx,.03,hz+ (oz<0?-1:1)*(d/2+4),4.4,.06,8,0x8f8b82); // driveway
   building(ch,b,rb,hx,hz,w,d,3.3,wall,roof,oz<0?"n":"s",
    (ix,iz,iw,id2)=>houseInterior(ch,b,ix,iz,iw,id2,R,"h_"+bx+"_"+bz+"_"+i));
   // pagar + pohon + mobil kadang
   for(let fx=-9;fx<=9;fx+=3)if(Math.abs(fx)>2)
    b.box(hx+fx,.5,hz+(oz<0?-1:1)*(d/2+7.5),2.8,1,.12,0xd8d2c2);
   tree(b,ch.colliders,hx-8.5,hz-6,1+R()*.4,R);
   bush(b,hx+8,hz+5.5,1.1,R);bush(b,hx-7.5,hz+6.5,.9,R);
   if(R()<.6)tree(b,ch.colliders,hx+9,hz-6.5,.8+R()*.4,R);
   if(R()<.55)parkCar(hx+3.4,hz+(oz<0?-1:1)*(d/2+4.5),oz<0?Math.PI:0);
  });
  if(info.type==="spawn"){ // lingkungan rumah spawn tetap hidup
   for(const[ox,oz]of[[-20,-16],[20,-14],[-19,17],[21,15]])
    tree(b,ch.colliders,cx+ox,cz+oz,1.1,R);
   parkCar(cx+12,cz+9,Math.PI/2);
  }
 } else if(info.type==="commercial"){
  const com=info.com,big=com.t==="supermarket"||com.t==="gudang"||com.t==="sekolah";
  const w=(big?34:26)+(R()-.5)*5,d=(big?22:18)+(R()-.5)*4,h=com.t==="kantor"?7:4.6;
  const bcx=cx+(R()-.5)*4,bcz=cz-2+(R()-.5)*3;
  b.box(bcx,.03,bcz+d/2+9,w+8,.06,13,0x3c4045); // parkiran
  for(let i=0;i<8;i++)b.box(bcx-w/2+2+i*4.4,.08,bcz+d/2+13,.16,.03,4.6,0xd8d8d0);
  building(ch,b,rb,bcx,bcz,w,d,h,com.c,0x4c4f55,"s",(ix,iz,iw,id2)=>{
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
  sign.position.set(bcx,h+.1,bcz+d/2+.45);ch.group.add(sign);
  /* kesan fasad per tipe bangunan */
  const acc=parseInt(com.sign.slice(1),16);
  b.box(bcx,h-.55,bcz+d/2+.22,w*.92,.5,.3,acc); // strip aksen di bawah papan nama
  if(com.t==="diner"||com.t==="supermarket"){ // awning miring
   for(let i=0;i<6;i++)b.box(cx-w/2+3+i*(w-6)/5,2.95,cz+d/2+1.15,(w-6)/5-.15,.14,2.3,
    i%2?0xe8e2d4:acc);}
  if(com.t==="polisi"||com.t==="klinik"||com.t==="sekolah"){ // tiang bendera + tangga masuk
   b.box(cx-w/2+3,3.4,cz+d/2+4.5,.14,6.8,.14,0xb8bcc0);
   b.box(cx-w/2+4.1,6.3,cz+d/2+4.5,2.1,.85,.06,com.t==="klinik"?0xe8e2d4:0x2e4a6b);
   b.box(cx,.22,cz+d/2+2.6,6,.44,3.4,0x9a968c);}
  if(com.t==="gudang"||com.t==="hardware"){ // pintu gulung + tumpukan peti/barrel
   for(let i=0;i<3;i++)b.box(cx-w/4+i*w/4,1.7,cz+d/2+.14,3.6,3.4,.16,0x6e747a);
   for(let i=0;i<5;i++){const px=cx-w/2+2+R()*(w-4);
    if(R()<.5)b.box(px,.5,cz+d/2+3.2+R()*2,1,1,1,0x9a7648,R());
    else b.box(px,.48,cz+d/2+3.2+R()*2,.66,.96,.66,0x5d6e72,R());}}
  if(com.t==="kantor"){ // deretan jendela kaca lantai atas
   for(let i=0;i<7;i++)b.box(cx-w/2+3+i*(w-6)/6,5.6,cz+d/2+.06,2.2,1.7,.1,0x3d5468);}
  if(com.t==="sekolah"){ // lapangan + ring basket
   b.box(cx,0.04,cz+d/2+16,20,.06,11,0x8a6a52);
   b.box(cx-8,1.9,cz+d/2+16,.16,3.8,.16,0x8d9299);
   b.box(cx-7.4,3.5,cz+d/2+16,1.3,.9,.08,0xe8e2d4);}
  if(com.t==="klinik")b.box(cx,3.6,cz+d/2+.24,1.7,.55,.2,0xb3402f),
   b.box(cx,3.6,cz+d/2+.24,.55,1.7,.2,0xb3402f); // palang merah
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
 /* frustum culling per chunk: bounding sphere eksplisit agar Three.js
    melewati chunk di luar pandangan; simulasi chunk tetap berjalan */
 ch.center=new THREE.Vector3(cx,3,cz);ch.radius=58;
 for(const m of[worldMesh,ch.roofMesh]){
  m.frustumCulled=true;m.geometry.computeBoundingSphere();}
 scene.add(ch.group);
 return ch;
}
function chunkRadius(){return settings.quality==="sedang"?2:1}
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
 let anyInside=false;
 for(const ch of chunks.values()){
  let inside=false;
  for(const r of ch.roofs)if(px>r.x1&&px<r.x2&&pz>r.z1&&pz<r.z2){inside=true;break}
  if(inside)anyInside=true;
  if(ch.roofMesh)ch.roofMesh.visible=!inside;}
 if(anyInside!==playerInside){
  const first=playerInside===null;
  playerInside=anyInside;
  if(!first&&G&&G.mode==="play"&&AC)
   playGroup(anyInside?"door_creak":"door_close",{vol:.4});}
}
const _frustum=new THREE.Frustum(),_pm=new THREE.Matrix4(),_sph=new THREE.Sphere();
let cullT=0;
function updateCulling(dt){
 /* Hanya RENDER yang dimatikan untuk chunk jauh di belakang kamera.
    Zombie AI, waktu, cuaca, suara & simulasi tetap update tiap frame
    di loop utama — culling tidak menyentuh update sama sekali.
    Margin radius besar + hanya chunk >72 m yang disembunyikan manual,
    jadi tidak ada pop-in saat menoleh dan bayangan dekat tetap benar
    (frustum bayangan matahari hanya ±40 m dari pemain). */
 cullT-=dt;if(cullT>0)return;cullT=.14;
 camera.updateMatrixWorld();
 _pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 _frustum.setFromProjectionMatrix(_pm);
 const px=camera.position.x,pz=camera.position.z;
 for(const ch of chunks.values()){
  const d=Math.hypot(ch.center.x-px,ch.center.z-pz);
  if(d<=72){ch.group.visible=true;continue;}
  _sph.set(ch.center,ch.radius+16);
  ch.group.visible=_frustum.intersectsSphere(_sph);
 }
}
function processBuildQueue(budgetMs){
 const t0=performance.now();let built=0;
 // sebar pembangunan chunk antar-frame agar tidak ada lonjakan frame:
 // di loop utama maks 1 chunk/frame (budget kecil), saat start budget besar
 while(buildQueue.length&&performance.now()-t0<budgetMs&&(budgetMs>50||built<1)){built++;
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
 const cbx=Math.floor(x/BLOCK),cbz=Math.floor(z/BLOCK);
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
  const ch=chunks.get((cbx+dx)+","+(cbz+dz));if(!ch)continue;
  for(const c of ch.colliders){
  const nx=clamp(x,c.x1,c.x2),nz=clamp(z,c.z1,c.z2);
  let dx=x-nx,dz=z-nz;const d2=dx*dx+dz*dz;
  if(d2<r*r){if(d2<1e-6){x=c.x2+r;continue}
   const d=Math.sqrt(d2);x=nx+dx/d*r;z=nz+dz/d*r;}}}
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
 const M=c=>new THREE.MeshLambertMaterial({color:c});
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
playerModel.g.visible=false; // first person: model pemain tidak ditampilkan
scene.add(playerModel.g);
/* viewmodel first-person: TANGAN Blender + senjata, pivot di titik
   genggam tangan kanan agar ayunan berputar di genggaman. */
const VM_GRIP=new THREE.Vector3(.17,-.20,-.44);
const VM_SCALE=.60; // v1.9: tangan+senjata skala manusia, tidak raksasa
const VM_AXIS=new THREE.Vector3(-.18,.89,-.42).normalize(); // arah gagang
const viewModel=new THREE.Group();
viewModel.position.copy(VM_GRIP);viewModel.scale.setScalar(VM_SCALE);
camera.add(viewModel);
const handsGroup=new THREE.Group();
handsGroup.position.copy(VM_GRIP);handsGroup.scale.setScalar(VM_SCALE);
camera.add(handsGroup);
const VM_WEAPONS={};
(function(){
 const M=c=>new THREE.MeshLambertMaterial({color:c});
 const box=(parent,w,h,d,c,x,y,z,rx,rz)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),M(c));
  m.position.set(x||0,y||0,z||0);if(rx)m.rotation.x=rx;if(rz)m.rotation.z=rz;
  m.frustumCulled=false;parent.add(m);return m;};
 /* balok memanjang searah gagang senjata (lewat genggaman) */
 const beam=(parent,len,w,d,c,along)=>{
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,len,d),M(c));
  m.position.copy(VM_AXIS).multiplyScalar(along);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),VM_AXIS);
  m.frustumCulled=false;parent.add(m);return m;};
 const mk=id=>{const g=new THREE.Group();g.visible=false;viewModel.add(g);VM_WEAPONS[id]=g;return g;};
 let g=mk("bat");
 beam(g,.88,.058,.058,0x9a7648,.20);beam(g,.20,.07,.07,0x6e543a,-.04);
 g=mk("kapak");
 beam(g,.80,.048,.048,0x7a6248,.14);
 box(g,.05,.20,.30,0x8d9299,-.10,.42,-.24,.2);
 box(g,.055,.26,.10,0xb8bcc0,-.10,.42,-.38,.2);
 g=mk("pisau");
 beam(g,.18,.04,.055,0x3a3f4a,.01);beam(g,.36,.014,.075,0xc8ccd0,.27);
 g=mk("palu");
 beam(g,.56,.042,.042,0x9a7648,.10);
 box(g,.07,.11,.24,0x6b6f72,-.075,.35,-.20,.15);
 g=mk("pistol"); // grip di genggaman, slide mengarah ke crosshair
 box(g,.055,.17,.09,0x2e3338,0,-.03,.01,.30);
 box(g,.055,.09,.36,0x24282c,0,.145,-.17);
 box(g,.02,.05,.02,0x111417,0,.21,-.32);
 /* dasbor mobil (pandangan pengemudi) */
 const dash=new THREE.Group();dash.visible=false;camera.add(dash);VM_WEAPONS.__dash=dash;
 const dm=new THREE.Mesh(new THREE.BoxGeometry(1.7,.34,.5),M(0x22261f));
 dm.position.set(0,-.52,-.78);dm.rotation.x=.32;dash.add(dm);
 const wheel=new THREE.Mesh(new THREE.TorusGeometry(.21,.028,8,20),M(0x171a17));
 wheel.position.set(-.34,-.34,-.62);wheel.rotation.x=.5;dash.add(wheel);
 const spoke=new THREE.Mesh(new THREE.BoxGeometry(.4,.045,.03),M(0x2c302a));
 spoke.position.copy(wheel.position);spoke.rotation.x=.5;dash.add(spoke);
})();
/* Tangan Blender (GLB tertanam base64). Gagal muat = senjata tetap
   terlihat tanpa tangan, game tidak crash. */
let handsReady=false,handsFailed=false,handsMixer=null,handsActions={},handsPose="";
(function loadHandsModel(){
 try{
  if(!THREE.GLTFLoader||!window.HANDS_GLB_B64)throw new Error("loader/aset tidak ada");
  const bin=atob(window.HANDS_GLB_B64),buf=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);
  new THREE.GLTFLoader().parse(buf.buffer,"",gltf=>{
   const model=gltf.scene;
   /* AKAR BUG v1.6 (tangan tidak terlihat di HP): ekspor glTF memetakan
      Blender (x,y,z) -> (x,z,-y), jadi genggaman yang di Blender
      (0.155,-0.36,-0.10) menjadi (0.155,-0.10,+0.36) = DI BELAKANG
      kamera. Cerminkan Z agar geometri masuk ruang kamera (x,z,y):
      genggaman tepat di VM_GRIP, tangan kiri di kiri, kanan di kanan. */
   model.scale.set(1,1,-1);
   model.position.copy(VM_GRIP).multiplyScalar(-1);
   model.traverse(o=>{
    if(o.isMesh||o.isSkinnedMesh){
     o.frustumCulled=false;o.castShadow=false;o.receiveShadow=false;
     /* WAJIB material tunggal opak: material array pada geometri
        tanpa grup = tidak digambar sama sekali (bug zombie v1.5). */
     const src=Array.isArray(o.material)?o.material[0]:o.material;
     const c=src.clone();
     c.transparent=false;c.opacity=1;c.alphaTest=0;c.depthWrite=true;
     c.side=THREE.DoubleSide;if("roughness"in c)c.roughness=.85;
     if("metalness"in c)c.metalness=0;
     o.material=c;
    }});
   handsGroup.add(model);
   handsMixer=new THREE.AnimationMixer(model);
   for(const clip of gltf.animations||[]){
    const a=handsMixer.clipAction(clip);
    if(/swing|recoil/i.test(clip.name)){a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true;}
    handsActions[clip.name]=a;
   }
   handsReady=true;handsPose="";updateViewModel();
  },err=>{handsFailed=true;console.warn("Tangan GLB gagal:",err);});
 }catch(e){handsFailed=true;console.warn("Tangan GLB gagal:",e);}
})();
function setHandsPose(name){
 if(!handsReady||handsPose===name)return;
 const next=handsActions[name];if(!next)return;
 const prev=handsActions[handsPose];
 next.reset();next.setEffectiveWeight(1);next.fadeIn(.18);next.play();
 if(prev&&prev!==next)prev.fadeOut(.18);
 handsPose=name;
}
function playHandsAttack(gun){
 if(!handsReady)return;
 const a=handsActions[gun?"Recoil":"Swing"];if(!a)return;
 a.reset();a.setEffectiveWeight(1);a.play();
}
function updateViewModel(){
 const w=G&&G.p.weapon;
 const show=!!(G&&G.mode==="play"&&!G.car&&!G.dead&&!heldMap&&!openPanel);
 viewModel.visible=show;
 handsGroup.visible=show;
 for(const k in VM_WEAPONS)VM_WEAPONS[k].visible=(k===w);
 if(VM_WEAPONS.__dash)VM_WEAPONS.__dash.visible=!!(G&&G.car);
 setHandsPose(!w?"Idle":(ITEMS[w].weapon.gun?"Pistol":"Melee"));
}

/* ---------------- MODEL MAKANAN BLENDER + ITEM JATUH ----------------
   Satu GLB berisi keluarga bentuk fam_*; tiap item = clone keluarga
   + warna sendiri. Hanya item jatuh terdekat yang dirender (pool 20). */
const foodTemplates={},foodMatCache={};
let foodModelReady=false,foodModelFailed=false;
function foodMat(color){
 if(!foodMatCache[color])foodMatCache[color]=
  new THREE.MeshLambertMaterial({color});
 return foodMatCache[color];
}
(function loadFoodModel(){
 try{
  if(!THREE.GLTFLoader||!window.FOOD_GLB_B64)throw new Error("loader/aset tidak ada");
  const bin=atob(window.FOOD_GLB_B64),buf=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);
  new THREE.GLTFLoader().parse(buf.buffer,"",gltf=>{
   gltf.scene.traverse(o=>{
    if(o.name&&o.name.startsWith("fam_"))foodTemplates[o.name.slice(4)]=o;});
   foodModelReady=Object.keys(foodTemplates).length>0;
  },err=>{foodModelFailed=true;console.warn("Makanan GLB gagal:",err);});
 }catch(e){foodModelFailed=true;console.warn("Makanan GLB gagal:",e);}
})();
function makeFoodMesh(id){
 const def=ITEMS[id],tpl=def&&foodTemplates[def.fam];
 if(!tpl)return null;
 const g=tpl.clone(true);
 const cols={main:def.col,accent:def.acc,label:def.acc,dark:0x2a2118,light:0xece6d8};
 g.traverse(o=>{
  if(o.isMesh){
   o.castShadow=false;o.receiveShadow=false;
   const nm=(Array.isArray(o.material)?o.material[0]:o.material).name||"";
   const slot=nm.replace(/\.\d+$/,"");
   o.material=foodMat(cols[slot]!==undefined?cols[slot]:def.col);
  }});
 return g;
}
const dropGroup=new THREE.Group();scene.add(dropGroup);
let dropT=0,dropSig="";
function updateDrops(dt){
 dropT-=dt;if(dropT>0||!G)return;dropT=.5;
 const near=(G.drops||[]).map((d,i)=>({d,i,dd:dist2(d.x,d.z,G.p.x,G.p.z)}))
  .filter(x=>x.dd<900).sort((a,b)=>a.dd-b.dd).slice(0,20);
 const sig=near.map(x=>x.i+":"+x.d.id).join(",");
 if(sig===dropSig)return;dropSig=sig;
 while(dropGroup.children.length)dropGroup.remove(dropGroup.children[0]);
 for(const{d}of near){
  const m=makeFoodMesh(d.id);
  if(m){m.position.set(d.x,0,d.z);m.rotation.y=d.ry||0;
   const sc=d.id==="semangka"||d.id==="labu"?1.6:1.35;m.scale.setScalar(sc);
   dropGroup.add(m);}
 }
}

/* ---------------- ZOMBIE ---------------- */
const ZOMBIE_SKINS=[0x9aa583,0x8a9478,0xa8a58c],ZOMBIE_SHIRTS=[0x5d5348,0x4a4f5d,0x6b4a42,0x555f4a,0x71665a];
const zombies=[];
for(let i=0;i<26;i++){
 const fb=humanoid(ZOMBIE_SHIRTS[i%5],0x3c3a36,ZOMBIE_SKINS[i%3],0x241c14,true);
 const wrap=new THREE.Group();wrap.add(fb.g);wrap.visible=false;scene.add(wrap);
 const m={g:wrap,fallback:fb,torso:fb.torso,glb:null,mixer:null,walk:null,atk:null,mats:[]};
 zombies.push({m,x:0,z:0,yaw:0,hp:60,active:false,dead:false,state:"wander",
  tx:0,tz:0,atkCd:0,windup:0,phase:Math.random()*6,speed:1.45+Math.random()*.75-(i%5===0?.45:0),corpseT:0,groanT:Math.random()*8,hitT:0,idx:i,percT:Math.random()*.3,atkAnim:false,animSpd:0});
}
/* Model zombie Blender (GLB tertanam base64 agar aman di WebView file://).
   Gagal muat = fallback model kotak lama, game tidak crash. */
let zombieModelReady=false,zombieModelFailed=false;
(function loadZombieModel(){
 try{
  if(!THREE.GLTFLoader||!window.ZOMBIE_GLB_B64)throw new Error("loader/aset tidak ada");
  const bin=atob(window.ZOMBIE_GLB_B64),buf=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)buf[i]=bin.charCodeAt(i);
  new THREE.GLTFLoader().parse(buf.buffer,"",gltf=>{
   const clips=gltf.animations||[];
   const walkClip=clips.find(c=>/walk/i.test(c.name)),atkClip=clips.find(c=>/attack/i.test(c.name));
   /* Warna ASLI per material (baseColor GLB kosong karena node Mix
      Blender tidak diekspor) dikali varian antar zombie. */
   const BASE={Kulit:0x9aa583,Kemeja:0x4a6a8a,Celana:0x4a4238,Rambut:0x2c2018,
    Sepatu:0x5a4632,Darah:0x6e1410,Mata:0xd8dcc8,Gelap:0x1a1512};
   const SHIRTS=[0xffffff,0xb8c4d8,0xd8b8a8,0xa8c0a0,0xc8b890,0x9aa8c8,0xd0a0a0];
   const PANTS=[0xffffff,0x8a94a8,0xa89880,0x707a68,0x9898a8];
   const SKINS=[0xffffff,0xd8e0c0,0xc0d0b0,0xe8e0c8];
   const HAIRS=[0xffffff,0x584838,0x303030,0x786858];
   for(const z of zombies){
    const clone=THREE.SkeletonUtils.clone(gltf.scene);
    clone.traverse(o=>{
     if(o.isMesh||o.isSkinnedMesh){
      o.castShadow=true;o.receiveShadow=false;
      o.frustumCulled=false; // skinned: jangan sampai ter-cull salah
      /* AKAR BUG v1.5 (zombie transparan): material diubah jadi ARRAY,
         geometri GLB satu primitif tidak punya grup, Three.js lalu
         tidak menggambar apa pun. WAJIB material tunggal + opak. */
      const src=Array.isArray(o.material)?o.material[0]:o.material;
      const c=src.clone();
      c.transparent=false;c.opacity=1;c.alphaTest=0;c.depthWrite=true;
      c.side=THREE.DoubleSide;c.vertexColors=false;
      if("roughness"in c)c.roughness=.9;
      if("metalness"in c)c.metalness=0;
      const tint=src.name==="Kemeja"?SHIRTS[z.idx%SHIRTS.length]
       :src.name==="Celana"?PANTS[z.idx%PANTS.length]
       :src.name==="Kulit"?SKINS[z.idx%SKINS.length]
       :src.name==="Rambut"?HAIRS[z.idx%HAIRS.length]:0xffffff;
      c.color=new THREE.Color(BASE[src.name]||0x8a8a7a)
       .multiply(new THREE.Color(tint));
      o.material=c;z.m.mats.push(c);
     }});
    z.m.glb=clone;z.m.g.add(clone);z.m.fallback.g.visible=false;
    z.m.mixer=new THREE.AnimationMixer(clone);
    if(walkClip){z.m.walk=z.m.mixer.clipAction(walkClip);z.m.walk.play();}
    if(atkClip){z.m.atk=z.m.mixer.clipAction(atkClip);
     z.m.atk.setLoop(THREE.LoopOnce,1);z.m.atk.clampWhenFinished=true;}
   }
   zombieModelReady=true;
  },err=>{zombieModelFailed=true;
   for(const z of zombies)z.m.fallback.g.visible=true; // fallback kotak terlihat
   console.warn("Zombie GLB gagal:",err);});
 }catch(e){zombieModelFailed=true;
  for(const z of zombies)z.m.fallback.g.visible=true;
  console.warn("Zombie GLB gagal:",e);}
})();
function zombieTargetCount(){
 if(!ZOMBIES_ENABLED||!G)return 0;
 const info=blockInfo(Math.floor(G.p.x/BLOCK),Math.floor(G.p.z/BLOCK));
 let base=info.type==="commercial"?11:info.type==="forest"?3:info.type==="park"?5:7;
 base*=(DISTRICTS[info.district]||DISTRICTS.perumahan).zombie;
 const night=(G.time<5.5||G.time>19.5);
 if(night)base*=1.4;
 if(settings.quality==="sedang")base*=1.45;
 return Math.min(settings.quality==="sedang"?26:17,Math.round(base));
}
function spawnZombie(z){
 if(!ZOMBIES_ENABLED)return;
 const a=Math.random()*Math.PI*2,d=36+Math.random()*30;
 z.x=clamp(G.p.x+Math.cos(a)*d,-WORLD,WORLD);
 z.z=clamp(G.p.z+Math.sin(a)*d,-WORLD,WORLD);
 z.hp=55+Math.random()*45;z.active=true;z.dead=false;z.state="wander";
 z.tx=z.x;z.tz=z.z;z.m.g.visible=true;z.m.g.rotation.set(0,0,0);z.m.g.position.y=0;z.corpseT=0;z.atkAnim=false;
}
function makeNoise(x,z,radius){
 for(const zb of zombies){if(!zb.active||zb.dead)continue;
  if(dist2(zb.x,zb.z,x,z)<radius*radius){zb.state="chase";zb.tx=x;zb.tz=z;}}
}
function losBlocked(x1,z1,x2,z2){
 const d=Math.hypot(x2-x1,z2-z1),steps=Math.floor(d/1.2);
 for(let i=2;i<steps-1;i++){const t=i/steps,px=lerp(x1,x2,t),pz=lerp(z1,z2,t);
  const ch=chunks.get(Math.floor(px/BLOCK)+","+Math.floor(pz/BLOCK));
  if(ch)for(const c of ch.colliders)
   if(px>c.x1&&px<c.x2&&pz>c.z1&&pz<c.z2)return true;}
 return false;
}
const dynamicContainers=[]; // mayat zombie dll
function damageZombie(z,dmg,fromX,fromZ){
 z.hp-=dmg;z.hitT=.18;z.state="chase";z.tx=fromX;z.tz=fromZ;
 playSound("hit",z.x,z.z);
 if(z.hp>0)playGroup("zombie_hurt",{vol:.55,ref:4,max:45,x:z.x,z:z.z});
 if(z.hp<=0&&!z.dead){z.dead=true;z.corpseT=90;G.kills++;
  z.m.g.rotation.x=-Math.PI/2;z.m.g.position.y=.25;
  dynamicContainers.push({x:z.x,z:z.z,type:"mayat",name:"Mayat Zombie",
   id:"corpse_"+Date.now()+"_"+G.kills,corpse:z});
  toast("Zombie tumbang. Total: "+G.kills);playSound("die",z.x,z.z);}
}

/* ---------------- OBJEK DIBANGUN ---------------- */
let placedGroup=null,placedColliders=[],flameMeshes=[],nearFires=[],fireT=0;
const fireLights=[];
for(let i=0;i<4;i++){const L=new THREE.PointLight(0xff8a3c,0,13,1.6);scene.add(L);fireLights.push(L);}
function rebuildPlaced(){
 if(placedGroup){scene.remove(placedGroup);
  placedGroup.traverse(o=>{if(o.geometry)o.geometry.dispose()});}
 placedGroup=new THREE.Group();placedColliders=[];flameMeshes=[];nearFires=[];fireT=0;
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
    new THREE.MeshLambertMaterial({color:0xff8a3c,emissive:0xff6a1a,transparent:true,opacity:.92}));
   flame.position.set(p.x,.62,p.z);flame.name="flame";placedGroup.add(flame);flameMeshes.push(flame);
  }
 }
 placedGroup.add(b.mesh(MAT_WORLD));
 scene.add(placedGroup);
}

/* ---------------- AUDIO: SFX CC0 + fallback prosedural ----------------
   Paket 110 OGG CC0 tertanam base64 di sfx-data.js (offline WebView),
   di-decode malas per suara lalu di-cache. Suara dunia memakai
   PannerNode (arah+jarak terbaca), ambience crossfade jam/cuaca,
   master lewat compressor agar tidak ada suara meledak. Lisensi:
   assets-src/sfx/LICENSES.md. Prosedural lama hanya fallback bila
   buffer belum ter-decode. */
let AC=null,masterGain=null,rainGain=null;
const sfxBuf={},sfxPend={},ambNodes={};
let thunderT=25,hornFarT=70,breathT=0,heartNode=null,engineNode=null;
function sfxNames(prefix){
 const bank=window.SFX_B64||{};
 const re=new RegExp("^"+prefix+"(_\\d+)?$");
 return Object.keys(bank).filter(k=>re.test(k));
}
function sfxPick(prefix){
 const names=sfxNames(prefix);
 return names.length?names[Math.floor(Math.random()*names.length)]:null;
}
function sfxDecode(name,cb){
 if(sfxBuf[name]){cb(sfxBuf[name]);return}
 if(sfxPend[name]){sfxPend[name].push(cb);return}
 const b64=(window.SFX_B64||{})[name];
 if(!b64||!AC){cb(null);return}
 sfxPend[name]=[cb];
 try{
  const bin=atob(b64),bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  AC.decodeAudioData(bytes.buffer.slice(0),buf=>{
   sfxBuf[name]=buf;const cbs=sfxPend[name]||[];delete sfxPend[name];
   for(const f of cbs)f(buf);
  },()=>{const cbs=sfxPend[name]||[];delete sfxPend[name];
   for(const f of cbs)f(null);});
 }catch(e){const cbs=sfxPend[name]||[];delete sfxPend[name];
  for(const f of cbs)f(null);}
}
function ensureAudio(){
 if(!settings.sound)return;
 if(AC){if(AC.state==="suspended")AC.resume();return}
 try{AC=new(window.AudioContext||window.webkitAudioContext)();
  const comp=AC.createDynamicsCompressor();
  comp.threshold.value=-16;comp.ratio.value=8;comp.attack.value=.003;
  comp.release.value=.24;
  masterGain=AC.createGain();masterGain.gain.value=.92;
  masterGain.connect(comp);comp.connect(AC.destination);
  startAmbience();
 }catch(e){}
}
/* putar satu SFX; opts: vol, x/z posisi dunia, rate, loop -> node handle */
function playSfx(name,opts){
 opts=opts||{};
 if(!AC||!settings.sound||!name)return null;
 const handle={src:null,gain:null,stop(){try{this.src&&this.src.stop()}catch(e){}}};
 sfxDecode(name,buf=>{
  if(!buf||!AC||!settings.sound)return;
  const src=AC.createBufferSource();src.buffer=buf;
  src.loop=!!opts.loop;
  src.playbackRate.value=(opts.rate||1)*(.95+Math.random()*.1); // pitch +-5%
  const g=AC.createGain();g.gain.value=opts.vol!==undefined?opts.vol:.7;
  let out=g;
  if(opts.x!==undefined){
   const pan=AC.createPanner();
   pan.panningModel="equalpower";pan.distanceModel="inverse";
   pan.refDistance=opts.ref||4;pan.maxDistance=opts.max||90;
   pan.rolloffFactor=opts.roll||1;
   if(pan.positionX){pan.positionX.value=opts.x;pan.positionY.value=1.4;
    pan.positionZ.value=opts.z;}
   else if(pan.setPosition)pan.setPosition(opts.x,1.4,opts.z);
   g.connect(pan);out=pan;
  }
  src.connect(g);out.connect(masterGain);
  handle.src=src;handle.gain=g;
  src.start();
 });
 return handle;
}
function playGroup(prefix,opts){return playSfx(sfxPick(prefix),opts)}
/* loop ambience dengan gain yang di-crossfade updateAmbience */
function ambLoop(key,name,vol){
 if(ambNodes[key])return ambNodes[key];
 const h=playSfx(name,{vol:0,loop:true,rate:1});
 ambNodes[key]={h,target:vol};
 return ambNodes[key];
}
function startAmbience(){
 ambLoop("wind","wind_loop_01",.10);
 ambLoop("birds","birds_morning_01",0);
 ambLoop("crickets","crickets_night_01",0);
 ambLoop("town","amb_dead_town_01",0);
 ambLoop("rain","rain_loop_01",0);
 rainGain=ambNodes.rain; // kompatibilitas updateSky lama tidak dipakai lagi
}
function setAmb(key,v){
 const n=ambNodes[key];if(!n)return;
 n.target=settings.sound?v:0;
 if(n.h&&n.h.gain&&AC)
  n.h.gain.gain.setTargetAtTime(n.target,AC.currentTime,1.4);
}
let ambT=0;
function updateAmbience(dt){
 if(!AC||!G)return;
 /* listener mengikuti kepala pemain: arah zombie terbaca */
 const L=AC.listener,p=G.p;
 if(L.positionX){
  L.positionX.setTargetAtTime(p.x,AC.currentTime,.05);
  L.positionY.setTargetAtTime(1.6,AC.currentTime,.05);
  L.positionZ.setTargetAtTime(p.z,AC.currentTime,.05);
  L.forwardX.setTargetAtTime(Math.sin(camYaw),AC.currentTime,.05);
  L.forwardY.setTargetAtTime(0,AC.currentTime,.05);
  L.forwardZ.setTargetAtTime(Math.cos(camYaw),AC.currentTime,.05);
  L.upX.value=0;L.upY.value=1;L.upZ.value=0;
 }else if(L.setPosition){L.setPosition(p.x,1.6,p.z);
  if(L.setOrientation)L.setOrientation(Math.sin(camYaw),0,Math.cos(camYaw),0,1,0);}
 ambT-=dt;if(ambT>0)return;ambT=.5;
 const t=G.time,rain=G.rain||0;
 const day=clamp(Math.sin((t-6)/12*Math.PI),0,1);       // 0 malam, 1 siang
 const night=(t<5.5||t>19.5)?1:clamp(1-day*1.6,0,1);
 setAmb("wind",.07+rain*.08);
 setAmb("birds",day*.16*(1-rain));
 setAmb("town",day*.10*(1-rain*.7));
 setAmb("crickets",night*.15*(1-rain*.8));
 setAmb("rain",rain*.34);
 /* guntur jauh saat hujan, klakson jauh jarang di siang hari */
 thunderT-=ambT+.5;
 if(rain>.35&&thunderT<=0){thunderT=16+Math.random()*30;
  const a=Math.random()*Math.PI*2;
  playSfx("thunder_far_01",{vol:.5,x:p.x+Math.sin(a)*70,z:p.z+Math.cos(a)*70,
   ref:30,max:160,roll:.4});}
 hornFarT-=ambT+.5;
 if(day>.4&&rain<.3&&hornFarT<=0){hornFarT=90+Math.random()*160;
  const a=Math.random()*Math.PI*2;
  playSfx("car_horn_far_01",{vol:.35,x:p.x+Math.sin(a)*80,
   z:p.z+Math.cos(a)*80,ref:25,max:170,roll:.4});}
 /* detak jantung saat sekarat/berdarah */
 const sev=p.hp<38||p.bleed>0?clamp(1-p.hp/45,.25,1):0;
 if(sev>0&&!heartNode){
  heartNode=playSfx(p.hp<22?"heartbeat_fast_01":"heartbeat_slow_01",
   {vol:.0,loop:true});
 }
 if(heartNode&&heartNode.gain)
  heartNode.gain.gain.setTargetAtTime(settings.sound?sev*.55:0,
   AC.currentTime,.4);
 if(sev<=0&&heartNode){heartNode.stop();heartNode=null;}
}
/* permukaan langkah: dalam bangunan=kayu, jalan=aspal, sisanya rumput */
let playerInside=null;
function stepSurface(){
 if(playerInside)return "step_wood";
 const mx=((G.p.x%BLOCK)+BLOCK)%BLOCK,mz=((G.p.z%BLOCK)+BLOCK)%BLOCK;
 const road=Math.min(mx,BLOCK-mx)<ROAD/2+1||Math.min(mz,BLOCK-mz)<ROAD/2+1;
 if(road)return "step_asphalt";
 const info=blockInfo(Math.floor(G.p.x/BLOCK),Math.floor(G.p.z/BLOCK));
 if(info.type==="parking"||info.type==="commercial")return "step_metal";
 return "step_grass";
}
function playStep(sprint,crouch){
 playGroup(stepSurface(),{vol:crouch?.16:sprint?.55:.38,
  rate:sprint?1.12:crouch?.9:1});
}
/* fallback prosedural lama (hanya bila buffer belum siap) */
function playProc(kind){
 if(!AC||!settings.sound)return;
 const t=AC.currentTime;
 const noise=(dur,freq,gain,type)=>{const len=AC.sampleRate*dur,
   buf=AC.createBuffer(1,len,AC.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const s=AC.createBufferSource();s.buffer=buf;
  const f=AC.createBiquadFilter();f.type=type||"lowpass";f.frequency.value=freq;
  const g=AC.createGain();g.gain.value=gain;
  s.connect(f).connect(g).connect(masterGain);s.start();};
 const tone=(f0,f1,dur,gain,type)=>{const o=AC.createOscillator(),
   g=AC.createGain();
  o.type=type||"sine";o.frequency.setValueAtTime(f0,t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  g.gain.setValueAtTime(gain,t);
  g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g).connect(masterGain);o.start();o.stop(t+dur);};
 if(kind==="step")noise(.07,500,.05);
 else if(kind==="hit"){noise(.12,700,.2);tone(90,45,.14,.18,"triangle");}
 else if(kind==="gun"){noise(.28,3200,.45,"highpass");tone(140,40,.25,.3,"square");}
 else if(kind==="hurt")tone(220,110,.2,.16,"sawtooth");
 else if(kind==="groan")tone(75+Math.random()*40,55,.7,.06,"sawtooth");
 else if(kind==="die")tone(120,35,.6,.14,"sawtooth");
 else if(kind==="pickup")tone(660,880,.09,.07,"triangle");
 else if(kind==="eat")noise(.18,900,.09);
 else if(kind==="craft"){noise(.1,1200,.13);setTimeout(()=>noise(.1,1000,.13),130);}
 else if(kind==="car")tone(70,50,.3,.1,"square");
 else if(kind==="crash"){noise(.35,600,.35);tone(60,30,.4,.26,"triangle");}
}
/* API lama dipertahankan; x/z opsional untuk suara posisi zombie dll */
function playSound(kind,x,z){
 if(!AC||!settings.sound)return;
 const pos=x!==undefined?{x,z}:{};
 const d=x!==undefined&&G?Math.hypot(x-G.p.x,z-G.p.z):0;
 const pick={
  hit:()=>playGroup("melee_hit",{vol:.75,...pos}),
  gun:()=>playGroup("pistol_shot",{vol:.95}),
  hurt:()=>playGroup("player_hurt",{vol:.8}),
  groan:()=>playGroup(d>17?"zombie_groan_far":"zombie_groan",
    {vol:d>17?.8:.75,ref:5,max:85,...pos}),
  die:()=>playGroup("zombie_die",{vol:.8,ref:5,max:70,...pos}),
  pickup:()=>playGroup("item_pickup",{vol:.55}),
  eat:()=>playGroup("eat",{vol:.65}),
  craft:()=>playGroup("ui_click",{vol:.4}),
  car:()=>playGroup("car_engine_start",{vol:.6}),
  crash:()=>{playGroup("melee_hit",{vol:.9});playGroup("window_break",{vol:.4});},
  step:()=>playStep(false,false),
 }[kind];
 if(!pick){playProc(kind);return}
 const name=kind==="groan"?sfxPick(d>17?"zombie_groan_far":"zombie_groan"):null;
 if(kind==="groan"&&name&&!sfxBuf[name])playProc(kind); // jangan senyap saat decode pertama
 pick();
}

/* ---------------- INVENTORY / LOOT ---------------- */
let cachedWeight=0;
function invWeight(){cachedWeight=G.inv.reduce((s,i)=>s+ITEMS[i.id].w*i.qty,0);return cachedWeight;}
function countItem(id){const i=G.inv.find(x=>x.id===id);return i?i.qty:0}
function addItem(id,qty,dur,born){
 qty=qty||1;
 if(!ITEMS[id])return false;
 if(invWeight()+ITEMS[id].w*qty>G.cap)return false;
 const ex=G.inv.find(x=>x.id===id&&!ITEMS[id].weapon);
 const b=born!==undefined?born:(ITEMS[id].shelf?nowDays():undefined);
 if(ex){ex.qty+=qty;if(b!==undefined)ex.born=ex.born===undefined?b:Math.min(ex.born,b);}
 else G.inv.push({id,qty,dur:dur!==undefined?dur:(ITEMS[id].weapon?100:undefined),born:b});
 return true;
}
function removeItem(id,qty){
 const i=G.inv.findIndex(x=>x.id===id);if(i<0)return false;
 G.inv[i].qty-=qty;if(G.inv[i].qty<=0){
  if(G.p.weapon===id)G.p.weapon=null;G.inv.splice(i,1);}return true;
}
const FOOD_POOL_N={kulkas:[3,5],dapur:[2,4],rak_toko:[4,7],gudang:[0,2],kamar:[0,1],mayat:[0,1],mobil:[0,1]};
function rollFood(type){
 const tag={kulkas:"k",dapur:"d",rak_toko:"r",gudang:"g",kamar:"d",mayat:"d",mobil:"d"}[type];
 const n=FOOD_POOL_N[type];if(!tag||!n)return[];
 const pool=Object.keys(ITEMS).filter(id=>ITEMS[id].lootTag&&ITEMS[id].lootTag.includes(tag));
 const count=n[0]+Math.floor(Math.random()*(n[1]-n[0]+1)),out=[];
 for(let i=0;i<count;i++){
  let tot=0;for(const id of pool)tot+=6-ITEMS[id].rar;
  let r=Math.random()*tot,pick=pool[0];
  for(const id of pool){r-=6-ITEMS[id].rar;if(r<=0){pick=id;break}}
  const d=ITEMS[pick];
  const qty=d.w<.2?1+Math.floor(Math.random()*3):1;
  // makanan segar di dunia sudah berumur acak; kaleng/kering hampir selalu aman
  const age=d.shelf>90?Math.random()*20:Math.random()*d.shelf*1.15;
  out.push([pick,qty,nowDays()-age]);
 }
 return out;
}
function rollLoot(type){
 const table=LOOT[type]||LOOT.kamar,out=[];
 for(const[id,p]of table)if(Math.random()<p){
  let qty=1;
  if(id==="peluru")qty=4+Math.floor(Math.random()*10);
  if(id==="kain"||id==="paku")qty=1+Math.floor(Math.random()*3);
  if(id==="kayu"||id==="papan")qty=1+Math.floor(Math.random()*3);
  out.push([id,qty]);}
 for(const f of rollFood(type))out.push(f);
 if(!out.length&&Math.random()<.6)out.push(["kain",1]);
 return out;
}

/* ---------------- INPUT (Pointer Events, multitouch, respon seketika) ----------------
   Semua pointer ditangani langsung di event (tidak menunggu frame render):
   joystick, geser kamera, dan tombol bisa dipakai bersamaan tanpa saling
   membatalkan karena masing-masing memegang pointerId + setPointerCapture. */
const input={ix:0,iz:0,keys:{},attackHeld:false};
let camYaw=Math.PI,camPitch=0,paused=false,openPanel=null;
let prevCamYaw=Math.PI,prevCamPitch=0,lookSwayX=0,lookSwayY=0;
function toast(msg,ms){const t=$("toast");t.textContent=msg;t.classList.remove("hidden");
 clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.add("hidden"),ms||2600);}
/* umpan balik visual seketika + aksi di pointerdown (tanpa delay klik) */
function pressable(el,onDown,onUp){
 let pid=null;
 el.addEventListener("pointerdown",e=>{
  e.preventDefault();e.stopPropagation();ensureAudio();
  pid=e.pointerId;try{el.setPointerCapture(pid)}catch(err){}
  el.classList.add("pressed");
  if(onDown)onDown(e);
 },{passive:false});
 const release=e=>{
  if(pid!==null&&e.pointerId!==pid)return;
  pid=null;el.classList.remove("pressed");
  if(onUp)onUp(e);
 };
 el.addEventListener("pointerup",release);
 el.addEventListener("pointercancel",release);
 el.addEventListener("contextmenu",e=>e.preventDefault());
}
(function(){
 /* --- joystick: deadzone kecil, respon langsung --- */
 const joy=$("joy"),knob=$("joyKnob");let joyId=null,joyCx=0,joyCy=0,joyMax=50;
 const setKnob=(dx,dy)=>{knob.style.transform=
  "translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px))";};
 function joyMove(e){
  let dx=e.clientX-joyCx,dy=e.clientY-joyCy;
  const d=Math.hypot(dx,dy);
  if(d>joyMax){dx*=joyMax/d;dy*=joyMax/d;}
  setKnob(dx,dy);
  let nx=dx/joyMax,ny=-dy/joyMax;
  const m=Math.hypot(nx,ny),dz=.07;
  if(m<dz){input.ix=0;input.iz=0;}
  else{const sc=(m-dz)/(1-dz)/m;input.ix=nx*sc;input.iz=ny*sc;}
 }
 joy.addEventListener("pointerdown",e=>{
  e.preventDefault();e.stopPropagation();ensureAudio();
  joyId=e.pointerId;try{joy.setPointerCapture(joyId)}catch(err){}
  const r=joy.getBoundingClientRect();
  joyCx=r.left+r.width/2;joyCy=r.top+r.height/2;joyMax=r.width/2-10;
  joyMove(e);
 },{passive:false});
 joy.addEventListener("pointermove",e=>{if(e.pointerId===joyId)joyMove(e);});
 const joyEnd=e=>{if(e.pointerId===joyId){joyId=null;input.ix=0;input.iz=0;setKnob(0,0);}};
 joy.addEventListener("pointerup",joyEnd);
 joy.addEventListener("pointercancel",joyEnd);
 /* --- geser kamera first-person di seluruh layar (di bawah tombol) --- */
 const look=$("lookLayer");let lookId=null,lx=0,ly=0;
 look.addEventListener("pointerdown",e=>{
  e.preventDefault();ensureAudio();
  lookId=e.pointerId;try{look.setPointerCapture(lookId)}catch(err){}
  lx=e.clientX;ly=e.clientY;
 },{passive:false});
 look.addEventListener("pointermove",e=>{
  if(e.pointerId!==lookId)return;
  /* pakai semua titik coalesced agar geseran cepat tidak patah-patah */
  const pts=e.getCoalescedEvents?e.getCoalescedEvents():[e];
  let dx=0,dy=0;
  for(const pt of pts){dx+=pt.clientX-lx;dy+=pt.clientY-ly;lx=pt.clientX;ly=pt.clientY;}
  if(!G||G.mode!=="play"||paused)return;
  const k=.0029*(settings.sens/100); // default terasa ~1:1, tidak liar
  camYaw-=dx*k;
  camPitch=clamp(camPitch-dy*k,-1.25,1.25);
 });
 const lookEnd=e=>{if(e.pointerId===lookId)lookId=null;};
 look.addEventListener("pointerup",lookEnd);
 look.addEventListener("pointercancel",lookEnd);
 /* --- tombol aksi: area sentuh diperbesar via CSS ::after --- */
 pressable($("tbAttack"),()=>{input.attackHeld=true;if(!paused)attack();},
  ()=>{input.attackHeld=false;});
 pressable($("tbInteract"),()=>{if(!paused)interact();});
 pressable($("tbRun"),()=>{if(G){G.p.run=!G.p.run;$("tbRun").classList.toggle("on",G.p.run);}});
 pressable($("tbCrouch"),()=>{if(G){G.p.crouch=!G.p.crouch;$("tbCrouch").classList.toggle("on",G.p.crouch);}});
 pressable($("tbLight"),()=>toggleLight());
 pressable($("tbWeapon"),()=>cycleWeapon());
 pressable($("btnPause"),()=>togglePanel("panelPause"));
 pressable($("btnBag"),()=>togglePanel("panelBag"));
  pressable($("btnMap"),()=>toggleHeldMap());
 /* tombol menu/panel: visual seketika, aksi tetap click agar tidak dobel */
 document.querySelectorAll(".mbtn,.closeRow button,#mapTools button").forEach(b=>{
  b.addEventListener("pointerdown",e=>{ensureAudio();
   playGroup("ui_click",{vol:.3});b.classList.add("pressed");
   try{b.setPointerCapture(e.pointerId)}catch(err){}});
  const off=()=>b.classList.remove("pressed");
  b.addEventListener("pointerup",off);b.addEventListener("pointercancel",off);
 });
 addEventListener("keydown",e=>{input.keys[e.code]=true;ensureAudio();
  if(!G||G.mode!=="play")return;
  if(e.code==="KeyE"&&!paused)interact();
  if(e.code==="KeyF"&&!paused)attack();
  if(e.code==="KeyR")cycleWeapon();
  if(e.code==="KeyC"&&G){G.p.crouch=!G.p.crouch;$("tbCrouch").classList.toggle("on",G.p.crouch);}
  if(e.code==="KeyL")toggleLight();
  if(e.code==="KeyH"&&G.car){playGroup("car_horn",{vol:.8});
   makeNoise(G.p.x,G.p.z,55);}
  if(e.code==="Tab"){e.preventDefault();togglePanel("panelBag");}
  if(e.code==="KeyM")toggleHeldMap();
  if(e.code==="Escape")togglePanel("panelPause");
 });
 addEventListener("keyup",e=>input.keys[e.code]=false);
 addEventListener("contextmenu",e=>e.preventDefault());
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
 if(G.p.weapon==="pistol")playSfx("pistol_reload_01",{vol:.6});
 else if(G.p.weapon==="pisau")playSfx("knife_draw_01",{vol:.55});
 else if(G.p.weapon)playGroup("melee_swing",{vol:.3});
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
 updateViewModel();
}

/* ---------------- INTERAKSI & COMBAT ---------------- */
let nearestInteract=null;
function scanInteract(){
 nearestInteract=null;if(!G||G.mode!=="play")return;
 const p=G.p;let best=1e9;
 if(G.car){nearestInteract={kind:"carExit",label:"Keluar Mobil"};return}
 const fx=Math.sin(camYaw),fz=Math.cos(camYaw);
 const consider=(d,obj)=>{ // skor: jarak + sudut dari tengah layar
  if(d>3.4)return;
  const dx=obj._x-p.x,dz=obj._z-p.z,dd=Math.max(.01,Math.hypot(dx,dz));
  const dot=(dx*fx+dz*fz)/dd;
  if(dd>1.15&&dot<.32)return; // harus di depan pandangan
  const score=dd+(1-dot)*2.2;
  if(score<best){best=score;nearestInteract=obj;}};
 for(const ch of nearbyChunks(p.x,p.z)){
  for(const c of ch.containers){
   if(G.looted[c.id]===true)continue;
   consider(Math.hypot(c.x-p.x,c.z-p.z),{kind:"search",c,_x:c.x,_z:c.z,label:"Geledah "+c.name});}
  for(const bd of ch.beds)
   consider(Math.hypot(bd.x-p.x,bd.z-p.z),{kind:"bed",_x:bd.x,_z:bd.z,label:"Tidur di Kasur"});
  for(const car of ch.cars)
   consider(Math.hypot(car.x-p.x,car.z-p.z)-1,{kind:"car",car,_x:car.x,_z:car.z,
    label:"Masuk Mobil · bensin "+Math.round(car.fuel)+"%"});
 }
 for(const c of dynamicContainers)
  consider(Math.hypot(c.x-p.x,c.z-p.z),{kind:"search",c,_x:c.x,_z:c.z,label:"Geledah "+c.name});
 (G.drops||[]).forEach((d,i)=>{
  if(ITEMS[d.id])consider(Math.hypot(d.x-p.x,d.z-p.z),
   {kind:"pickup",idx:i,_x:d.x,_z:d.z,
    label:"Ambil "+ITEMS[d.id].n+(d.qty>1?" x"+d.qty:"")});});
 for(const pl of G.placed){
  if(pl.type==="crate")consider(Math.hypot(pl.x-p.x,pl.z-p.z),
   {kind:"crate",pl,_x:pl.x,_z:pl.z,label:"Buka Peti Penyimpanan"});
  if(pl.type==="campfire")consider(Math.hypot(pl.x-p.x,pl.z-p.z),
   {kind:"fire",pl,_x:pl.x,_z:pl.z,label:"Istirahat di Api Unggun"});
 }
 const pr=$("prompt");
 if(nearestInteract&&!G.search){$("promptTxt").textContent=nearestInteract.label;pr.classList.remove("hidden");}
 else pr.classList.add("hidden");
}
function interact(){
 if(!nearestInteract||G.search)return;
 const it=nearestInteract;
 if(it.kind==="search"||it.kind==="crate"){
  G.search={target:it,t:0,dur:it.kind==="crate"?.8:2.1};
  playGroup(it.kind==="crate"?"loot_box":it.c&&it.c.corpse?"loot_bag"
   :it.c&&["lemari","kamar","kantor"].includes(it.c.type)?"loot_drawer":"loot_box",
   {vol:.6});
  $("searchLbl").textContent=it.kind==="crate"?"MEMBUKA PETI...":"MENGELEDAH...";
  $("searchWrap").classList.remove("hidden");
 }else if(it.kind==="bed"){
  /* tidur memajukan waktu sampai pagi 06:30 (jam game berjalan lambat) */
  if(G.time>6.5&&G.time<17&&G.p.tired<55){
   toast("Belum ngantuk. Tidur paling enak menjelang malam.");return;}
  let hrs=(30.5-G.time)%24;if(hrs<3)hrs+=24;
  advanceTime(hrs);
  G.p.tired=Math.max(0,G.p.tired-Math.min(hrs,10)*13);
  G.p.hp=clamp(G.p.hp+Math.min(hrs,10)*2.2,0,100);
  G.p.food=clamp(G.p.food-Math.min(hrs,10)*1.6,0,100);
  G.p.water=clamp(G.p.water-Math.min(hrs,10)*2,0,100);
  toast("Kamu tidur sampai pagi (06:30). Badan terasa lebih enak.");saveGame();
 }else if(it.kind==="fire"){
  advanceTime(.7);G.p.pain=Math.max(0,G.p.pain-25);G.p.tired=Math.max(0,G.p.tired-8);
  toast("Hangat di dekat api. Nyeri berkurang.");
 }else if(it.kind==="car"){
  if(it.car.fuel<=0){toast("Bensin habis. Cari jerigen bensin.");playGroup("door_locked",{vol:.55});return}
  G.car=it.car;camYaw=it.car.ry;camPitch=-.04;
  playGroup("car_door_open",{vol:.65});
  setTimeout(()=>playGroup("car_engine_start",{vol:.7}),260);
  engineNode=playSfx("car_engine_loop_01",{vol:0,loop:true,rate:.8});updateViewModel();toast("Di kursi pengemudi. Joystick/WASD: gas & setir. AKSI: keluar.");
 }else if(it.kind==="pickup"){
  const d=G.drops[it.idx];
  if(d&&addItem(d.id,d.qty,undefined,d.born)){
   G.drops.splice(it.idx,1);dropSig="";playSound("pickup");
   toast("Ambil "+ITEMS[d.id].n+".");checkObjective();saveGame();
  }else toast("Tas penuh!");
 }else if(it.kind==="carExit")exitCar();
}
function exitCar(){
 const car=G.car;if(!car)return;
 G.cars[car.id]={x:car.x,z:car.z,ry:car.ry,fuel:car.fuel,hp:car.hp};
 G.p.x=car.x+Math.cos(car.ry)*1.8;G.p.z=car.z-Math.sin(car.ry)*1.8;
 [G.p.x,G.p.z]=collide(G.p.x,G.p.z,.45);
 car.speed=0;G.car=null;camYaw=G.p.yaw;
 playGroup("car_door_close",{vol:.65});playGroup("car_engine_off",{vol:.55});
 if(engineNode){engineNode.stop();engineNode=null;}updateViewModel();saveGame();
}
function finishSearch(){
 const it=G.search.target;G.search=null;$("searchWrap").classList.add("hidden");
 let loot;
 if(it.kind==="crate"){loot=(it.pl.items||[]).map(x=>[x.id,x.qty]);it.pl.items=[];}
 else if(Array.isArray(G.looted[it.c.id]))loot=G.looted[it.c.id];
 else loot=rollLoot(it.c.type);
 const got=[],left=[];
 for(const[id,qty,born]of loot){
  if(addItem(id,qty,undefined,born))got.push(ITEMS[id].n+(qty>1?" x"+qty:""));
  else left.push([id,qty,born]);}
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
 if(!w.gun)playHandsAttack(false);
 const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
 if(w.gun){
  if(countItem("peluru")<=0){toast("Peluru habis!");playGroup("ui_click",{vol:.5});return}
  removeItem("peluru",1);playSound("gun");makeNoise(p.x,p.z,w.noise);
  playHandsAttack(true);
  let best=null,bestD=1e9;
  for(const z of zombies){if(!z.active||z.dead)continue;
   const dx=z.x-p.x,dz=z.z-p.z,d=Math.hypot(dx,dz);
   if(d>w.range)continue;
   const ang=Math.acos(clamp((dx*fx+dz*fz)/Math.max(d,.01),-1,1));
   if(ang<.14&&d<bestD&&!losBlocked(p.x,p.z,z.x,z.z)){best=z;bestD=d;}}
  const end=best?bestD:w.range;
  const pos=tracer.geometry.attributes.position;
  const eyeY=p.crouch?1.15:1.62;
  pos.setXYZ(0,p.x+fx*.5,eyeY-.12,p.z+fz*.5);
  pos.setXYZ(1,p.x+fx*end*Math.cos(camPitch),eyeY+Math.sin(camPitch)*end,p.z+fz*end*Math.cos(camPitch));
  pos.needsUpdate=true;
  tracerMat.opacity=.95;tracerT=.07;
  flash.intensity=Math.max(flash.intensity,26);
  if(best)damageZombie(best,w.dmg,p.x,p.z);
 }else{
  if(p.weapon==="pisau")playGroup("knife",{vol:.55});
  else playGroup("melee_swing",{vol:.6});
  makeNoise(p.x,p.z,w.noise);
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
{const N=340,pos=new Float32Array(N*3);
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
 const viewD=(settings.quality==="sedang"?195:128)*(1-G.rain*.35);
 scene.fog.color.copy(skyUni.bot.value);
 scene.fog.near=viewD*.42;scene.fog.far=viewD;
 scene.background.copy(skyUni.bot.value);
 sky.position.set(camera.position.x,0,camera.position.z);
 // cakram matahari/bulan kecil di posisi langit sebenarnya
 const sd=Math.sin(ang);
 sunDisc.position.set(camera.position.x+Math.cos(ang)*330,Math.max(-30,sd*300),camera.position.z+120);
 sunDisc.lookAt(camera.position);sunDisc.material.opacity=clamp(sd*3,0,1)*(1-G.rain*.8);
 sunDisc.visible=sunDisc.material.opacity>.02;
 moonDisc.position.set(camera.position.x-190,215,camera.position.z-150);
 moonDisc.lookAt(camera.position);
 moonDisc.material.opacity=(t<5.5||t>19.5)?.9*(1-G.rain*.8):0;
 moonDisc.visible=moonDisc.material.opacity>.02;
 // tanah di-snap ke kelipatan tile tekstur: pola diam ter-jangkar dunia
 const tile=2400/180;
 ground.position.x=Math.round(px/tile)*tile;
 ground.position.z=Math.round(pz/tile)*tile;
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
 updateAmbience(dt);
 updateClouds(dt,t); // awan bergerak & berganti warna mengikuti waktu/cuaca
 // senter
 const p=G.p;
 if(p.light){p.battery=Math.max(0,p.battery-dt*.55);
  if(p.battery<=0){p.light=false;$("tbLight").classList.remove("on");toast("Baterai senter habis.");}}
 const flick=p.light&&p.battery<12?(Math.random()<.25?.4:1):1;
 flash.intensity=lerp(flash.intensity,p.light?30*flick:0,dt*14);
 const eyeY2=p.crouch?1.15:1.62;
 flash.position.set(p.x,eyeY2,p.z);
 flash.target.position.set(p.x+Math.sin(camYaw)*Math.cos(camPitch)*16,
  eyeY2+Math.sin(camPitch)*16,p.z+Math.cos(camYaw)*Math.cos(camPitch)*16);
 // api unggun: cahaya terdekat (daftar disegarkan berkala)
 fireT-=dt;
 if(fireT<=0){fireT=.6;
  nearFires=G.placed.filter(x=>x.type==="campfire"&&dist2(x.x,x.z,px,pz)<900)
   .sort((u,v)=>dist2(u.x,u.z,px,pz)-dist2(v.x,v.z,px,pz)).slice(0,4);}
 const nowMs=performance.now();
 for(let i=0;i<fireLights.length;i++){const L=fireLights[i],f=nearFires[i];
  if(f){L.position.set(f.x,1,f.z);
   L.intensity=13+Math.sin(nowMs*.012+i*2)*3.4;}
  else L.intensity=0;}
 for(const o of flameMeshes){
  const sc=1+Math.sin(nowMs*.014+o.position.x)*.16;
  o.scale.set(sc,1+Math.cos(nowMs*.017)*.2,sc);}
}

/* ---------------- UPDATE PEMAIN ---------------- */
let walkPhase=0,spawnT=0,bobT=0,eyeH=1.62;
function updatePlayer(dt){
 const p=G.p;
 let ix=input.ix,iz=input.iz;
 if(input.keys.KeyA)ix-=1;if(input.keys.KeyD)ix+=1;
 if(input.keys.KeyW)iz+=1;if(input.keys.KeyS)iz-=1;
 /* panah keyboard ikut menoleh */
 if(input.keys.ArrowLeft)camYaw+=dt*2.2;
 if(input.keys.ArrowRight)camYaw-=dt*2.2;
 if(input.keys.ArrowUp)camPitch=clamp(camPitch+dt*1.6,-1.25,1.25);
 if(input.keys.ArrowDown)camPitch=clamp(camPitch-dt*1.6,-1.25,1.25);
 const mag=Math.hypot(ix,iz);
 if(mag>1){ix/=mag;iz/=mag;}
 const sprint=(p.run||input.keys.ShiftLeft||input.keys.ShiftRight)&&!p.crouch&&p.stam>2&&mag>.1;
 if(G.car){updateCar(dt,ix,iz);return;}
 let speed=p.crouch?1.7:sprint?6.4:3.6;
 if(p.hp<30||p.pain>65)speed*=.78;
 if(cachedWeight>G.cap*.92)speed*=.8;
 /* gerak relatif arah kamera first-person */
 const fx=Math.sin(camYaw),fz=Math.cos(camYaw);
 const rx=-Math.cos(camYaw),rz=Math.sin(camYaw);
 const mx=(fx*iz+rx*ix),mz=(fz*iz+rz*ix);
 const moving=mag>.1;
 p.yaw=camYaw;
 if(moving){
  p.x=clamp(p.x+mx*speed*dt,-WORLD,WORLD);
  p.z=clamp(p.z+mz*speed*dt,-WORLD,WORLD);
  const cc=collide(p.x,p.z,.42);p.x=cc[0];p.z=cc[1];
  walkPhase+=dt*(sprint?11.5:p.crouch?6:8.2);
  bobT+=dt*(sprint?11.5:p.crouch?6:8.2);
  p.stepT-=dt*(sprint?1.7:1);
  if(p.stepT<=0){p.stepT=.42;playStep(sprint,p.crouch);
   if(sprint)makeNoise(p.x,p.z,17);else if(!p.crouch)makeNoise(p.x,p.z,6);}
  if(G.search){G.search=null;$("searchWrap").classList.add("hidden");toast("Pencarian batal.",1200);}
 }
 breathT-=dt;
 if(sprint&&moving&&p.stam<38&&breathT<=0){breathT=1.6;
  playSfx("player_breath_01",{vol:.5});}
 if(sprint&&moving)p.stam=Math.max(0,p.stam-dt*15);
 else p.stam=Math.min(100,p.stam+dt*(moving?6:11));
 p.swing=Math.max(0,p.swing-dt*3.2);
 p.atkCd=Math.max(0,p.atkCd-dt);
 if((input.attackHeld||window.__padAttack)&&p.atkCd<=0)attack();
 playerModel.g.visible=false;
 /* kamera di kepala; jongkok menurunkan, head-bob sangat halus */
 const targetEye=p.crouch?1.12:1.62;
 eyeH+=(targetEye-eyeH)*Math.min(1,dt*10);
 const bob=(settings.bob&&moving)?Math.sin(bobT*2)*(sprint?.045:.028):0;
 const sway=(settings.bob&&moving)?Math.cos(bobT)*.012:0;
 camera.position.set(p.x+rx*sway,eyeH+bob,p.z+rz*sway);
 camera.rotation.set(camPitch,camYaw+Math.PI,0);
 /* viewmodel tangan+senjata: ayun melee / recoil pistol, bob jalan,
    sway tertinggal halus saat menoleh (tidak mabuk) */
 const sw=p.swing>0?Math.sin((1-p.swing)*Math.PI):0;
 const gun=p.weapon&&ITEMS[p.weapon].weapon.gun;
 let dyaw=camYaw-prevCamYaw;while(dyaw>Math.PI)dyaw-=Math.PI*2;
 while(dyaw<-Math.PI)dyaw+=Math.PI*2;
 lookSwayX+=(clamp(dyaw*1.6,-.09,.09)-lookSwayX)*Math.min(1,dt*9);
 lookSwayY+=(clamp((camPitch-prevCamPitch)*1.3,-.07,.07)-lookSwayY)*Math.min(1,dt*9);
 prevCamYaw=camYaw;prevCamPitch=camPitch;
 const vmRot=gun?[sw*.38+lookSwayY,lookSwayX,sw*.06]
  :[-sw*1.0+lookSwayY,sw*.3+lookSwayX,sw*.45+lookSwayX*.6];
 const vmPos=[VM_GRIP.x+sway*1.4+lookSwayX*.35,
  VM_GRIP.y+bob*.55-(gun?sw*.015:sw*.06)-lookSwayY*.3,
  VM_GRIP.z+(gun?sw*.055:-sw*.14)];
 viewModel.rotation.set(vmRot[0],vmRot[1],vmRot[2]);
 viewModel.position.set(vmPos[0],vmPos[1],vmPos[2]);
 handsGroup.rotation.copy(viewModel.rotation);
 handsGroup.position.copy(viewModel.position);
 if(!p.weapon){ // tangan kosong: rendah santai di bawah layar, tidak terangkat
  handsGroup.position.y-=.15;handsGroup.position.x-=.03;
  handsGroup.rotation.x-=.42;handsGroup.rotation.z+=.06;}
 if(handsMixer&&handsGroup.visible)handsMixer.update(dt);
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
  }
 if(engineNode&&engineNode.gain&&AC){
  engineNode.gain.gain.setTargetAtTime(
   settings.sound?.16+Math.min(.3,Math.abs(car.speed)*.012):0,AC.currentTime,.2);
  if(engineNode.src)engineNode.src.playbackRate.setTargetAtTime(
   .8+Math.min(.9,Math.abs(car.speed)*.035),AC.currentTime,.2);}
 p.x=car.x;p.z=car.z;p.yaw=car.ry;
 playerModel.g.visible=false;
 for(const z of zombies){if(!z.active||z.dead)continue;
  if(dist2(z.x,z.z,car.x,car.z)<5.3){
   if(Math.abs(car.speed)>4){damageZombie(z,85,car.x,car.z);car.speed*=.72;car.hp-=4;}
   else{z.state="chase";z.tx=car.x;z.tz=car.z;}}}
 /* pandangan pengemudi: di kursi kiri, dasbor+setir terlihat, kap di depan */
 let dyaw=car.ry-camYaw;
 while(dyaw>Math.PI)dyaw-=Math.PI*2;while(dyaw<-Math.PI)dyaw+=Math.PI*2;
 camYaw+=dyaw*Math.min(1,dt*2.2); // pandangan kembali ke depan perlahan
 camPitch+=( -.04-camPitch)*Math.min(1,dt*2.2);
 const rX=-Math.cos(car.ry),rZ=Math.sin(car.ry);
 camera.position.set(car.x+rX*-.38+Math.sin(car.ry)*-.1,1.28,
  car.z+rZ*-.38+Math.cos(car.ry)*-.1);
 camera.rotation.set(camPitch,camYaw+Math.PI,0);
 updateViewModel();
 p.atkCd=Math.max(0,p.atkCd-dt);
}
function updateZombies(dt){
 if(!ZOMBIES_ENABLED){for(const z of zombies)if(z.active){z.active=false;z.m.g.visible=false;}return;}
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
  if(d>105){z.active=false;z.m.g.visible=false;continue}
  // persepsi (bertahap: LOS mahal tidak dihitung tiap frame utk semua)
  z.percT-=dt;
  if(z.state!=="chase"&&z.percT<=0){z.percT=.28+(z.idx%5)*.05;
   let sight=night?(p.light?36:17):27;
   if(p.crouch)sight*=.55;
   if(d<sight){
    const ang=Math.atan2(p.x-z.x,p.z-z.z);
    let dy=ang-z.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
    if((Math.abs(dy)<1.15||d<5.5)&&!losBlocked(z.x,z.z,p.x,p.z)){
     z.state="chase";z.tx=p.x;z.tz=p.z;playSound("groan",z.x,z.z);}}
  }else{z.tx=p.x;z.tz=p.z;
   if(d>64)z.state="wander";}
  let tx,tz,spd;
  /* Shambler pelan ala Project Zomboid: mengejar 1,0-2,2 m/s (malam
     +12%, maks ~2,46) — jelas di bawah jalan pemain 3,6 dan lari 6,4,
     jadi pemain selalu bisa kabur; stamina yang membatasi, bukan
     kecepatan zombie. Sebagian zombie sangat lambat. */
  if(z.state==="chase"){tx=z.tx;tz=z.tz;spd=z.speed*(night?1.12:1);}
  else{spd=z.speed*.42;
   if(Math.hypot(z.tx-z.x,z.tz-z.z)<2||Math.random()<dt*.05){
    z.tx=z.x+(Math.random()-.5)*46;z.tz=z.z+(Math.random()-.5)*46;}
   tx=z.tx;tz=z.tz;}
  const dx=tx-z.x,dz=tz-z.z,dd=Math.hypot(dx,dz);
  z.atkCd-=dt;z.hitT=Math.max(0,z.hitT-dt);
  z.groanT-=dt;
  if(z.groanT<=0){z.groanT=8+Math.random()*13;if(d<58)playSound("groan",z.x,z.z);}
  /* Pengaman: hanya zombie yang benar-benar terlihat (model termuat
     atau fallback kotak tampil) yang boleh menyerang & bikin berdarah. */
  const zVisible=z.m.g.visible&&(zombieModelReady||z.m.fallback.g.visible);
  if(z.state==="chase"&&d<1.55&&!G.car&&zVisible){
   z.yaw=Math.atan2(p.x-z.x,p.z-z.z);
   if(z.atkCd<=0&&z.windup<=0){z.windup=.48;z.atkAnim=true;
     playGroup("zombie_attack",{vol:.8,ref:4,max:40,x:z.x,z:z.z});} // ancang-ancang
   if(z.windup>0){z.windup-=dt;
    if(z.windup<=0){z.atkCd=1.45;
     if(d<1.95&&!G.car)hurtPlayer(7+Math.random()*8);}} // pukulan hanya bila masih dekat
  }else if(dd>.4){
   z.windup=0;
   const targetYaw=Math.atan2(dx,dz);
   let dy=targetYaw-z.yaw;while(dy>Math.PI)dy-=Math.PI*2;while(dy<-Math.PI)dy+=Math.PI*2;
   z.yaw+=clamp(dy,-dt*1.7,dt*1.7);
   z.x+=Math.sin(z.yaw)*spd*dt;z.z+=Math.cos(z.yaw)*spd*dt;
   [z.x,z.z]=collide(z.x,z.z,.42);
   z.phase+=dt*spd*3.4;
  }
  z.m.g.position.set(z.x,0,z.z);z.m.g.rotation.y=z.yaw;
  if(z.m.mixer){
   const moving=dd>.4&&!(z.state==="chase"&&d<1.55);
   /* Walk disinkronkan ke kecepatan gerak nyata (siklus klip ~1,35 m)
      agar kaki tidak meluncur; timeScale dihaluskan agar transisi
      idle-jalan-serang tidak patah. */
   const targetTs=moving?clamp(spd/1.35,.3,1.8):.18;
   z.animSpd+=(targetTs-z.animSpd)*Math.min(1,dt*5);
   if(z.m.walk){z.m.walk.timeScale=z.animSpd;
    const wTarget=(z.windup>0||z.atkCd>1.1)?.3:1;
    z.m.walk.setEffectiveWeight(z.m.walk.getEffectiveWeight()+(wTarget-z.m.walk.getEffectiveWeight())*Math.min(1,dt*6));}
   if(z.atkAnim&&z.m.atk){z.m.atk.reset();z.m.atk.setEffectiveWeight(1);z.m.atk.fadeIn(.12);z.m.atk.play();z.atkAnim=false;}
   /* pincang shambler: badan miring & bergoyang tidak sinkron dengan
      kepala/bahu (fase berbeda per zombie), seret langkah asimetris */
   if(z.m.glb){const sw=moving?1:.35;
    z.m.glb.rotation.z=Math.sin(z.phase)*.05*sw;
    z.m.glb.rotation.x=.03+Math.sin(z.phase*2+z.idx)*.018*sw;
    z.m.glb.position.y=Math.abs(Math.sin(z.phase))*.035*sw
     +(Math.sin(z.phase)>.72?.012*sw:0);}
   z.m.mixer.update(dt);
   for(const mt of z.m.mats)if(mt.emissive)mt.emissive.setHex(z.hitT>0?0x551111:0x000000);
  }else{
   animateHumanoid(z.m.fallback,z.phase,1,false,z.atkCd>.75?1:0,true);
   z.m.torso.material.emissive.setHex(z.hitT>0?0x661111:0x000000);
  }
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
 const p=G.p;
 /* LAJU WAKTU: 1 menit game = 2 detik nyata, 1 jam game = 2 menit
    nyata, sehari penuh game = 48 menit nyata. Matahari/bulan/
    siang-malam mengikuti jam ini lewat updateSky. */
 advanceTime(dt/120);
 /* Decay survival dihitung dari waktu BERMAIN nyata (per menit nyata),
    bukan jam game, supaya lapar/haus/lelah tetap terasa. */
 const m=dt/60;
 p.food=clamp(p.food-m*1.25,0,100);
 p.water=clamp(p.water-m*1.7,0,100);
 p.tired=clamp(p.tired+m*1.9,0,100);
 if(p.bleed>0)p.hp-=dt*.55;
 if(p.infect>0){p.infect=clamp(p.infect+m*1.2,0,100);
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
 $("deathStats").textContent="Bertahan "+G.day+" hari di kota mati.";
 $("death").classList.remove("hidden");$("hud").classList.add("hidden");
}
const OBJECTIVES=[
 "Geledah dapur dan kulkas rumah ini (tombol AKSI).",
 "Cari senjata: lemari pakaian, garasi, atau rumah tetangga.",
 "Keluar rumah. Jelajahi kota — supermarket & kantor polisi penuh loot.",
 "Cari tempat aman dan persediaan sebelum malam. Buka PETA untuk orientasi.",
 ""];
function checkObjective(){
 if(!G)return;
 if(G.objective===0&&G.inv.length>=2)G.objective=1;
 if(G.objective===1&&G.inv.some(i=>ITEMS[i.id].weapon))G.objective=2;
 if(G.objective===2&&Math.hypot(G.p.x-32,G.p.z-32)>70)G.objective=3;
 if(G.objective===3&&G.inv.length>=6)G.objective=4;
 const el=$("objective"),txt=OBJECTIVES[G.objective];
 if(txt){$("objectiveTxt").textContent=txt;el.classList.remove("hidden")}
 else el.classList.add("hidden");
}

/* ikon garis SVG per item */
const ICON_PATHS={
 kaleng:'<path d="M7 5h10v15H7zM7 9h10M7 16h10M10 5c1 1.4 3 1.4 4 0"/>',
 roti:'<path d="M4 10a4 4 0 0 1 3-4h10a4 4 0 0 1 3 4c0 1.8-1.2 3-3 3.4V19H7v-5.6C5.2 13 4 11.8 4 10zM9 9l2 2M14 9l2 2"/>',
 daging:'<path d="M15 4a6 6 0 1 1-6 9.5L5 17.5a2.4 2.4 0 1 0 3.4 3.4L12.5 17A6 6 0 0 0 15 4z"/><circle cx="15" cy="10" r="2.4"/>',
 coklat:'<path d="M6 4h12v16H6zM6 9h12M6 14h12M12 4v16"/>',
 air:'<path d="M10 3h4v3l1.6 3.2V20H8.4V9.2L10 6zM8.4 14h7.2M10 3h4"/>',
 soda:'<path d="M8 5h8l1 3v12H7V8zM7 12h10M10 5h4"/>',
 kopi:'<path d="M6 9h11v10H6zM17 11h2.5a2.5 2.5 0 0 1 0 5H17M9 3c0 2-2 2.4-2 4M13.5 3c0 2-2 2.4-2 4"/>',
 perban:'<circle cx="9" cy="12" r="6"/><circle cx="9" cy="12" r="2.2"/><path d="M13.5 8.5L21 6v7l-6.2 1.6"/>',
 obat:'<path d="M5 19l9.5-9.5a3.5 3.5 0 1 1 5 5L10 24z" transform="translate(0,-3)"/><path d="M10.5 10.5l4 4"/>',
 antibiotik:'<path d="M9 3h6v4h-6zM8 7h8v14H8zM8 12h8M12 14v4M10 16h4"/>',
 papan:'<path d="M3 8h18M3 13h18M3 18h18M7 8v5M16 13v5M11 8v5"/>',
 paku:'<path d="M7 4l4 13M5 4h5M14 4l3 12M12.5 4h4.5M7 17l-1.5 3M17 16l-1 3"/>',
 palu:'<path d="M13 11L5 19M11 4h8l2 5-5 2-3-3-4 2-2-4z"/>',
 rokok:'<path d="M5 20V8l7-4v16zM12 4l7 4v12h-7M5 13h14"/>',
 food:'<path d="M7 8h10v12H7zM7 12h10M10 8V5h4v3"/>',
 drink:'<path d="M10 3h4v4l1.5 3v11h-7V10L10 7zM8.5 14h7"/>',
 med:'<path d="M12 4v16M4 12h16"/><rect x="4" y="4" width="16" height="16" rx="3"/>',
 cloth:'<path d="M4 7l5-3 3 3 3-3 5 3-2 4h-3v10H9V11H6z"/>',
 wood:'<path d="M4 17l11-11 3 3L7 20H4zM13 8l3 3"/>',
 tool:'<path d="M14 5l5 5M11 8l5 5-7.5 7.5a2.1 2.1 0 0 1-3-3z"/><path d="M13 4l7 7-3 1-5-5z"/>',
 bat:'<path d="M5 19L15 6c1.6-2 5-.6 4.4 1.8C19 10.6 8.5 18 6.5 19.5zM5 19l-1.5 1.5"/>',
 axe:'<path d="M6 21L16 7M13 4c4-1 7 1 8 5-3 1-6 0-8-2z"/>',
 knife:'<path d="M4 20l7-7M11 13c4-1 8-5 9-10-5 1-9 5-10 10zM4 16l4 4"/>',
 gun:'<path d="M3 9h14l1 4h-6l-1.5 7H6L7.5 13H3zM17 9l4 1-1 3h-3"/>',
 ammo:'<path d="M9 21V10l3-6 3 6v11zM9 14h6"/>',
 battery:'<rect x="3" y="8" width="15" height="9" rx="2"/><path d="M21 11v3M11 10l-2 3h3l-2 3"/>',
 light:'<path d="M9 3h6l1 5H8zM9 8h6v13H9zM12 12v3"/>',
 bag:'<path d="M6 8a6 6 0 0 1 12 0v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2M9 14h6v4H9z"/>',
 fuel:'<path d="M6 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M4 21h14M16 9l3 3v6a2 2 0 0 0 4 0V9l-3-4M9 7h4v4H9z"/>',
 fire:'<path d="M12 3s5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-5 .5 1.5 1.5 2.5 3 3-.5-3 0-6 0-8z"/>',
 crate:'<path d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9"/>',
 wall:'<path d="M4 5h16M4 12h16M4 19h16M9 5v7M15 12v7M9 12v7"/>',
 item:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'};
const FAM_ICON={fruit:"food",banana:"food",berry:"food",melon:"food",veg:"food",
 carrot:"food",corn:"food",pumpkin:"food",mushroom:"food",leafy:"food",sack:"crate",
 box:"crate",cereal:"crate",can:"kaleng",bottle:"drink",jar:"kaleng",oil:"drink",
 butter:"food",cheese:"food",milk:"drink",egg:"food",meat:"daging",fish:"daging",
 tray:"food",choco:"coklat",candy:"coklat",chips:"crate",petfood:"crate",bread:"roti"};
function itemIcon(id){
 const direct={kaleng:"kaleng",roti:"roti",daging:"daging",coklat:"coklat",air:"air",
  soda:"soda",kopi:"kopi",perban:"perban",obat:"obat",antibiotik:"antibiotik",
  kain:"cloth",kayu:"wood",papan:"papan",paku:"paku",palu:"palu",bat:"bat",
  kapak:"axe",pisau:"knife",pistol:"gun",peluru:"ammo",baterai:"battery",
  senter:"light",ransel:"bag",bensin:"fuel",rokok:"rokok"};
 const fam=ITEMS[id]&&ITEMS[id].fam;
 return '<svg class="ic" viewBox="0 0 24 24">'+ICON_PATHS[direct[id]||FAM_ICON[fam]||"item"]+'</svg>';
}
function itemCat(id){
 const d=ITEMS[id];if(!d)return"bahan";
 if(d.weapon)return"senjata";
 if(d.cat==="makanan"||d.use==="food"||d.use==="water"||d.use==="coffee")return"makanan";
 if(["perban","obat","antibiotik","rokok"].includes(id))return"medis";
 if(["palu","senter","baterai","ransel","bensin","peluru"].includes(id))return"alat";
 return"bahan";
}
/* ---------------- HUD / PETA ---------------- */
let hudT=0,miniT=0,mapT=0;
function updateHud(dt){
 hudT-=dt;mapT-=dt;
 if(heldMap&&mapT<=0){mapT=.16;drawHeldMap();}
 if(hudT>0)return;hudT=.22;
 const p=G.p;
 const set=(id,v)=>{const el=$(id);el.querySelector("i").style.width=clamp(v,0,100)+"%";
  el.classList.toggle("low",v<24);};
 set("barHp",p.hp);set("barFood",p.food);set("barWater",p.water);set("barStam",p.stam);
 invWeight();
 const hh=Math.floor(G.time)%24,mm=Math.floor((G.time-Math.floor(G.time))*60);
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
 const heading=((Math.atan2(Math.sin(camYaw),-Math.cos(camYaw))*180/Math.PI)+360)%360;
 strip.style.transform="translateX("+(115-heading*1.55-620)+"px)";
}
/* gaya peta jalan: latar olive gelap, jalan terang, blok lembut */
const MAP_COL={commercial:"#d8c9a0",forest:"#33522f",park:"#40663c",parking:"#5c625f",
 houses:"#77815f",spawn:"#8a927f"};
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);
 c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
/* blok peta organik: poligon tak beraturan, tiap blok beda bentuk */
function blobBlock(c,cx,cy,w,bx,bz){
 const pts=[];
 for(let i=0;i<8;i++){const a=i/8*Math.PI*2;
  const rr2=w*(.34+hash(bx,bz,40+i)*.2);
  pts.push([cx+Math.cos(a)*rr2*1.25,cy+Math.sin(a)*rr2]);}
 c.beginPath();
 for(let i=0;i<8;i++){const p=pts[i],q=pts[(i+1)%8];
  const mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2;
  if(i===0)c.moveTo(mx,my);else c.quadraticCurveTo(p[0],p[1],mx,my);}
 const p0=pts[0],q0=pts[1];
 c.quadraticCurveTo(p0[0],p0[1],(p0[0]+q0[0])/2,(p0[1]+q0[1])/2);
 c.closePath();c.fill();}
function drawMinimap(){
 const cv=$("minimap"),c=cv.getContext("2d"),S=cv.width,scale=S/250;
 c.fillStyle="#26301f";c.fillRect(0,0,S,S);
 const px=G.p.x,pz=G.p.z,cbx=Math.floor(px/BLOCK),cbz=Math.floor(pz/BLOCK);
 const X=x=>S/2+(x-px)*scale,Y=z=>S/2+(z-pz)*scale;
 /* blok bangunan lembut */
 for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
  const info=blockInfo(cbx+dx,cbz+dz);
  c.fillStyle=MAP_COL[info.type]||"#77815f";
  const w=(info.type==="commercial"?40:info.type==="forest"||info.type==="park"?52:34)*scale;
  blobBlock(c,X(info.cx),Y(info.cz),w,cbx+dx,cbz+dz);
  if(info.type==="forest"||info.type==="park"){c.fillStyle="rgba(24,44,24,.55)";
   for(let i=0;i<5;i++){const a=hash(cbx+dx,cbz+dz,i)*6.28;
    c.beginPath();c.arc(X(info.cx)+Math.cos(a)*w*.3,Y(info.cz)+Math.sin(a)*w*.3,4.5,0,7);c.fill();}}
 }
 /* jalan terang di atas blok */
 c.strokeStyle="#e8e2d4";c.lineCap="round";
 for(let i=-2;i<=3;i++){
  c.lineWidth=ROAD*scale;c.globalAlpha=.92;
  c.beginPath();c.moveTo(X((cbx+i)*BLOCK),0);c.lineTo(X((cbx+i)*BLOCK),S);c.stroke();
  c.beginPath();c.moveTo(0,Y((cbz+i)*BLOCK));c.lineTo(S,Y((cbz+i)*BLOCK));c.stroke();
  c.globalAlpha=.5;c.strokeStyle="#b8a888";c.lineWidth=1.6;c.setLineDash([7,7]);
  c.beginPath();c.moveTo(X((cbx+i)*BLOCK),0);c.lineTo(X((cbx+i)*BLOCK),S);c.stroke();
  c.beginPath();c.moveTo(0,Y((cbz+i)*BLOCK));c.lineTo(S,Y((cbz+i)*BLOCK));c.stroke();
  c.setLineDash([]);c.strokeStyle="#e8e2d4";
 }
 c.globalAlpha=1;
 c.fillStyle="#d95d43";
 for(const z of zombies){if(!z.active||z.dead)continue;
  const sx=X(z.x),sy=Y(z.z);
  if(sx>4&&sx<S-4&&sy>4&&sy<S-4){c.beginPath();c.arc(sx,sy,4,0,7);c.fill();}}
 /* pemain: panah berarah pandangan */
 c.save();c.translate(S/2,S/2);
 c.rotate(Math.atan2(Math.sin(camYaw),-Math.cos(camYaw)));
 c.fillStyle="#fff";c.strokeStyle="rgba(13,16,13,.8)";c.lineWidth=2;
 c.beginPath();c.moveTo(0,-11);c.lineTo(7,8);c.lineTo(0,4);c.lineTo(-7,8);c.closePath();
 c.fill();c.stroke();c.restore();
}
/* peta kota: bisa geser + zoom, label hanya yang penting & tidak tumpang tindih */
const mapView={x:0,z:0,scale:0};
function drawBigMap(){
 const cv=$("bigmap"),c=cv.getContext("2d"),W=cv.width,H=cv.height;
 if(!mapView.scale){mapView.x=G.p.x;mapView.z=G.p.z;
  mapView.scale=Math.min(W,H)/560;}
 const scale=mapView.scale;
 const X=x=>W/2+(x-mapView.x)*scale,Y=z=>H/2+(z-mapView.z)*scale;
 const PAPER={commercial:"#c9b586",forest:"#7d9b6a",park:"#8fae77",
  parking:"#b3aa97",houses:"#a7af88",spawn:"#b2b79b"};
 c.fillStyle="#e3d7b8";c.fillRect(0,0,W,H);
 c.fillStyle="rgba(120,92,48,.08)";
 for(let i=0;i<26;i++){const gx=hash(i,7)*W,gy=hash(3,i)*H;
  c.beginPath();c.arc(gx,gy,14+hash(i,i)*44,0,7);c.fill();}
 const bx0=Math.floor((mapView.x-W/2/scale)/BLOCK)-1,bx1=Math.floor((mapView.x+W/2/scale)/BLOCK)+1;
 const bz0=Math.floor((mapView.z-H/2/scale)/BLOCK)-1,bz1=Math.floor((mapView.z+H/2/scale)/BLOCK)+1;
 const labels=[];
 for(let bx=bx0;bx<=bx1;bx++)for(let bz=bz0;bz<=bz1;bz++){
  if(Math.abs(bx)>14||Math.abs(bz)>14)continue;
  const info=blockInfo(bx,bz);
  c.fillStyle=PAPER[info.type]||"#a7af88";
  const w=(info.type==="commercial"?42:info.type==="forest"||info.type==="park"?54:36)*scale;
  blobBlock(c,X(info.cx),Y(info.cz),w,bx,bz);
  if(info.type==="forest"||info.type==="park"){c.fillStyle="rgba(46,74,42,.5)";
   for(let i=0;i<6;i++){const a=hash(bx,bz,i)*6.28,r2=w*(.14+hash(bx,bz,i+9)*.3);
    c.beginPath();c.arc(X(info.cx)+Math.cos(a)*r2,Y(info.cz)+Math.sin(a)*r2,Math.max(2.4,w*.07),0,7);c.fill();}}
  if(info.type==="commercial"&&info.com)
   labels.push({x:X(info.cx),y:Y(info.cz),n:info.com.n,
    pri:["polisi","klinik","supermarket","pom"].includes(info.com.t)?0:1,
    d:Math.hypot(info.cx-mapView.x,info.cz-mapView.z)});
 }
 /* jalan kertas: lebar bervariasi + dua jalan raya miring melintasi kota */
 c.strokeStyle="#f6efdc";c.lineCap="round";
 for(let i=bx0;i<=bx1+1;i++){c.lineWidth=Math.max(2.2,ROAD*scale*(i%4===0?1.35:.82));c.globalAlpha=.94;
  c.beginPath();c.moveTo(X(i*BLOCK),0);c.lineTo(X(i*BLOCK),H);c.stroke();}
 for(let i=bz0;i<=bz1+1;i++){c.lineWidth=Math.max(2.2,ROAD*scale*(i%4===0?1.35:.82));
  c.beginPath();c.moveTo(0,Y(i*BLOCK));c.lineTo(W,Y(i*BLOCK));c.stroke();}
 c.globalAlpha=.9;c.lineWidth=Math.max(3,ROAD*scale*1.15);c.strokeStyle="#f9f2df";
 c.beginPath();c.moveTo(X(-760),Y(560));c.quadraticCurveTo(X(-80),Y(60),X(760),Y(-520));c.stroke();
 c.beginPath();c.moveTo(X(-620),Y(-640));c.quadraticCurveTo(X(40),Y(-40),X(680),Y(600));c.stroke();
 c.strokeStyle="#f6efdc";
 c.globalAlpha=.55;c.strokeStyle="#a89468";c.lineWidth=1.4;c.setLineDash([9,9]);
 for(let i=bx0;i<=bx1+1;i++){c.beginPath();c.moveTo(X(i*BLOCK),0);c.lineTo(X(i*BLOCK),H);c.stroke();}
 for(let i=bz0;i<=bz1+1;i++){c.beginPath();c.moveTo(0,Y(i*BLOCK));c.lineTo(W,Y(i*BLOCK));c.stroke();}
 c.setLineDash([]);c.globalAlpha=1;
 /* nama distrik samar */
 c.fillStyle="rgba(96,74,40,.42)";c.textAlign="center";
 c.font="italic 700 "+Math.max(14,24*scale*2.2)+"px Georgia";
 const dn=[["PUSAT KOTA",0,-190],["KAWASAN CIVIC",0,-470],["INDUSTRI",470,-60],
  ["PERUMAHAN",-330,330],["PINGGIRAN",0,640]];
 for(const[t,x,z]of dn){const sx=X(x),sy=Y(z);
  if(sx>-160&&sx<W+160&&sy>-30&&sy<H+30)c.fillText(t,sx,sy);}
 /* ikon + label bangunan penting, anti tumpang tindih */
 labels.sort((a,b)=>a.pri-b.pri||a.d-b.d);
 const placed=[];
 c.font="800 13px Arial";
 for(const L of labels){
  if(L.x<30||L.x>W-30||L.y<24||L.y>H-24)continue;
  if(scale<.62&&L.pri>0)continue; // zoom jauh: hanya bangunan terpenting berlabel
  c.fillStyle="#8c2b20";c.beginPath();c.arc(L.x,L.y,7,0,7);c.fill();
  c.fillStyle="#f2ecdc";c.beginPath();c.arc(L.x,L.y,3,0,7);c.fill();
  const tw=c.measureText(L.n).width+14;
  const box={x:L.x-tw/2,y:L.y-30,w:tw,h:19};
  if(placed.some(b=>box.x<b.x+b.w&&box.x+box.w>b.x&&box.y<b.y+b.h&&box.y+box.h>b.y))continue;
  placed.push(box);
  c.fillStyle="rgba(52,40,22,.88)";rr(c,box.x,box.y,box.w,box.h,5);c.fill();
  c.fillStyle="#f6efdc";c.textAlign="center";c.fillText(L.n,L.x,L.y-16);
 }
 /* zombie dekat + pemain berarah */
 c.fillStyle="#d95d43";
 for(const z of zombies){if(!z.active||z.dead)continue;
  const sx=X(z.x),sy=Y(z.z);
  if(sx>0&&sx<W&&sy>0&&sy<H){c.beginPath();c.arc(sx,sy,4.4,0,7);c.fill();}}
 c.save();c.translate(X(G.p.x),Y(G.p.z));
 c.rotate(Math.atan2(Math.sin(camYaw),-Math.cos(camYaw)));
 c.fillStyle="#fff";c.strokeStyle="#8c2b20";c.lineWidth=2.6;
 c.beginPath();c.moveTo(0,-13);c.lineTo(8.5,9.5);c.lineTo(0,5);c.lineTo(-8.5,9.5);c.closePath();
 c.fill();c.stroke();c.restore();
}
let heldMap=false;
function drawHeldMap(){
 const cv=$("bigmap"),r=cv.getBoundingClientRect();
 const w=Math.max(320,Math.round(r.width)),h=Math.max(240,Math.round(r.height));
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
 mapView.x=G.p.x;mapView.z=G.p.z; // kertas mengikuti posisi pemain, live
 if(!mapView.scale)mapView.scale=Math.min(w,h)/600;
 drawBigMap();
}
function toggleHeldMap(force){
 if(!G||G.mode!=="play")return;
 heldMap=force!==undefined?force:!heldMap;
 $("heldMap").classList.toggle("hidden",!heldMap);
 updateViewModel();
 $("btnMap").classList.toggle("on",heldMap);
 if(heldMap){mapT=0;drawHeldMap();playGroup("ui_map_paper",{vol:.6});}
}
(function(){ /* zoom kertas; kertasnya sendiri tembus sentuh agar tetap bisa menoleh */
 const zoom=f=>{mapView.scale=clamp((mapView.scale||.8)*f,.3,2.8);drawHeldMap();};
 $("mapIn").addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();
  $("mapIn").classList.add("pressed");zoom(1.3);});
 $("mapOut").addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();
  $("mapOut").classList.add("pressed");zoom(1/1.3);});
 for(const id of["mapIn","mapOut"]){
  const off=()=>$(id).classList.remove("pressed");
  $(id).addEventListener("pointerup",off);$(id).addEventListener("pointercancel",off);}
})();

/* ---------------- PANEL ---------------- */
function togglePanel(id){
 if(id==="panelCraft"||id==="panelMap")return; // craft dihilangkan; peta mode pegang
 if(openPanel===id){closePanels();return}
 if(heldMap)toggleHeldMap(false);
 const wasPaused=paused;
 closePanels();openPanel=id;
 // hanya JEDA yang menjeda; TAS overlay in-game, dunia tetap jalan
 paused=(id==="panelPause")||(wasPaused&&id==="panelSettings");
 $(id).classList.remove("hidden");
 if(id==="panelBag"){renderBag();playGroup("ui_bag_open",{vol:.55});}
 if(id==="panelPause")$("pauseHint").textContent=
  "Hari "+G.day+" · tersimpan otomatis.";
 updateViewModel();
}
function closePanels(){
 document.querySelectorAll(".panel").forEach(p=>{if(p.id!=="death")p.classList.add("hidden")});
 openPanel=null;paused=false;
 if(G&&G.mode==="play")updateViewModel();
}
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>{
 closePanels();
 if(G&&G.mode==="menu")$("menu").classList.remove("hidden");
}));
window.__ntBack=()=>{if(heldMap)toggleHeldMap(false);
 else if(openPanel)closePanels();
 else if(G&&G.mode==="play")togglePanel("panelPause");};
function nearCrate(){
 if(!G)return null;
 return G.placed.find(pl=>pl.type==="crate"&&dist2(pl.x,pl.z,G.p.x,G.p.z)<9)||null;
}
let bagSel=0,bagCat="semua";
function renderBag(){
 updateViewModel();
 const crate=nearCrate(),wt=invWeight();
 $("bagHint").textContent="Dunia tetap berjalan selagi ransel terbuka."+
  (crate?" Peti penyimpanan di dekatmu — barang bisa disimpan.":"");
 $("bagLoadTxt").textContent=wt.toFixed(1)+" / "+G.cap+" KG";
 $("bagLoadFill").style.width=clamp(wt/G.cap*100,0,100)+"%";
 $("bagLoad").classList.toggle("heavy",wt>G.cap*.85);
 document.querySelectorAll("#bagCats button").forEach(b=>
  b.classList.toggle("on",b.dataset.cat===bagCat));
 const grid=$("bagGrid"),det=$("bagDetail");
 grid.innerHTML="";det.innerHTML="";
 const shown=G.inv.map((it,idx)=>({it,idx}))
  .filter(x=>bagCat==="semua"||itemCat(x.it.id)===bagCat);
 if(!shown.length){
  grid.innerHTML='<div class="emptyNote">'+(G.inv.length?
   "Tidak ada barang di kantong ini.":
   "Ransel kosong.<br>Geledah dapur, lemari, atau rak toko.")+"</div>";
 }else{
  if(!shown.some(x=>x.idx===bagSel))bagSel=shown[0].idx;
  for(const{it,idx}of shown){
   const def=ITEMS[it.id],slot=document.createElement("button");
   slot.className="slot"+(idx===bagSel?" sel":"");
   slot.innerHTML=(G.p.weapon===it.id?'<span class="eq">DIPAKAI</span>':"")+
    (it.qty>1?'<span class="sq">x'+it.qty+"</span>":"")+
    itemIcon(it.id)+'<div class="sn">'+def.n+'</div><div class="sw">'+
    (def.w*it.qty).toFixed(1)+' KG</div>';
   slot.addEventListener("pointerdown",e=>{e.preventDefault();
    slot.classList.add("pressed");bagSel=idx;renderBag();});
   grid.appendChild(slot);
  }
  /* kantong kosong pelengkap: ransel terasa fisik, bukan daftar aplikasi */
  const empties=Math.max(0,12-shown.length);
  for(let i=0;i<empties;i++){
   const e=document.createElement("div");e.className="slot empty";
   e.innerHTML='<svg class="ic" viewBox="0 0 24 24"><path d="M5 8h14M7 8v11h10V8"/></svg><div class="sn">—</div><div class="sw">KOSONG</div>';
   grid.appendChild(e);
  }
 }
 const p=G.p;
 const status='<div id="bagBodyStatus">'+
  [["NYAWA",p.hp,"#d95d43"],["LAPAR",p.food,"#e0aa4e"],
   ["HAUS",p.water,"#6fa8c8"],["STAMINA",p.stam,"#9db877"]]
  .map(([n,v,c])=>'<div class="bs"><span style="width:58px">'+n+
   '</span><div class="tr"><i style="width:'+clamp(v,0,100)+'%;background:'+c+
   '"></i></div><span>'+Math.round(v)+'</span></div>').join("")+
  '<div class="bs"><span style="width:58px">LELAH</span><span style="letter-spacing:.5px">'+
  (p.tired>78?"ngantuk berat — cari kasur":p.tired>50?"mulai lelah":"masih segar")+
  "</span></div></div>";
 if(!G.inv.length||!shown.length){
  det.innerHTML='<div class="patch">'+itemIcon("ransel")+"</div>"+
   "<h3>"+(G.inv.length?"Kantong kosong":"Ransel kosong")+"</h3><p>"+
   (G.inv.length?"Pilih kantong lain di atas.":
    "Arahkan pandangan ke container lalu tekan AKSI untuk menggeledah.")+
   "</p>"+status;
  return;
 }
 const it=G.inv[bagSel],def=ITEMS[it.id];
 const meta=['<span>'+(def.w*it.qty).toFixed(1)+' KG</span>',
  '<span>'+({makanan:"MAKANAN & MINUMAN",medis:"MEDIS",alat:"ALAT",
   senjata:"SENJATA",bahan:"BAHAN"}[itemCat(it.id)])+"</span>"];
 if(def.rar)meta.push("<span>"+RARITY_N[def.rar].toUpperCase()+"</span>");
 if(def.shelf)meta.push("<span>"+foodState(it).toUpperCase()+"</span>");
 if(def.use==="food")meta.push("<span>LAPAR +"+def.v+(def.vw?" · HAUS +"+def.vw:"")+"</span>");
 if(def.ing)meta.push("<span>BAHAN MASAK</span>");
 if(def.weapon)meta.push("<span>KONDISI "+Math.max(0,Math.round(it.dur))+"%</span>");
 if(def.weapon&&def.weapon.gun)meta.push("<span>PELURU "+countItem("peluru")+"</span>");
 if(G.p.weapon===it.id)meta.push("<span>SEDANG DIPAKAI</span>");
 det.innerHTML='<div class="patch">'+itemIcon(it.id)+"</div><h3>"+def.n+
  (it.qty>1?" x"+it.qty:"")+"</h3><p>"+def.d+"</p>"+
  '<div class="meta">'+meta.join("")+"</div>"+status;
 const acts=document.createElement("div");acts.className="acts";
 const mk=(label,cls,fn)=>{const b=document.createElement("button");
  b.textContent=label;if(cls)b.className=cls;
  b.addEventListener("pointerdown",e=>{e.preventDefault();b.classList.add("pressed");});
  b.onclick=()=>{fn();renderBag();updateWeaponHud();};
  acts.appendChild(b);return b;};
 if(def.weapon)mk(G.p.weapon===it.id?"LEPAS SENJATA":"PAKAI SENJATA","primary",()=>{
  G.p.weapon=G.p.weapon===it.id?null:it.id;});
 else if(def.use)mk("PAKAI","primary",()=>useItem(bagSel));
 if(crate)mk("SIMPAN KE PETI","",()=>{crate.items=crate.items||[];
  crate.items.push({id:it.id,qty:it.qty});G.inv.splice(bagSel,1);
  if(G.p.weapon===it.id)G.p.weapon=null;saveGame();});
 mk("BUANG","",()=>{const id=it.id;
  G.drops.push({id,qty:it.qty,born:it.born,
   x:G.p.x+Math.sin(camYaw)*1.1,z:G.p.z+Math.cos(camYaw)*1.1,ry:Math.random()*6.28});
  if(G.drops.length>60)G.drops.splice(0,G.drops.length-60);
  G.inv.splice(bagSel,1);if(G.p.weapon===id)G.p.weapon=null;saveGame();});
 det.appendChild(acts);
}
document.querySelectorAll("#bagCats button").forEach(b=>{
 b.addEventListener("pointerdown",e=>{e.preventDefault();ensureAudio();
  b.classList.add("pressed");bagCat=b.dataset.cat;renderBag();});
 const off=()=>b.classList.remove("pressed");
 b.addEventListener("pointerup",off);b.addEventListener("pointercancel",off);
});
function useItem(idx){
 const it=G.inv[idx],def=ITEMS[it.id],p=G.p;
 if(!def.use)return;
 let ok=true,msg="";
 if(def.use==="food"){
  const st=foodState(it),f=st==="basi"?.35:st==="hampir basi"?.7:1;
  p.food=clamp(p.food+def.v*f,0,100);
  if(def.vw)p.water=clamp(p.water+def.vw*f,0,100);
  msg="Makan "+def.n+(st==="basi"?" — sudah basi, perutmu protes.":st==="hampir basi"?" — hampir basi.":".");
  playSound("eat");
  if(def.raw&&Math.random()<.55){p.infect=clamp(p.infect+18,0,100);p.hp=clamp(p.hp-4,0,100);
   msg+=" Mentah! Badanmu mulai tidak enak.";}
  else if(st==="basi"&&Math.random()<.4){p.infect=clamp(p.infect+12,0,100);
   msg+=" Mual datang.";}
 }
 else if(def.use==="water"){p.water=clamp(p.water+def.v,0,100);msg="Minum "+def.n+".";playGroup("drink",{vol:.65});}
 else if(def.use==="coffee"){p.tired=Math.max(0,p.tired-def.v);p.water=clamp(p.water+8,0,100);msg="Kopi. Mata melek lagi.";playGroup("drink",{vol:.6});}
 else if(def.use==="bandage"){if(p.bleed<=0&&p.hp>92){ok=false;msg="Belum perlu perban."}
  else{p.bleed=0;p.hp=clamp(p.hp+9,0,100);msg="Luka dibalut. Pendarahan berhenti.";playGroup("bandage",{vol:.65});}}
 else if(def.use==="pain"){p.pain=Math.max(0,p.pain-55);msg="Nyeri mereda.";}
 else if(def.use==="antibio"){if(p.infect<=0){ok=false;msg="Tidak ada infeksi."}
  else{p.infect=Math.max(0,p.infect-65);msg="Antibiotik bekerja.";}}
 else if(def.use==="battery"){p.battery=100;msg="Baterai senter penuh lagi.";}
 else if(def.use==="backpack"){G.cap+=10;msg="Ransel dipakai. Kapasitas +10 kg.";playGroup("loot_bag",{vol:.6});}
 else if(def.use==="fuel"){
  let car=G.car;
  if(!car)for(const ch of nearbyChunks(p.x,p.z))for(const c of ch.cars)
   if(dist2(c.x,c.z,p.x,p.z)<16)car=c;
  if(!car){ok=false;msg="Tidak ada mobil di dekatmu."}
  else{car.fuel=clamp(car.fuel+45,0,100);msg="Bensin diisi: "+Math.round(car.fuel)+"%.";playSound("car");}}
 if(ok){removeItem(it.id,1);playSound("pickup");}
 toast(msg);saveGame();
}
function renderCraft(){return; // menu craft dihilangkan di v1.3, desain ulang nanti
 const list=$("craftList");list.innerHTML="";
 const icons={perban:"med",api:"fire",barikade:"wall",peti:"crate",tongkat:"bat"};
 for(const r of RECIPES){
  const can=Object.entries(r.need).every(([id,q])=>countItem(id)>=q)&&
   (!r.build||r.id==="api"||countItem("palu")>0);
  const card=document.createElement("div");card.className="recipe";
  const chips=Object.entries(r.need).map(([id,q])=>
   '<span class="chip'+(countItem(id)>=q?"":" no")+'">'+ITEMS[id].n+" "+
   countItem(id)+"/"+q+"</span>").join("")+
   (r.build&&r.id!=="api"?'<span class="chip'+(countItem("palu")>0?"":" no")+
   '">Palu '+(countItem("palu")>0?"ada":"belum punya")+"</span>":"");
  card.innerHTML='<div class="rh"><svg class="ic" viewBox="0 0 24 24">'+
   ICON_PATHS[icons[r.id]||"item"]+"</svg><h3>"+r.n+"</h3></div><p>"+r.d+
   '</p><div class="chips">'+chips+"</div>";
  const b=document.createElement("button");
  b.textContent=r.build?"BANGUN DI DEPANMU":"BUAT";b.disabled=!can;
  b.addEventListener("pointerdown",e=>{if(!b.disabled)b.classList.add("pressed");});
  b.onclick=()=>{craft(r);renderCraft();};
  card.appendChild(b);list.appendChild(card);
 }
}
function craft(r){
 for(const[id,q]of Object.entries(r.need))removeItem(id,q);
 playSound("craft");
 if(r.out){for(const id in r.out)addItem(id,r.out[id]);
  toast("Berhasil membuat "+r.n+".");}
 else{
  const p=G.p,fx=Math.sin(camYaw),fz=Math.cos(camYaw);
  const pl={type:r.build,x:p.x+fx*2.1,z:p.z+fz*2.1,ry:camYaw,hp:160,items:[]};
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
 if(!ZOMBIES_ENABLED){G.p.bleed=0;G.p.infect=0;
  for(const z of zombies){z.active=false;z.m.g.visible=false;}}
 camYaw=(G.p&&typeof G.p.yaw==="number")?G.p.yaw:Math.PI;camPitch=0;eyeH=1.62;
 for(const ch of chunks.values())scene.remove(ch.group);chunks.clear();
 updateChunks(G.p.x,G.p.z);processBuildQueue(900);
 if(!Array.isArray(G.drops))G.drops=[];dropSig="";
 rebuildPlaced();updateWeaponHud();checkObjective();invWeight();miniT=0;hudT=0;
 $("menu").classList.add("hidden");$("death").classList.add("hidden");
 $("hud").classList.remove("hidden");closePanels();toggleHeldMap(false);
 toast(fromSave?"Selamat datang kembali. Bertahanlah.":"Kamu terbangun di rumah ini. Tangan kosong.",3600);
 saveGame();
}
$("btnNew").onclick=()=>{if(hasSave()&&!confirm("Mulai dunia baru? Save lama akan hilang."))return;startGame(false)};
$("btnContinue").onclick=()=>startGame(true);
$("btnSettings").onclick=()=>{$("menu").classList.add("hidden");togglePanel("panelSettings")};
$("btnHelp").onclick=()=>{$("menu").classList.add("hidden");togglePanel("panelHelp")};
$("btnPauseSettings").onclick=()=>togglePanel("panelSettings");
$("btnSaveNow").onclick=()=>{saveGame();toast("Tersimpan.");closePanels();};
$("btnQuitMenu").onclick=()=>{saveGame();location.reload();};
$("btnRespawn").onclick=()=>startGame(false);
$("btnDeathMenu").onclick=()=>location.reload();
/* pengaturan */
function applySettings(){
 $("setQuality").value=settings.quality;$("setSens").value=settings.sens;
 $("setFps").checked=settings.fps;$("setSound").checked=settings.sound;
 $("setBob").checked=settings.bob!==false;
 $("fps").classList.toggle("hidden",!settings.fps);
 const sh=settings.quality==="sedang"?1024:512;
 if(sun.shadow.mapSize.x!==sh){sun.shadow.mapSize.set(sh,sh);
  if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
 const ext=settings.quality==="sedang"?52:40;
 Object.assign(sun.shadow.camera,{left:-ext,right:ext,top:ext,bottom:-ext});
 sun.shadow.camera.updateProjectionMatrix();
 dynPR=settings.quality==="sedang"?1.15:1;
 resize();
 if(G&&G.mode==="play")updateChunks(G.p.x,G.p.z);
 localStorage.setItem("nt_settings",JSON.stringify(settings));
}
$("setQuality").onchange=e=>{settings.quality=e.target.value;applySettings()};
$("setSens").oninput=e=>{settings.sens=+e.target.value;applySettings()};
$("setFps").onchange=e=>{settings.fps=e.target.checked;applySettings()};
$("setSound").onchange=e=>{settings.sound=e.target.checked;applySettings();if(settings.sound)ensureAudio()};
$("setBob").onchange=e=>{settings.bob=e.target.checked;applySettings()};

/* ---------------- GAMEPAD ---------------- */
let padPrev=[];
function pollGamepad(dt){
 const gp=navigator.getGamepads&&[...navigator.getGamepads()].find(g=>g&&g.connected);
 if(!gp||!G||G.mode!=="play")return;
 const dz=v=>Math.abs(v)<.16?0:v;
 if(!paused){input.ix=dz(gp.axes[0]||0);input.iz=-dz(gp.axes[1]||0);
  camYaw-=dz(gp.axes[2]||0)*dt*2.6*(settings.sens/100);
  camPitch=clamp(camPitch-dz(gp.axes[3]||0)*dt*1.9,-1.25,1.25);}
 const btn=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed);
 const edge=i=>btn(i)&&!padPrev[i];
 if(edge(0)&&!paused)interact();          // A
 if(edge(2)&&!paused)attack();            // X
 window.__padAttack=btn(2);
 if(btn(1))G.p.run=true;else if(padPrev[1])G.p.run=false; // B tahan = lari
 if(edge(3))togglePanel("panelBag");      // Y
 if(edge(8))toggleHeldMap();              // Back/Select: pegang peta
 if(edge(4))toggleLight();                // LB
 if(edge(5))cycleWeapon();                // RB
 if(edge(9))togglePanel("panelPause");    // Start
 padPrev=gp.buttons.map(b=>b.pressed);
}

/* ---------------- LOOP ---------------- */
let lastT=performance.now(),fpsCount=0,fpsT=0,frameNo=0,scanT=0,chunkT=0,prT=0;
function loop(now){
 requestAnimationFrame(loop);
 const dt=Math.min(.05,(now-lastT)/1000);lastT=now;frameNo++;
 /* FPS meter + resolusi dinamis mengikuti FPS nyata */
 fpsCount++;fpsT+=dt;prT+=dt;
 if(fpsT>=.5){
  const fps=fpsCount/fpsT;
  if(settings.fps)$("fps").textContent=Math.round(fps)+" FPS";
  if(G&&G.mode==="play"&&prT>=1.6){
   prT=0;const[rMin,rMax]=prRange();
   if(fps<27&&dynPR>rMin){dynPR=Math.max(rMin,dynPR-.14);resize();}
   else if(fps>52&&dynPR<rMax){dynPR=Math.min(rMax,dynPR+.12);resize();}
  }
  fpsCount=0;fpsT=0;
 }
 if(!G||G.mode==="menu"){
  /* menu = ilustrasi CSS/SVG; kota 3D TIDAK dirender sama sekali */
  return;
 }
 processBuildQueue(3.5);
 if(!paused&&!G.dead){
  if(openPanel){input.ix=0;input.iz=0;} // panel terbuka: dunia jalan, pemain diam
  pollGamepad(dt);
  chunkT-=dt;
  if(chunkT<=0){chunkT=.45;updateChunks(G.p.x,G.p.z);}
  updatePlayer(dt);
  updateZombies(dt);      /* AI tetap jalan walau di belakang kamera */
  updateSurvival(dt);     /* waktu & survival tetap jalan */
  updateSky(dt);          /* cuaca & cahaya tetap jalan */
  scanT-=dt;
  if(scanT<=0){scanT=.12;scanInteract();}
  updateHud(dt);
  updateCulling(dt);      /* hanya render chunk belakang yang dimatikan */
  updateDrops(dt);
  if(tracerT>0){tracerT-=dt;if(tracerT<=0)tracerMat.opacity=0;}
 }
 /* bayangan diperbarui berkala (Rendah tiap 3 frame) */
 if(frameNo%(settings.quality==="sedang"?2:3)===0)
  renderer.shadowMap.needsUpdate=true;
 renderer.render(scene,camera);
}
/* ---------------- BOOT ---------------- */
G=newState();G.time=8.2;G.p.x=32;G.p.z=32;
resize();applySettings();
rebuildPlaced();
$("btnContinue").disabled=!hasSave();
$("loading").classList.add("hidden");
$("menu").classList.remove("hidden");
requestAnimationFrame(loop);
window.__nt={get G(){return G},startGame,attack,interact,chunks,zombies,
 get camYaw(){return camYaw},get camPitch(){return camPitch},
 setCam(y,p){camYaw=y;if(p!==undefined)camPitch=p},input,blockInfo,drawBigMap,drawMinimap,
 renderBag,togglePanel,toggleHeldMap,updateHud,updatePlayer,updateCulling,scanInteract,updateSurvival,updateZombies,viewModel,VM_WEAPONS,
 teleport(x,z){G.p.x=x;G.p.z=z;updateChunks(x,z);processBuildQueue(900)},
 sky,sunDisc,moonDisc,ground,clouds:cloudState,updateClouds,ZOMBIES_ENABLED,get zombieModelReady(){return zombieModelReady},get zombieModelFailed(){return zombieModelFailed},get paused(){return paused},get openPanel(){return openPanel},get heldMap(){return heldMap},
 handsGroup,sfxNames,playGroup,playSfx,ambNodes,ITEMS,FOOD_ROWS,rollLoot,addItem,useItem,foodState,makeFoodMesh,foodTemplates,get foodModelReady(){return foodModelReady},get foodModelFailed(){return foodModelFailed},updateDrops,dropGroup,VM_SCALE,get audioCtx(){return AC},get handsReady(){return handsReady},get handsFailed(){return handsFailed},get handsPose(){return handsPose},handsActions:()=>Object.keys(handsActions),updateViewModel,attack:()=>attack()};
