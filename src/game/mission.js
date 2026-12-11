import {MAX_AIRCRAFT_WRECKS, PROJECTILE_LIFE} from './rules.js';
import * as player from './player.js';
import * as enemies from './enemies.js';
import * as boss from './boss.js';
import {updateBossEscorts} from './boss-escorts.js';
import {damageCache, damageJammer, updateObjectives} from './objectives.js';
import {Projectiles, updateBullets} from './projectiles.js';
import {createSkill, useSkill} from './skills.js';
import {createFlightLevel} from './flight-level.js';
import {updatePickups} from './pickups.js';
import {ROUTES} from './routes.js';
import {updateWingmen} from './air-support.js';
import {updateEnemyMissiles} from './enemy-missiles.js';
import {updateAutomaticSkill} from './auto-skills.js';
import {damageStageHazard, updateStageChallenges} from './stage-challenges.js';

const EFFECT_DURATION={emp:.62,impact:.19,graze:.22,overdrive:.4,lance:.45,pickup:.33,
  counterSpark:.25,missileLaunch:.14,enemyMissileLaunch:.20,missileUnlock:.23,
  missileBlast:1.12,railHit:.23,levelUp:.66,arc:.32};

export class Mission {
  bullets=new Projectiles();
  enemies=[];
  structures=[];
  effects=[];
  aircraftWrecks=[];
  audio=[];
  pickups=[];
  nextId=0;
  cache=null;
  challenge=null;
  challengeIndex=0;
  enemyMissileLock=null;
  nextEnemyMissileAt=8;

  constructor(profile,{stage=1,stageCount=1,operation}={}) {
    this.operation=operation;
    this.routeId=operation?.routeId ?? (Object.hasOwn(ROUTES,profile.route)?profile.route:'storm');
    this.route=operation?.route ?? ROUTES[this.routeId];
    this.terrainArt=operation?.terrainArt ?? this.route.terrainOptions[0];
    this.stage=stage;
    this.stageCount=stageCount;
    this.flankPressure=stage>1?{left:operation?.pressure ?? Math.min(stage,4),nextAt:14,anchor:null,held:0,low:0}:null;
    const upgrades=profile.upgrades;
    this.player=player.createPlayer(upgrades);
    this.skill=createSkill(upgrades.emp);
    this.flight=createFlightLevel();
    this.time=0;this.wave=0;this.score=0;this.kills=0;this.spawned=0;this.hits=0;
    this.boss=null;this.rescue=null;this.supply=null;this.jammer=null;this.marks={rescue:false,supply:false,jammer:false};
    this.status='playing';this.radio='';this.radioUntil=0;
  }

  setRadio(line,seconds=3.4) {this.radio=line;this.radioUntil=this.time+seconds;}
  flash(x,y,kind='hit',size=1,direction=0) {
    if(this.effects.length>=48) this.effects.shift();
    const life=kind==='blast'?1.33+Math.min(size,2.4)*.23:(EFFECT_DURATION[kind] ?? .23);
    const effect={x,y,kind,size,direction,age:life,life,startedAt:this.time};
    this.effects.push(effect);
    return effect;
  }
  destroyAircraft(actor,size) {
    const effect=this.flash(actor.x,actor.y,'blast',size);
    const player=Boolean(actor.aircraft);
    effect.airframe={
      kind:actor.aircraft ?? actor.type,player,heading:actor.heading ?? 0,bank:actor.bank,
      vx:player?actor.vx:actor.flightVx ?? 0,vy:player?actor.vy:actor.flightVy ?? -actor.speed
    };
    if(this.aircraftWrecks.length>=MAX_AIRCRAFT_WRECKS) this.aircraftWrecks.shift();
    this.aircraftWrecks.push(effect);
  }
  fire(x,y,angle,speed,owner,damage=1,style='focus') {
    this.bullets.add({
      x,y,vx:Math.sin(angle)*speed,vy:Math.cos(angle)*speed,owner,damage,style,grazed:false,
      life:owner==='player'?PROJECTILE_LIFE.player:PROJECTILE_LIFE.hostile
    });
  }
  fan(source,target,spread,count,speed,owner='enemy',style,damage=1) {
    const a=Math.atan2(target.x-source.x,target.y-source.y);
    for(let i=0;i<count;i++) this.fire(source.x,source.y,a+(i-(count-1)*.5)*spread,speed,owner,damage,style);
  }

  move(input,dt) {return player.move(this,input,dt);}
  useSkill(input={}) {return useSkill(this,input);}
  damagePlayer(source,damage) {return player.damagePlayer(this,source,damage);}
  spawn(type,x,y,drift=0) {return enemies.spawn(this,type,x,y,drift);}
  spawnWave(kind,side) {return enemies.spawnWave(this,kind,side);}
  damageEnemy(enemy,amount) {return enemies.damageEnemy(this,enemy,amount);}
  updateEnemies(dt,startX,startY) {return enemies.updateEnemies(this,dt,startX,startY);}
  updateObjectives(dt) {return updateObjectives(this,dt);}
  enterBoss() {return boss.enterBoss(this);}
  damagePart(part,damage) {
    if(part.hazard) damageStageHazard(this,part,damage);
    else if(part===this.jammer) damageJammer(this,part,damage);
    else if(part===this.cache) damageCache(this,part,damage);
    else boss.damagePart(this,part,damage);
  }
  updateBoss(dt) {
    boss.updateBoss(this,dt);
    updateBossEscorts(this);
  }
  updateBullets(dt) {return updateBullets(this,dt);}

  step(dt,input={}) {
    if(this.status!=='playing' || dt<=0) return;
    const {x,y}=this.player;
    this.time+=dt;this.move(input,dt);
    updatePickups(this,dt,x,y);
    const {waves,bossTime}=this.route;
    while(this.wave<waves.length && this.time>=waves[this.wave][0]) {
      const [,kind,side]=waves[this.wave++];this.spawnWave(kind,side);
    }
    this.updateObjectives(dt);
    updateStageChallenges(this,dt,x,y);
    if(this.status!=='playing') return;
    if(this.time>=bossTime && !this.boss) this.enterBoss();
    this.updateEnemies(dt,x,y);
    if(this.status!=='playing') return;
    if(this.boss) this.updateBoss(dt);
    if(this.status!=='playing') return;
    updateEnemyMissiles(this,dt);
    enemies.updateFlankPressure(this,dt);
    updateAutomaticSkill(this);
    if(this.status!=='playing') return;
    updateWingmen(this,dt);
    this.updateBullets(dt);
    player.dischargeShield(this);
    for(let i=this.effects.length-1;i>=0;i--) {
      this.effects[i].age-=dt;if(this.effects[i].age<=0) this.effects.splice(i,1);
    }
  }

  report() {
    const victory=this.status==='victory';
    const markCount=Number(victory)+Object.values(this.marks).filter(Boolean).length;
    const markTotal=this.route.dock && this.operation?.encounter!=='crossroads'?4:3;
    return {victory,markCount,markTotal,route:this.routeId,stage:this.stage,score:this.score,
      level:this.flight.level,aircraft:this.player.aircraft,kills:this.kills,hits:this.hits,time:this.time,...this.marks};
  }
}
