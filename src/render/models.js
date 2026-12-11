import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const material=(color,metalness=.37,roughness=.5)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
const lit=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
const palettes={
  player:['#b1bdc1','#70878a','#23353d','#e6c382'],
  skimmer:['#a45549','#5b383d','#321e22','#ffb081'],
  interceptor:['#b68b69','#715247','#352e30','#f1b27d'],
  gunship:['#a16659','#534348','#2b252b','#ee9278'],
  thief:['#5c6a70','#353e48','#222933','#ef9369'],
  drone:['#c7af6e','#658785','#273f46','#adf1d6']
};

function plate(points,depth,bevel,mat) {
  const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
  const geometry=new THREE.ExtrudeGeometry(shape,{
    depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2
  });
  geometry.rotateX(-Math.PI/2);
  return new THREE.Mesh(geometry,mat);
}

function box(w,h,d,mat,x=0,y=0,z=0) {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  mesh.position.set(x,y,z);
  return mesh;
}

function oval(mat,x,y,z,w,h,d) {
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),mat);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  return mesh;
}

function tube(a,b,length,mat,x,y,z) {
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(a,b,length,18),mat);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(x,y,z);
  return mesh;
}

function fuselage(stations,mat) {
  const segments=24,positions=[],indices=[];
  for(const [z,width,height,center] of stations) {
    for(let i=0;i<segments;i++) {
      const a=i/segments*Math.PI*2;
      positions.push(Math.cos(a)*width,center+Math.sin(a)*height,z);
    }
  }
  for(let row=0;row<stations.length-1;row++) {
    for(let i=0;i<segments;i++) {
      const a=row*segments+i,b=row*segments+(i+1)%segments;
      indices.push(a,b,a+segments,b,b+segments,a+segments);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry,mat);
}

function stripe(ax,az,bx,bz,width,y,mat) {
  const mesh=box(width,.013,Math.hypot(bx-ax,bz-az),mat,(ax+bx)/2,y,(az+bz)/2);
  mesh.rotation.y=Math.atan2(bx-ax,bz-az);
  return mesh;
}

// Bake each static assembly into one mesh per material for formations on mobile GPUs.
function batch(root) {
  root.updateMatrixWorld(true);
  const groups=new Map();
  for(const mesh of root.children) {
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geometry.deleteAttribute('uv');
    geometry.applyMatrix4(mesh.matrixWorld);
    if(!groups.has(mesh.material)) groups.set(mesh.material,[]);
    groups.get(mesh.material).push(geometry);
    mesh.geometry.dispose();
  }
  root.clear();
  for(const [mat,geometries] of groups) {
    root.add(new THREE.Mesh(mergeGeometries(geometries),mat));
    for(const geometry of geometries) geometry.dispose();
  }
  return root;
}

function aircraft(kind) {
  const [base,trim,dark,accent]=palettes[kind];
  const skin=material(base),panel=material(trim),frame=material(dark,.43,.41),mark=material(accent,.31,.44);
  const glass=new THREE.MeshPhysicalMaterial({color:kind==='player'?'#213b4a':dark,metalness:.38,roughness:.16,clearcoat:.75});
  const exhaust=lit(kind==='player' || kind==='drone'?'#a7dbe2':'#e9a568');
  const plane=new THREE.Group();
  const heavy=kind==='gunship',light=kind==='interceptor',drone=kind==='drone';
  const span=heavy?1.38:light?.82:drone?1.12:1.06;
  const nose=heavy?-1.3:light?-1.48:drone?-1.03:-1.4;
  const waist=heavy?.35:light?.22:.27;
  const engine=heavy?.43:light?.29:.33;
  const tip=light?.42:.16;

  plane.add(fuselage([
    [nose,.013,.012,.19],[nose*.86,.073,.054,.2],[-.75,waist*.53,.128,.22],
    [-.49,waist*.83,.18,.225],[-.12,waist,.19,.22],[.36,waist*1.08,.155,.204],
    [.72,waist*.9,.119,.186],[1.02,waist*.61,.061,.17],[1.1,.018,.021,.15]
  ],skin));
  plane.add(oval(frame,0,.331,-.44,waist*.67,.128,.4));
  plane.add(oval(glass,0,.371,-.48,waist*.57,.121,.345));
  plane.add(stripe(-waist*.53,-.35,waist*.53,-.35,.024,.475,panel));

  for(const side of [-1,1]) {
    const mirrored=points=>points.map(([x,z])=>[x*side,z]);
    const wing=plate(mirrored([
      [.16,-.66],[.37,-.36],[span,tip],[span*.94,tip+.22],[.48,.59],[.22,.54]
    ]),.053,.021,skin);
    wing.position.y=.13;
    const flap=plate(mirrored([[span*.9,tip+.206],[span*.88,tip+.253],[.49,.598],[.51,.534]]),.013,.008,panel);
    flap.position.y=.197;
    const stabilizer=plate(mirrored([[.13,.57],[.41,.59],[span*.62,.88],[span*.57,1.07],[.24,.99]]),.048,.017,panel);
    stabilizer.position.y=.17;
    const nacelle=fuselage([[-.53,.01,.02,.16],[-.34,.097,.093,.184],[.06,.132,.133,.19],
      [.53,.133,.124,.188],[.83,.112,.106,.183],[.98,.09,.092,.18]],skin);
    nacelle.position.x=side*engine;
    plane.add(wing,flap,stabilizer,nacelle);
    plane.add(oval(frame,side*engine,.23,-.299,.089,.06,.115));
    plane.add(tube(.108,.115,.108,frame,side*engine,.182,.962));
    plane.add(tube(.076,.083,.018,exhaust,side*engine,.182,1.022));
    plane.add(tube(.047,.047,.02,frame,side*engine,.182,1.035));

    const tail=plate(mirrored([[.32,.38],[.36,.4],[.43,.96],[.366,.91]]),.21,.021,panel);
    tail.position.y=.21;
    tail.rotation.z=-side*.25;
    plane.add(tail);
    plane.add(stripe(side*span*.81,tip-.034,side*span*.92,tip+.166,.05,.214,mark));
    plane.add(stripe(side*span*.59,tip-.22,side*span*.66,tip+.125,.014,.211,panel));
    plane.add(stripe(side*span*.66,tip+.125,side*.515,.431,.014,.211,panel));
    plane.add(stripe(side*.16,-.22,side*.27,.45,.014,.401,panel));
    plane.add(oval(mark,side*span*.96,.2,tip+.095,.029,.018,.046));
  }
  if(drone) plane.scale.setScalar(.6);
  // Batch in local coordinates so the drone's scale remains on the root.
  const scale=plane.scale.x;
  plane.scale.setScalar(1);
  batch(plane);
  plane.scale.setScalar(scale);
  return plane;
}

function turret() {
  const base=new THREE.Group(),hull=material('#88918a'),steel=material('#404f52'),trim=material('#c89465'),rubber=material('#253339',.1);
  base.add(plate([[-.75,-.47],[-.48,-.75],[.48,-.75],[.75,-.47],[.75,.47],[.48,.75],[-.48,.75],[-.75,.47]],.18,.054,steel));
  for(const x of [-.52,.52]) {
    base.add(box(.2,.23,1.16,rubber,x,.16));
    for(const z of [-.39,-.19,.01,.21,.41]) base.add(box(.23,.035,.034,hull,x,.291,z));
  }
  const cupola=new THREE.Mesh(new THREE.CylinderGeometry(.4,.52,.28,12),hull);
  cupola.position.y=.34;
  base.add(cupola,box(.32,.075,.37,steel,0,.51,-.05));
  for(const x of [-.135,.135]) {
    base.add(tube(.074,.1,.69,steel,x,.45,.51),tube(.088,.088,.15,trim,x,.45,.895),tube(.055,.055,.018,rubber,x,.45,.978));
  }
  return batch(base);
}

const BOSS_OUTLINES={
  storm:[[0,-1.55],[1.28,-.91],[3.41,-.81],[3.65,-.12],[3.17,.81],[1.16,1.2],[.59,1.49],
    [-.59,1.49],[-1.16,1.2],[-3.17,.81],[-3.65,-.12],[-3.41,-.81],[-1.28,-.91]],
  harbor:[[-1.25,-1.55],[1.25,-1.55],[1.48,-1.05],[3.58,-1.05],[3.77,-.79],[3.77,.66],
    [3.4,1.12],[1.44,1.12],[1.15,1.44],[-1.15,1.44],[-1.44,1.12],[-3.4,1.12],[-3.77,.66],
    [-3.77,-.79],[-3.58,-1.05],[-1.48,-1.05]],
  ice:[[0,-1.89],[1.11,-1.04],[2.75,-1.1],[3.56,-.61],[3.5,.39],[2.88,1.15],[1.12,1.22],
    [.6,1.52],[-.6,1.52],[-1.12,1.22],[-2.88,1.15],[-3.5,.39],[-3.56,-.61],[-2.75,-1.1],[-1.11,-1.04]],
  mars:[[-.66,-1.97],[.66,-1.97],[1.61,-.98],[3.43,-1.29],[3.92,-.46],[3.72,.86],
    [2.28,1.46],[.91,1.12],[0,1.64],[-.91,1.12],[-2.28,1.46],[-3.72,.86],[-3.92,-.46],[-3.43,-1.29],[-1.61,-.98]]
};

function bossPlatform({route,deck:hull,flank,hood,shutter,armor,dark:deck,accent}) {
  const root=new THREE.Group(),structure=new THREE.Group();
  structure.add(
    plate(BOSS_OUTLINES[route],.25,.087,hull),
    plate([[0,-1.22],[.92,-.58],[1.42,.37],[.73,1.02],[-.73,1.02],[-1.42,.37],[-.92,-.58]],.36,.06,armor)
  );
  for(const side of [-1,1]) {
    const sideDeck=plate([[1.53,-.64],[3.23,-.78],[3.46,-.37],[3.13,.56],[1.43,.78]]
      .map(([x,z])=>[side*x,z]),.13,.04,flank);
    sideDeck.position.y=.25;
    structure.add(sideDeck);
    structure.add(box(2.04,.057,.2,deck,side*2.08,.32,-.63),box(.27,.08,1,deck,side*3.13,.31,-.05));
    for(let i=0;i<6;i++) structure.add(box(.068,.028,.12,accent,side*(1.35+i*.29),.364,-.64));
    if(route==='mars') {
      structure.add(box(.33,.32,1.63,armor,side*3.48,.28,-.01));
      for(const z of [-.53,0,.53]) structure.add(box(.31,.051,.15,accent,side*3.48,.46,z));
    }
  }
  root.add(batch(structure));
  const parts=[];
  for(const side of [-1,1]) {
    const pod=new THREE.Group();
    pod.add(plate([[-.83,-.57],[.59,-.57],[.8,-.28],[.73,.65],[-.73,.7],[-.85,.4]],.41,.07,hood));
    for(const x of [-.31,.31]) {
      pod.add(tube(.13,.16,.73,deck,x,.43,.64),tube(.14,.14,.17,hull,x,.43,1.04),tube(.092,.092,.025,deck,x,.43,1.135));
      for(const z of [-.27,-.12,.03,.18]) pod.add(box(.42,.045,.041,hull,x,.48,z));
    }
    pod.add(box(.92,.035,.07,accent,0,.482,-.4));
    batch(pod);
    pod.position.x=side*2.1;
    root.add(pod);
    parts.push(pod);
  }
  const core=new THREE.Group();
  const ring=new THREE.Mesh(new THREE.CylinderGeometry(.66,.78,.34,24),shutter);
  ring.position.y=.52;
  const cell=new THREE.Mesh(new THREE.CylinderGeometry(.43,.5,.15,24),lit(route==='mars'?'#95f5ee':'#f5bc70'));
  cell.position.y=.725;
  const guard=new THREE.Mesh(new THREE.TorusGeometry(.51,.07,8,28),deck);
  guard.rotation.x=-Math.PI/2;
  guard.position.y=.805;
  core.add(ring,cell,guard);
  for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4;
    core.add(box(.105,.13,.105,accent,Math.cos(angle)*.61,.675,Math.sin(angle)*.61));
  }
  root.add(batch(core));
  parts.push(core);
  root.userData.parts=parts;
  return root;
}

function container(armored=false) {
  const crate=new THREE.Group(),paint=material(armored?'#4c606c':'#bd975f'),brace=material('#455552');
  const lid=material(armored?'#b6c6c5':'#dfbd80');
  crate.add(plate([[-.48,-.35],[-.44,-.39],[.44,-.39],[.48,-.35],[.48,.35],[.44,.39],[-.44,.39],[-.48,.35]],.49,.029,paint));
  crate.add(box(.93,.045,.76,lid,0,.531));
  for(const x of [-.3,.3]) {
    crate.add(box(.07,.046,.82,brace,x,.566));
    for(const z of [-.39,.39]) crate.add(box(.07,.5,.035,brace,x,.269,z));
  }
  for(const z of [-.21,0,.21]) crate.add(box(.41,.021,.043,brace,0,.567,z));
  if(armored) {
    const lamp=lit('#75e7ff'),latch=material('#b8813f');
    for(const x of [-.38,.38]) crate.add(box(.064,.038,.53,lamp,x,.57));
    for(const z of [-.28,.28]) crate.add(box(.25,.044,.105,latch,0,.57,z));
  }
  return batch(crate);
}

function raft() {
  const group=new THREE.Group(),rubber=material('#ce8251',0,.7),floor=material('#3f4d4b',0,.7),seat=material('#e5ab71',0,.65);
  const hull=new THREE.Mesh(new THREE.TorusGeometry(.4,.119,12,28),rubber);
  hull.rotation.x=-Math.PI/2;
  hull.position.y=.155;
  hull.scale.y=1.17;
  group.add(hull,oval(floor,0,.13,0,.36,.067,.42));
  for(const z of [-.19,.19]) group.add(box(.58,.087,.083,seat,0,.211,z));
  return batch(group);
}

function rescueCapsule() {
  const capsule=new THREE.Group(),ceramic=material('#d2ae85'),brace=material('#3e4146'),lamp=lit('#a9e9e3');
  capsule.add(plate([[0,-.72],[.38,-.44],[.48,.29],[.25,.61],[-.25,.61],[-.48,.29],[-.38,-.44]],.32,.07,ceramic));
  capsule.add(oval(brace,0,.37,-.12,.28,.11,.35),box(.28,.075,.36,lamp,0,.467,-.14));
  for(const side of [-1,1]) {
    capsule.add(box(.15,.17,.66,brace,side*.53,.14,.11),box(.21,.12,.21,ceramic,side*.55,.14,.49));
  }
  return batch(capsule);
}

function jammerTower() {
  const root=new THREE.Group(),base=new THREE.Group(),head=new THREE.Group();
  const steel=material('#4d5b60'),brass=material('#b48a66'),lamp=lit('#88c8db');
  base.add(plate([[-1,-.52],[-.55,-.96],[.55,-.96],[1,-.52],[1,.52],[.55,.96],[-.55,.96],[-1,.52]],.21,.05,steel));
  base.add(box(1.27,.16,1.25,brass,0,.29),box(.3,.65,.3,steel,0,.68));
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.43,.057,8,22),brass);
  rim.rotation.x=-Math.PI/2;
  rim.position.y=.99;
  head.add(rim,box(1.38,.28,.25,steel,0,1.13),box(1.19,.036,.26,lamp,0,1.287));
  root.add(batch(base),batch(head));
  root.userData={head,lamp};
  return root;
}

export function createModels() {
  return {aircraft,turret,bossPlatform,container,raft,rescueCapsule,jammerTower};
}

export {batch,box,lit,material,plate,stripe,tube};
