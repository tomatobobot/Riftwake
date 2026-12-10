import * as THREE from 'three';
import {MAX_PROJECTILES} from '../game/rules.js';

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

function tracerBatch(friendly) {
  const shape=new THREE.PlaneGeometry(1,1);
  shape.rotateX(-Math.PI/2);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{friendly:{value:friendly},tint:{value:new THREE.Color(friendly?'#7bd6f3':'#ff805d')}},
    vertexShader:effectVertex,
    fragmentShader:`varying vec2 vUV;uniform bool friendly;uniform vec3 tint;
      void main(){
        float x=(vUV.x-.5)*2.;
        float y=vUV.y-.5;
        float body=friendly?length(vec2(x*2.6,max(abs(y+.03)-.19,0.)*6.)):
          length(vec2(x*1.85,y*3.3));
        float core=(1.-smoothstep(.15,.74,body));
        float halo=exp(-body*body*1.7)*.56;
        float envelope=1.-smoothstep(.38,.5,max(abs(vUV.x-.5),abs(y)));
        gl_FragColor=vec4(mix(tint,vec3(1.,.95,.83),core),(core+halo*(1.-core))*envelope);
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
    uniforms:{heat:{value:.7}},
    vertexShader:effectVertex,
    fragmentShader:`uniform float heat;varying vec2 vUV;
      void main(){
        float thrust=clamp((vUV.y-.06)/.86,0.,1.);
        float x=abs(vUV.x-.5)*(2.6+3.8*(1.-thrust));
        float tail=smoothstep(.04,.8,thrust)*(1.-smoothstep(.87,1.,vUV.y));
        float alpha=exp(-x*x*4.)*tail*heat;
        gl_FragColor=vec4(mix(vec3(.075,.43,.72),vec3(.76,.91,1.),thrust),alpha);
        #include <colorspace_fragment>
      }`
  });
  for(const x of [-.125,.125]) {
    const plume=new THREE.Mesh(geometry,material);
    plume.position.set(x,-.025,1.55);
    engine.add(plume);
  }
  return {engine,heat:material.uniforms.heat};
}

export class SceneEffects {
  constructor(scene) {
    this.pose=new THREE.Object3D();
    this.shadow=shadowBatch();
    this.trails=[tracerBatch(true),tracerBatch(false)];
    scene.add(this.shadow,...this.trails);
  }

  begin() {
    this.shadow.count=0;
    for(const batch of this.trails) batch.count=0;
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
      const friendly=bullet.owner==='player',batch=this.trails[friendly?0:1];
      pose.position.set(bullet.x,1.17,-bullet.y);
      pose.rotation.set(0,-Math.atan2(bullet.vx,bullet.vy),0);
      pose.scale.set(friendly?.36:.4,1,friendly?.82:.5);
      pose.updateMatrix();
      batch.setMatrixAt(batch.count++,pose.matrix);
    }
  }

  commit() {
    if(this.shadow.count) this.shadow.instanceMatrix.needsUpdate=true;
    for(const batch of this.trails) if(batch.count) batch.instanceMatrix.needsUpdate=true;
  }
}
