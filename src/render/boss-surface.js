import * as THREE from 'three';
import {material} from './models.js';

const PALETTE={
  storm:{steel:'#53615f',armor:'#253235',metal:'#88948d',accent:'#c69549',dark:'#17262a'},
  harbor:{steel:'#8e4b3b',armor:'#453536',metal:'#9e9990',accent:'#e0a154',dark:'#262528'},
  ice:{steel:'#879fb0',armor:'#354e68',metal:'#c8d9dd',accent:'#68bfd5',dark:'#192b46'},
  mars:{steel:'#a89982',armor:'#463c42',metal:'#c1b7a0',accent:'#e8ae69',dark:'#302b36'}
};

function patternedSteel(color,art,{tile,span,origin=[0,0],mirror=false}) {
  const steel=material(color,.4,.45);
  const rect=new THREE.Vector4(tile%2*.5,(1-Math.floor(tile/2))*.5,.5,.5);
  steel.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,art,{
      armorTile:{value:rect},
      armorOrigin:{value:new THREE.Vector2(...origin)},
      armorSpan:{value:new THREE.Vector2(...span)},
      armorMirrored:{value:mirror}
    });
    const coordinates='varying vec3 deckPoint; varying vec3 deckNormal;\n';
    shader.vertexShader=coordinates+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      deckPoint=position;
      deckNormal=normal;
    `);
    shader.fragmentShader=`
      ${coordinates}
      uniform sampler2D armorAtlas;
      uniform bool armorReady;
      uniform vec4 armorTile;
      uniform vec2 armorOrigin;
      uniform vec2 armorSpan;
      uniform bool armorMirrored;
      float deckHash(vec2 point) {
        vec3 p=fract(vec3(point.xyx)*.11369);
        p+=dot(p,p.yzx+19.17);
        return fract((p.x+p.y)*p.z);
      }
      float deckNoise(vec2 p){
        vec2 cell=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(deckHash(cell),deckHash(cell+vec2(1.,0.)),f.x),
          mix(deckHash(cell+vec2(0.,1.)),deckHash(cell+vec2(1.)),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 pos=deckPoint.xz;
      float exposed=smoothstep(.25,.87,deckNormal.y);
      if(armorReady){
        if(armorMirrored) pos.x=abs(pos.x);
        vec2 uv=(pos-armorOrigin)/armorSpan+.5;
        uv.y=1.-uv.y;
        uv=clamp(uv,.025,.975);
        vec3 surface=texture2D(armorAtlas,armorTile.xy+armorTile.zw*uv).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,surface,exposed*.94);
      } else {
        vec2 sheet=pos*vec2(1.42,.82);
        sheet.y+=.5*mod(floor(sheet.x),2.);
        vec2 cell=fract(sheet);
        float rim=min(min(cell.x,1.-cell.x),min(cell.y,1.-cell.y));
        float seam=1.-smoothstep(.009,.028,rim);
        float grime=deckNoise(pos*vec2(6.,2.65));
        diffuseColor.rgb*=.85+.30*grime+exposed*(.11*deckHash(floor(sheet))-.41*seam);
      }
    `);
  };
  return steel;
}

export function createBossAppearance(route,final) {
  const palette=PALETTE[route];
  const art={armorAtlas:{value:null},armorReady:{value:false}};
  return {
    route,art,
    deck:patternedSteel(palette.steel,art,{tile:0,span:final?[4.44,6.7]:[7.6,3.35]}),
    flank:patternedSteel(palette.steel,art,{
      tile:1,span:final?[2.56,4.7]:[2.58,1.76],origin:final?[3.08,.3]:[2.57,0],mirror:true
    }),
    hood:patternedSteel(palette.metal,art,{tile:2,span:final?[1.66,1.42]:[1.84,1.55]}),
    shutter:patternedSteel(palette.steel,art,{tile:3,span:final?[2.08,1.93]:[1.56,1.56]}),
    armor:material(palette.armor,.34,.53),
    metal:material(palette.metal,.56,.37),
    accent:material(palette.accent,.41,.44),
    dark:material(palette.dark,.18,.54)
  };
}

export function disposeBossVisual(model) {
  const materials=new Set();
  model.traverse(node=>{
    if(!node.isMesh) return;
    node.geometry.dispose();
    materials.add(node.material);
  });
  for(const entry of materials) entry.dispose();
  model.removeFromParent();
}
