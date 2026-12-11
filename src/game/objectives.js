import {FIELD} from './rules.js';
import {approach, distance} from './math.js';
import {refillShield} from './player.js';
import {earnExperience} from './flight-level.js';
import {dropBonusSupply} from './pickups.js';

const H=FIELD.halfHeight;

function updateJammer(mission,dock,dt) {
  if(mission.boss) return;
  if(!mission.jammer && mission.time>=mission.route.rescueAt) {
    const hp=mission.operation?Math.round(128*mission.operation.enemyArmor):112+mission.stage*16;
    mission.jammer={
      id:'jammer',x:dock.jammerX,y:8.3,radius:.95,hp,maxHp:hp,locked:true,dead:false,
      expiresAt:mission.time+dock.jammerWindow
    };
    mission.structures.push(mission.jammer);
    mission.setRadio(mission.operation?.encounter==='crossroads'?'左侧拆塔 · 右侧救援维修':'左侧靠近拆塔 · 右侧救援',3.6);
    mission.audio.push('warning');
  }
  const jammer=mission.jammer;
  if(!jammer || jammer.dead) return;
  jammer.y-=1.32*dt;
  if(mission.time>=jammer.expiresAt) {
    jammer.dead=true;
    return;
  }
  jammer.locked=distance(jammer,mission.player)>4.65;
}

export function damageJammer(mission,jammer,damage) {
  if(jammer.dead || jammer.locked) return;
  jammer.hp=Math.max(0,jammer.hp-damage);
  if(jammer.hp>0) return;
  jammer.dead=true;
  mission.marks.jammer=true;
  if(mission.operation?.encounter==='crossroads' && mission.rescue) mission.rescue.state='missed';
  mission.score+=1100;
  earnExperience(mission,80);
  mission.flash(jammer.x,jammer.y,'blast',1.5);
  mission.setRadio('干扰塔失效 · 堡垒左炮停机',3);
  mission.audio.push('blast');
}

function updateCache(mission,config,dt) {
  if(mission.boss) return;
  if(!mission.cache && mission.time>=mission.route.bossTime*config.at) {
    const hp=Math.round(58*(mission.operation?.enemyArmor ?? 1));
    mission.cache={id:'cache',kind:config.kind,x:config.x,y:H+.7,radius:.88,hp,maxHp:hp,dead:false};
    mission.structures.push(mission.cache);
  }
  const cache=mission.cache;
  if(!cache || cache.dead) return;
  cache.y-=1.65*dt;
  if(cache.y<-H-1) cache.dead=true;
}

export function damageCache(mission,cache,damage) {
  if(cache.dead) return;
  cache.hp=Math.max(0,cache.hp-damage);
  if(cache.hp>0) return;
  cache.dead=true;
  mission.score+=300;
  earnExperience(mission,22);
  mission.flash(cache.x,cache.y,'blast',.82);
  mission.audio.push('blast');
  dropBonusSupply(mission,cache,cache.kind);
}

export function updateObjectives(mission,dt) {
  const p=mission.player;
  const {rescueAt,rescueX,supplyAt,supplyX,dock,surface,cache}=mission.route;
  if(mission.time>=rescueAt && !mission.rescue) {
    mission.rescue={x:rescueX,y:dock?8.35:10.5,hold:0,hp:3,state:'waiting',age:0,escort:0};
    if(!dock) mission.setRadio(surface==='mars'?'靠近火星求救舱':surface==='orbit'?'靠近轨道逃生舱':'靠近信标救援',4);
  }
  if(dock) updateJammer(mission,dock,dt);
  if(cache) updateCache(mission,cache,dt);
  const rescue=mission.rescue;
  if(rescue?.state==='waiting') {
    rescue.y-=(dock?1.34:2.05)*dt;
    rescue.hold=distance(rescue,p)<2.25?rescue.hold+dt:Math.max(0,rescue.hold-dt*1.8);
    if(dock && mission.time>=rescueAt+dock.rescueWindow) rescue.state='missed';
    else if(rescue.hold>=.48) {rescue.state='flight';rescue.age=0;mission.setRadio('护送无人机');mission.audio.push('pickup');}
    else if(rescue.y<-H-1) rescue.state='missed';
  } else if(rescue?.state==='flight') {
    rescue.age+=dt;rescue.y-=2.75*dt;rescue.x=approach(rescue.x,Math.sign(rescueX)*6.8,dt*1.65);
    if(dock && distance(rescue,p)<=dock.escortRange) rescue.escort+=dt;
    if(dock?rescue.escort>=dock.escortTime:rescue.age>=3.15) {
      rescue.state='saved';mission.marks.rescue=true;mission.score+=1000;earnExperience(mission,95);
      if(mission.operation?.encounter==='crossroads') {
        if(mission.jammer) mission.jammer.dead=true;
        p.hull=Math.min(p.maxHull,p.hull+2);
        refillShield(mission);
        mission.setRadio('救援成功 · 机体与护盾补给');
      } else {
        mission.setRadio('救援成功');
      }
      mission.audio.push('pickup');
    } else if(dock && rescue.age>=6.5) {
      rescue.state='lost';mission.setRadio('护送超时');mission.audio.push('warning');
    }
  }
  if(mission.time>=supplyAt && !mission.supply) {
    const thief=mission.spawn('thief',-Math.sign(supplyX)*5.6,13.5);
    mission.supply={x:supplyX,y:10.1,thief,state:'falling',age:0,claim:0};
    mission.setRadio(surface==='mars'?'回收火星空投':'靠近补给箱回收',4);
  }
  const drop=mission.supply;
  if(drop?.state!=='falling') return;
  drop.age+=dt;drop.y-=2.1*dt;
  if(drop.age<.75) return;
  if(distance(drop,p)<1.28) {
    drop.state='taken';mission.marks.supply=true;
    const refilled=refillShield(mission);
    p.boost=8;mission.score+=820;earnExperience(mission,80);
    mission.setRadio(refilled?'护盾恢复 · 射速提升':'射速提升');mission.audio.push('pickup');
  } else if(!drop.thief.dead && distance(drop,drop.thief)<1.15) {
    drop.claim+=dt;
    if(drop.claim>=2.6) {
      drop.state='stolen';drop.thief.dead=true;
      mission.spawn('gunship',drop.x,Math.min(H+1,drop.y+4));
      mission.setRadio('补给被夺');mission.audio.push('warning');
    }
  } else if(drop.y<-H-1) drop.state='missed';
}
