import * as THREE from 'three';
import {drift, random} from './particle-motion.js';

export const MAX_FLOATING_PANELS=14;
export const MAX_FLOAT_AGE=7.4;
export const WATER_ENTRY=.04;
const {clamp,smoothstep,lerp}=THREE.MathUtils;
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

export function panelContact(path,reduced) {
  const time=landingTime(path,reduced),point=wreckPosition(path,time,reduced,new THREE.Vector3());
  const fallSpeed=2*gravity(path,reduced)*time-lift(path,reduced);
  const slideSpeed=Math.hypot(path.vx,path.vz)*Math.exp(-time*resistance(path))*(reduced?.38:1);
  const {density}=path.panel.physics;
  const force=clamp(path.width*density*(.36+fallSpeed*.17),.16,1.65);
  return {time,x:point.x,z:point.z,force,width:path.width,seed:path.seed,
    heading:Math.atan2(path.vx,path.vz),stretch:1+.24/density+Math.min(.48,slideSpeed*.27)/(1+force)};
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
