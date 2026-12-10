import * as THREE from 'three';
import {AIRCRAFT_IMAGES, ATLAS_SIZE, PICKUP_IMAGES, SKILL_IMAGES} from '../assets.js';
import {MAX_PICKUPS} from '../game/equipment.js';

const FRAMES={
  ...PICKUP_IMAGES,
  ...Object.fromEntries(Object.entries(SKILL_IMAGES).map(([id,frame])=>[`skill-${id}`,frame])),
  ...Object.fromEntries(Object.entries(AIRCRAFT_IMAGES).filter(([id])=>id!=='player').map(([id,frame])=>[`airframe-${id}`,frame]))
};

export class PickupArt {
  constructor(scene) {
    this.pose=new THREE.Object3D();
    this.batches=new Map();
    for(const [kind,frame] of Object.entries(FRAMES)) {
      const shape=new THREE.PlaneGeometry(1.03,1.03);
      shape.rotateX(-Math.PI/2);
      const uv=shape.getAttribute('uv');
      const atlasSize=frame.atlasSize ?? ATLAS_SIZE;
      for(let i=0;i<uv.count;i++) {
        uv.setXY(i,(frame.left+frame.size*uv.getX(i))/atlasSize,
          1-(frame.top+frame.size*(1-uv.getY(i)))/atlasSize);
      }
      const material=new THREE.MeshBasicMaterial({transparent:true,toneMapped:false,alphaTest:.035,color:'#ffffff'});
      const batch=new THREE.InstancedMesh(shape,material,MAX_PICKUPS);
      batch.frustumCulled=false;
      batch.count=0;
      batch.renderOrder=1;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.batches.set(kind,batch);
      scene.add(batch);
    }
  }

  draw(pickups,textures,reduced) {
    for(const batch of this.batches.values()) batch.count=0;
    const pose=this.pose;
    for(const pickup of pickups) {
      const skill=pickup.kind==='skill';
      const airframe=pickup.kind==='airframe';
      const kind=airframe?`airframe-${pickup.airframe}`:skill?`skill-${pickup.skillId}`:pickup.kind;
      const texture=textures.get(FRAMES[kind].atlas);
      if(!texture) continue;
      const batch=this.batches.get(kind);
      if(batch.count>=MAX_PICKUPS) continue;
      if(!batch.material.map) {
        batch.material.map=texture;
        batch.material.needsUpdate=true;
      }
      pose.position.set(pickup.x,.35,-pickup.y);
      const turn=reduced?0:Math.sin(pickup.age*1.38)*.28;
      pose.rotation.set(0,turn,0);
      const scale=airframe?1.61:skill?1.35:pickup.pair?1.22:1;
      pose.scale.setScalar(scale*(.74+.26*Math.min(1,pickup.age*3)));
      pose.updateMatrix();
      batch.setMatrixAt(batch.count++,pose.matrix);
    }
    for(const batch of this.batches.values()) if(batch.count) batch.instanceMatrix.needsUpdate=true;
  }
}
