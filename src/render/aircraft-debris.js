import * as THREE from 'three';
import {aircraftImageId, ATLAS_SIZE} from '../assets.js';
import {enemyFlightScale, PLAYER_FLIGHT_SCALE} from './aircraft-art.js';
import {random} from './particle-motion.js';
import {landingTime, MAX_FLOAT_AGE, MAX_FLOATING_PANELS, poseFloatingPanel, WATER_ENTRY,
  WreckRipples, wreckPosition, wreckRotation} from './floating-wreckage.js';
import {uploadInstances} from './instance-upload.js';
import {waterMaskSampling} from './water-mask.js';

export const MAX_WRECKS=8;
const JET={root:.39,nose:.45,tail:.69,wingX:.26,wingY:.68};
const BROAD={root:.33,nose:.42,tail:.64,wingX:.24,wingY:.52};
const FLYING_WING={root:.39,nose:.45,tail:.61,wingX:.25,wingY:.60};
const SLENDER={root:.445,nose:.47,tail:.70,wingX:.378,wingY:.73};
const BREAKUPS={
  gunship:BROAD,heavy:BROAD,tender:BROAD,carrier:BROAD,warden:BROAD,siege:BROAD,
  wing:FLYING_WING,flanker:FLYING_WING,diver:SLENDER,lark:SLENDER,
  coastalScout:SLENDER,frostManta:BROAD,jungleFlanker:FLYING_WING,harborSiege:BROAD,
  kite:SLENDER,shade:FLYING_WING,bulwark:BROAD,needle:SLENDER,mirror:BROAD,bastion:FLYING_WING,
  corona:BROAD,prism:SLENDER,crescent:FLYING_WING,monolith:BROAD,
  trident:SLENDER,fracture:FLYING_WING,gate:BROAD,relay:SLENDER
};

function splitSkin(kind) {
  const {root,nose,tail,wingX,wingY}=BREAKUPS[kind] ?? JET;
  const left=[
    [root-.019,0],[root+.017,nose*.59],[root-.018,nose],[root+.027,(nose+tail)*.5],
    [root+.006,tail],[root-.03,(tail+1)*.5],[root,1]
  ];
  const right=left.map(([x,y])=>[1-x,y]);
  const frontEdge=[[.452,nose+.029],[.509,nose-.017],[.558,nose+.02]];
  const rearEdge=[[.456,tail-.023],[.519,tail+.027],[.561,tail-.014]];
  const tailCenter=kind==='wing'?.667:(1+tail)*.5;

  return [
    {name:'port-wing',pivot:[wingX,wingY],polygon:[[0,0],...left,[0,1]],throwX:-4.9,throwZ:.68,lift:1.55,floats:true},
    {name:'starboard-wing',pivot:[1-wingX,wingY],polygon:[[1,0],...right,[1,1]],throwX:5.3,throwZ:.29,lift:1.84,floats:true},
    {name:'nose',pivot:[.5,nose*.69],polygon:[...left.slice(0,3),...frontEdge,...right.slice(0,3).reverse()],
      throwX:.75,throwZ:-3.45,lift:1.34},
    {name:'fuselage',pivot:[.5,(nose+tail)*.5],polygon:[...left.slice(2,5),...rearEdge,...right.slice(2,5).reverse(),...frontEdge.slice().reverse()],
      throwX:.46,throwZ:-.61,lift:.64},
    {name:'tail',pivot:[.5,tailCenter],polygon:[...left.slice(4),...right.slice(4).reverse(),...rearEdge.slice().reverse()],
      throwX:-.8,throwZ:2.82,lift:1.09}
  ];
}

function panelGeometry(frame,part) {
  const {polygon,pivot}=part;
  const vertices=[],uvs=[],colors=[];
  const thickness=.026;
  const top=[1,1,1],bottom=[.47,.41,.36],edge=[.37,.24,.18];
  function vertex(index,height,color) {
    const [u,v]=polygon[index];
    vertices.push((u-pivot[0])*frame.span,height,(v-pivot[1])*frame.span);
    uvs.push((frame.left+u*frame.size)/ATLAS_SIZE,1-(frame.top+v*frame.size)/ATLAS_SIZE);
    colors.push(...color);
  }
  const points=polygon.map(([x,y])=>new THREE.Vector2(x,y));
  for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(points,[])) {
    for(const index of [a,c,b]) vertex(index,thickness,top);
    for(const index of [a,b,c]) vertex(index,-thickness,bottom);
  }
  for(let a=0;a<polygon.length;a++) {
    const b=(a+1)%polygon.length;
    vertex(a,thickness,edge);vertex(a,-thickness,edge);vertex(b,-thickness,edge);
    vertex(a,thickness,edge);vertex(b,-thickness,edge);vertex(b,thickness,edge);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return geometry;
}

function trajectory(event,panel,index,span) {
  const {airframe:frame}=event;
  const scale=frame.player?PLAYER_FLIGHT_SCALE:enemyFlightScale(frame.kind);
  const yaw=-frame.heading,bank=frame.bank*(frame.player?1:.67);
  const seed=event.x*6.91+event.y*8.41+event.startedAt*7.31+index*27.9;
  const start=new THREE.Vector3((panel.pivot[0]-.5)*span*scale,0,(panel.pivot[1]-.5)*span*scale)
    .applyEuler(new THREE.Euler(0,yaw,bank,'YXZ'));
  start.x+=event.x;
  start.y+=frame.player?1.23:1.14;
  start.z-=event.y;
  const thrust=(.83+random(seed)*.27)*(frame.player?1.16:1);
  const shiftX=panel.throwX*thrust,shiftZ=panel.throwZ*thrust;
  const spin=(index%2===0?-1:1)*(2.2+random(seed+2)*1.5);
  return {
    panel,start,scale,yaw,bank,seed,
    vx:Math.cos(yaw)*shiftX+Math.sin(yaw)*shiftZ+THREE.MathUtils.clamp(frame.vx*.44,-3.8,3.8),
    vz:Math.cos(yaw)*shiftZ-Math.sin(yaw)*shiftX-THREE.MathUtils.clamp(frame.vy*.44,-5,5),
    lift:panel.lift+random(seed+4)*.55,spin
  };
}

function maskSurfacePanels(shader,surface) {
  Object.assign(shader.uniforms,surface);
  const location='varying vec3 wreckLocation;';
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>',`#include <common>
      ${location}`)
    .replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 fragmentPosition=modelMatrix*instanceMatrix*vec4(transformed,1.);
      float panelHeight=(modelMatrix*instanceMatrix[3]).y;
      wreckLocation=vec3(fragmentPosition.x,panelHeight,fragmentPosition.z);
    `);
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <common>',`#include <common>
      ${location}
      ${waterMaskSampling}`)
    .replace('#include <alphatest_fragment>',`
      #include <alphatest_fragment>
      if(wreckLocation.y<.11 && waterAtWorld(wreckLocation.xz)<.47) discard;
    `);
}

export class AircraftDebris {
  constructor(scene,aircraft,surface,lowPower) {
    this.scene=scene;
    this.aircraft=aircraft;
    this.surface=surface;
    this.floatLimit=lowPower?8:MAX_FLOATING_PANELS;
    this.ripples=new WreckRipples(scene,surface);
    this.templates=new Map();
    this.paths=new WeakMap();
    this.active=new Set();
    this.pose=new THREE.Object3D();
    this.patina=new THREE.Color();
    this.hot=new THREE.Color('#fff2df');
    this.cold=new THREE.Color('#bcb4a8');
    this.wet=new THREE.Color('#82969b');
    this.submerged=new THREE.Color('#344e53');
  }

  template(kind) {
    const cached=this.templates.get(kind);
    if(cached) return cached;
    const source=this.aircraft.wreckSource(kind);
    if(!source) return null;
    const {frame,texture}=source;
    const material=new THREE.MeshBasicMaterial({
      map:texture,vertexColors:true,color:new THREE.Color(frame.tint ?? '#fff').multiplyScalar(frame.light),
      alphaTest:.065,side:THREE.DoubleSide,toneMapped:false
    });
    material.onBeforeCompile=shader=>maskSurfacePanels(shader,this.surface);
    const panels=splitSkin(kind).map(part=>{
      const capacity=MAX_WRECKS+(part.floats?this.floatLimit:0);
      const mesh=new THREE.InstancedMesh(panelGeometry(frame,part),material,capacity);
      mesh.name=part.name;
      mesh.frustumCulled=false;
      mesh.count=0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(mesh);
      return {...part,mesh};
    });
    const template={span:frame.span,panels};
    this.templates.set(kind,template);
    return template;
  }

  begin() {
    for(const mesh of this.active) mesh.count=0;
    this.active.clear();
    this.ripples.mesh.count=0;
  }

  pathsFor(event,route) {
    let paths=this.paths.get(event);
    if(!paths) {
      const template=this.template(aircraftImageId(event.airframe.kind,route));
      if(!template) return null;
      paths=template.panels.map((panel,index)=>trajectory(event,panel,index,template.span));
      this.paths.set(event,paths);
    }
    return paths;
  }

  place(path,color) {
    const {pose}=this,{mesh}=path.panel;
    pose.scale.setScalar(path.scale);
    pose.updateMatrix();
    const index=mesh.count++;
    mesh.setMatrixAt(index,pose.matrix);
    mesh.setColorAt(index,color);
    this.active.add(mesh);
  }

  draw(event,time,reduced,route) {
    const paths=this.pathsFor(event,route);
    if(!paths) return null;
    const {pose,patina}=this;
    patina.copy(this.cold).lerp(this.hot,Math.max(0,1-time/.44));
    for(const path of paths) {
      wreckPosition(path,time,reduced,pose.position);
      if(pose.position.y<=WATER_ENTRY) continue;
      wreckRotation(path,time,reduced,pose.rotation);
      this.place(path,patina);
    }
    return paths.at(-1);
  }

  drawFloating(mission,time,reduced) {
    const {surface,pose,patina}=this;
    if(!mission || mission.route.surface==='mars' || !surface.maskReady.value) return;
    const {aircraftWrecks,routeId}=mission;
    const current=surface.surfaceSize.value.y*(reduced?.013:.039);
    for(let i=aircraftWrecks.length-1;i>=0 && this.ripples.mesh.count<this.floatLimit;i--) {
      const event=aircraftWrecks[i],fall=time-event.startedAt;
      if(fall>MAX_FLOAT_AGE) break;
      if(fall<.48) continue;
      const paths=this.pathsFor(event,routeId);
      if(!paths) continue;
      for(const path of paths) {
        if(!path.panel.floats || this.ripples.mesh.count>=this.floatLimit) continue;
        const impact=landingTime(path,reduced),age=fall-impact;
        const life=3.65+random(path.seed+7)*1.68;
        if(age<0 || age>=life) continue;
        const sink=poseFloatingPanel(pose,path,impact,age,life,current,reduced);
        patina.copy(this.cold).lerp(this.wet,Math.min(1,age*4)).lerp(this.submerged,sink);
        this.place(path,patina);
        this.ripples.draw(pose.position.x,pose.position.z,age,path.scale*1.6,path.seed,sink,reduced);
      }
    }
  }

  finish() {
    for(const mesh of this.active) {
      uploadInstances(mesh.instanceMatrix,mesh.count);
      uploadInstances(mesh.instanceColor,mesh.count);
    }
    this.ripples.finish();
  }
}
