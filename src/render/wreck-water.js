import * as THREE from 'three';
import {MAX_FLOATING_PANELS} from './floating-wreckage.js';
import {uploadInstances} from './instance-upload.js';
import {random} from './particle-motion.js';
import {waterMaskSampling} from './water-mask.js';

export const MAX_SPLASH_AGE=1.02;
const TAU=Math.PI*2;
const {lerp,smoothstep}=THREE.MathUtils;

const vertexShader=`
  attribute vec4 flow;
  varying vec2 vUv,world,origin;
  varying vec4 wash;
  void main() {
    vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
    world=p.xz;
    origin=(modelMatrix*instanceMatrix[3]).xz;
    vUv=uv;
    wash=flow;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`;

const surfaceFragment=`
  varying vec2 vUv,world,origin;
  varying vec4 wash;
  ${waterMaskSampling}
  void main() {
    float water=smoothstep(.35,.65,waterAtWorld(world));
    vec2 p=(vUv-.5)*2.;
    float age=wash.x,force=wash.z,seed=wash.w;
    float foam=.55+.45*sin(p.x*12.+p.y*15.+seed);
    float alpha;
    if(force<0.) {
      float trail=1.-smoothstep(.014,.116,abs(abs(p.x)-(.15+p.y*.53)));
      alpha=trail*smoothstep(.04,.28,p.y)*(1.-smoothstep(.48,.96,p.y))*(.48+.52*foam);
    } else {
      if(waterAtWorld(origin)<.46) discard;
      float d=length(p)+.032*sin(p.x*17.+p.y*14.+seed);
      float outer=(d-.72)/(.034+.036*force),inner=(d-.50)/.05;
      float ring=exp(-outer*outer)*(.38+.62*foam);
      float rebound=exp(-inner*inner)*smoothstep(.82,1.34,force);
      float rays=.56+.44*sin(atan(p.y,p.x)*9.+seed+sin(d*21.)*.65);
      float crown=(1.-smoothstep(.18,.65,d))*(.18+.82*rays*rays);
      alpha=(ring*.61+rebound*.27)*(1.-age)+crown*(1.-smoothstep(.06,.51,age));
    }
    gl_FragColor=vec4(.48,.75,.81,alpha*wash.y*water);
    #include <colorspace_fragment>
  }`;

const sprayFragment=`
  varying vec2 vUv;
  varying vec4 wash;
  ${waterMaskSampling}
  void main() {
    if(waterAtWorld(wash.yz)<.46) discard;
    vec2 p=(vUv-.5)*2.;
    float shape=length(vec2(p.x*(1.45+p.y*.63),p.y));
    float alpha=(1.-smoothstep(.32,1.,shape))*wash.x;
    vec3 color=mix(vec3(.31,.65,.77),vec3(.89,.98,1.),clamp(.45-p.y*.38+wash.w*.24,0.,1.));
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
  }`;

function batch(scene,surface,capacity,fragmentShader) {
  const geometry=new THREE.PlaneGeometry(1,1);
  geometry.rotateX(-Math.PI/2);
  const flow=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('flow',flow);
  const material=new THREE.ShaderMaterial({
    uniforms:surface,vertexShader,fragmentShader,transparent:true,depthWrite:false,
    toneMapped:false,blending:THREE.AdditiveBlending
  });
  const mesh=new THREE.InstancedMesh(geometry,material,capacity);
  mesh.count=0;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

export class WreckRipples {
  constructor(scene,surface,lowPower) {
    this.lowPower=lowPower;
    this.impactLimit=lowPower?12:24;
    this.mesh=batch(scene,surface,MAX_FLOATING_PANELS+this.impactLimit,surfaceFragment);
    this.spray=batch(scene,surface,lowPower?48:108,sprayFragment);
    this.spray.renderOrder=1;
    this.pose=new THREE.Object3D();
  }

  begin() {
    this.mesh.count=0;
    this.spray.count=0;
    this.impacts=0;
  }

  place(mesh,x,y,z,angle,width,length,a,b,c,d) {
    const {pose}=this,index=mesh.count++;
    pose.position.set(x,y,z);
    pose.rotation.y=angle;
    pose.scale.set(width,1,length);
    pose.updateMatrix();
    mesh.setMatrixAt(index,pose.matrix);
    mesh.geometry.getAttribute('flow').setXYZW(index,a,b,c,d);
  }

  drawWake(x,z,age,width,seed,sink,reduced) {
    const opacity=.17*(1-sink)*smoothstep(age,.13,.55)*(reduced?.57:1);
    const size=.49+width*.67;
    this.place(this.mesh,x,-.038,z,0,size,size*.83,0,opacity,-1,seed);
  }

  drawImpact(contact,age,reduced) {
    const {x,z,width,force,heading,stretch,seed}=contact;
    const life=.29+force*.43;
    if(age<0 || age>=life || this.impacts>=this.impactLimit) return;
    this.impacts++;
    const t=age/life,reach=(.29+width*.51+force*.83)*lerp(.46,1.35,Math.sqrt(t));
    const alpha=(.38+force*.4)*(reduced?.56:1);
    this.place(this.mesh,x,-.031,z,heading,reach,reach*stretch,t,alpha,force,seed);
    if(reduced || t>.86) return;
    const count=Math.min(this.lowPower?6:9,1+Math.floor(force*4.6));
    for(let i=0;i<count && this.spray.count<this.spray.instanceMatrix.count;i++) {
      const s=seed+i*9.31;
      const elapsed=age-i*.011;
      if(elapsed<0) continue;
      const angle=i*TAU/count+random(s)*.76;
      const velocity=(.51+force*1.32)*(.65+random(s+1)*.68);
      const rise=velocity*elapsed-3.75*elapsed*elapsed;
      if(rise<0) continue;
      const travel=.024+elapsed*(.82+force*1.22)*(.57+random(s+2)*.94);
      const size=(.042+.079*force)*(.62+random(s+3)*.88);
      const drift=elapsed*(stretch-1)*1.45;
      const px=x+Math.sin(angle)*travel+Math.sin(heading)*drift;
      const pz=z+Math.cos(angle)*travel+Math.cos(heading)*drift;
      this.place(this.spray,px,.054+rise,pz,angle,size,size*(1.45+random(s+4)*1.24),
        alpha*(1-t)*.88,x,z,rise);
    }
  }

  finish() {
    for(const mesh of [this.mesh,this.spray]) {
      uploadInstances(mesh.instanceMatrix,mesh.count);
      uploadInstances(mesh.geometry.getAttribute('flow'),mesh.count);
    }
  }
}
