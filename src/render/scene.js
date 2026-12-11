import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {aircraftImageId, bossAtlasNames} from '../assets.js';
import {FIELD} from '../game/rules.js';
import {wingPositions} from '../game/air-support.js';
import {AircraftArt, enemyFlightScale, PLAYER_FLIGHT_SCALE} from './aircraft-art.js';
import {createBossAppearance, disposeBossVisual} from './boss-surface.js';
import {jetExhaust, propellerWash, ringDrive, SceneEffects} from './effects.js';
import {ExplosionEffects} from './explosions.js';
import {createFinalBossVisual, poseFinalBoss} from './final-boss.js';
import {createModels} from './models.js';
import {createOcean} from './ocean.js';
import {PickupArt} from './pickup-art.js';
import {SweepBeamVisual} from './sweep-beam.js';

const {halfWidth:W,halfHeight:H}=FIELD;
const EXHAUST={
  player:[[-.125,1.55],[.125,1.55]],
  scout:[[0,1.49]],
  heavy:[],
  wing:[[-.19,.63],[.19,.63]],
  tender:[],
  manta:[[-.67,.95],[.67,.95]],
  coastalScout:[[0,1.44]],
  frostManta:[],
  lark:[[-.16,1.21],[.16,1.21]],
  thunder:[[-.31,1.12],[.31,1.12]],
  petrel:[[-.41,.39],[.41,.39]],
  kite:[[0,1.44]],shade:[[-.26,1.1],[.26,1.1]],bulwark:[[-.64,.95],[.64,.95]],
  corona:[],prism:[[-.69,.98],[.69,.98]],crescent:[[-.65,1.17],[.65,1.17]],monolith:[[0,1.35]],
  comet:[[-.11,1.17],[.11,1.17]],harpoon:[[-.5,.93],[.5,.93]]
};
const THRUST_TINT={prism:'#8e52ff',crescent:'#765bf3',monolith:'#ff9d3c',comet:'#9165ff',harpoon:'#ffb653'};
const PROPELLERS={heavy:[.54,-.65],tender:[.95,-.15],frostManta:[.55,-.66]};

function lightScene(scene,renderer,lowPower) {
  if(!lowPower) {
    const environment=new RoomEnvironment();
    const reflections=new THREE.PMREMGenerator(renderer);
    scene.environment=reflections.fromScene(environment,.085,{size:64}).texture;
    scene.environmentIntensity=.54;
    environment.dispose();
    reflections.dispose();
  }

  const sun=new THREE.DirectionalLight('#ffead3',2.5);
  sun.position.set(-7,9,-6);
  const rim=new THREE.DirectionalLight('#a8d5ee',1.25);
  rim.position.set(5,5,7);
  scene.add(new THREE.HemisphereLight('#d7e9ef','#33515a',1.24),sun,rim);
}

export class OceanScene {
  constructor(canvas,invalidate,budget,atlases) {
    this.budget=budget;
    this.atlases=atlases;
    const {lowPower}=budget;
    const r=this.renderer=new THREE.WebGLRenderer({
      canvas,antialias:!lowPower,alpha:false,powerPreference:lowPower?'low-power':'high-performance'
    });
    r.outputColorSpace=THREE.SRGBColorSpace;
    r.toneMapping=THREE.ACESFilmicToneMapping;
    r.toneMappingExposure=1.12;

    this.scene=new THREE.Scene();
    this.scene.background=new THREE.Color('#16343e');
    this.camera=new THREE.OrthographicCamera(-W,W,H,-H,.1,70);
    this.camera.position.set(0,31,0);
    this.camera.up.set(0,0,-1);
    this.camera.lookAt(0,0,0);
    lightScene(this.scene,r,lowPower);

    const anisotropy=Math.min(lowPower?2:8,r.capabilities.getMaxAnisotropy());
    this.ocean=createOcean(anisotropy,invalidate,lowPower,texture=>r.initTexture(texture));
    this.scene.add(this.ocean.mesh);
    this.models=createModels();
    this.templates=new Map();
    this.live=new Map();
    this.pool=new Map();
    this.currentActors=new Set();

    this.aircraft=new AircraftArt(this.models,atlases);
    this.player=new THREE.Group();
    this.playerBodies=new Map();
    this.wingmen=[];
    this.exhaust=jetExhaust();
    this.ringDrive=ringDrive();
    this.propellers=propellerWash();
    this.player.add(this.exhaust.engine,this.propellers.engine,this.ringDrive.mesh);
    this.rescue=this.models.raft();
    this.drone=this.models.aircraft('drone');
    this.supply=this.models.container();
    this.scene.add(this.player,this.rescue,this.drone,this.supply);

    this.effects=new SceneEffects(this.scene);
    this.explosions=new ExplosionEffects(this.scene,this.aircraft,atlases,lowPower,this.ocean.surfaceUniforms);
    this.pickupArt=new PickupArt(this.scene);
    this.sweep=new SweepBeamVisual(this.scene);
    this.worldW=W;
    this.reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  }

  resize(w,h) {
    this.width=w;
    this.height=h;
    const aspect=w/Math.max(1,h),halfH=Math.max(H,W/aspect);
    this.worldH=halfH;
    this.worldW=halfH*aspect;
    this.previewScale=3.48*Math.min(1,h/500);
    this.previewZ=-halfH*(h<450?.19:.08);
    this.updateResolution();
    Object.assign(this.camera,{left:-this.worldW,right:this.worldW,top:halfH,bottom:-halfH});
    this.camera.updateProjectionMatrix();
    this.ocean.resize(this.worldW,halfH);
  }

  updateResolution() {
    const {width,height}=this;
    const ratio=this.budget.worldRatio(width,height,globalThis.devicePixelRatio || 1);
    this.renderer.setDrawingBufferSize(width,height,ratio);
  }

  actor(type,id) {
    const current=this.live.get(id);
    if(current) return current.mesh;
    let pool=this.pool.get(type);
    if(!pool) {
      pool=[];
      this.pool.set(type,pool);
    }
    let model=this.templates.get(type);
    if(!model) {
      model=type==='turret'?this.models.turret():this.aircraft.create(type);
      this.templates.set(type,model);
    }
    const mesh=pool.pop() || model.clone();
    this.scene.add(mesh);
    this.live.set(id,{mesh,pool});
    return mesh;
  }

  selectPlayer(kind) {
    if(this.playerKind===kind) return;
    this.playerBody?.removeFromParent();
    if(!this.playerBodies.has(kind)) this.playerBodies.set(kind,this.aircraft.create(kind));
    this.playerBody=this.playerBodies.get(kind);
    this.player.add(this.playerBody);
    this.exhaust.engine.children.forEach((plume,index)=>{
      const mount=EXHAUST[kind][index];
      plume.visible=Boolean(mount);
      if(mount) plume.position.set(mount[0],-.025,mount[1]);
    });
    const tint=THRUST_TINT[kind];
    if(tint) this.exhaust.tint.value.set(tint);
    else this.exhaust.tint.value.setRGB(.075,.43,.72);
    const rotor=PROPELLERS[kind];
    if(rotor) this.propellers.engine.children.forEach((mesh,i)=>mesh.position.set((i?1:-1)*rotor[0],.04,rotor[1]));
    this.playerKind=kind;
  }

  drawPlayer(player,elapsed,time,route) {
    this.selectPlayer(aircraftImageId(player?.aircraft ?? 'player',route));
    this.player.visible=player?.hull!==0;
    this.player.scale.setScalar(player ? PLAYER_FLIGHT_SCALE : this.previewScale);
    this.player.position.set(player?player.x:0,player?1.23:2.6,player?-player.y:this.previewZ);
    const sway=this.reduced?0:Math.sin(elapsed*.9);
    this.player.rotation.set(player?0:.065+sway*.014,player?0:-.52+sway*.039,player?player.bank:.12+sway*.037,'YXZ');
    if(player?.invuln>0 && player.lastDamage==='hull' && !this.reduced) {
      this.player.visible &&= Math.floor(player.invuln*12)%2===0;
    }
    const ready=this.aircraft.isReady(this.playerKind);
    const propellerPlane=Boolean(PROPELLERS[this.playerKind]);
    this.propellers.engine.visible=propellerPlane && ready && !this.reduced;
    this.propellers.clock.value=time;
    const ring=this.playerKind==='corona';
    this.ringDrive.mesh.visible=Boolean(player) && ready && ring;
    if(this.ringDrive.mesh.visible) {
      this.ringDrive.clock.value=this.reduced?0:time;
      this.ringDrive.power.value=player.overdrive>0?.95:.39+player.charge/player.grazeGoal*.34;
    }
    this.exhaust.engine.visible=Boolean(player) && ready && !propellerPlane && !ring;
    if(this.exhaust.engine.visible) {
      this.exhaust.overloaded.value=player.overdrive>0;
      this.exhaust.heat.value=(this.exhaust.overloaded.value || player.phase) ? .96 :
        .64+Math.abs(player.bank)*.19+(player.boost>0?.13:0)-(this.reduced?0:.07*Math.sin(time*26)**2);
    }
    if(this.player.visible) this.effects.addShadow(this.player,2.95,3.15);
  }

  drawEnemies(enemies,time,route) {
    const current=this.currentActors;
    current.clear();
    for(const enemy of enemies) {
      if(enemy.dead || Math.abs(enemy.x)>this.worldW+2 || Math.abs(enemy.y)>this.worldH+2) continue;
      current.add(enemy.id);
      const mesh=this.actor(aircraftImageId(enemy.type,route),enemy.id);
      mesh.position.set(enemy.x,enemy.type==='turret'?.15:1.14,-enemy.y);
      const reaction=this.reduced?0:Math.max(0,1-(time-(enemy.hitAt ?? -Infinity))/.12)**2;
      const yaw=enemy.type==='turret'?Math.PI:-enemy.heading;
      mesh.rotation.set(reaction*.12,yaw,enemy.bank*.67+reaction*(enemy.hitSide ?? 1)*.17,'YXZ');
      mesh.scale.setScalar(enemyFlightScale(enemy.type));
      this.effects.addShadow(mesh,enemy.type==='turret'?2.1:2.5,2.75);
    }
    for(const [id,{mesh,pool}] of this.live) {
      if(current.has(id)) continue;
      mesh.removeFromParent();
      this.live.delete(id);
      pool.push(mesh);
    }
  }

  drawBoss(boss,route,aftermath) {
    if(!boss) {
      if(this.bossModel) this.bossModel.visible=false;
      return;
    }
    const key=`${route}:${boss.final}`;
    if(this.bossAppearanceKey!==key) {
      if(this.bossModel) disposeBossVisual(this.bossModel);
      this.bossAppearance=createBossAppearance(route,boss.final);
      this.bossAppearanceKey=key;
      this.bossModel=boss.final?createFinalBossVisual(this.bossAppearance):this.models.bossPlatform(this.bossAppearance);
      this.scene.add(this.bossModel);
    }
    const model=this.bossModel,art=this.bossAppearance.art;
    const atlas=this.atlases.get(bossAtlasNames[route]);
    if(atlas && !art.armorReady.value) {
      art.armorAtlas.value=atlas;
      art.armorReady.value=true;
    }
    model.visible=true;
    if(boss.final) {
      poseFinalBoss(model,boss,this.reduced,aftermath);
      this.effects.addShadow(model,10.2,6.6);
      return;
    }
    model.position.set(boss.x,.58,-boss.y);
    model.userData.parts.forEach((part,i)=>{part.visible=!boss.parts[i].dead;});
    this.effects.addShadow(model,8.6,3.6);
  }

  drawObjectives({rescue,supply:drop,jammer,cache,route,challenge}={},time) {
    const capsule=route?.surface==='mars' || route?.surface==='orbit';
    const waiting=rescue?.state==='waiting';
    if(capsule && waiting && !this.rescueCapsule) {
      this.rescueCapsule=this.models.rescueCapsule();
      this.scene.add(this.rescueCapsule);
    }
    this.rescue.visible=waiting && !capsule;
    if(this.rescueCapsule) this.rescueCapsule.visible=waiting && capsule;
    this.drone.visible=rescue?.state==='flight';
    this.supply.visible=drop?.state==='falling';
    if(waiting) {
      const beacon=capsule?this.rescueCapsule:this.rescue;
      beacon.position.set(rescue.x,capsule?.05:.18,-rescue.y);
      beacon.rotation.y=capsule?.32:time*.28;
    }
    if(this.drone.visible) {
      this.drone.position.set(rescue.x,.78,-rescue.y);
      this.drone.rotation.y=2.4;
    }
    if(this.supply.visible) {
      this.supply.position.set(drop.x,.19+Math.max(0,.75-drop.age)*1.4,-drop.y);
      this.supply.rotation.y=time*.71;
    }
    if(jammer && !jammer.dead && !this.jammerTower) {
      this.jammerTower=this.models.jammerTower();
      this.scene.add(this.jammerTower);
    }
    if(this.jammerTower) this.jammerTower.visible=Boolean(jammer && !jammer.dead);
    if(this.jammerTower?.visible) {
      this.jammerTower.position.set(jammer.x,.09,-jammer.y);
      this.jammerTower.userData.head.rotation.y=this.reduced?.55:time*.98;
      if(this.jammerLocked!==jammer.locked) {
        this.jammerLocked=jammer.locked;
        this.jammerTower.userData.lamp.color.set(jammer.locked?'#88c8db':'#ffb879');
      }
      this.effects.addShadow(this.jammerTower,2.1,2.2);
    }
    if(cache && !cache.dead && !this.cacheModel) {
      this.cacheModel=this.models.container(true);
      this.cacheModel.scale.setScalar(1.65);
      this.cacheModel.rotation.y=.16;
      this.scene.add(this.cacheModel);
    }
    if(this.cacheModel) this.cacheModel.visible=Boolean(cache && !cache.dead);
    if(this.cacheModel?.visible) {
      this.cacheModel.position.set(cache.x,.07,-cache.y);
      this.effects.addShadow(this.cacheModel,1.95,1.5);
    }
    const battery=challenge?.kind==='artillery'?challenge.parts[0]:null;
    const transmitting=Boolean(battery && !battery.dead);
    if(transmitting && !this.artilleryBeacon) {
      this.artilleryBeacon=this.models.jammerTower();
      this.artilleryBeacon.scale.setScalar(.86);
      this.artilleryBeacon.userData.lamp.color.set('#ff905a');
      this.scene.add(this.artilleryBeacon);
    }
    if(this.artilleryBeacon) this.artilleryBeacon.visible=transmitting;
    if(transmitting) {
      const beacon=this.artilleryBeacon;
      const lock=challenge.lock;
      beacon.position.set(battery.x,.08,-battery.y);
      beacon.userData.head.rotation.y=lock?Math.atan2(battery.y-lock.y,lock.x-battery.x):this.reduced?0:time*.76;
      this.effects.addShadow(beacon,1.9,1.9);
    }
  }

  drawWingmen(player) {
    const visible=Boolean(player?.wingmen && player.hull);
    if(visible && !this.wingmen.length) {
      this.wingmen=[this.aircraft.create('scout'),this.aircraft.create('scout')];
      this.scene.add(...this.wingmen);
    }
    const positions=visible?wingPositions(player):[];
    this.wingmen.forEach((mesh,i)=>{
      mesh.visible=visible;
      if(!visible) return;
      mesh.position.set(positions[i].x,1.26,-positions[i].y);
      mesh.rotation.set(0,0,player.bank*.72);
      mesh.scale.setScalar(.42);
      this.effects.addShadow(mesh,2.35,2.54);
    });
  }

  draw(session,mode,elapsed,aftermath=0,nextTerrainArt) {
    const battle=['playing','paused','results'].includes(mode)?session:null;
    if(battle && !this.battleTexturesRequested) {
      this.battleTexturesRequested=true;
      for(const name of ['ordnance','patrol','salvage','equipment','squadron','explosion','tactics','fleet',
        'expeditionAircraft','expeditionEquipment','prototypeAllied','prototypeHostile']) {
        this.atlases.request(name);
      }
    }
    if(battle && (battle.boss || battle.time>=battle.route.bossTime-8)) {
      const atlasName=bossAtlasNames[battle.route.bossFamily ?? battle.routeId];
      if(atlasName && !this.atlases.get(atlasName)) this.atlases.request(atlasName);
    }
    if(battle?.route.cache && !this.frontierTexturesRequested) {
      this.frontierTexturesRequested=true;
      this.atlases.request('frontierAircraft');
      this.atlases.request('frontierSupplies');
    }
    const time=battle?battle.time:elapsed*.32;
    const upcomingArt=battle && battle.time>=battle.route.bossTime-8?nextTerrainArt:undefined;
    this.ocean.draw(time,Boolean(battle),this.reduced,battle?.terrainArt,upcomingArt);
    this.effects.begin();
    this.drawPlayer(battle?.player,elapsed,time,battle?.routeId);
    this.drawWingmen(battle?.player);
    this.drawEnemies(battle?.enemies ?? [],time,battle?.routeId);
    this.drawBoss(battle?.boss,battle?.route.bossFamily ?? battle?.routeId,aftermath);
    this.sweep.draw(mode==='results'?null:battle?.boss,this.worldW,this.worldH,this.reduced);
    this.drawObjectives(battle ?? undefined,time);
    this.pickupArt.draw(battle?.pickups ?? [],this.atlases,this.reduced,battle?.routeId);
    if(battle) this.effects.addTracers(battle.bullets.active,this.reduced?0:time,this.worldW,this.worldH,this.atlases.get('ordnance'));
    this.effects.commit();
    this.explosions.draw(battle,mode==='results'?aftermath:0,this.reduced);
    this.renderer.render(this.scene,this.camera);
  }
}
