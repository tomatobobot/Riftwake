import * as THREE from 'three';
import {MAX_PROJECTILES} from '../game/rules.js';

export const TRACERS={
  hostile:{tint:'#fb5838',core:'#fff1cf',width:.54,length:.86,beam:false},
  strike:{tint:'#ff9d46',core:'#fff8d3',width:.62,length:1.22,beam:false},
  focus:{tint:'#29bfff',core:'#e3ffff',width:.65,length:1.65,beam:true},
  spread:{tint:'#7df377',core:'#efffd6',width:.59,length:1.04,beam:true},
  rail:{tint:'#b281ff',core:'#fcf3ff',width:1.03,length:3.14,beam:true},
  pulse:{tint:'#4ef3ca',core:'#e7fff4',width:.65,length:.89,beam:true},
  overdrive:{tint:'#ff9b28',core:'#fff6b8',width:.91,length:2.28,beam:true},
  counter:{tint:'#c472ff',core:'#fff0ff',width:.7,length:1.65,beam:true},
  wingmen:{tint:'#b2efff',core:'#f0ffff',width:.45,length:1.12,beam:true},
  pods:{tint:'#7ef1d8',core:'#effffc',width:.61,length:1.25,beam:true},
  missile:{tint:'#ff8136',core:'#fff1b8',width:1.02,length:2.27,beam:false,missile:true}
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
uniform bool missile;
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
  vec4 tracer=vec4(radiance,clamp(headGlow+trail,0.,1.)*cutoff);
  if(missile){
    float u=vUV.y;
    float bodyWidth=.265*(1.-smoothstep(.74,.825,u));
    float body=(1.-smoothstep(bodyWidth-.045,bodyWidth+.035,abs(x)))
      *smoothstep(.565,.588,u)*(1.-smoothstep(.809,.831,u));
    float fin=(1.-smoothstep(.18,.48,abs(x)))*smoothstep(.55,.58,u)*(1.-smoothstep(.62,.68,u));
    float rim=1.-smoothstep(.025,.29,abs(x+.11));
    vec3 alloy=mix(vec3(.17,.22,.27),vec3(.89,.95,1.),rim);
    alloy=mix(alloy,vec3(.88,.23,.049),smoothstep(.634,.642,u)*(1.-smoothstep(.66,.667,u)));
    float jet=(1.-smoothstep(.018,.17,abs(x)))*smoothstep(.36,.56,u)*(1.-smoothstep(.577,.605,u));
    float glow=exp(-x*x*12.)*smoothstep(.08,.58,u)*(1.-smoothstep(.58,.65,u));
    tracer=vec4(mix(mix(tint,hot,jet),alloy,max(fin*.63,body)),
      max(max(body,fin*.88),glow*.52+jet*.95)*cutoff);
  }
  gl_FragColor=tracer;
  #include <colorspace_fragment>
}`;

export function createTracerBatch({tint,core,beam,missile=false}) {
  const shape=new THREE.PlaneGeometry(1,1);
  // The brightest point sits at the simulated projectile position as its trail grows back.
  shape.translate(0,.5-nose,0);
  shape.rotateX(-Math.PI/2);
  shape.setAttribute('seed',new THREE.InstancedBufferAttribute(new Float32Array(MAX_PROJECTILES),1)
    .setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:missile?THREE.NormalBlending:THREE.AdditiveBlending,
    uniforms:{
      beam:{value:beam},missile:{value:missile},tint:{value:new THREE.Color(tint)},hot:{value:new THREE.Color(core)},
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
