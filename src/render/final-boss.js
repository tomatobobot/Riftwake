import * as THREE from 'three';
import {batch, box, lit, material, plate, stripe, tube} from './models.js';

const {clamp,smoothstep}=THREE.MathUtils;
const COOL=new THREE.Color('#7bd9ed'), HOT=new THREE.Color('#ffc489');
const CORE=new THREE.Color('#a1f5ff'), SEALED=new THREE.Color('#a74a32');

function deckSteel(color,metalness,roughness) {
  const steel=material(color,metalness,roughness);
  steel.onBeforeCompile=shader=>{
    const coordinates='varying vec3 deckPoint; varying vec3 deckNormal;\n';
    shader.vertexShader=coordinates+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      deckPoint=position;
      deckNormal=normal;
    `);
    shader.fragmentShader=`
      ${coordinates}
      float deckHash(vec2 point) {
        vec3 p=fract(vec3(point.xyx)*.11369);
        p+=dot(p,p.yzx+19.17);
        return fract((p.x+p.y)*p.z);
      }
      float deckNoise(vec2 p){
        vec2 cell=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(deckHash(cell),deckHash(cell+vec2(1.,0.)),f.x),
          mix(deckHash(cell+vec2(0.,1.)),deckHash(cell+vec2(1.)),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 raw=deckPoint.xz;
      vec2 sheet=raw*vec2(1.42,.82);
      sheet.y+=.5*mod(floor(sheet.x),2.);
      vec2 cell=fract(sheet);
      float rim=min(min(cell.x,1.-cell.x),min(cell.y,1.-cell.y));
      float seam=1.-smoothstep(.009,.028,rim);
      float lip=smoothstep(.023,.036,rim)*(1.-smoothstep(.04,.077,rim));
      float grime=deckNoise(raw*vec2(6.,2.65));
      float grain=deckNoise(raw*vec2(17.,8.));
      float top=smoothstep(.34,.9,deckNormal.y);
      float coat=.81+.27*grime+.10*grain;
      coat+=top*(.11*deckHash(floor(sheet))-.45*seam+.22*lip);
      diffuseColor.rgb*=coat;
      diffuseColor.rgb+=vec3(.046,.022,.009)*top*smoothstep(.57,.95,grime)*seam;
    `);
  };
  return steel;
}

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

function makeWake() {
  const geometry=new THREE.PlaneGeometry(12.4,10);
  geometry.rotateX(-Math.PI/2);
  const shader=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,uniforms:{clock:{value:0}},
    vertexShader:`varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 vUV;
      uniform float clock;
      void main(){
        float aft=1.-vUV.y;
        float crosswise=abs(vUV.x-.5)*2.;
        float wash=crosswise-(.46+aft*.26+.035*sin(aft*28.-clock*4.));
        float bank=exp(-wash*wash*115.);
        float foam=.48+.52*sin(aft*72.-clock*6.+crosswise*7.);
        float turbulence=.58+.42*sin(crosswise*47.+aft*31.-clock*7.4);
        float edge=smoothstep(.08,.36,aft)*(1.-smoothstep(.64,.99,aft))*(1.-smoothstep(.83,1.,crosswise));
        gl_FragColor=vec4(.26,.49,.55,bank*edge*(.15+.47*foam*turbulence));
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geometry,shader);
  mesh.position.set(0,.032,1.1);
  return mesh;
}

function makeHull(steel,armor,metal,copper,dark) {
  const hull=new THREE.Group();
  hull.add(plate([
    [0,-3.3],[1.13,-2.52],[1.94,-1.27],[2.14,.9],[1.72,2.56],[.64,2.95],
    [-.64,2.95],[-1.72,2.56],[-2.14,.9],[-1.94,-1.27],[-1.13,-2.52]
  ],.65,.13,armor));
  const deck=plate([
    [0,-2.95],[1,-2.26],[1.55,-.85],[1.66,1.44],[.92,2.45],[-.92,2.45],[-1.66,1.44],[-1.55,-.85],[-1,-2.26]
  ],.25,.12,steel);
  deck.position.y=.63;
  hull.add(deck);
  for(const side of [-1,1]) {
    const pontoon=plate([
      [-1.03,-1.99],[.52,-2.2],[1.26,-1.24],[1.16,1.43],[.57,2.05],[-.98,1.49]
    ].map(([x,z])=>[x*side,z]),.6,.105,steel);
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

function makeGun(armor,metal,copper,dark) {
  const root=new THREE.Group(),turn=new THREE.Group(),slide=new THREE.Group();
  const lamp=lit('#7bd9ed'),base=new THREE.Group();
  base.add(drum(.73,.92,.36,10,armor,.75),torus(.66,.055,copper,.916));
  const hood=plate([[-.62,-.46],[.62,-.46],[.72,.34],[.48,.61],[-.48,.61],[-.72,.34]],.39,.09,metal);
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

export function createFinalBossVisual() {
  const root=new THREE.Group(),body=new THREE.Group(),wake=makeWake();
  const steel=deckSteel('#687986',.51,.39),armor=deckSteel('#283c49',.34,.53);
  const metal=deckSteel('#a2b3bd',.59,.36),copper=material('#c48049',.42,.44),dark=material('#172630',.18,.54);
  const guns=[makeGun(armor,metal,copper,dark),makeGun(armor,metal,copper,dark)];
  const reactor=makeReactor(steel,armor,metal,copper);
  body.add(makeHull(steel,armor,metal,copper,dark),...guns,reactor);
  root.add(wake,body);
  root.userData={body,wake,guns,reactor};
  return root;
}

export function poseFinalBoss(root,boss,reduced,aftermath) {
  const {body,wake,guns,reactor}=root.userData;
  const age=boss.age+aftermath;
  const core=boss.parts[2];
  root.position.set(boss.x,0,-boss.y);
  body.position.y=.27+(reduced?0:Math.sin(age*2.15)*.075)-aftermath*.31;
  body.rotation.set(reduced?-.19:-.21+Math.cos(age*1.55)*.061,0,reduced?0:-.07+Math.sin(age*1.81)*.113);
  wake.material.uniforms.clock.value=reduced?0:age;
  wake.visible=!core.dead || aftermath<.65;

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
