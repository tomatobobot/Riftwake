import * as THREE from 'three';
import {PROJECTILE_LIFE} from '../game/rules.js';
import {createTracerBatch, TRACERS} from './tracers.js';
import {uploadInstances} from './instance-upload.js';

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

export function jetExhaust() {
  const engine=new THREE.Group();
  const geometry=new THREE.PlaneGeometry(.31,.75);
  geometry.rotateX(-Math.PI/2);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{heat:{value:.7},overloaded:{value:false},tint:{value:new THREE.Color(.075,.43,.72)}},
    vertexShader:effectVertex,
    fragmentShader:`uniform float heat;uniform bool overloaded;uniform vec3 tint;varying vec2 vUV;
      void main(){
        float thrust=clamp((vUV.y-.06)/.86,0.,1.);
        float x=abs(vUV.x-.5)*(2.6+3.8*(1.-thrust));
        float tail=smoothstep(.04,.8,thrust)*(1.-smoothstep(.87,1.,vUV.y));
        float alpha=exp(-x*x*4.)*tail*heat;
        vec3 cool=mix(tint,vec3(.76,.91,1.),thrust);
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
  return {engine,...material.uniforms};
}

export function ringDrive() {
  const geometry=new THREE.PlaneGeometry(2.94,2.94);
  geometry.rotateX(-Math.PI/2);
  const uniforms={clock:{value:0},power:{value:.4}};
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,
    uniforms,vertexShader:effectVertex,
    fragmentShader:`uniform float clock,power;varying vec2 vUV;
      void main(){
        vec2 p=(vUV-.5)*2.;
        float r=length(p),angle=atan(p.y,p.x);
        float arc=.23+.77*pow(.5+.5*cos(angle*3.-clock*2.6),3.);
        float rim=1.-smoothstep(.009,.093,abs(r-.69));
        float corona=1.-smoothstep(.04,.2,abs(r-.72));
        gl_FragColor=vec4(.055,.72,1.,(arc*rim*.58+corona*.15)*power);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(0,.036,.045);
  mesh.visible=false;
  mesh.renderOrder=2;
  return {mesh,...uniforms};
}

export function propellerWash() {
  const engine=new THREE.Group();
  const geometry=new THREE.PlaneGeometry(.68,.68);
  geometry.rotateX(-Math.PI/2);
  const clock={value:0};
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,uniforms:{clock},vertexShader:effectVertex,
    fragmentShader:`uniform float clock;varying vec2 vUV;
      void main(){
        vec2 p=(vUV-.5)*2.;
        float r=length(p),angle=atan(p.y,p.x);
        float disc=smoothstep(.18,.37,r)*(1.-smoothstep(.77,.98,r));
        float sweep=.22+.19*pow(.5+.5*sin(angle*4.+clock*58.),3.);
        float rim=smoothstep(.71,.89,r)*(1.-smoothstep(.9,.98,r));
        gl_FragColor=vec4(.67,.75,.74,disc*sweep*.44+rim*.14);
      }`
  });
  for(const x of [-.54,.54]) {
    const rotor=new THREE.Mesh(geometry,material);
    rotor.position.set(x,.04,-.65);
    rotor.renderOrder=2;
    engine.add(rotor);
  }
  return {engine,clock};
}

export class SceneEffects {
  constructor(scene) {
    this.pose=new THREE.Object3D();
    this.shadow=shadowBatch();
    this.projectileArt={atlas:{value:null},artReady:{value:false}};
    this.trails=Object.fromEntries(Object.entries(TRACERS).map(([style,spec])=>[
      style,createTracerBatch(spec,this.projectileArt)
    ]));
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

  addTracers(bullets,time,halfWidth,halfHeight,atlas) {
    const pose=this.pose;
    if(atlas && !this.projectileArt.artReady.value) {
      this.projectileArt.atlas.value=atlas;
      this.projectileArt.artReady.value=true;
    }
    for(const batch of this.batches) batch.material.uniforms.clock.value=time;
    for(const bullet of bullets) {
      const hostileStyle=bullet.style==='strike' || bullet.style==='enemyMissile' || bullet.style==='ionEnemy';
      const style=bullet.owner==='player'?(bullet.style ?? 'focus'):hostileStyle?bullet.style:'hostile';
      const {width,length,body}=TRACERS[style];
      if(Math.abs(bullet.x)>halfWidth+length || Math.abs(bullet.y)>halfHeight+length) continue;
      const batch=this.trails[style];
      pose.position.set(bullet.x,1.17,-bullet.y);
      pose.rotation.set(0,-Math.atan2(bullet.vx,bullet.vy),0);
      const life=bullet.owner==='player'?PROJECTILE_LIFE.player:PROJECTILE_LIFE.hostile;
      const age=bullet.guidance?.age ?? Math.max(0,life-bullet.life);
      const reach=bullet.guidance?length:Math.min(length,Math.max(body*1.17,.24+age*Math.hypot(bullet.vx,bullet.vy)));
      pose.scale.set(width,1,reach);
      pose.updateMatrix();
      const index=batch.count++;
      batch.setMatrixAt(index,pose.matrix);
      const originX=bullet.x-bullet.vx*age,originY=bullet.y-bullet.vy*age;
      batch.geometry.getAttribute('flight').setXY(index,originX*2.7+originY*.61,reach);
    }
  }

  commit() {
    uploadInstances(this.shadow.instanceMatrix,this.shadow.count);
    for(const batch of this.batches) if(batch.count) {
      uploadInstances(batch.instanceMatrix,batch.count);
      uploadInstances(batch.geometry.getAttribute('flight'),batch.count);
    }
  }
}
