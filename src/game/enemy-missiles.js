import {angleDelta, approach, clamp, distance} from './math.js';
import {BOSS_DAMAGE, FIELD, MAX_PROJECTILES} from './rules.js';

const {halfWidth:W,halfHeight:H}=FIELD;
const WARNING=1.05, INTERVAL=8.5;
const START_SPEED=7.2, MAX_SPEED=13.4, TURN_RATE=1.65;
const LIFE=3.05, TRACK_TIME=1.75, TRACK_ANGLE=1.05;

export function updateEnemyMissiles(mission,dt) {
  const {boss,player}=mission;
  if(boss && !boss.weaponPods || player.decoy>0) {
    mission.enemyMissileLock=null;
    return;
  }

  const lock=mission.enemyMissileLock;
  if(lock) {
    const source=lock.source;
    const inView=Math.abs(source.x)<W && Math.abs(source.y)<H;
    if(!source.dead && inView) {
      lock.left-=dt;
      if(lock.left>0) return;
    }
    mission.enemyMissileLock=null;
    if(source.dead || !inView || mission.bullets.active.length>=MAX_PROJECTILES) {
      mission.nextEnemyMissileAt=mission.time+2;
      return;
    }
    const heading=Math.atan2(player.x-source.x,player.y-source.y);
    const dx=Math.sin(heading),dy=Math.cos(heading);
    const x=source.x+dx*.78,y=source.y+dy*.78;
    mission.bullets.add({
      x,y,vx:dx*START_SPEED,vy:dy*START_SPEED,owner:'enemy',style:'enemyMissile',
      damage:boss?BOSS_DAMAGE.missile:1,life:LIFE,grazed:false,guidance:{heading,speed:START_SPEED,age:0,tracking:true}
    });
    source.missileFired=true;
    mission.nextEnemyMissileAt=mission.time+(boss?4.4:INTERVAL);
    mission.flash(x,y,'enemyMissileLaunch',.75);
    mission.audio.push('enemyMissile');
    return;
  }

  if(mission.time<mission.nextEnemyMissileAt) return;
  if(boss && (boss.parts[0].dead || boss.y>10.4)) return;
  const source=boss?boss.parts[0]:mission.enemies.find(enemy=>{
    if(enemy.dead || enemy.missileFired || enemy.phase!=='entry' ||
      (enemy.type!=='carrier' && enemy.type!=='warden' && enemy.type!=='bastion' && enemy.type!=='magnetar')) return false;
    if(Math.abs(enemy.x)>W-.4 || enemy.y>H-1.1 || enemy.y<player.y+2.4) return false;
    const range=distance(enemy,player);
    return range>=6 && range<=16;
  });
  if(!source) return;
  const duration=boss?1.18:WARNING;
  mission.enemyMissileLock={source,left:duration,duration};
  mission.audio.push('missileLock');
}

export function guideEnemyMissile(mission,missile,dt) {
  const flight=missile.guidance,player=mission.player;
  flight.age+=dt;
  if(flight.tracking) {
    const error=angleDelta(Math.atan2(player.x-missile.x,player.y-missile.y),flight.heading);
    if(player.phase || player.decoy>0 || flight.age>=TRACK_TIME || Math.abs(error)>TRACK_ANGLE) {
      flight.tracking=false;
      mission.flash(missile.x,missile.y,'missileUnlock',.65);
    } else {
      flight.heading+=clamp(error,-TURN_RATE*dt,TURN_RATE*dt);
    }
  }
  flight.speed=approach(flight.speed,MAX_SPEED,dt*7.6);
  missile.vx=Math.sin(flight.heading)*flight.speed;
  missile.vy=Math.cos(flight.heading)*flight.speed;
}
