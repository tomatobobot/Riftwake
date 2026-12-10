import * as THREE from 'three';
import {oceanTextureUrls, waterMaskUrl} from '../assets.js';
import {waterFragment} from './water-shader.js';

const ROUTE=[
  {enter:0, full:0, swell:1.04},
  {enter:11,full:16,swell:.78},
  {enter:29,full:34,swell:1.02},
  {enter:46,full:52,swell:1.43}
];

const planeVertex=`varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

function setMaskTile(uniform,index) {
  uniform.value.set(index%2*.5,index<2?.5:0);
}

export function createOcean(anisotropy,invalidate) {
  const textures=[];
  const uniforms={
    coast:{value:null},nextCoast:{value:null},waterMasks:{value:null},maskReady:{value:false},
    coastMask:{value:new THREE.Vector2()},nextMask:{value:new THREE.Vector2()},
    scrollTime:{value:0},waveTime:{value:0},menu:{value:1},crop:{value:1},
    change:{value:0},swell:{value:1},storm:{value:0},rain:{value:0}
  };
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    uniforms,vertexShader:planeVertex,fragmentShader:waterFragment
  }));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=-.05;
  mesh.visible=false;

  const loader=new THREE.TextureLoader();
  for(const [index,url] of oceanTextureUrls.entries()) {
    loader.load(url,texture=>{
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=anisotropy;
      textures[index]=texture;
      invalidate();
    });
  }
  loader.load(waterMaskUrl,texture=>{
    uniforms.waterMasks.value=texture;
    uniforms.maskReady.value=true;
    invalidate();
  });

  return {
    mesh,
    resize(halfW,halfH) {
      mesh.scale.set(halfW*2.012,halfH*2.012,1);
      uniforms.crop.value=Math.min(1,(halfW/halfH)*1.58+.06);
    },
    draw(time,playing,reduced) {
      const base=textures.findIndex(Boolean);
      mesh.visible=base!==-1;
      if(!mesh.visible) return;

      const sector=playing?ROUTE.findLastIndex(stage=>time>=stage.enter):0;
      const {enter,full,swell}=ROUTE[sector];
      const prior=Math.max(0,sector-1);
      let from=textures[prior]?prior:base;
      const to=textures[sector]?sector:from;
      let blend=sector>0 && to!==from?THREE.MathUtils.smoothstep(time,enter,full):0;
      if(blend>=1) {from=to;blend=0;}
      const storm=sector===3?THREE.MathUtils.smoothstep(time,enter,full):0;

      uniforms.coast.value=textures[from];
      uniforms.nextCoast.value=textures[to];
      setMaskTile(uniforms.coastMask,from);
      setMaskTile(uniforms.nextMask,to);
      uniforms.change.value=blend;
      uniforms.scrollTime.value=time;
      uniforms.waveTime.value=reduced?0:time;
      uniforms.menu.value=playing?0:.73;
      uniforms.swell.value=from===to?ROUTE[from].swell:THREE.MathUtils.lerp(ROUTE[from].swell,swell,blend);
      uniforms.storm.value=storm;
      uniforms.rain.value=reduced?0:storm;
    }
  };
}
