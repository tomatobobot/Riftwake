import * as THREE from 'three';
import {MAX_PROJECTILES} from '../game/rules.js';

export const TRACERS={
  hostile:{tint:'#fb5838',core:'#fff1cf',width:.54,length:.86,beam:false},
  strike:{tint:'#ff9d46',core:'#fff8d3',width:.62,length:1.22,beam:false},
  focus:{tint:'#29bfff',core:'#e3ffff',width:.65,length:1.65,beam:true},
  spread:{tint:'#7df377',core:'#efffd6',width:.59,length:1.04,beam:true},
  overdrive:{tint:'#ff9b28',core:'#fff6b8',width:.91,length:2.28,beam:true},
  counter:{tint:'#c472ff',core:'#fff0ff',width:.7,length:1.65,beam:true},
  wingmen:{tint:'#b2efff',core:'#f0ffff',width:.45,length:1.12,beam:true},
  pods:{tint:'#7ef1d8',core:'#effffc',width:.61,length:1.25,beam:true}
};

const nose=.76;

const tracerVertex=`
attribute float seed;
varying vec2 vUV;
varying float vSeed;
void main(){
  vUV=uv;
  vSeed=seed;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`;

const tracerFragment=`
uniform bool beam;
uniform vec3 tint;
uniform vec3 hot;
uniform float clock;
uniform float nose;
varying vec2 vUV;
varying float vSeed;

void main(){
  float x=(vUV.x-.5)*2.;
  float y=vUV.y-nose;
  float along=clamp(vUV.y/nose,0.,1.);
  float behind=1.-along;
  float fadeIn=smoothstep(.025,.33,along);
  float fadeOut=1.-smoothstep(.008,.052,y);
  float cutoff=1.-smoothstep(.68,1.,abs(x));
  float headShape=length(vec2(x*(beam?4.8:4.1),y*(beam?14.5:10.2)));
  float whiteCore=1.-smoothstep(.19,.72,headShape);
  float headGlow=exp(-headShape*headShape*.53)*.84;
  float phase=clock*19.+vSeed-behind*13.;
  float stream=x-sin(phase)*.09*behind;
  float narrow=mix(12.5,4.5,along);
  float thread=stream*narrow;
  float halo=x*(3.3+behind*1.8);
  float spine=exp(-thread*thread)*fadeIn*fadeOut;
  float bloom=exp(-halo*halo)*fadeIn*fadeOut;
  float pulse=.74+.26*sin(phase+sin(phase*.34));
  float turbulence=(x+sin(phase*.83)*.22)*(6.+along*2.);
  float eddy=exp(-turbulence*turbulence);
  float filaments=eddy*fadeIn*fadeOut*behind*(.21+.16*sin(phase*1.8));
  float trail=(spine*(beam?.79:.55)+bloom*.28+filaments)*pulse;
  float shine=clamp(whiteCore+spine*.7,0.,1.);
  vec3 radiance=mix(tint,hot,shine);
  gl_FragColor=vec4(radiance,clamp(headGlow+trail,0.,1.)*cutoff);
  #include <colorspace_fragment>
}`;

export function createTracerBatch({tint,core,beam}) {
  const shape=new THREE.PlaneGeometry(1,1);
  // The brightest point sits at the simulated projectile position as its trail grows back.
  shape.translate(0,.5-nose,0);
  shape.rotateX(-Math.PI/2);
  shape.setAttribute('seed',new THREE.InstancedBufferAttribute(new Float32Array(MAX_PROJECTILES),1)
    .setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,
    uniforms:{
      beam:{value:beam},tint:{value:new THREE.Color(tint)},hot:{value:new THREE.Color(core)},
      clock:{value:0},nose:{value:nose}
    },
    vertexShader:tracerVertex,
    fragmentShader:tracerFragment
  });
  const mesh=new THREE.InstancedMesh(shape,material,MAX_PROJECTILES);
  mesh.renderOrder=6;
  mesh.count=0;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}
