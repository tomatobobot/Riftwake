import {FIELD} from './rules.js';
import {MAX_PICKUPS, MAX_SHIELD, MAX_SKILL_CHARGES, PICKUPS} from './equipment.js';
import {distance} from './math.js';

const ORDER=Object.keys(PICKUPS);
const KILLS_PER_DROP=4;

export function dropPickup(mission,enemy) {
  if(mission.kills%KILLS_PER_DROP!==0) return;
  const kind=ORDER[(mission.kills/KILLS_PER_DROP-1)%ORDER.length];
  if(mission.pickups.length===MAX_PICKUPS) mission.pickups.shift();
  mission.pickups.push({
    id:mission.kills,kind,x:enemy.x,y:enemy.y,drift:enemy.id%2?.38:-.38,age:0
  });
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
    mission.skill.left++;
  } else {
    p.boost=Math.max(p.boost,6.5);
  }
  return true;
}

export function updatePickups(mission,dt) {
  for(let i=mission.pickups.length-1;i>=0;i--) {
    const item=mission.pickups[i];
    item.age+=dt;
    item.y-=dt*2.8;
    item.x+=Math.sin(item.age*2.1)*item.drift*dt;
    if(item.y < -FIELD.halfHeight-1 || item.age>=10) {
      mission.pickups.splice(i,1);
      continue;
    }
    if(item.age<.18 || distance(mission.player,item)>=1.06 || !apply(mission,item.kind)) continue;
    mission.pickups.splice(i,1);
    mission.audio.push('pickup');
    mission.flash(item.x,item.y,'pickup',.76);
    if(mission.radioUntil<=mission.time) {
      const {name,reward}=PICKUPS[item.kind];
      mission.setRadio(`${name} · ${reward}`,1.55);
    }
  }
}
