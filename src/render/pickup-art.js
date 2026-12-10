import * as THREE from 'three';
import {AIRCRAFT_IMAGES, aircraftImageId, ATLAS_SIZE, PICKUP_IMAGES, SKILL_IMAGES} from '../assets.js';
import {MAX_PICKUPS, MODULES, PICKUPS, PICKUP_SPRITE_SIZE, SKILLS, pickupScale} from '../game/equipment.js';
import {uploadInstances} from './instance-upload.js';

const FRAMES={
  ...PICKUP_IMAGES,
  ...Object.fromEntries(Object.entries(SKILL_IMAGES).map(([id,frame])=>[`skill-${id}`,frame])),
  ...Object.fromEntries(Object.entries(AIRCRAFT_IMAGES).filter(([id])=>id!=='player').map(([id,frame])=>[`airframe-${id}`,frame]))
};
const COLORS=Object.fromEntries([
  ...Object.entries({...PICKUPS,...MODULES}),
  ...Object.entries(SKILLS).map(([id,skill])=>[`skill-${id}`,skill])
].map(([kind,item])=>[kind,new THREE.Color(item.color)]));
const AIRFRAME_GLOW=new THREE.Color('#b6edd3');

function makeHalo() {
  const size=32,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const radius=Math.hypot((x+.5)/size-.5,(y+.5)/size-.5)*2;
    const alpha=Math.max(0,1-radius)**2.5;
    const offset=(y*size+x)*4;
    data.set([255,255,255,Math.round(alpha*255)],offset);
  }
  const texture=new THREE.DataTexture(data,size,size);
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  const shape=new THREE.PlaneGeometry(1,1);
  shape.rotateX(-Math.PI/2);
  const material=new THREE.MeshBasicMaterial({
    map:texture,transparent:true,opacity:.58,depthWrite:false,
    blending:THREE.AdditiveBlending,toneMapped:false
  });
  const halo=new THREE.InstancedMesh(shape,material,MAX_PICKUPS);
  halo.count=0;
  halo.frustumCulled=false;
  halo.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return halo;
}

export class PickupArt {
  constructor(scene) {
    this.pose=new THREE.Object3D();
    this.batches=new Map();
    this.halo=makeHalo();
    scene.add(this.halo);
    for(const [kind,frame] of Object.entries(FRAMES)) {
      const shape=new THREE.PlaneGeometry(PICKUP_SPRITE_SIZE,PICKUP_SPRITE_SIZE);
      shape.rotateX(-Math.PI/2);
      const uv=shape.getAttribute('uv');
      const atlasSize=frame.atlasSize ?? ATLAS_SIZE;
      for(let i=0;i<uv.count;i++) {
        uv.setXY(i,(frame.left+frame.size*uv.getX(i))/atlasSize,
          1-(frame.top+frame.size*(1-uv.getY(i)))/atlasSize);
      }
      const material=new THREE.MeshBasicMaterial({
        transparent:true,toneMapped:false,depthWrite:false,alphaTest:.035,color:'#ffffff'
      });
      const batch=new THREE.InstancedMesh(shape,material,MAX_PICKUPS);
      batch.frustumCulled=false;
      batch.count=0;
      batch.renderOrder=1;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.batches.set(kind,batch);
      scene.add(batch);
    }
  }

  draw(pickups,atlases,reduced,route) {
    for(const batch of this.batches.values()) batch.count=0;
    const {pose,halo}=this;
    halo.count=0;
    for(const pickup of pickups) {
      const skill=pickup.kind==='skill';
      const airframe=pickup.kind==='airframe';
      const kind=airframe?`airframe-${aircraftImageId(pickup.airframe,route)}`:skill?`skill-${pickup.skillId}`:pickup.kind;
      const {atlas}=FRAMES[kind];
      const texture=atlases.get(atlas);
      if(!texture) {
        atlases.request(atlas);
        continue;
      }
      const batch=this.batches.get(kind);
      if(batch.count>=MAX_PICKUPS) continue;
      if(!batch.material.map) {
        batch.material.map=texture;
        batch.material.needsUpdate=true;
      }
      const sway=reduced?0:Math.sin(pickup.age*1.9+pickup.x*.36);
      const bank=reduced?0:Math.cos(pickup.age*1.55+pickup.y*.13);
      pose.position.set(pickup.x,.38+sway*.09,-pickup.y);
      pose.rotation.set(bank*.12,sway*.16,bank*.085);
      const scale=pickupScale(pickup);
      const appear=.77+.23*Math.min(1,pickup.age*3);
      pose.scale.setScalar(scale*appear*(1+sway*.035));
      pose.updateMatrix();
      batch.setMatrixAt(batch.count++,pose.matrix);

      pose.position.y=.10;
      pose.rotation.set(0,0,0);
      pose.scale.setScalar(2.17*scale*appear);
      pose.updateMatrix();
      const index=halo.count++;
      halo.setMatrixAt(index,pose.matrix);
      halo.setColorAt(index,airframe?AIRFRAME_GLOW:COLORS[kind]);
    }
    for(const batch of this.batches.values()) uploadInstances(batch.instanceMatrix,batch.count);
    uploadInstances(halo.instanceMatrix,halo.count);
    uploadInstances(halo.instanceColor,halo.count);
  }
}
