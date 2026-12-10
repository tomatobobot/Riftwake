import {FIELD, OVERDRIVE} from './rules.js';
import {approach, clamp} from './math.js';
import {AIRCRAFT} from './equipment.js';

const {halfWidth:W,halfHeight:H}=FIELD;

export function createPlayer(upgrades,aircraft) {
  const frame=AIRCRAFT[aircraft];
  return {
    aircraft,speed:frame.speed,hitbox:frame.hitbox,x:0,y:-8.5,vx:0,vy:0,hull:frame.hull,maxHull:frame.hull,
    shield:frame.shield+upgrades.shield,damage:frame.damage*(1+upgrades.cannon*.18),bank:0,
    invuln:0,boost:0,cooldown:0,shieldImpact:null,shieldRefillAt:null,lastDamage:null,
    grazeGoal:frame.grazes ?? OVERDRIVE.grazes,pickupRadius:frame.pickupRadius ?? 1.06,chargeGain:frame.chargeGain ?? 1,
    charge:0,overdrive:0,lastVolley:null,phase:null,counter:null,wingmen:null,
    pods:frame.pods,podCycle:0,skillOverdrive:frame.skillOverdrive
  };
}

export function move(mission,input,dt) {
  const p=mission.player,x=p.x,y=p.y;
  if(p.phase) {
    const stride=Math.min(dt,p.phase.left)*26*p.speed;
    p.x+=p.phase.x*stride;
    p.y+=p.phase.y*stride;
    p.phase.left-=dt;
    if(p.phase.left<=0) p.phase=null;
  } else if(input.touch) {
    p.x=approach(p.x,input.touch.x,19*p.speed*dt);p.y=approach(p.y,input.touch.y,19*p.speed*dt);
  } else {
    const norm=Math.hypot(input.x || 0,input.y || 0) || 1;
    p.x+=(input.x || 0)*11.5*p.speed*dt/norm;p.y+=(input.y || 0)*11.5*p.speed*dt/norm;
  }
  p.x=clamp(p.x,-W+.43,W-.43);p.y=clamp(p.y,-H+.8,H-3.2);
  p.vx=(p.x-x)/Math.max(dt,.001);p.vy=(p.y-y)/Math.max(dt,.001);
  p.bank=approach(p.bank,clamp(p.vx*.052,-.58,.58),dt*4.4);
  p.invuln=Math.max(0,p.invuln-dt);p.boost=Math.max(0,p.boost-dt);
  p.overdrive=Math.max(0,p.overdrive-dt);
  if(p.counter) {
    p.counter.left-=dt;
    if(p.counter.left<=0) p.counter=null;
  }
  mission.skill.cooldown=Math.max(0,mission.skill.cooldown-dt);
  p.cooldown-=dt;
  if(p.cooldown>0) return;
  const {angles,interval,damage}=mission.loadout;
  const overloaded=p.overdrive>0;
  const style=overloaded?'overdrive':mission.loadoutId;
  const intervalScale=Math.min(p.boost>0?.7:1,overloaded?OVERDRIVE.intervalScale:1);
  const shotDamage=damage*p.damage*(overloaded?OVERDRIVE.damageScale:1);
  p.cooldown+=interval*intervalScale;
  for(let i=0;i<angles.length;i++) {
    mission.fire(p.x+(i-(angles.length-1)*.5)*.16,p.y+.74,angles[i],overloaded?OVERDRIVE.shotSpeed:24,'player',shotDamage,style);
  }
  if(p.pods && ++p.podCycle===4) {
    p.podCycle=0;
    for(const side of [-1,1]) mission.fire(p.x+side*.84,p.y+.29,side*.29,23,'player',shotDamage*.88,'pods');
  }
  p.lastVolley={at:mission.time,style};
  mission.audio.push(overloaded?'overdriveShot':style==='spread'?'spreadShot':'shot');
}

export function graze(mission,bullet,x,y) {
  const p=mission.player;
  bullet.grazed=true;
  p.charge++;
  mission.flash(x,y,'graze',.45,Math.atan2(-bullet.vy,bullet.vx));
  if(p.charge<p.grazeGoal) {
    mission.audio.push('graze');
    return;
  }
  p.charge=0;
  triggerOverdrive(mission,OVERDRIVE.duration);
}

export function triggerOverdrive(mission,duration) {
  const p=mission.player;
  if(p.overdrive>=duration) return;
  p.overdrive=duration;
  p.cooldown=Math.min(p.cooldown,.04);
  mission.flash(p.x,p.y,'overdrive',1.45);
  mission.audio.push('overdrive');
}

export function damagePlayer(mission,source) {
  const p=mission.player;
  if(p.phase || p.invuln>0 || mission.status!=='playing') return false;
  mission.hits++;p.invuln=.9;
  if(p.shield>0) {
    p.shield--;
    p.lastDamage='shield';
    p.shieldImpact={
      angle:source?Math.atan2(p.y-source.y,source.x-p.x):-Math.PI/2,at:mission.time,broken:p.shield===0
    };
    mission.audio.push(p.shield?'shieldHit':'shieldBreak');
  } else {
    p.hull--;
    p.lastDamage='hull';
    mission.flash(p.x,p.y,p.hull?'hit':'blast',p.hull?1:2.3);
    mission.audio.push(p.hull?'hurt':'blast');
    if(!p.hull) mission.status='defeat';
  }
  return true;
}
