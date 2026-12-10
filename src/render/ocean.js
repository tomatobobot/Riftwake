import * as THREE from 'three';
import {oceanTextureUrls} from '../assets.js';

const planeVertex=`varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

const oceanFragment=`
uniform sampler2D coast;
uniform sampler2D nextCoast;
uniform float time;
uniform float menu;
uniform float crop;
uniform float change;
uniform float storm;
uniform float rain;
varying vec2 vUV;

vec3 waterAt(sampler2D surface,vec2 uv,vec2 dx,vec2 dy){
  vec3 color=textureGrad(surface,uv,dx,dy).rgb;
  if(uv.y<.11){
    vec3 overlap=textureGrad(surface,vec2(uv.x,uv.y+.89),dx,dy).rgb;
    color=mix(overlap,color,smoothstep(0.,.11,uv.y));
  }
  return color;
}

void main(){
  float x=.5+(vUV.x-.5)*crop+sin(vUV.y*27.+time)*.0011;
  float phase=vUV.y*.84+time*.044+.14;
  float y=fract(phase)*.89;
  vec2 unwrapped=vec2(x,phase*.89);
  vec2 dx=dFdx(unwrapped),dy=dFdy(unwrapped),uv=vec2(x,y);
  vec3 sea=waterAt(coast,uv,dx,dy);
  if(change>0.) sea=mix(sea,waterAt(nextCoast,uv,dx,dy),change);

  float edge=smoothstep(.24,.71,distance(vUV,vec2(.48,.54)));
  float clouds=sin(vUV.x*8.+vUV.y*11.-time*.45)*sin(vUV.y*6.+time*.37);
  vec3 shaded=sea*(1.04-edge*.23-menu*.1+clouds*.095*storm);
  shaded+=vec3(.028,.046,.06)*edge*storm;
  if(rain>0.){
    vec2 drops=vec2((vUV.x+.35*vUV.y)*98.,vUV.y*24.+time*16.);
    vec2 cell=floor(drops);
    float seed=fract(sin(dot(cell,vec2(52.1,89.7)))*14257.3);
    vec2 position=fract(drops);
    float streak=(1.-smoothstep(.01,.095,abs(position.x-.5)))*sin(position.y*3.14159);
    shaded+=vec3(.033,.06,.072)*rain*step(.8,seed)*streak*(.45+.5*edge);
  }
  gl_FragColor=vec4(shaded,1.);
  #include <colorspace_fragment>
}`;

export function createOcean(anisotropy,invalidate) {
  const textures=[];
  const uniforms={
    coast:{value:null},nextCoast:{value:null},time:{value:0},menu:{value:1},crop:{value:1},
    change:{value:0},storm:{value:0},rain:{value:0}
  };
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
    uniforms,vertexShader:planeVertex,fragmentShader:oceanFragment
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

  return {
    mesh,
    resize(halfW,halfH) {
      mesh.scale.set(halfW*2.012,halfH*2.012,1);
      uniforms.crop.value=Math.min(1,(halfW/halfH)*1.58+.06);
    },
    draw(time,playing,reduced) {
      const base=textures[0] || textures[1] || textures[2];
      mesh.visible=Boolean(base);
      if(!base) return;
      const cliffs=playing?THREE.MathUtils.smoothstep(time,15,20):0;
      const storm=playing?THREE.MathUtils.smoothstep(time,46,52):0;
      const atStorm=storm>0;
      const first=atStorm?(textures[1] || base):base;
      const next=atStorm?textures[2]:textures[1];
      const change=next?(atStorm?storm:cliffs):0;
      uniforms.coast.value=change>=1?next:first;
      uniforms.nextCoast.value=next || first;
      uniforms.change.value=change>=1?0:change;
      uniforms.time.value=time;
      uniforms.menu.value=playing?0:.73;
      uniforms.storm.value=storm;
      uniforms.rain.value=reduced?0:storm;
    }
  };
}
