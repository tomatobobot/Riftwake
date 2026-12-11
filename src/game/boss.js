import {BOSS_DAMAGE, FIELD} from './rules.js';
import {approach, clamp} from './math.js';
import {earnExperience} from './flight-level.js';
import {startFinalCore, updateFinalBoss} from './final-boss.js';
import {updateSweep} from './sweep-beam.js';

const W=FIELD.halfWidth;

export function enterBoss(mission) {
  const final=mission.operation?.fortress ?? mission.stage>=3;
  const armor=mission.operation?.bossArmor ?? 1+(mission.stage-1)*.23;
  const turretHp=Math.round((final?255:210)*armor);
  const coreHp=final?Math.round(1140*(mission.operation?armor:1)):Math.round(510*armor);
  const cut=mission.marks.jammer;
  const offset=final?3.08:2.1;
  const mars=mission.route.surface==='mars';
  const weaponPods=mission.operation?.encounter==='weaponBoss' && !final;
  mission.boss={x:0,y:15,age:0,phase:1,timer:2.6,pattern:0,beam:null,cut,final,mars,orbit:mission.route.surface==='orbit',
    weaponPods,apex:mission.operation?.apex,finale:mission.operation?.finale,shutterOpen:0,parts:[
    {id:'port',offset:-offset,x:-offset,y:15,radius:1.0,hp:cut?0:turretHp,maxHp:turretHp,dead:cut},
    {id:'starboard',offset,x:offset,y:15,radius:1.0,hp:turretHp,maxHp:turretHp},
    {id:'core',offset:0,x:0,y:15,radius:1.24,hp:coreHp,maxHp:coreHp,locked:true}
  ]};
  if(mission.jammer) mission.jammer.dead=true;
  if(mission.cache) mission.cache.dead=true;
  mission.structures=mission.boss.parts;
  mission.enemyMissileLock=null;
  if(weaponPods) mission.nextEnemyMissileAt=mission.time+1.8;
  const briefing=weaponPods?'左舱追踪弹 · 右舱压制炮':final?'破坏两侧炮台':'先击毁两侧炮舱';
  mission.setRadio(cut?'左炮停机 · 攻击右炮舱':briefing,4);mission.audio.push('warning');
}

export function damagePart(mission,part,damage) {
  if(part.locked || part.dead) return;
  const boss=mission.boss;
  part.hitAt=boss.age;
  part.hp=Math.max(0,part.hp-damage);
  if(boss.final && part.id==='core' && boss.phase===2 && part.hp<=part.maxHp*.5) {
    part.hp=part.maxHp*.5;
    startFinalCore(mission,3);
    return;
  }
  if(part.hp>0) return;
  part.dead=true;part.destroyedAt=boss.age;
  if(mission.enemyMissileLock?.source===part) mission.enemyMissileLock=null;
  mission.flash(part.x,part.y,'blast',boss.final && part.id==='core'?3.2:2);mission.audio.push('blast');
  mission.score+=part.id==='core'?5800:1400;
  if(part.id==='core') {mission.status='victory';return;}
  earnExperience(mission,62);
  if(boss.parts[0].dead && boss.parts[1].dead) {
    boss.phase=2;boss.timer=1.1;boss.pattern=0;
    const reinforces=!boss.cut && (mission.stage>=2 || mission.route.dock);
    if(reinforces) {
      const formation=boss.mars?'marsConvoy':mission.operation?.reinforcement ?? 'guard';
      mission.spawnWave(formation,mission.player.x<0?1:-1);
    }
    if(boss.final) {
      startFinalCore(mission,2);
    } else {
      boss.parts[2].locked=false;
      mission.setRadio(reinforces?'核心暴露 · 敌方增援':'核心暴露 · 躲避光束',4);
      mission.audio.push('warning');
    }
  } else if(boss.weaponPods) {
    mission.setRadio(part.id==='port'?'追踪弹停火':'压制炮停火',2.3);
  }
}

function startBeam(mission) {
  const {boss,player}=mission,routeId=mission.route.bossPattern ?? mission.routeId;
  const ice=routeId==='ice',harbor=routeId==='harbor';
  const width=harbor?3.25:ice?1.86:2.45;
  const margin=harbor || ice?width/2:1.25;
  const start=clamp(player.x,-W+margin,W-margin);
  boss.beam={kind:'column',x:start,from:boss.y,age:0,warning:ice?1.07:1.4,width,active:.46};
  boss.timer=2.45;
  mission.audio.push('warning');
}

export function updateBoss(mission,dt) {
  const b=mission.boss,p=mission.player;
  b.age+=dt;b.timer-=dt;
  b.y=approach(b.y,7.8,dt*4.3);
  const swing=b.final && b.phase>1?.64:.49;
  b.x=Math.sin(b.age*swing)*(b.phase===1?2.45:3.05);
  for(const part of b.parts) {part.x=b.x+part.offset;part.y=b.y+(part.id==='core'?.32:b.final?-.47:-.12);}
  if(b.beam?.kind==='sweep') {
    updateSweep(mission,b.beam,dt);
  } else if(b.beam) {
    const beam=b.beam;beam.age+=dt;
    const firing=beam.age-beam.warning;
    if(!beam.hit && firing>=0 && firing<beam.active && Math.abs(p.x-beam.x)<beam.width/2+.26 && p.y<beam.from) {
      beam.hit=mission.damagePlayer({x:beam.x,y:beam.from},BOSS_DAMAGE.beam);
    }
    if(firing>=beam.active) b.beam=null;
  }
  if(mission.status!=='playing') return;
  if(b.final) {
    updateFinalBoss(mission);
    b.sweepHeading=approach(b.sweepHeading ?? 0,b.beam?.heading ?? 0,dt*3.2);
    b.shutterOpen=approach(b.shutterOpen,b.parts[2].locked?0:1,dt/.24);
    return;
  }
  if(b.timer>0 || b.y>10.4) return;
  b.pattern++;
  const routeId=mission.route.bossPattern ?? mission.routeId;
  const ice=routeId==='ice',harbor=routeId==='harbor';
  if(b.phase===1 && b.weaponPods) {
    const cannon=b.parts[1];
    if(!cannon.dead) {
      const ahead=clamp(p.x+p.vx*.25,-W+.45,W-.45);
      mission.fan(cannon,{x:ahead,y:p.y},.17,7,11.4,'enemy','strike');
    }
    b.timer=1.45;
  } else if(b.phase===1 && b.mars) {
    for(const part of b.parts.slice(0,2)) {
      if(part.dead) continue;
      const shift=Math.sign(part.offset)*(b.pattern%2===0?1.55:-1.55);
      mission.fan(part,{x:clamp(p.x+shift,-W,W),y:p.y},.13,4,10.5,'enemy','ionEnemy');
    }
    b.timer=2.1;
  } else if(b.phase===1) {
    const count=harbor?7:ice?3:5,speed=ice?12:8.5;
    for(const part of b.parts.slice(0,2)) if(!part.dead) mission.fan(part,p,ice?.13:.17,count,speed);
    b.timer=ice?1.61:2.05;
  } else if(b.pattern%2===1) {
    startBeam(mission);
  } else {
    mission.fan(b,p,.16,9,9.6);
    if(!b.cut && !b.weaponPods) mission.fan({x:b.x-2,y:b.y},p,.27,3,6.4);
    b.timer=1.7;
  }
}
