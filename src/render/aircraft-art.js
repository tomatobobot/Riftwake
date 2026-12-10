import * as THREE from 'three';
import {AIRCRAFT_IMAGES, aircraftAtlasUrl, ATLAS_SIZE, equipmentAtlasUrl, FLEET_IMAGES, fleetAtlasUrl, missileIconUrl, SQUADRON_IMAGES, squadronAtlasUrl, tacticsAtlasUrl} from '../assets.js';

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
  siege:{...FLEET_IMAGES.siege,span:2.95,light:1.35,fallback:'gunship'}
};

export const PLAYER_FLIGHT_SCALE=.79;
export function enemyFlightScale(kind) {
  if(kind==='gunship' || kind==='carrier' || kind==='siege') return 1.08;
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
  constructor(models,anisotropy,invalidate) {
    this.models=models;
    this.meshes=new Map();
    this.fallbacks=new Map();
    this.textures=new Map();
    const loader=new THREE.TextureLoader();
    for(const [name,url] of [['aircraft',aircraftAtlasUrl],['equipment',equipmentAtlasUrl],
      ['tactics',tacticsAtlasUrl],['squadron',squadronAtlasUrl],['fleet',fleetAtlasUrl],['missile',missileIconUrl]]) {
      loader.load(url,texture=>{
        texture.colorSpace=THREE.SRGBColorSpace;
        texture.anisotropy=anisotropy;
        this.textures.set(name,texture);
        for(const [kind,mesh] of this.meshes) {
          if(FRAMES[kind].atlas!==name) continue;
          this.showTexture(mesh,texture);
          const fallback=this.fallbacks.get(kind);
          if(fallback) {
            fallback.traverse(node=>{if(node.isMesh) node.material.visible=false;});
            this.fallbacks.delete(kind);
          }
        }
        invalidate();
      });
    }
  }

  showTexture(mesh,texture) {
    mesh.material.map=texture;
    mesh.material.visible=true;
    mesh.material.needsUpdate=true;
  }

  isReady(kind) {
    return this.textures.has(FRAMES[kind]?.atlas);
  }

  wreckSource(kind) {
    const frame=FRAMES[kind],texture=this.textures.get(frame?.atlas);
    return texture?{frame,texture}:null;
  }

  create(kind) {
    const frame=FRAMES[kind];
    if(!frame) return this.models.aircraft(kind);
    const texture=this.textures.get(frame.atlas);
    let mesh=this.meshes.get(kind);
    if(!mesh) {
      mesh=airframeMesh(frame);
      if(texture) this.showTexture(mesh,texture);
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
