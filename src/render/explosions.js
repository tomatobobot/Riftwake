import * as THREE from 'three';
import {AircraftDebris, MAX_WRECKS} from './aircraft-debris.js';
import {wreckPosition} from './floating-wreckage.js';
import {drift, random} from './particle-motion.js';
import {uploadInstances} from './instance-upload.js';

const MAX_BLASTS=18;
const TAU=Math.PI*2;
const {clamp}=THREE.MathUtils;
const TRAIL_LIFE=.52;
const SHARD_SIZES=[1.65,.75,.34];

const particleVertex=`
attribute vec4 intensity;
varying vec2 vUV;
varying vec4 vIntensity;
void main() {
  vUV=uv;
  vIntensity=intensity;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`;

const puffFragment=`
uniform sampler2D atlas;
uniform float slot;
uniform bool flame;
varying vec2 vUV;
varying vec4 vIntensity;
void main() {
  vec2 p=vUV-.5;
  float age=vIntensity.z,phase=vIntensity.w;
  float curl=sin(p.y*14.+phase+age*5.3)*sin(p.x*10.-phase*.73-age*4.1);
  vec2 flow=vec2(
    sin(p.y*21.+phase+age*8.)+.45*sin(p.x*32.-age*7.),
    cos(p.x*19.-phase+age*6.)+.36*sin(p.y*35.+age*7.)
  );
  vec2 rolled=clamp(vUV+age*(vec2(-p.y,p.x)*curl*.065+flow*(flame?.026:.04)),0.,1.);
  vec4 art=texture2D(atlas,vec2(slot+.012+rolled.x*.476,.022+rolled.y*.956));
  float heat=vIntensity.y;
  vec3 ash=mix(art.rgb*vec3(.83,.92,1.),art.rgb*1.18+vec3(.033,.013,.004),heat);
  vec3 fire=art.rgb*mix(vec3(.88,.49,.20),vec3(1.22,1.08,.92),heat);
  gl_FragColor=vec4(flame ? fire : ash,art.a*vIntensity.x);
  #include <colorspace_fragment>
}`;

const glowFragment=`
varying vec2 vUV;
varying vec4 vIntensity;
void main() {
  vec2 p=(vUV-.5)*2.;
  float d=dot(p,p);
  float edge=1.-smoothstep(.58,1.,d);
  float hot=exp(-d*9.)*vIntensity.y;
  vec3 color=mix(vec3(.74,.127,.017),vec3(1.,.83,.48),hot);
  gl_FragColor=vec4(color,exp(-d*3.4)*edge*vIntensity.x);
  #include <colorspace_fragment>
}`;

function particles(fragmentShader,maxPerBlast,order,uniforms={},blending=THREE.NormalBlending) {
  const limit=maxPerBlast*MAX_BLASTS;
  const geometry=new THREE.PlaneGeometry(1,1);
  geometry.rotateX(-Math.PI/2);
  geometry.setAttribute('intensity',new THREE.InstancedBufferAttribute(new Float32Array(limit*4),4)
    .setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.ShaderMaterial({
    vertexShader:particleVertex,fragmentShader,uniforms,blending,
    transparent:true,depthWrite:false,toneMapped:false
  });
  const mesh=new THREE.InstancedMesh(geometry,material,limit);
  mesh.renderOrder=order;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count=0;
  return mesh;
}

function metalFragments() {
  const material=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.57,metalness:.34,side:THREE.DoubleSide});
  const shapes=[
    [-.52,0,-.29,.29,.12,-.39,.43,-.12,.13, -.52,0,-.29,.43,-.12,.13,-.24,.07,.42],
    [-.23,.04,-.52,.18,.09,-.41,.1,-.07,.60, -.23,.04,-.52,.10,-.07,.60,-.16,.17,.28],
    [-.29,0,-.38,.44,.09,-.01,-.36,.11,.36]
  ];
  return shapes.map(positions=>{
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();
    const mesh=new THREE.InstancedMesh(geometry,material,MAX_BLASTS*3);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count=0;
    return mesh;
  });
}

export class ExplosionEffects {
  constructor(scene,aircraft,atlases,lowPower,surface) {
    this.lowPower=lowPower;
    this.atlases=atlases;
    this.pose=new THREE.Object3D();
    this.trailPoint=new THREE.Vector3();
    this.wreckage=new AircraftDebris(scene,aircraft,surface,lowPower);
    const atlas=this.atlas={value:null};
    this.surfaceLight=particles(glowFragment,1,0,{},THREE.AdditiveBlending);
    this.smoke=particles(puffFragment,8,3,{atlas,slot:{value:.5},flame:{value:false}});
    this.missileSmoke=particles(puffFragment,7,2,{atlas,slot:{value:.5},flame:{value:false}});
    this.wreckSmoke=particles(puffFragment,6,3,{atlas,slot:{value:.5},flame:{value:false}});
    this.flames=particles(puffFragment,5,4,{atlas,slot:{value:0},flame:{value:true}});
    this.wreckFlames=particles(puffFragment,1,4,{atlas,slot:{value:0},flame:{value:true}});
    this.embers=particles(glowFragment,14,5,{},THREE.AdditiveBlending);
    this.debris=metalFragments();
    this.batches=[this.surfaceLight,this.smoke,this.missileSmoke,this.wreckSmoke,this.flames,this.wreckFlames,this.embers,...this.debris];
    this.trail=[];
    this.lastPuff=new WeakMap();
    this.coldMetal=new THREE.Color('#64727b');
    this.hotMetal=new THREE.Color('#ffb77b');
    this.fragmentColor=new THREE.Color();
    scene.add(...this.batches);
  }

  particle(batch,x,y,z,rotation,w,h,alpha,heat,age=0,phase=0) {
    if(alpha<=0) return;
    const pose=this.pose;
    pose.position.set(x,y,z);
    pose.rotation.set(0,rotation,0);
    pose.scale.set(w,1,h);
    pose.updateMatrix();
    const index=batch.count++;
    batch.setMatrixAt(index,pose.matrix);
    batch.geometry.getAttribute('intensity').setXYZW(index,alpha,heat,age,phase);
  }

  drawFire(x,z,size,time,seed,reduced) {
    const flameLife=.31+size*.062;
    const flash=Math.max(0,1-time/.19);
    const spill=size*(1.5+time*3.2);
    this.particle(this.surfaceLight,x,.015,z,0,spill,spill*.87,flash**2*.48,1);
    if(!this.ready) {
      this.particle(this.embers,x,1.7,z,0,size*1.35,size*1.38,flash*.94,1);
      return;
    }
    for(let i=0;i<(reduced || this.lowPower?3:5);i++) {
      const s=seed+i*17.73,age=time-i*.027;
      if(age<0 || age>=flameLife) continue;
      const t=age/flameLife,phase=1-(1-t)**2;
      const start=.18+random(s+2)*.23;
      const speed=2.1+random(s+3)*1.45;
      const spread=i===0?.09:start+(reduced?.1:drift(age,5)*speed);
      const direction=(i===0?0:i*2.4)+random(s+4)*.95;
      const scale=size*(i===0?1:.62+random(s+5)*.28)*(.81+phase*.83);
      const fade=(1-t)**1.33;
      this.particle(this.flames,x+Math.cos(direction)*spread*size,1.75+i*.035,
        z+Math.sin(direction)*spread*size,random(s)*TAU+age*.9,scale,scale*.92,fade*.94,1-phase*.46,
        reduced?0:t,random(s+8)*TAU);
    }
  }

  drawSmoke(x,z,size,time,seed,reduced) {
    if(!this.ready) return;
    for(let i=0;i<(reduced || this.lowPower?4:8);i++) {
      const s=seed+i*13.29,age=time-.055-i*.053;
      if(age<=0) continue;
      const lifetime=.79+random(s+2)*.37+size*.13;
      if(age>=lifetime) continue;
      const t=age/lifetime,angle=random(s)*TAU;
      const rise=drift(age,3.2),wind=reduced?.23:1;
      const outward=(.48+random(s+1)*1.94)*rise*size;
      const radius=size*(.56+random(s+3)*.51)*(.63+Math.sqrt(t)*1.37);
      const opacity=Math.min(1,age/.15)*(1-t)**1.38;
      const px=x+Math.cos(angle)*outward*wind+age*.89*wind;
      const pz=z+Math.sin(angle)*outward*wind+age*.53*wind;
      this.particle(this.smoke,px,1.4+age*.35,pz,angle+age*.63*wind,
        radius,radius*(.86+random(s+4)*.3),opacity*.72,Math.max(0,1-age/.42),
        reduced?0:t,random(s+8)*TAU);
    }
  }

  drawDebris(x,z,size,time,seed,count,landingSplashes) {
    const pose=this.pose;
    const first=Math.floor(random(seed+8)*this.debris.length);
    for(let i=0;i<count;i++) {
      const s=seed+i*9.79,angle=random(s)*TAU;
      const throwSpeed=(2.3+random(s+2)*4.2)*Math.sqrt(size);
      const lift=1.8+random(s+3)*2.4;
      const y=1.05+lift*time-4.2*time*time;
      const scale=size*SHARD_SIZES[i%SHARD_SIZES.length];
      const w=scale*(.12+random(s+4)*.132);
      const zReach=scale*(.09+random(s+5)*.25);
      if(y<.05) {
        const {ripples}=this.wreckage;
        if(landingSplashes && ripples.impacts<ripples.impactLimit/3) {
          // Solve the shard's height at water entry to keep the splash anchored.
          const contact=(lift+Math.sqrt(lift*lift+16.8))/8.4;
          const distance=.08+drift(contact,1.9)*throwSpeed;
          const width=Math.sqrt(w*zReach);
          ripples.drawImpact({x:x+Math.cos(angle)*distance,z:z+Math.sin(angle)*distance,width,
            force:Math.min(.49,.14+width*.55),heading:Math.PI*.5-angle,stretch:1.42,seed:s},time-contact,false);
        }
        continue;
      }
      const spread=.08+drift(time,1.9)*throwSpeed;
      pose.position.set(x+Math.cos(angle)*spread,y,z+Math.sin(angle)*spread);
      pose.rotation.set(s+time*(7+random(s+6)*10),angle+time*4.6,s*.41+time*(4+random(s+7)*9));
      pose.scale.set(w,w,zReach);
      pose.updateMatrix();
      const batch=this.debris[(i+first)%this.debris.length];
      const index=batch.count++;
      batch.setMatrixAt(index,pose.matrix);
      this.fragmentColor.copy(this.coldMetal).lerp(this.hotMetal,Math.max(0,1-time/.26)*.65);
      batch.setColorAt(index,this.fragmentColor);
    }
  }

  drawWreckTrail(path,time) {
    const point=this.trailPoint;
    const puffs=this.lowPower?3:6;
    for(let i=0;i<puffs;i++) {
      const age=.047+i*.064,emitted=time-age;
      if(emitted<.13 || emitted>.77) continue;
      wreckPosition(path,emitted,false,point);
      if(point.y<.06) continue;
      const swell=.29+age*1.35,opacity=(1-age/.46)**1.35*.66;
      this.particle(this.wreckSmoke,point.x+age*.48,point.y+age*.42,point.z+age*.12,path.seed+i*.87,
        swell,swell*1.28,opacity,.41*(1-age/.46),age/.46,path.seed+i);
    }
    const burn=1-Math.abs(time-.30)/.17;
    if(burn<=0) return;
    wreckPosition(path,time,false,point);
    if(point.y<.06) return;
    const width=.34+burn*.21;
    this.particle(this.wreckFlames,point.x,point.y+.1,point.z,path.seed+time,width,width*.88,
      burn*.86,.93,time,path.seed);
  }

  drawEmbers(x,z,size,time,seed,reduced) {
    const count=reduced || this.lowPower?6:13;
    for(let i=0;i<count;i++) {
      const s=seed+i*7.67;
      const burn=.29+random(s+1)*.52;
      if(time>=burn) continue;
      const fade=1-time/burn,angle=random(s)*TAU;
      const speed=(2.3+random(s+2)*6.4)*Math.sqrt(size)*(reduced?.54:1);
      const spread=.06+drift(time,2.6)*speed;
      const stretch=size*(.18+random(s+3)*.23)*fade;
      const glow=size*(.08+random(s+4)*.1);
      this.particle(this.embers,x+Math.cos(angle)*spread,2.2,z+Math.sin(angle)*spread,
        Math.PI*.5-angle,glow,glow+stretch,fade*.94,fade);
    }
  }

  drawMissileSmoke(mission,afterward,reduced) {
    if(this.flight!==mission || reduced) {
      this.flight=mission;
      this.trail.length=0;
    }
    if(!mission || !this.ready || reduced) return;
    const time=mission.time+afterward;
    if(mission.status==='playing') for(const missile of mission.bullets.active) {
      const flight=missile.guidance;
      if(!flight || time-(this.lastPuff.get(flight) ?? -Infinity)<(this.lowPower?.055:.029)) continue;
      this.lastPuff.set(flight,time);
      const x=missile.x-Math.sin(flight.heading)*.63,z=-missile.y+Math.cos(flight.heading)*.63;
      this.trail.push({x,z,time,seed:x*9.1+z*1.7+time*3.7});
    }
    const limit=this.missileSmoke.instanceMatrix.count;
    while(this.trail.length && (time-this.trail[0].time>=TRAIL_LIFE || this.trail.length>limit)) this.trail.shift();
    for(const cloud of this.trail) {
      const age=time-cloud.time,t=age/TRAIL_LIFE;
      const size=.46+.52*t;
      this.particle(this.missileSmoke,cloud.x+age*.27,1.15,cloud.z+age*.19,cloud.seed+age*.4,
        size,size*1.35,(1-t)**1.35*.46,Math.max(0,1-t*5)*.64,t,cloud.seed);
    }
  }

  draw(mission,afterward,reduced) {
    if(mission && !this.ready) {
      this.atlas.value=this.atlases.get('explosion') ?? null;
      this.ready=Boolean(this.atlas.value);
    }
    for(const batch of this.batches) batch.count=0;
    this.wreckage.begin();
    this.drawMissileSmoke(mission,afterward,reduced);
    const effects=mission?.effects ?? [];
    const blastLimit=this.lowPower?10:MAX_BLASTS,wreckLimit=this.lowPower?4:MAX_WRECKS;
    const water=this.wreckage.hasWater(mission);
    let visible=0,wrecks=0;
    for(let i=effects.length-1;i>=0 && visible<blastLimit;i--) {
      const event=effects[i];
      const missile=event.kind==='missileBlast';
      if((!missile && event.kind!=='blast') || event.age<=afterward) continue;
      visible++;
      const time=clamp(event.life-event.age+afterward,0,event.life);
      const {x,y}=event,z=-y;
      const size=event.size*(missile?.78:event.airframe?.89:1);
      const seed=x*2.173+z*3.711+(event.startedAt ?? 0)*5.431;
      const wreckTime=mission.time-event.startedAt+afterward;
      const wreck=event.airframe && wrecks<wreckLimit?this.wreckage.draw(event,wreckTime,reduced,mission.routeId):null;
      if(wreck) {
        wrecks++;
        if(this.ready && !reduced) this.drawWreckTrail(wreck,wreckTime);
      }
      this.drawFire(x,z,size,time,seed,reduced);
      this.drawSmoke(x,z,size,time,seed+3,reduced);
      if(!reduced && !missile) {
        this.drawDebris(x,z,wreck?size*.8:size,time,seed+11,this.lowPower || wreck?3:9,water && Boolean(event.airframe));
      }
      this.drawEmbers(x,z,size,time,seed+21,reduced);
    }

    this.wreckage.drawFloating(mission,(mission?.time ?? 0)+afterward,reduced);
    this.wreckage.finish();
    for(const batch of this.batches) if(batch.count) {
      uploadInstances(batch.instanceMatrix,batch.count);
      uploadInstances(batch.geometry.getAttribute('intensity'),batch.count);
      uploadInstances(batch.instanceColor,batch.count);
    }
  }
}
