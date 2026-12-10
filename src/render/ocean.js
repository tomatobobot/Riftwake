import * as THREE from 'three';
import {coastTextureUrl} from '../assets.js';

const planeVertex=`varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

const oceanFragment=`uniform sampler2D coast;uniform float time;uniform float menu;uniform float crop; varying vec2 vUV;
void main(){
  float x=.5+(vUV.x-.5)*crop+sin(vUV.y*27.+time)*.0011;
  float phase=vUV.y*.84+time*.044+.14;
  float y=fract(phase)*.89;
  vec2 unwrapped=vec2(x,phase*.89);
  vec2 dx=dFdx(unwrapped),dy=dFdy(unwrapped);
  vec3 sea=textureGrad(coast,vec2(x,y),dx,dy).rgb;
  // Crossfade the open water at the ends of the photograph as the coast scrolls.
  if(y<.11) {
    vec3 overlap=textureGrad(coast,vec2(x,y+.89),dx,dy).rgb;
    sea=mix(overlap,sea,smoothstep(0.,.11,y));
  }
  float edge=smoothstep(.24,.71,distance(vUV,vec2(.48,.54)));
  vec3 shaded=sea*(1.02-edge*.24-menu*.08);
  gl_FragColor=vec4(shaded,1.);
  #include <colorspace_fragment>
}`;

export function createOcean(anisotropy,invalidate) {
  const ocean=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    uniforms:{coast:{value:null},time:{value:0},menu:{value:1},crop:{value:1}},
    vertexShader:planeVertex,fragmentShader:oceanFragment
  }));
  ocean.rotation.x=-Math.PI/2;
  ocean.position.y=-.05;
  ocean.visible=false;
  new THREE.TextureLoader().load(coastTextureUrl,sea=>{
    sea.colorSpace=THREE.SRGBColorSpace;
    sea.anisotropy=anisotropy;
    ocean.material.uniforms.coast.value=sea;
    ocean.visible=true;
    invalidate();
  });
  return ocean;
}
