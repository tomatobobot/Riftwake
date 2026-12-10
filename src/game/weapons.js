import {protectedBy} from './enemy-flight.js';
import {OVERDRIVE, PROJECTILE_LIFE} from './rules.js';
import {sweptHitTime} from './swept-hit.js';

function fireRound(mission,first) {
  const p=mission.player,weapon=mission.loadout,id=mission.loadoutId;
  const overloaded=p.overdrive>0;
  const style=weapon.pierce || weapon.burst?id:overloaded?'overdrive':id;
  const shotDamage=weapon.damage*p.damage*(overloaded?OVERDRIVE.damageScale:1);
  const speed=Math.max(weapon.speed ?? 24,overloaded?OVERDRIVE.shotSpeed:0);
  if(weapon.pierce) {
    mission.bullets.add({
      x:p.x,y:p.y+.74,vx:0,vy:speed,owner:'player',damage:shotDamage,style,life:PROJECTILE_LIFE.player,
      pierce:{left:weapon.pierce,hits:new Set()}
    });
  } else {
    const {angles}=weapon;
    for(let i=0;i<angles.length;i++) {
      mission.fire(p.x+(i-(angles.length-1)*.5)*.16,p.y+.74,angles[i],speed,'player',shotDamage,style);
    }
  }
  if(first && p.pods && ++p.podCycle===4) {
    p.podCycle=0;
    const podDamage=weapon.pierce?12*p.damage:shotDamage*.88;
    for(const side of [-1,1]) mission.fire(p.x+side*.84,p.y+.29,side*.29,23,'player',podDamage,'pods');
  }
  p.lastVolley={at:mission.time,style};
  const sound=weapon.pierce?'railShot':weapon.burst?'pulseShot':
    overloaded?'overdriveShot':style==='spread'?'spreadShot':'shot';
  mission.audio.push(sound);
}

export function updateWeapon(mission,dt) {
  const p=mission.player,weapon=mission.loadout;
  const intervalScale=Math.min(p.boost>0?.7:1,p.overdrive>0?OVERDRIVE.intervalScale:1);
  p.cooldown-=weapon.pierce?dt*p.railRate/intervalScale:dt;
  if(p.burstLeft>0) {
    p.burstIn-=dt;
    if(p.burstIn<=0) {
      fireRound(mission,false);
      p.burstLeft--;
      p.burstIn+=weapon.spacing;
    }
    return;
  }
  if(p.cooldown>0) return;
  p.cooldown+=weapon.interval*(weapon.pierce?1:intervalScale);
  fireRound(mission,true);
  if(weapon.burst) {
    p.burstLeft=weapon.burst-1;
    p.burstIn=weapon.spacing;
  }
}

export function hitWithRail(mission,bullet,endX,endY) {
  const pierce=bullet.pierce,contacts=[];
  for(const group of [mission.enemies,mission.boss?.parts ?? []]) {
    for(const target of group) {
      if(target.dead || pierce.hits.has(target)) continue;
      const shape=target.radius*(target.type ? .83 : .77);
      const t=sweptHitTime(bullet.x,bullet.y,endX,endY,target.x,target.y,target.radius,shape);
      if(t!==Infinity) contacts.push({target,t});
    }
  }
  contacts.sort((a,b)=>a.t-b.t);
  for(const {target,t} of contacts) {
    const armored=Boolean(target.locked || protectedBy(target));
    if(target.type) mission.damageEnemy(target,bullet.damage);
    else mission.damagePart(target,bullet.damage);
    if(!target.dead && target.type) target.hitAt=mission.time;
    if(mission.effects.length<32) {
      const x=bullet.x+(endX-bullet.x)*t,y=bullet.y+(endY-bullet.y)*t;
      mission.flash(x,y,armored?'shield':'railHit',.8);
    }
    mission.audio.push(armored?'armor':'impact');
    pierce.hits.add(target);
    pierce.left--;
    if(armored || !pierce.left || mission.status!=='playing') return true;
    bullet.damage*=.88;
  }
  return false;
}
