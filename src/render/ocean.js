import * as THREE from 'three';
import {mobileOceanTextureUrls, oceanTextureUrls, waterMaskUrl} from '../assets.js';
import {ROUTES} from '../game/routes.js';
import {waterFragment} from './water-shader.js';

const SURFACES=[
  {swell:1.04,storm:0,snow:0},
  {swell:.78,storm:0,snow:0},
  {swell:1.02,storm:0,snow:0},
  {swell:1.43,storm:1,snow:0},
  {swell:.66,storm:.12,snow:0},
  {swell:.85,storm:.15,snow:1},
  {swell:.81,storm:.06,snow:0},
  {swell:1.24,storm:.38,snow:0},
  {swell:0,storm:0,snow:0,dry:true,dust:.58},
  {swell:0,storm:0,snow:0,dry:true,dust:.88},
  {swell:0,storm:0,snow:0,dry:true,dust:.38},
  {swell:1.03,storm:.12,snow:.62,mask:8},
  {swell:0,storm:0,snow:0,dry:true}
];

const planeVertex=`varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const MENU_ART=ROUTES.storm.terrainOptions[0];

function setMaskTile(uniform,index) {
  if(SURFACES[index].dry) {
    uniform.value.set(-1,0);
    return;
  }
  const tile=SURFACES[index].mask ?? index;
  uniform.value.set(tile%2*.5,(4-Math.floor(tile/2))/5);
}

export function createOcean(anisotropy,invalidate,lowPower,prepareTexture) {
  const textures=new Map(),urls=lowPower?mobileOceanTextureUrls:oceanTextureUrls;
  const surfaceUniforms={
    waterMasks:{value:null},maskReady:{value:false},surfaceSize:{value:new THREE.Vector2(1,1)},
    coastMask:{value:new THREE.Vector2(-1,0)},scrollTime:{value:0},crop:{value:1}
  };
  const uniforms={
    ...surfaceUniforms,coast:{value:null},
    waveTime:{value:0},menu:{value:1},swell:{value:1},storm:{value:0},rain:{value:0},snow:{value:0},dust:{value:0}
  };
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    uniforms,vertexShader:planeVertex,fragmentShader:waterFragment,defines:{LOW_POWER_WATER:lowPower?1:0}
  }));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=-.05;
  mesh.visible=false;

  const loader=new THREE.TextureLoader();
  function requestTerrain(art,prefetch=false) {
    if(textures.has(art)) return;
    const entry={texture:null};
    textures.set(art,entry);
    loader.load(urls[art],texture=>{
      if(textures.get(art)!==entry) {
        texture.dispose();
        return;
      }
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=anisotropy;
      entry.texture=texture;
      if(prefetch) prepareTexture(texture);
      invalidate();
    });
  }
  loader.load(waterMaskUrl,texture=>{
    uniforms.waterMasks.value=texture;
    uniforms.maskReady.value=true;
    invalidate();
  });

  return {
    mesh,surfaceUniforms,
    resize(halfW,halfH) {
      mesh.scale.set(halfW*2.012,halfH*2.012,1);
      uniforms.surfaceSize.value.set(mesh.scale.x,mesh.scale.y);
      uniforms.crop.value=Math.min(1,(halfW/halfH)*1.58+.06);
    },
    draw(time,playing,reduced,art=MENU_ART,nextArt) {
      requestTerrain(art);
      if(nextArt!==undefined) requestTerrain(nextArt,true);
      for(const [cachedArt,entry] of textures) {
        if(cachedArt===art || cachedArt===nextArt) continue;
        entry.texture?.dispose();
        textures.delete(cachedArt);
      }
      const texture=textures.get(art).texture;
      mesh.visible=Boolean(texture);
      uniforms.coast.value=texture;
      if(!texture) {
        uniforms.coastMask.value.set(-1,0);
        return;
      }
      const {swell,storm,snow,dust=0}=SURFACES[art];
      setMaskTile(uniforms.coastMask,art);
      uniforms.scrollTime.value=time;
      uniforms.waveTime.value=reduced?0:time;
      uniforms.menu.value=playing?0:.73;
      uniforms.swell.value=swell;
      uniforms.storm.value=storm;
      uniforms.rain.value=reduced?0:storm;
      uniforms.snow.value=reduced?0:snow;
      uniforms.dust.value=(reduced?.53:1)*dust;
    }
  };
}
