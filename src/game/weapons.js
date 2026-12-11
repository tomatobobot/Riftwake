import {protectedBy} from './enemy-flight.js';
import {OVERDRIVE, PROJECTILE_LIFE, WEAPONS} from './rules.js';
import {refillShield} from './player.js';
import {sweptHitTime} from './swept-hit.js';

const ARSENAL=Object.entries(WEAPONS);
const PULSE_FAN=[-.45,-.14,.14,.45];

export function createWeaponState() {
  return Object.fromEntries(ARSENAL.map(([id,weapon])=>[id,{
    cooldown:weapon.startup,burstCount:weapon.burst ?? 0,burstLeft:0,burstIn:0,lastVolley:null
  }]));
}

function fireRound(mission,id,weapon,state) {
  const p=mission.player;
  const overloaded=p.overdrive>0;
  const cross=id==='spread' && p.crossPods;
  const style=cross?'prism':overloaded && id==='focus'?'overdrive':id;
  const shotDamage=weapon.damage*p.damage*(overloaded?OVERDRIVE.damageScale:1);
  const speed=Math.max(weapon.speed,overloaded?OVERDRIVE.shotSpeed:0);
  const y=p.y+weapon.muzzleY;
  if(weapon.pierce) {
    mission.bullets.add({
      x:p.x,y,vx:0,vy:speed,owner:'player',damage:shotDamage,style,life:PROJECTILE_LIFE.player,
      pierce:{left:weapon.pierce+p.railPierce,hits:new Set()}
    });
  } else {
    const spread=id==='pulse' && state.spread;
    const angles=spread?PULSE_FAN:weapon.angles;
    const spacing=weapon.muzzleSpacing*(spread?.65:1);
    for(let i=0;i<angles.length;i++) {
      const lane=i-(angles.length-1)*.5;
      const x=p.x+lane*spacing+(cross?Math.sign(lane)*.66:0);
      mission.fire(x,y,cross?-angles[i]:angles[i],speed,'player',shotDamage*(spread?.76:1),style);
    }
  }
  if(id==='focus' && p.pods && ++p.podCycle===4) {
    p.podCycle=0;
    for(const side of [-1,1]) mission.fire(p.x+side*.84,p.y+.29,side*.29,23,'player',shotDamage*.88,'pods');
  }
  state.lastVolley={at:mission.time,style};
  const sound=weapon.pierce?'railShot':weapon.burst?'pulseShot':
    overloaded?'overdriveShot':id==='spread'?'spreadShot':'shot';
  mission.audio.push(sound);
}

export function updateWeapons(mission,dt) {
  const p=mission.player;
  const intervalScale=Math.min(p.boost>0?.7:1,p.overdrive>0?OVERDRIVE.intervalScale:1);
  const elapsed=dt/intervalScale;
  for(const [id,weapon] of ARSENAL) {
    const state=p.weapons[id];
    const rate=weapon.pierce?p.railRate*(p.railBoost>0?1.65:1):id==='spread'?p.spreadRate:id==='pulse'?p.pulseRate:1;
    state.cooldown-=elapsed*rate;
    if(state.burstLeft>0) {
      state.burstIn-=elapsed;
      if(state.burstIn<=0) {
        fireRound(mission,id,weapon,state);
        state.burstLeft--;
        state.burstIn+=weapon.spacing;
      }
      continue;
    }
    if(state.cooldown>0) continue;
    state.cooldown+=weapon.interval;
    if(id==='pulse') {
      state.spread=p.pulseSpreadReady || p.splitBursts>0;
      if(p.splitBursts>0) p.splitBursts--;
      p.pulseSpreadReady=false;
    }
    fireRound(mission,id,weapon,state);
    if(state.burstCount) {
      state.burstLeft=state.burstCount-1;
      state.burstIn=weapon.spacing;
    }
  }
}

export function hitWithRail(mission,bullet,endX,endY) {
  const pierce=bullet.pierce,contacts=[],p=mission.player;
  for(const group of [mission.enemies,mission.structures]) {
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
    if(!armored && p.railRecharge && ++p.railContacts===4) {
      p.railContacts=0;
      if(refillShield(mission)) mission.audio.push('aegis');
    }
    pierce.hits.add(target);
    pierce.left--;
    if(armored || !pierce.left || mission.status!=='playing') return true;
    bullet.damage*=.88;
  }
  return false;
}
