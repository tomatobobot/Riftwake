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
  let visibleArt;
  const surfaceUniforms={
    waterMasks:{value:null},maskReady:{value:false},surfaceSize:{value:new THREE.Vector2(1,1)},
    coastMask:{value:new THREE.Vector2()},nextMask:{value:new THREE.Vector2()},
    scrollTime:{value:0},crop:{value:1},change:{value:0}
  };
  const uniforms={
    ...surfaceUniforms,coast:{value:null},nextCoast:{value:null},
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
  const getTexture=art=>textures.get(art)?.texture;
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
    draw(time,playing,reduced,terrain=ROUTES.storm.terrain) {
      const sector=playing?terrain.findLastIndex(stage=>time>=stage.at):0;
      const target=terrain[sector],upcoming=terrain[sector+1];
      const nextArt=playing && upcoming && upcoming.at-time<=8?upcoming.art:undefined;
      const prior=sector>0 && time<target.at+5?terrain[sector-1].art:undefined;
      requestTerrain(target.art);
      if(nextArt!==undefined) requestTerrain(nextArt,true);

      const previousReady=Boolean(getTexture(prior));
      const to=getTexture(target.art)?target.art:previousReady?prior:visibleArt;
      const from=previousReady?prior:to;
      for(const [art,entry] of textures) {
        if(art===from || art===to || art===target.art || art===nextArt) continue;
        entry.texture?.dispose();
        textures.delete(art);
      }
      mesh.visible=to!==undefined;
      if(!mesh.visible) return;
      visibleArt=to;
      const blend=from===to?0:THREE.MathUtils.smoothstep(time,target.at,target.at+5);
      const settingsFrom=SURFACES[from],settingsTo=SURFACES[to];
      const rain=THREE.MathUtils.lerp(settingsFrom.storm,settingsTo.storm,blend);

      uniforms.coast.value=getTexture(from);
      uniforms.nextCoast.value=getTexture(to);
      setMaskTile(uniforms.coastMask,from);
      setMaskTile(uniforms.nextMask,to);
      uniforms.change.value=blend;
      uniforms.scrollTime.value=time;
      uniforms.waveTime.value=reduced?0:time;
      uniforms.menu.value=playing?0:.73;
      uniforms.swell.value=THREE.MathUtils.lerp(settingsFrom.swell,settingsTo.swell,blend);
      uniforms.storm.value=rain;
      uniforms.rain.value=reduced?0:rain;
      uniforms.snow.value=reduced?0:THREE.MathUtils.lerp(settingsFrom.snow,settingsTo.snow,blend);
      uniforms.dust.value=(reduced?.53:1)*THREE.MathUtils.lerp(settingsFrom.dust ?? 0,settingsTo.dust ?? 0,blend);
    }
  };
}
