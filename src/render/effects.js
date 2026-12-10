import * as THREE from 'three';
import {MAX_PROJECTILES} from '../game/rules.js';

const TRACERS={
  hostile:{tint:'#ff7956',core:'#ffe3bd',width:.43,length:.54,beam:false},
  focus:{tint:'#45cfff',core:'#e2faff',width:.46,length:1.13,beam:true},
  spread:{tint:'#a5ef8b',core:'#f0ffd8',width:.44,length:.76,beam:true},
  overdrive:{tint:'#ffc04c',core:'#fff3bf',width:.67,length:1.49,beam:true}
};

const effectVertex=`varying vec2 vUV;void main(){
  vUV=uv;
  vec4 point=vec4(position,1.);
  #ifdef USE_INSTANCING
    point=instanceMatrix*point;
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*point;
}`;

function shadowBatch() {
  const shape=new THREE.PlaneGeometry(1,1);
  shape.rotateX(-Math.PI/2);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:effectVertex,
    fragmentShader:`varying vec2 vUV;void main(){
      float distanceToCenter=length((vUV-.5)*2.);
      gl_FragColor=vec4(.018,.043,.05,(1.-smoothstep(.1,1.,distanceToCenter))*.43);
    }`
  });
  const mesh=new THREE.InstancedMesh(shape,material,128);
  mesh.frustumCulled=false;
  mesh.count=0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

function tracerBatch({tint,core,beam}) {
  const shape=new THREE.PlaneGeometry(1,1);
  shape.rotateX(-Math.PI/2);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{
      beam:{value:beam},tint:{value:new THREE.Color(tint)},hot:{value:new THREE.Color(core)}
    },
    vertexShader:effectVertex,
    fragmentShader:`varying vec2 vUV;uniform bool beam;uniform vec3 tint;uniform vec3 hot;
      void main(){
        float x=(vUV.x-.5)*2.;
        float y=vUV.y-.5;
        float crossSection=2.1+1.65*(1.-vUV.y);
        float body=beam?length(vec2(x*crossSection,max(abs(y-.04)-.21,0.)*6.5)):
          length(vec2(x*1.8,y*3.45));
        float core=1.-smoothstep(.12,.65,body);
        float halo=exp(-body*body*1.34)*.65;
        float envelope=1.-smoothstep(.38,.5,max(abs(vUV.x-.5),abs(y)));
        gl_FragColor=vec4(mix(tint,hot,core),(core+halo*(1.-core))*envelope);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.InstancedMesh(shape,material,MAX_PROJECTILES);
  mesh.count=0;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

export function jetExhaust() {
  const engine=new THREE.Group();
  const geometry=new THREE.PlaneGeometry(.31,.75);
  geometry.rotateX(-Math.PI/2);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{heat:{value:.7},overloaded:{value:false}},
    vertexShader:effectVertex,
    fragmentShader:`uniform float heat;uniform bool overloaded;varying vec2 vUV;
      void main(){
        float thrust=clamp((vUV.y-.06)/.86,0.,1.);
        float x=abs(vUV.x-.5)*(2.6+3.8*(1.-thrust));
        float tail=smoothstep(.04,.8,thrust)*(1.-smoothstep(.87,1.,vUV.y));
        float alpha=exp(-x*x*4.)*tail*heat;
        vec3 cool=mix(vec3(.075,.43,.72),vec3(.76,.91,1.),thrust);
        vec3 hot=mix(vec3(.68,.25,.035),vec3(1.,.92,.57),thrust);
        gl_FragColor=vec4(overloaded?hot:cool,alpha);
        #include <colorspace_fragment>
      }`
  });
  for(const x of [-.125,.125]) {
    const plume=new THREE.Mesh(geometry,material);
    plume.position.set(x,-.025,1.55);
    engine.add(plume);
  }
  return {engine,heat:material.uniforms.heat,overloaded:material.uniforms.overloaded};
}

export class SceneEffects {
  constructor(scene) {
    this.pose=new THREE.Object3D();
    this.shadow=shadowBatch();
    this.trails=Object.fromEntries(Object.entries(TRACERS).map(([style,spec])=>[style,tracerBatch(spec)]));
    this.batches=Object.values(this.trails);
    scene.add(this.shadow,...this.batches);
  }

  begin() {
    this.shadow.count=0;
    for(const batch of this.batches) batch.count=0;
  }

  addShadow(mesh,width,length) {
    const {position,rotation,scale}=mesh,pose=this.pose;
    pose.position.set(position.x+scale.x*.23,.01,position.z+scale.x*.19);
    pose.rotation.set(0,rotation.y,0);
    pose.scale.set(width*scale.x,1,length*scale.z);
    pose.updateMatrix();
    this.shadow.setMatrixAt(this.shadow.count++,pose.matrix);
  }

  addTracers(bullets) {
    const pose=this.pose;
    for(const bullet of bullets) {
      const style=bullet.owner==='player'?(bullet.style ?? 'focus'):'hostile';
      const {width,length}=TRACERS[style];
      const batch=this.trails[style];
      pose.position.set(bullet.x,1.17,-bullet.y);
      pose.rotation.set(0,-Math.atan2(bullet.vx,bullet.vy),0);
      pose.scale.set(width,1,length);
      pose.updateMatrix();
      batch.setMatrixAt(batch.count++,pose.matrix);
    }
  }

  commit() {
    if(this.shadow.count) this.shadow.instanceMatrix.needsUpdate=true;
    for(const batch of this.batches) if(batch.count) batch.instanceMatrix.needsUpdate=true;
  }
}
