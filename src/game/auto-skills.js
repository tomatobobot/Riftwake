import {FIELD} from './rules.js';
import {inLanceLane} from './skills.js';
import {sweptHit} from './swept-hit.js';

const {halfWidth:W,halfHeight:H}=FIELD;

function incomingFire(mission,id) {
  const p=mission.player;
  if(p.invuln>0 || id==='counter' && p.counter) return false;
  const horizon=id==='emp'?.38:id==='counter'?.28:.18;
  const needsSingleHit=id!=='emp' || p.hull<=2 && !p.shield;
  let threats=0;
  for(const shot of mission.bullets.active) {
    if(shot.owner==='player') continue;
    const lead=Math.min(horizon,shot.life);
    const x=shot.x+(shot.vx-p.vx)*lead,y=shot.y+(shot.vy-p.vy)*lead;
    if(!sweptHit(shot.x,shot.y,x,y,p.x,p.y,.37*p.hitbox,.44*p.hitbox)) continue;
    if(needsSingleHit || shot.guidance || ++threats>=2) return true;
  }
  return false;
}

function attackOpportunity(mission,id) {
  const p=mission.player;
  if(id==='wingmen' && p.wingmen) return false;
  let targets=0;
  for(const group of [mission.enemies,mission.structures]) {
    for(const target of group) {
      const ahead=target.y-p.y;
      if(target.dead || target.locked || ahead<.65 || target.y>H+.5 || Math.abs(target.x)>W+.4) continue;
      if(id==='lance' && !inLanceLane(mission,target)) continue;
      if(id==='missile' && Math.hypot(target.x-p.x,ahead)>18) continue;
      if(target.hp>=55 || ++targets>=2) return true;
    }
  }
  return false;
}

export function updateAutomaticSkill(mission) {
  const {id,left,cooldown}=mission.skill,p=mission.player;
  if(!id || !left || cooldown>0 || p.phase) return;
  if(id==='phase') {
    if(Math.hypot(p.vx,p.vy)>.8 && incomingFire(mission,id)) mission.useSkill({x:p.vx,y:p.vy});
  } else if(id==='repairDrone') {
    if(p.hull<=p.maxHull-2) mission.useSkill();
  } else if(id==='aegis') {
    if(p.shield<=2 && incomingFire(mission,id)) mission.useSkill();
  } else if(id==='emp' || id==='counter') {
    if(incomingFire(mission,id)) mission.useSkill();
  } else if(attackOpportunity(mission,id)) {
    mission.useSkill();
  }
}
