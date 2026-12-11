import * as THREE from 'three';
import {AIRCRAFT_IMAGES, ATLAS_SIZE, EXPEDITION_ENEMY_IMAGES, FLEET_IMAGES, PATROL_IMAGES,
  PROTOTYPE_ENEMY_IMAGES, SQUADRON_IMAGES} from '../assets.js';

const FRAMES={
  player:{...AIRCRAFT_IMAGES.player,span:2.78,light:1.28},
  scout:{...AIRCRAFT_IMAGES.scout,span:2.62,light:1.22},
  heavy:{...AIRCRAFT_IMAGES.heavy,span:2.93,light:1.32},
  wing:{...AIRCRAFT_IMAGES.wing,span:2.92,light:1.4,fallback:'player'},
  tender:{...AIRCRAFT_IMAGES.tender,span:2.82,light:1.22,fallback:'player'},
  manta:{...AIRCRAFT_IMAGES.manta,span:3.15,light:1.24,fallback:'player'},
  lark:{...AIRCRAFT_IMAGES.lark,span:2.85,light:1.21,fallback:'player'},
  thunder:{...AIRCRAFT_IMAGES.thunder,span:2.93,light:1.26,fallback:'player'},
  petrel:{...AIRCRAFT_IMAGES.petrel,span:2.93,light:1.18,fallback:'player'},
  kite:{...AIRCRAFT_IMAGES.kite,span:2.81,light:1.28,fallback:'player'},
  shade:{...AIRCRAFT_IMAGES.shade,span:2.99,light:1.42,fallback:'player'},
  bulwark:{...AIRCRAFT_IMAGES.bulwark,span:3.16,light:1.35,fallback:'gunship'},
  corona:{...AIRCRAFT_IMAGES.corona,span:3.22,light:1.39,fallback:'player'},
  prism:{...AIRCRAFT_IMAGES.prism,span:3.27,light:1.44,fallback:'player'},
  crescent:{...AIRCRAFT_IMAGES.crescent,span:3.31,light:1.49,fallback:'player'},
  monolith:{...AIRCRAFT_IMAGES.monolith,span:3.31,light:1.32,fallback:'gunship'},
  comet:{...AIRCRAFT_IMAGES.comet,span:2.92,light:1.37,fallback:'player'},
  harpoon:{...AIRCRAFT_IMAGES.harpoon,span:3.16,light:1.54,fallback:'gunship'},
  coastalScout:{...PATROL_IMAGES.coastalScout,span:2.62,light:1.22,fallback:'player'},
  frostManta:{...PATROL_IMAGES.frostManta,span:3.15,light:1.24,fallback:'player'},
  skimmer:{left:24,top:712,size:288,span:2.28,light:1.26,atlas:'aircraft'},
  interceptor:{left:360,top:712,size:288,span:2.58,light:1.22,atlas:'aircraft'},
  thief:{...FLEET_IMAGES.thief,span:2.54,light:1.29,fallback:'interceptor'},
  gunship:{left:696,top:712,size:288,span:2.65,light:1.46,atlas:'aircraft'},
  raider:{...SQUADRON_IMAGES.raider,span:2.46,light:1.32,fallback:'interceptor'},
  carrier:{...SQUADRON_IMAGES.carrier,span:2.83,light:1.28,fallback:'gunship'},
  flanker:{...SQUADRON_IMAGES.flanker,span:2.74,light:1.37,fallback:'interceptor'},
  diver:{...SQUADRON_IMAGES.diver,span:2.78,light:1.39,fallback:'interceptor'},
  warden:{...SQUADRON_IMAGES.warden,span:2.72,light:1.29,fallback:'gunship'},
  weaver:{...FLEET_IMAGES.weaver,span:2.68,light:1.34,fallback:'interceptor'},
  siege:{...FLEET_IMAGES.siege,span:2.95,light:1.35,fallback:'gunship'},
  jungleFlanker:{...PATROL_IMAGES.jungleFlanker,span:2.74,light:1.37,fallback:'interceptor'},
  harborSiege:{...PATROL_IMAGES.harborSiege,span:2.95,light:1.35,fallback:'gunship'},
  needle:{...EXPEDITION_ENEMY_IMAGES.needle,span:2.66,light:1.34,fallback:'interceptor'},
  mirror:{...EXPEDITION_ENEMY_IMAGES.mirror,span:2.74,light:1.29,fallback:'drone'},
  bastion:{...EXPEDITION_ENEMY_IMAGES.bastion,span:3.16,light:1.39,fallback:'gunship'},
  trident:{...PROTOTYPE_ENEMY_IMAGES.trident,span:3.07,light:1.64,fallback:'interceptor'},
  fracture:{...PROTOTYPE_ENEMY_IMAGES.fracture,span:2.96,light:1.55,fallback:'interceptor'},
  gate:{...PROTOTYPE_ENEMY_IMAGES.gate,span:3.21,light:1.52,fallback:'gunship'},
  relay:{...PROTOTYPE_ENEMY_IMAGES.relay,span:3.25,light:1.56,fallback:'gunship'},
  spider:{...PROTOTYPE_ENEMY_IMAGES.spider,span:3.03,light:1.72,fallback:'interceptor'},
  magnetar:{...PROTOTYPE_ENEMY_IMAGES.magnetar,span:3.21,light:1.48,fallback:'gunship'}
};

export const PLAYER_FLIGHT_SCALE=.79;
export function enemyFlightScale(kind) {
  if(kind==='gunship' || kind==='carrier' || kind==='siege' || kind==='bastion' || kind==='gate' || kind==='relay' ||
    kind==='magnetar') return 1.08;
  return kind==='diver'?.84:.73;
}

function airframeMesh({left,top,size,span,light,tint}) {
  const geometry=new THREE.PlaneGeometry(span,span);
  geometry.rotateX(-Math.PI/2);
  const uv=geometry.getAttribute('uv');
  for(let i=0;i<uv.count;i++) {
    uv.setXY(i,(left+size*uv.getX(i))/ATLAS_SIZE,1-(top+size*(1-uv.getY(i)))/ATLAS_SIZE);
  }
  const material=new THREE.MeshBasicMaterial({
    color:new THREE.Color(tint || '#ffffff').multiplyScalar(light),
    transparent:true,alphaTest:.025,toneMapped:false,visible:false
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.renderOrder=1;
  return mesh;
}

export class AircraftArt {
  constructor(models,atlases) {
    this.models=models;
    this.atlases=atlases;
    this.meshes=new Map();
    this.fallbacks=new Map();
  }

  showTexture(mesh,texture) {
    mesh.material.map=texture;
    mesh.material.visible=true;
    mesh.material.needsUpdate=true;
  }

  isReady(kind) {
    return Boolean(this.atlases.get(FRAMES[kind]?.atlas));
  }

  wreckSource(kind) {
    const frame=FRAMES[kind],texture=this.atlases.get(frame?.atlas);
    return texture?{frame,texture}:null;
  }

  create(kind) {
    const frame=FRAMES[kind];
    if(!frame) return this.models.aircraft(kind);
    const texture=this.atlases.get(frame.atlas);
    let mesh=this.meshes.get(kind);
    if(!mesh) {
      mesh=airframeMesh(frame);
      if(texture) this.showTexture(mesh,texture);
      else this.atlases.request(frame.atlas).then(loaded=>{
        if(!loaded) return;
        this.showTexture(mesh,loaded);
        const fallback=this.fallbacks.get(kind);
        fallback.traverse(node=>{if(node.isMesh) node.material.visible=false;});
        this.fallbacks.delete(kind);
      });
      this.meshes.set(kind,mesh);
    }
    const group=new THREE.Group();
    group.add(mesh.clone());
    if(!texture) {
      let model=this.fallbacks.get(kind);
      if(!model) {
        model=this.models.aircraft(frame.fallback || (frame.atlas==='equipment'?'player':kind));
        this.fallbacks.set(kind,model);
      }
      group.add(model.clone());
    }
    return group;
  }
}
