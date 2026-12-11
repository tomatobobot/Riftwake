import * as THREE from 'three';
import {SWEEP_MOUNT, SWEEP_MUZZLE} from '../game/sweep-beam.js';
import {batch, box, lit, plate, stripe, tube} from './models.js';

const {clamp,smoothstep}=THREE.MathUtils;
const COOL=new THREE.Color('#7bd9ed'), HOT=new THREE.Color('#ffc489');
const CORE=new THREE.Color('#a1f5ff'), SEALED=new THREE.Color('#a74a32');
const DORMANT=new THREE.Color('#56291e'), CHARGED=new THREE.Color('#fff4ba');

function drum(top,bottom,height,segments,mat,y) {
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,height,segments),mat);
  mesh.position.y=y;
  return mesh;
}

function torus(radius,thickness,mat,y) {
  const mesh=new THREE.Mesh(new THREE.TorusGeometry(radius,thickness,8,36),mat);
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=y;
  return mesh;
}

function makeWake(dry) {
  const geometry=new THREE.PlaneGeometry(12.4,10);
  geometry.rotateX(-Math.PI/2);
  const shader=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{clock:{value:0},dry:{value:dry},tint:{value:dry?new THREE.Color('#cb794c'):new THREE.Color(.26,.49,.55)}},
    vertexShader:`varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 vUV;
      uniform float clock;
      uniform bool dry;
      uniform vec3 tint;
      void main(){
        float aft=1.-vUV.y;
        float crosswise=abs(vUV.x-.5)*2.;
        float wash=crosswise-(.46+aft*.26+.035*sin(aft*28.-clock*4.));
        float bank=exp(-wash*wash*(dry?28.:115.));
        float foam=.48+.52*sin(aft*72.-clock*6.+crosswise*7.);
        float turbulence=.58+.42*sin(crosswise*47.+aft*31.-clock*7.4);
        float edge=smoothstep(.08,.36,aft)*(1.-smoothstep(.64,.99,aft))*(1.-smoothstep(.83,1.,crosswise));
        float opacity=dry?.19+.19*foam*turbulence:.15+.47*foam*turbulence;
        gl_FragColor=vec4(tint,bank*edge*opacity);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geometry,shader);
  mesh.position.set(0,.032,1.1);
  return mesh;
}

const FINAL_OUTLINES={
  storm:[[0,-3.3],[1.13,-2.52],[1.94,-1.27],[2.14,.9],[1.72,2.56],[.64,2.95],
    [-.64,2.95],[-1.72,2.56],[-2.14,.9],[-1.94,-1.27],[-1.13,-2.52]],
  harbor:[[-1.12,-3.1],[1.12,-3.1],[1.92,-2.46],[2.14,-1.45],[2.17,1.91],[1.72,2.67],[.84,3.04],
    [-.84,3.04],[-1.72,2.67],[-2.17,1.91],[-2.14,-1.45],[-1.92,-2.46]],
  ice:[[0,-3.57],[.79,-2.95],[1.32,-1.99],[2.02,-.67],[2.06,1.03],[1.36,2.65],[.64,2.98],
    [-.64,2.98],[-1.36,2.65],[-2.06,1.03],[-2.02,-.67],[-1.32,-1.99],[-.79,-2.95]],
  mars:[[-.76,-3.25],[.76,-3.25],[1.75,-2.56],[1.62,-1.32],[2.24,-.54],[2.22,1.8],[1.44,2.82],
    [.6,3.11],[-.6,3.11],[-1.44,2.82],[-2.22,1.8],[-2.24,-.54],[-1.62,-1.32],[-1.75,-2.56]]
};

function makeHull({route,deck:steel,flank,armor,metal,accent:copper,dark}) {
  const hull=new THREE.Group();
  hull.add(plate(FINAL_OUTLINES[route],.65,.13,armor));
  const deck=plate([
    [0,-2.95],[1,-2.26],[1.55,-.85],[1.66,1.44],[.92,2.45],[-.92,2.45],[-1.66,1.44],[-1.55,-.85],[-1,-2.26]
  ],.25,.12,steel);
  deck.position.y=.63;
  hull.add(deck);
  for(const side of [-1,1]) {
    const pontoon=plate([
      [-1.03,-1.99],[.52,-2.2],[1.26,-1.24],[1.16,1.43],[.57,2.05],[-.98,1.49]
    ].map(([x,z])=>[x*side,z]),.6,.105,flank);
    pontoon.position.set(side*3.08,.07,.3);
    hull.add(pontoon,box(2.19,.38,.56,armor,side*2.37,.5,.52));
    for(const z of [-1.15,.25,1.62]) {
      hull.add(box(.32,.36,.94,metal,side*3.99,.66,z+.25));
      for(let i=0;i<3;i++) hull.add(box(.22,.025,.063,dark,side*3.99,.857,z+i*.18));
    }
    for(const z of [-2.04,-1.52,1.65,2.18]) {
      hull.add(box(.13,.056,.24,copper,side*1.17,.99,z));
    }
    const heatShield=plate([
      [.53,-2.35],[.88,-2.14],[1.33,-1.55],[1.43,-.88],[1.17,-.69],[.92,-1.38]
    ].map(([x,z])=>[x*side,z]),.17,.063,metal);
    heatShield.position.y=.95;
    hull.add(heatShield,box(.29,.14,.84,armor,side*1.26,.96,1.66));
    for(let i=0;i<5;i++) hull.add(box(.20,.037,.047,dark,side*1.26,1.042,1.37+i*.14));
    hull.add(stripe(side*.22,-2.72,side*1.36,-.36,.08,.99,metal));
    hull.add(stripe(side*2.5,1.8,side*3.71,1.45,.10,.82,copper));
    for(let i=0;i<5;i++) hull.add(box(.085,.065,.072,copper,side*3.65,.8,-1.52+i*.19));
  }
  hull.add(box(.82,.55,.68,armor,0,1.04,-2.15),box(.64,.085,.36,copper,0,1.354,-2.29));
  return batch(hull);
}

function makeGun(armor,hoodSteel,copper,dark) {
  const root=new THREE.Group(),turn=new THREE.Group(),slide=new THREE.Group();
  const lamp=lit('#7bd9ed'),base=new THREE.Group();
  base.add(drum(.73,.92,.36,10,armor,.75),torus(.66,.055,copper,.916));
  const hood=plate([[-.62,-.46],[.62,-.46],[.72,.34],[.48,.61],[-.48,.61],[-.72,.34]],.39,.09,hoodSteel);
  hood.position.y=.97;
  turn.add(hood,box(.67,.075,.28,armor,0,1.44,.1),box(.48,.042,.07,lamp,0,1.49,.08));
  for(const x of [-.27,.27]) {
    slide.add(tube(.115,.18,1.08,dark,x,1.12,.98),tube(.155,.155,.21,copper,x,1.12,1.46));
    slide.add(tube(.095,.095,.026,lamp,x,1.12,1.58));
  }
  batch(turn).add(batch(slide));
  root.add(batch(base),turn);
  root.userData={turn,slide,lamp};
  return root;
}

function makeReactor(steel,armor,metal,copper) {
  const root=new THREE.Group(),cage=new THREE.Group(),rotor=new THREE.Group();
  const glow=lit('#a1f5ff'),glass=lit('#367b9d');
  cage.add(drum(1.0,1.27,.37,14,armor,.94),torus(.87,.11,metal,1.12),torus(.7,.035,copper,1.16));
  rotor.add(drum(.48,.63,.36,16,glass,1.36),drum(.33,.45,.095,16,glow,1.576));
  for(let i=0;i<6;i++) {
    const angle=i*Math.PI/3;
    const fin=box(.27,.11,.58,copper,Math.sin(angle)*.63,1.34,Math.cos(angle)*.63);
    fin.rotation.y=angle;
    rotor.add(fin);
  }
  const doors=[-1,1].map(side=>{
    const door=new THREE.Group();
    const panel=plate([[0,-.82],[.69,-.65],[.94,-.26],[.94,.26],[.69,.65],[0,.82]].map(
      ([x,z])=>[x*side,z]),.24,.078,steel);
    panel.position.y=1.6;
    door.add(panel,box(.11,.035,.94,copper,side*.15,1.928),box(.29,.056,.61,armor,side*.54,1.928));
    root.add(batch(door));
    return door;
  });
  root.add(batch(cage),batch(rotor));
  root.userData={rotor,doors,glow};
  return root;
}

function makeSweepEmitter({armor,metal,accent,dark}) {
  const root=new THREE.Group(),turret=new THREE.Group();
  const lens=lit(DORMANT);
  root.add(drum(.43,.58,.26,12,armor,-.12));
  turret.add(box(.73,.37,.66,metal,0,.11,.03));
  turret.add(tube(.205,.25,.4,dark,0,.13,.32),tube(.236,.236,.13,accent,0,.13,SWEEP_MUZZLE-.085));
  turret.add(tube(.173,.17,.055,lens,0,.13,SWEEP_MUZZLE-.028),box(.29,.027,.11,lens,0,.314,.21));
  root.add(batch(turret));
  root.userData={turret,lens};
  return root;
}

export function createFinalBossVisual(appearance) {
  const root=new THREE.Group(),body=new THREE.Group(),wake=makeWake(appearance.route==='mars');
  const {armor,hood,metal,accent,dark,shutter}=appearance;
  const guns=[makeGun(armor,hood,accent,dark),makeGun(armor,hood,accent,dark)];
  const reactor=makeReactor(shutter,armor,metal,accent);
  const emitter=makeSweepEmitter(appearance);
  body.add(makeHull(appearance),...guns,reactor);
  root.add(wake,body,emitter);
  root.userData={body,wake,guns,reactor,emitter};
  return root;
}

export function poseFinalBoss(root,boss,reduced,aftermath) {
  const {body,wake,guns,reactor,emitter}=root.userData;
  const age=boss.age+aftermath;
  const core=boss.parts[2];
  root.position.set(boss.x,0,-boss.y);
  body.position.y=.27+(reduced?0:Math.sin(age*2.15)*.075)-aftermath*.31;
  body.rotation.set(reduced?-.19:-.21+Math.cos(age*1.55)*.061,0,reduced?0:-.07+Math.sin(age*1.81)*.113);
  wake.material.uniforms.clock.value=reduced?0:age;
  wake.visible=!boss.orbit && (!core.dead || aftermath<.65);
  emitter.visible=!core.dead;
  emitter.position.set(0,body.position.y+.87-Math.sin(body.rotation.x)*SWEEP_MOUNT,SWEEP_MOUNT);
  const sweep=boss.beam;
  const {turret,lens}=emitter.userData;
  turret.rotation.y=boss.sweepHeading ?? 0;
  const heat=sweep?clamp(sweep.age/sweep.warning,0,1)*
    (1-smoothstep(sweep.age-sweep.warning-sweep.active,0,sweep.release)):0;
  lens.color.copy(DORMANT).lerp(CHARGED,heat);

  guns.forEach((gun,index)=>{
    const part=boss.parts[index],side=index===0?-1:1;
    const fall=part.dead && part.destroyedAt!==undefined?age-part.destroyedAt:Infinity;
    gun.visible=!part.dead || (!reduced && fall<.62);
    if(!gun.visible) return;
    const travel=part.dead?smoothstep(fall,0,.62):0;
    const recoil=reduced?0:1-smoothstep(age-(part.firedAt ?? -Infinity),0,.18);
    gun.position.set(part.offset+side*travel*.87,travel*(.56-travel*1.4),.47+travel*.83);
    gun.rotation.set(travel*.88,side*travel*1.8,side*travel*1.24);
    const {turn,slide,lamp}=gun.userData;
    turn.rotation.y=part.aim?Math.atan2(part.aim.x-part.x,Math.max(1,part.y-part.aim.y)):0;
    slide.position.z=-.36*recoil;
    const charging=boss.volley?.part===part;
    lamp.color.copy(COOL).lerp(HOT,charging?1:recoil);
  });

  const {doors,rotor,glow}=reactor.userData;
  const open=core.dead?1:reduced?Number(!core.locked):smoothstep(boss.shutterOpen,0,1);
  reactor.position.z=-.32;
  doors.forEach((door,index)=>{
    const side=index===0?-1:1;
    door.position.set(side*1.05*open,0,0);
    door.rotation.z=side*open*.11;
  });
  rotor.visible=!core.dead || aftermath<.22;
  rotor.rotation.y=reduced?0:age*(boss.phase===3?2.4:1.05);
  const damage=clamp(1-(age-(core.hitAt ?? -Infinity))/.12,0,1);
  glow.color.copy(SEALED).lerp(CORE,open).lerp(HOT,damage*.6);
}
