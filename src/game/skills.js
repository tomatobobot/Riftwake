import {MAX_SKILL_CHARGES, SKILLS} from './equipment.js';
import {FIELD} from './rules.js';
import {distance} from './math.js';
import {triggerOverdrive} from './player.js';
import {launchMissiles} from './missiles.js';

export function createSkill(rank) {
  return {id:null,rank,left:0,cooldown:0,radius:7.4+rank*.6};
}

export function equipSkill(skill,id) {
  if(!Object.hasOwn(SKILLS,id)) return false;
  const charges=skill.id===null?1+skill.rank:1;
  skill.id=id;
  skill.left=Math.min(MAX_SKILL_CHARGES,skill.left+charges);
  return true;
}

export function improveSkill(skill,charges) {
  skill.left=Math.min(MAX_SKILL_CHARGES,skill.left+charges);
  skill.rank++;
  skill.radius+=.6;
}

function pulse(mission) {
  const p=mission.player,r=mission.skill.radius;
  for(let i=mission.bullets.active.length-1;i>=0;i--) {
    const bullet=mission.bullets.active[i];
    if(bullet.owner!=='player' && distance(p,bullet)<r*1.25) mission.bullets.remove(i);
  }
  for(const enemy of mission.enemies) if(!enemy.dead && distance(p,enemy)<r) mission.damageEnemy(enemy,54);
  for(const part of mission.boss?.parts || []) if(!part.dead && !part.locked && distance(p,part)<r) mission.damagePart(part,58);
  mission.flash(p.x,p.y,'emp',r);
}

function dash(mission,input) {
  const p=mission.player;
  const dx=input.touch?input.touch.x-p.x:input.x || 0;
  const dy=input.touch?input.touch.y-p.y:input.y || 0;
  const magnitude=Math.hypot(dx,dy);
  const duration=.29+mission.skill.rank*.035;
  p.phase={x:magnitude>.05?dx/magnitude:0,y:magnitude>.05?dy/magnitude:1,left:duration,duration};
}

const lanceRadius=skill=>.86+skill.rank*.09;

export function inLanceLane(mission,target) {
  const p=mission.player;
  return !target.dead && !target.locked && target.y>=p.y+.52 && target.y<=FIELD.halfHeight+3 &&
    Math.abs(target.x-p.x)<lanceRadius(mission.skill)+target.radius*.5;
}

function lance(mission) {
  const p=mission.player,damage=104+mission.skill.rank*17;
  for(const enemy of mission.enemies) {
    if(inLanceLane(mission,enemy)) mission.damageEnemy(enemy,damage);
  }
  const parts=mission.boss?.parts.filter(part=>inLanceLane(mission,part)) ?? [];
  for(const part of parts) mission.damagePart(part,damage);
  mission.flash(p.x,p.y+.52,'lance',lanceRadius(mission.skill));
}

export function useSkill(mission,input) {
  const skill=mission.skill;
  if(mission.status!=='playing' || !skill.id || skill.left<=0 || skill.cooldown>0) return false;
  if(skill.id==='missile' && !launchMissiles(mission)) return false;
  skill.left--;
  skill.cooldown=SKILLS[skill.id].cooldown;
  if(skill.id==='phase') dash(mission,input);
  else if(skill.id==='lance') lance(mission);
  else if(skill.id==='counter') {
    const duration=1.38+skill.rank*.19;
    mission.player.counter={left:duration,duration,radius:2.15+skill.rank*.13,damage:22+skill.rank*6};
  } else if(skill.id==='wingmen') {
    const duration=4.5+skill.rank*.6;
    mission.player.wingmen={left:duration,duration,fireIn:0,damage:11+skill.rank*3};
  } else if(skill.id==='emp') pulse(mission);
  if(mission.player.skillOverdrive) triggerOverdrive(mission,mission.player.skillOverdrive);
  mission.audio.push(skill.id);
  return true;
}
