import * as THREE from 'three';

const ATLAS_SIZE=1024;
const atlasUrl=new URL('../assets/aircraft-atlas.webp',import.meta.url).href;
const FRAMES={
  player:{left:24,top:24,size:640,span:2.78,light:1.28},
  skimmer:{left:24,top:712,size:288,span:2.28,light:1.26},
  interceptor:{left:360,top:712,size:288,span:2.58,light:1.22},
  thief:{left:360,top:712,size:288,span:2.48,light:1.28,tint:'#c4def9'},
  gunship:{left:696,top:712,size:288,span:2.65,light:1.46}
};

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
    this.ready=false;

    new THREE.TextureLoader().load(atlasUrl,texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=anisotropy;
      this.texture=texture;
      this.ready=true;
      for(const mesh of this.meshes.values()) this.showTexture(mesh);
      for(const model of this.fallbacks.values()) {
        model.traverse(node=>{if(node.isMesh) node.material.visible=false;});
      }
      this.fallbacks.clear();
      invalidate();
    });
  }

  showTexture(mesh) {
    mesh.material.map=this.texture;
    mesh.material.visible=true;
    mesh.material.needsUpdate=true;
  }

  create(kind) {
    const frame=FRAMES[kind];
    if(!frame) return this.models.aircraft(kind);

    let mesh=this.meshes.get(kind);
    if(!mesh) {
      mesh=airframeMesh(frame);
      if(this.ready) this.showTexture(mesh);
      this.meshes.set(kind,mesh);
    }
    const group=new THREE.Group();
    group.add(mesh.clone());
    if(!this.ready) {
      let model=this.fallbacks.get(kind);
      if(!model) {
        model=this.models.aircraft(kind);
        this.fallbacks.set(kind,model);
      }
      group.add(model.clone());
    }
    return group;
  }
}
