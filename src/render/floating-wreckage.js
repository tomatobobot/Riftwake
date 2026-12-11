import * as THREE from 'three';
import {uploadInstances} from './instance-upload.js';
import {drift, random} from './particle-motion.js';
import {waterMaskSampling} from './water-mask.js';

export const MAX_FLOATING_PANELS=14;
export const MAX_FLOAT_AGE=7.4;
export const WATER_ENTRY=.04;
const {smoothstep,lerp}=THREE.MathUtils;
const gravity=(path,reduced)=>reduced?3.5:(path.panel.physics?.gravity ?? 2.72);
const resistance=path=>path.panel.physics?.drag ?? 1.6;
const lift=(path,reduced)=>reduced?.31:path.lift;

export function wreckPosition(path,time,reduced,out) {
  const travel=drift(time,resistance(path))*(reduced?.38:1);
  return out.set(
    path.start.x+path.vx*travel,
    path.start.y+lift(path,reduced)*time-gravity(path,reduced)*time*time,
    path.start.z+path.vz*travel
  );
}

export function wreckRotation(path,time,reduced,out) {
  const tumble=reduced?0:drift(time,1.2)*path.spin;
  const axes=path.panel.physics?.axes;
  out.set(tumble*(axes?.[0] ?? .42),path.yaw+tumble*(axes?.[1] ?? .56),path.bank+tumble*(axes?.[2] ?? .84),'YXZ');
}

export function landingTime(path,reduced) {
  const g=gravity(path,reduced),speed=lift(path,reduced);
  return (speed+Math.sqrt(speed*speed+4*g*(path.start.y-WATER_ENTRY)))/(2*g);
}

export function poseFloatingPanel(pose,path,impact,age,life,current,reduced) {
  wreckPosition(path,impact,reduced,pose.position);
  wreckRotation(path,impact,reduced,pose.rotation);
  const momentum=Math.exp(-impact*resistance(path))*drift(age,4.8)*(reduced?.38:1);
  const settle=smoothstep(age,0,.46);
  const sink=smoothstep(age,life-1.12,life);
  const driftTime=age-drift(age,3.4);
  const wave=reduced?0:Math.sin(age*3.45+path.seed);
  pose.position.x+=path.vx*momentum+driftTime*(random(path.seed+11)-.5)*.35;
  pose.position.z+=path.vz*momentum+driftTime*current;
  pose.position.y=WATER_ENTRY+settle*wave*.043-sink*.22;
  pose.rotation.x=lerp(pose.rotation.x,wave*.14,settle);
  pose.rotation.y+=driftTime*path.spin*(reduced?0:.053);
  pose.rotation.z=lerp(pose.rotation.z,wave*.083,settle);
  return sink;
}

export class WreckRipples {
  constructor(scene,surface) {
    const geometry=new THREE.PlaneGeometry(1,1);
    geometry.rotateX(-Math.PI/2);
    this.flow=new THREE.InstancedBufferAttribute(new Float32Array(MAX_FLOATING_PANELS*3),3);
    this.flow.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('flow',this.flow);
    const material=new THREE.ShaderMaterial({
      uniforms:surface,transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,
      vertexShader:`
        attribute vec3 flow;
        varying vec2 vUv,world;
        varying vec3 ripple;
        void main() {
          vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
          world=p.xz;
          vUv=uv;
          ripple=flow;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`
        varying vec2 vUv,world;
        varying vec3 ripple;
        ${waterMaskSampling}
        void main() {
          vec2 p=(vUv-.5)*2.;
          float d=length(p)+.026*sin(p.x*17.+p.y*14.+ripple.z);
          float crest=1.-smoothstep(.013,.094,abs(d-.73));
          float foam=.42+.58*smoothstep(-.45,.48,sin(p.x*13.+p.y*17.+ripple.z));
          float wake=1.-smoothstep(.014,.12,abs(abs(p.x)-(.16+p.y*.52)));
          wake*=smoothstep(.15,.33,p.y)*(1.-smoothstep(.48,.91,p.y));
          float wash=crest*foam*ripple.x+wake*ripple.y;
          gl_FragColor=vec4(.46,.73,.78,wash*smoothstep(.35,.65,waterAtWorld(world)));
          #include <colorspace_fragment>
        }`
    });
    this.mesh=new THREE.InstancedMesh(geometry,material,MAX_FLOATING_PANELS);
    this.mesh.count=0;
    this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pose=new THREE.Object3D();
    scene.add(this.mesh);
  }

  draw(x,z,age,scale,seed,sink,reduced) {
    const splash=1-smoothstep(age,0,.62);
    const opacity=(1-sink)*(reduced?.54:1);
    const width=scale*(.96+.57*smoothstep(age,0,.54));
    const {mesh,pose}=this;
    pose.position.set(x,-.039,z);
    pose.scale.set(width,1,width*(.71+.19*splash));
    pose.updateMatrix();
    const index=mesh.count++;
    mesh.setMatrixAt(index,pose.matrix);
    this.flow.setXYZ(index,.4*splash*opacity,.10*(1-splash)*opacity,seed);
  }

  finish() {
    uploadInstances(this.mesh.instanceMatrix,this.mesh.count);
    uploadInstances(this.flow,this.mesh.count);
  }
}
