import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {FIELD} from './mission.js';
import {createModels} from './models.js';
import {AircraftArt} from './aircraft-art.js';

const {halfWidth:W,halfHeight:H}=FIELD;
const CAP=740;
const pose=new THREE.Object3D();
const seaUrl=new URL('../assets/storm-coast.jpg',import.meta.url).href;

const oceanVertex=`varying vec2 vUV; void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const instancedVertex=`varying vec2 vUV;void main(){
  vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`;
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

function shadowBatch() {
  const shape=new THREE.PlaneGeometry(1,1);
  shape.rotateX(-Math.PI/2);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:instancedVertex,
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
    vertexShader:instancedVertex,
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
  const mesh=new THREE.InstancedMesh(shape,material,CAP);
  mesh.count=0;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

function jetExhaust() {
  const engine=new THREE.Group();
  const geometry=new THREE.PlaneGeometry(.31,.75);
  geometry.rotateX(-Math.PI/2);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{heat:{value:.7}},
    vertexShader:oceanVertex,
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

export class OceanScene {
  constructor(canvas,onTextureLoad) {
    const r=this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
    r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.12;
    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color('#16343e');
    this.camera=new THREE.OrthographicCamera(-W,W,H,-H,.1,70);
    this.camera.position.set(0,31,0);this.camera.up.set(0,0,-1);this.camera.lookAt(0,0,0);
    const environment=new RoomEnvironment();
    const reflections=new THREE.PMREMGenerator(r);
    this.scene.environment=reflections.fromScene(environment,.085,{size:64}).texture;
    this.scene.environmentIntensity=.54;
    environment.dispose();reflections.dispose();
    const sun=new THREE.DirectionalLight('#ffead3',2.5);sun.position.set(-7,9,-6);
    const rim=new THREE.DirectionalLight('#a8d5ee',1.25);rim.position.set(5,5,7);
    this.scene.add(new THREE.HemisphereLight('#d7e9ef','#33515a',1.24),sun,rim);
    this.ocean=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({
      uniforms:{coast:{value:null},time:{value:0},menu:{value:1},crop:{value:1}},vertexShader:oceanVertex,fragmentShader:oceanFragment
    }));
    this.ocean.rotation.x=-Math.PI/2;this.ocean.position.y=-.05;this.scene.add(this.ocean);
    this.ocean.visible=false;
    const anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy());
    new THREE.TextureLoader().load(seaUrl,sea=>{
      sea.colorSpace=THREE.SRGBColorSpace;
      sea.anisotropy=anisotropy;
      this.ocean.material.uniforms.coast.value=sea;
      this.ocean.visible=true;
      onTextureLoad();
    });
    this.models=createModels();this.templates=new Map();this.live=new Map();this.pool=new Map();
    this.aircraft=new AircraftArt(this.models,anisotropy,onTextureLoad);
    this.player=this.aircraft.create('player');this.boss=this.models.bossPlatform();
    this.exhaust=jetExhaust();this.player.add(this.exhaust.engine);
    this.rescue=this.models.raft();this.drone=this.models.aircraft('drone');this.supply=this.models.container();
    this.scene.add(this.player,this.boss,this.rescue,this.drone,this.supply);
    this.shadow=shadowBatch();
    this.scene.add(this.shadow);
    this.trails=[tracerBatch(true),tracerBatch(false)];
    this.trails.forEach(b=>this.scene.add(b));
    this.worldW=W;
    this.reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }
  resize(w,h) {
    const aspect=w/Math.max(1,h),halfH=Math.max(H,W/aspect);
    this.worldH=halfH;this.worldW=halfH*aspect;
    this.previewScale=3.48*Math.min(1,h/500);
    this.previewZ=-halfH*(h<450?.19:.08);
    this.pixelRatio=Math.min(globalThis.devicePixelRatio || 1,2.5,Math.sqrt(1600000/Math.max(1,w*h)));
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w,h,false);
    Object.assign(this.camera,{left:-this.worldW,right:this.worldW,top:halfH,bottom:-halfH});
    this.camera.updateProjectionMatrix();this.ocean.scale.set(this.worldW*2.012,halfH*2.012,1);
    this.ocean.material.uniforms.crop.value=Math.min(1,aspect*1.58+.06);
  }
  actor(type,id) {
    const current=this.live.get(id);
    if(current) return current.mesh;
    let pool=this.pool.get(type);
    if(!pool) {pool=[];this.pool.set(type,pool);}
    let model=this.templates.get(type);
    if(!model) {model=type==='turret'?this.models.turret():this.aircraft.create(type);this.templates.set(type,model);}
    const mesh=pool.pop() || model.clone();this.scene.add(mesh);this.live.set(id,{mesh,pool});return mesh;
  }
  shadowAt(mesh,width,length) {
    const {position,rotation,scale}=mesh;
    pose.position.set(position.x+scale.x*.23,.01,position.z+scale.x*.19);
    pose.rotation.set(0,rotation.y,0);
    pose.scale.set(width*scale.x,1,length*scale.z);
    pose.updateMatrix();
    this.shadow.setMatrixAt(this.shadow.count++,pose.matrix);
  }
  draw(session,mode,elapsed) {
    const playing=Boolean(session) && mode!=='hangar' && mode!=='records' && mode!=='ready';
    const time=playing?session.time:elapsed*.32;
    this.ocean.material.uniforms.time.value=time;this.ocean.material.uniforms.menu.value=playing?0:.73;
    const p=session?.player;
    this.player.visible=!(playing && p.hull===0);
    this.player.scale.setScalar(playing?.79:this.previewScale);
    this.player.position.set(playing?p.x:0,playing?1.23:2.6,playing?-p.y:this.previewZ);
    const sway=this.reduced?0:Math.sin(elapsed*.9);
    this.player.rotation.set(playing?0:.065+sway*.014,playing?0:-.52+sway*.039,playing?p.bank:.12+sway*.037,'YXZ');
    if(playing && p.invuln>0 && p.lastDamage==='hull' && !this.reduced) this.player.visible &&= Math.floor(p.invuln*12)%2===0;
    this.exhaust.engine.visible=playing && this.aircraft.ready;
    if(this.exhaust.engine.visible) {
      this.exhaust.heat.value=.64+Math.abs(p.bank)*.19+(p.boost>0?.13:0)-(this.reduced?0:.07*Math.sin(time*26)**2);
    }
    this.shadow.count=0;
    if(this.player.visible) this.shadowAt(this.player,2.95,3.15);
    const current=new Set();
    if(playing) for(const enemy of session.enemies) {
      if(enemy.dead) continue;
      current.add(enemy.id);
      const mesh=this.actor(enemy.type,enemy.id);
      mesh.position.set(enemy.x,enemy.type==='turret'?.15:1.14,-enemy.y);
      mesh.rotation.set(0,Math.PI+enemy.bank*.51,enemy.bank*.42,'YXZ');
      mesh.scale.setScalar(enemy.type==='gunship'?1.08:.73);
      this.shadowAt(mesh,enemy.type==='turret'?2.1:2.5,2.75);
    }
    for(const [id,{mesh,pool}] of this.live) if(!current.has(id)) {
      mesh.removeFromParent();this.live.delete(id);pool.push(mesh);
    }
    const boss=playing?session.boss:null;
    this.boss.visible=Boolean(boss);
    if(boss) {
      this.boss.position.set(boss.x,.58,-boss.y);
      this.boss.userData.parts.forEach((part,i)=>{part.visible=!boss.parts[i].dead;});
      this.shadowAt(this.boss,8.6,3.6);
    }
    const rescue=playing?session.rescue:null,drop=playing?session.supply:null;
    this.rescue.visible=rescue?.state==='waiting';this.drone.visible=rescue?.state==='flight';
    if(this.rescue.visible) {this.rescue.position.set(rescue.x,.18,-rescue.y);this.rescue.rotation.y=time*.28;}
    if(this.drone.visible) {this.drone.position.set(rescue.x,.78,-rescue.y);this.drone.rotation.y=2.4;}
    this.supply.visible=drop?.state==='falling';
    if(this.supply.visible) {
      this.supply.position.set(drop.x,.19+Math.max(0,.75-drop.age)*1.4,-drop.y);this.supply.rotation.y=time*.71;
    }
    if(this.shadow.count) this.shadow.instanceMatrix.needsUpdate=true;
    for(const batch of this.trails) batch.count=0;
    if(playing) for(const b of session.bullets.active) {
      const friendly=b.owner==='player',batch=this.trails[friendly?0:1];
      pose.position.set(b.x,1.17,-b.y);
      pose.rotation.set(0,-Math.atan2(b.vx,b.vy),0);
      pose.scale.set(friendly?.36:.4,1,friendly?.82:.5);
      pose.updateMatrix();
      batch.setMatrixAt(batch.count++,pose.matrix);
    }
    for(const batch of this.trails) if(batch.count) batch.instanceMatrix.needsUpdate=true;
    this.renderer.render(this.scene,this.camera);
  }
}
