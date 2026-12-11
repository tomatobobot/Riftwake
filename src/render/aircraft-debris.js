import * as THREE from 'three';
import {aircraftImageId, ATLAS_SIZE} from '../assets.js';
import {enemyFlightScale, PLAYER_FLIGHT_SCALE} from './aircraft-art.js';
import {splitAirframe} from './airframe-breakup.js';
import {random} from './particle-motion.js';
import {MAX_FLOAT_AGE, MAX_FLOATING_PANELS, panelContact, poseFloatingPanel, WATER_ENTRY,
  wreckPosition, wreckRotation} from './floating-wreckage.js';
import {MAX_SPLASH_AGE, WreckRipples} from './wreck-water.js';
import {uploadInstances} from './instance-upload.js';
import {waterMaskSampling} from './water-mask.js';

export const MAX_WRECKS=8;
const MAX_CONTACT_AGE=2.6;

function panelGeometry(frame,part) {
  const {polygon,pivot}=part;
  const vertices=[],uvs=[],colors=[];
  const thickness=part.physics.thickness;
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

function panelWidth(polygon,span) {
  let area=0;
  for(let i=0;i<polygon.length;i++) {
    const [ax,ay]=polygon[i],[bx,by]=polygon[(i+1)%polygon.length];
    area+=ax*by-ay*bx;
  }
  return Math.sqrt(Math.abs(area)*.5)*span;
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
  const [throwX,throwZ,lift]=panel.impulse;
  const shiftX=throwX*thrust,shiftZ=throwZ*thrust;
  const spin=(index%2===0?-1:1)*panel.physics.spin*(.82+random(seed+2)*.43);
  return {
    panel,start,scale,yaw,bank,seed,width:panel.width*scale,
    vx:Math.cos(yaw)*shiftX+Math.sin(yaw)*shiftZ+THREE.MathUtils.clamp(frame.vx*.44,-3.8,3.8),
    vz:Math.cos(yaw)*shiftZ-Math.sin(yaw)*shiftX-THREE.MathUtils.clamp(frame.vy*.44,-5,5),
    lift:lift+random(seed+4)*.42,spin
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
    this.ripples=new WreckRipples(scene,surface,lowPower);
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
    const panels=splitAirframe(kind).map(part=>{
      const capacity=MAX_WRECKS+(part.floats?this.floatLimit:0);
      const mesh=new THREE.InstancedMesh(panelGeometry(frame,part),material,capacity);
      mesh.name=part.name;
      mesh.frustumCulled=false;
      mesh.count=0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(mesh);
      return {...part,mesh,width:panelWidth(part.polygon,frame.span)};
    });
    const template={span:frame.span,panels};
    this.templates.set(kind,template);
    return template;
  }

  begin() {
    for(const mesh of this.active) mesh.count=0;
    this.active.clear();
    this.ripples.begin();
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
    return paths.find(path=>path.panel.burns);
  }

  hasWater(mission) {
    return mission && mission.route.surface!=='mars' && mission.route.surface!=='orbit' && this.surface.maskReady.value;
  }

  drawFloating(mission,time,reduced) {
    const {surface,pose,patina}=this;
    if(!this.hasWater(mission)) return;
    const {aircraftWrecks,routeId}=mission;
    const current=surface.surfaceSize.value.y*(reduced?.013:.039);
    const contactKey=reduced?'reducedContact':'contact';
    let floating=0;
    for(let i=aircraftWrecks.length-1;i>=0;i--) {
      if(floating>=this.floatLimit && this.ripples.impacts>=this.ripples.impactLimit) break;
      const event=aircraftWrecks[i],fall=time-event.startedAt;
      if(fall>MAX_FLOAT_AGE || fall>MAX_CONTACT_AGE && floating>=this.floatLimit) break;
      if(fall<.39) continue;
      const paths=this.pathsFor(event,routeId);
      if(!paths) continue;
      for(const path of paths) {
        if(fall>MAX_CONTACT_AGE && (!path.panel.floats || floating>=this.floatLimit)) continue;
        const contact=path[contactKey] ??=panelContact(path,reduced);
        const impact=contact.time,age=fall-impact;
        if(age<0) continue;
        if(age<MAX_SPLASH_AGE) this.ripples.drawImpact(contact,age,reduced);
        if(!path.panel.floats || floating>=this.floatLimit) continue;
        const life=path.panel.physics.buoyancy+random(path.seed+7)*.85;
        if(age>=life) continue;
        const sink=poseFloatingPanel(pose,path,impact,age,life,current,reduced);
        patina.copy(this.cold).lerp(this.wet,Math.min(1,age*4)).lerp(this.submerged,sink);
        this.place(path,patina);
        this.ripples.drawWake(pose.position.x,pose.position.z,age,path.width,path.seed,sink,reduced);
        floating++;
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
