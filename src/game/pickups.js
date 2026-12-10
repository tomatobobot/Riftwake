import {FIELD} from './rules.js';
import {MAX_PICKUPS, MAX_SHIELD, MAX_SKILL_CHARGES, MODULES, PICKUPS} from './equipment.js';
import {clamp, distance} from './math.js';

const ORDER=Object.keys(PICKUPS);
const KILLS_PER_DROP=4;

function queue(mission,pickup) {
  if(mission.pickups.length===MAX_PICKUPS) {
    const index=mission.pickups.findIndex(item=>!item.pair);
    mission.pickups.splice(index<0?0:index,1);
  }
  mission.pickups.push(pickup);
}

export function dropPickup(mission,enemy) {
  if(mission.kills%KILLS_PER_DROP===0) {
    const kind=ORDER[(mission.kills/KILLS_PER_DROP-1)%ORDER.length];
    queue(mission,{kind,x:enemy.x,y:enemy.y,drift:enemy.id%2?.38:-.38,age:0});
  }
  if(mission.kills!==12 && mission.kills!==28) return;
  const p=mission.player,w=FIELD.halfWidth,h=FIELD.halfHeight;
  const x=clamp(p.x,-w+2.25,w-2.25),y=Math.min(p.y+5.3,h-.55);
  for(const [kind,side] of [['cannon',-1],['support',1]]) {
    queue(mission,{kind,x:x+side*1.77,y,drift:0,age:0,pair:mission.kills});
  }
  mission.setRadio('战术补给 · 任选其一',2.6);
}

export function refillShield(mission) {
  const p=mission.player;
  if(p.shield>=MAX_SHIELD) return false;
  p.shield++;
  p.shieldRefillAt=mission.time;
  return true;
}

function apply(mission,kind) {
  const p=mission.player;
  if(kind==='shield') return refillShield(mission);
  if(kind==='repair') {
    if(p.hull>=p.maxHull) return false;
    p.hull++;
  } else if(kind==='charge') {
    if(mission.skill.left>=MAX_SKILL_CHARGES) return false;
    mission.skill.left=Math.min(MAX_SKILL_CHARGES,mission.skill.left+p.chargeGain);
  } else if(kind==='cannon') {
    p.damage*=1.18;
  } else if(kind==='support') {
    const skill=mission.skill;
    skill.left=Math.min(MAX_SKILL_CHARGES,skill.left+2);
    skill.rank++;
    skill.radius+=.6;
  } else {
    p.boost=Math.max(p.boost,6.5);
  }
  return true;
}

export function updatePickups(mission,dt) {
  if(!mission.pickups.length) return;
  for(const item of mission.pickups) {
    if(item.expired) continue;
    item.age+=dt;
    item.y-=dt*(item.pair?2.2:2.8);
    item.x+=Math.sin(item.age*2.1)*item.drift*dt;
    if(item.y < -FIELD.halfHeight-1 || item.age>=10) {
      item.expired=true;
      continue;
    }
    if(item.age<.18 || distance(mission.player,item)>=mission.player.pickupRadius || !apply(mission,item.kind)) continue;
    item.expired=true;
    if(item.pair) {
      for(const other of mission.pickups) if(other.pair===item.pair) other.expired=true;
    }
    mission.audio.push('pickup');
    mission.flash(item.x,item.y,'pickup',.76);
    if(item.pair || mission.radioUntil<=mission.time) {
      const {name,reward}=PICKUPS[item.kind] || MODULES[item.kind];
      mission.setRadio(`${name} · ${reward}`,1.55);
    }
  }
  for(let i=mission.pickups.length-1;i>=0;i--) {
    if(mission.pickups[i].expired) mission.pickups.splice(i,1);
  }
}
