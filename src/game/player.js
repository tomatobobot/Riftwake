import {FIELD, OVERDRIVE} from './rules.js';
import {approach, clamp} from './math.js';
import {AIRCRAFT, MAX_SHIELD} from './equipment.js';
import {createWeaponState, updateWeapons} from './weapons.js';

const {halfWidth:W,halfHeight:H}=FIELD;

export function airframeTraits(aircraft) {
  const frame=AIRCRAFT[aircraft];
  return {
    speed:frame.speed,hitbox:frame.hitbox,grazeGoal:frame.grazes ?? OVERDRIVE.grazes,
    pickupRadius:frame.pickupRadius ?? 1.06,chargeGain:frame.chargeGain ?? 1,
    pods:frame.pods,skillOverdrive:frame.skillOverdrive,railRate:frame.railRate ?? 1,
    spreadRate:frame.spreadRate ?? 1,shieldBurst:frame.shieldBurst,plasmaRing:frame.plasmaRing,
    crossPods:frame.crossPods,skillWings:frame.skillWings,railRecharge:frame.railRecharge,
    pulseRate:frame.pulseRate ?? 1,railPierce:frame.railPierce ?? 0
  };
}

export function createPlayer(upgrades) {
  const frame=AIRCRAFT.player;
  return {
    ...airframeTraits('player'),aircraft:'player',x:0,y:-8.5,vx:0,vy:0,hull:frame.hull,maxHull:frame.hull,
    shield:frame.shield+upgrades.shield,damage:frame.damage*(1+upgrades.cannon*.18),bank:0,
    frameHull:frame.hull,frameShield:frame.shield,frameDamage:frame.damage,refits:0,
    invuln:0,boost:0,railBoost:0,decoy:0,splitBursts:0,shieldImpact:null,shieldRefillAt:null,lastDamage:null,
    charge:0,overdrive:0,weapons:createWeaponState(),phase:null,counter:null,wingmen:null,
    podCycle:0,railContacts:0,shieldPulse:false,combatModule:null,counterModuleCooldown:0,pulseSpreadReady:false
  };
}

export function refillShield(mission,count=1) {
  const p=mission.player;
  if(p.shield>=MAX_SHIELD) return false;
  p.shield=Math.min(MAX_SHIELD,p.shield+count);
  p.shieldRefillAt=mission.time;
  return true;
}

export function upgradeAirframe(mission,aircraft) {
  const p=mission.player;
  if(mission.status!=='playing' || aircraft==='player' || p.aircraft===aircraft || !Object.hasOwn(AIRCRAFT,aircraft)) return false;
  const frame=AIRCRAFT[aircraft];
  const hullGain=Math.max(0,frame.hull-p.frameHull);
  const shieldGain=Math.max(0,frame.shield-p.frameShield);
  const damageGain=Math.max(1,frame.damage/p.frameDamage);
  p.frameHull+=hullGain;
  p.frameShield+=shieldGain;
  p.frameDamage=Math.max(p.frameDamage,frame.damage);
  p.maxHull+=hullGain;
  p.hull+=hullGain;
  if(shieldGain) refillShield(mission,shieldGain);
  const tuned=!mission.operation || p.refits<5;
  p.damage*=damageGain*(tuned?1.07:1);
  if(tuned) p.refits++;
  Object.assign(p,airframeTraits(aircraft),{aircraft,podCycle:0,railContacts:0});
  if(p.charge>=p.grazeGoal) {
    p.charge=0;
    triggerOverdrive(mission,OVERDRIVE.duration);
  }
  return true;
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
  p.railBoost=Math.max(0,p.railBoost-dt);p.decoy=Math.max(0,p.decoy-dt);
  p.overdrive=Math.max(0,p.overdrive-dt);
  p.counterModuleCooldown=Math.max(0,p.counterModuleCooldown-dt);
  if(p.counter) {
    p.counter.left-=dt;
    if(p.counter.left<=0) p.counter=null;
  }
  mission.skill.cooldown=Math.max(0,mission.skill.cooldown-dt);
  updateWeapons(mission,dt);
}

export function graze(mission,bullet,x,y) {
  const p=mission.player;
  bullet.grazed=true;
  if(p.combatModule==='railGraze') p.weapons.rail.cooldown=Math.max(0,p.weapons.rail.cooldown-.52);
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
  const ignited=p.overdrive<=0;
  p.overdrive=duration;
  p.weapons.focus.cooldown=Math.min(p.weapons.focus.cooldown,.04);
  mission.flash(p.x,p.y,'overdrive',1.45);
  mission.audio.push('overdrive');
  if(ignited && p.plasmaRing) {
    for(let i=0;i<12;i++) {
      const angle=i*Math.PI/6;
      mission.fire(p.x+Math.sin(angle)*.71,p.y+Math.cos(angle)*.71,angle,18,'player',14*p.damage,'plasma');
    }
  }
}

export function damagePlayer(mission,source,damage=1) {
  const p=mission.player;
  if(damage<=0 || p.phase || p.invuln>0 || mission.status!=='playing') return false;
  mission.hits++;p.invuln=.9;
  const absorbed=Math.min(p.shield,damage);
  if(absorbed>0) {
    p.shield-=absorbed;
    p.shieldPulse=Boolean(p.shieldBurst && !p.shield);
    p.lastDamage='shield';
    p.shieldImpact={
      angle:source?Math.atan2(p.y-source.y,source.x-p.x):-Math.PI/2,at:mission.time,broken:p.shield===0
    };
    mission.audio.push(p.shield?'shieldHit':'shieldBreak');
  }
  const excess=damage-absorbed;
  if(excess>0) {
    p.hull=Math.max(0,p.hull-excess);
    p.lastDamage='hull';
    if(p.hull) mission.flash(p.x,p.y,'hit',damage>1?1.45:1);
    else mission.destroyAircraft(p,2.3);
    mission.audio.push(p.hull?'hurt':'blast');
    if(!p.hull) mission.status='defeat';
  }
  return true;
}

export function dischargeShield(mission) {
  const p=mission.player;
  if(!p.shieldPulse) return;
  p.shieldPulse=false;
  for(let i=mission.bullets.active.length-1;i>=0;i--) {
    const shot=mission.bullets.active[i];
    if(shot.owner!=='player' && Math.hypot(shot.x-p.x,shot.y-p.y)<=2.25) mission.bullets.remove(i);
  }
  mission.flash(p.x,p.y,'emp',2.25);
}
