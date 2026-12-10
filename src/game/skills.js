import {MAX_SHIELD, MAX_SKILL_CHARGES, SKILLS} from './equipment.js';
import {FIELD} from './rules.js';
import {distance} from './math.js';
import {refillShield, triggerOverdrive} from './player.js';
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
  for(const part of mission.structures) if(!part.dead && !part.locked && distance(p,part)<r) mission.damagePart(part,58);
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
  const parts=mission.structures.filter(part=>inLanceLane(mission,part));
  for(const part of parts) mission.damagePart(part,damage);
  mission.flash(p.x,p.y+.52,'lance',lanceRadius(mission.skill));
}

function arcTargets(mission) {
  const p=mission.player,chain=[];
  let origin=p;
  for(let link=0;link<4;link++) {
    let closest=null,reach=link===0?9.1:4.4;
    for(const group of [mission.enemies,mission.structures]) {
      for(const target of group) {
        if(target.dead || target.locked || chain.includes(target) || target.y>FIELD.halfHeight+.7 ||
          link===0 && target.y<p.y+.45) continue;
        const range=distance(origin,target);
        if(range>=reach) continue;
        closest=target;
        reach=range;
      }
    }
    if(!closest) break;
    chain.push(closest);
    origin=closest;
  }
  return chain;
}

function arc(mission,targets) {
  const {player,skill}=mission;
  const effect=mission.flash(player.x,player.y,'arc',1);
  effect.links=[{x:player.x,y:player.y},...targets.map(({x,y})=>({x,y}))];
  targets.forEach((target,index)=>{
    const hit=(82+skill.rank*11)*(1-index*.14);
    if(target.type) mission.damageEnemy(target,hit);
    else mission.damagePart(target,hit);
  });
}

function salvo(mission) {
  const p=mission.player,hit=19*p.damage+mission.skill.rank*2;
  for(const side of [-1,1]) {
    for(let lane=-3;lane<=3;lane++) {
      mission.fire(p.x+side*.39,p.y+.8,lane*.116+side*.046,side<0?22:25,'player',hit,'pulse');
    }
  }
  mission.flash(p.x,p.y,'overdrive',1.1);
}

export function useSkill(mission,input) {
  const {skill,player}=mission;
  if(mission.status!=='playing' || !skill.id || skill.left<=0 || skill.cooldown>0) return false;
  if(skill.id==='missile' && !launchMissiles(mission)) return false;
  if(skill.id==='repairDrone' && player.hull>=player.maxHull || skill.id==='aegis' && player.shield>=MAX_SHIELD) return false;
  const targets=skill.id==='arc'?arcTargets(mission):null;
  if(targets && !targets.length) return false;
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
  else if(skill.id==='arc') arc(mission,targets);
  else if(skill.id==='salvo') salvo(mission);
  else if(skill.id==='repairDrone') {
    player.hull=Math.min(player.maxHull,player.hull+2);
    mission.flash(player.x,player.y,'levelUp',1.2);
  } else if(skill.id==='aegis') refillShield(mission,2);
  if(player.skillWings && mission.status==='playing') {
    for(const side of [-1,1]) {
      for(let lane=-1;lane<=1;lane++) {
        mission.fire(player.x+side*.95,player.y+.42,lane*.136-side*.48,23,'player',17*player.damage,'prism');
      }
    }
  }
  if(mission.player.skillOverdrive) triggerOverdrive(mission,mission.player.skillOverdrive);
  mission.audio.push(skill.id);
  return true;
}
