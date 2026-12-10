import {FIELD} from './rules.js';
import {MAX_PICKUPS, MAX_SHIELD, MAX_SKILL_CHARGES, MODULES, PICKUPS, SKILLS} from './equipment.js';
import {clamp, distance} from './math.js';
import {equipSkill, improveSkill} from './skills.js';

const ORDER=Object.keys(PICKUPS);
const KILLS_PER_DROP=4;
const SKILL_KILLS=[3,9,18,33,47,61];
const SKILL_ORDER=['missile','counter','emp','wingmen','lance','phase'];
const SKILL_START={storm:0,harbor:1,ice:2};

function queue(mission,pickup) {
  if(mission.pickups.length===MAX_PICKUPS) {
    const index=mission.pickups.findIndex(item=>!item.pair && item.kind!=='skill');
    mission.pickups.splice(index<0?0:index,1);
  }
  mission.pickups.push(pickup);
}

export function dropPickup(mission,enemy) {
  const skillDrop=SKILL_KILLS.indexOf(mission.kills);
  if(skillDrop!==-1) {
    const skillId=SKILL_ORDER[(skillDrop+SKILL_START[mission.routeId])%SKILL_ORDER.length];
    const {halfWidth:W,halfHeight:H}=FIELD;
    queue(mission,{
      kind:'skill',skillId,x:clamp(enemy.x,-W+.8,W-.8),y:clamp(enemy.y,-H+1.4,H-.75),drift:0,age:0
    });
    mission.setRadio(`${SKILLS[skillId].name} · 技能掉落`,2.15);
  }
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

function apply(mission,{kind,skillId}) {
  if(kind==='skill') return equipSkill(mission.skill,skillId);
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
    improveSkill(mission.skill,2);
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
    const isSkill=item.kind==='skill';
    item.y-=dt*(isSkill?1.95:item.pair?2.2:2.8);
    item.x+=Math.sin(item.age*2.1)*item.drift*dt;
    if(item.y < -FIELD.halfHeight-1 || item.age>=(isSkill?13:10)) {
      item.expired=true;
      continue;
    }
    if(item.age<.18 || distance(mission.player,item)>=mission.player.pickupRadius || !apply(mission,item)) continue;
    item.expired=true;
    if(item.pair) {
      for(const other of mission.pickups) if(other.pair===item.pair) other.expired=true;
    }
    mission.audio.push('pickup');
    mission.flash(item.x,item.y,'pickup',.76);
    if(isSkill) {
      mission.setRadio(`已装备 · ${SKILLS[item.skillId].name}`,2.2);
    } else if(item.pair || mission.radioUntil<=mission.time) {
      const {name,reward}=PICKUPS[item.kind] || MODULES[item.kind];
      mission.setRadio(`${name} · ${reward}`,1.55);
    }
  }
  for(let i=mission.pickups.length-1;i>=0;i--) {
    if(mission.pickups[i].expired) mission.pickups.splice(i,1);
  }
}
