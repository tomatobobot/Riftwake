import {FIELD} from './rules.js';
import {AIRCRAFT, MAX_PICKUPS, MAX_SKILL_CHARGES, MODULES, PICKUPS, PICKUP_SPRITE_SIZE, SKILLS, pickupScale} from './equipment.js';
import {clamp} from './math.js';
import {equipSkill, improveSkill} from './skills.js';
import {refillShield, upgradeAirframe} from './player.js';

const ORDER=['rapid','shield','charge','repair'];
const FIRST_CONSUMABLE=10;
const KILLS_PER_CONSUMABLE=8;
const MAX_CONSUMABLES=2;
const SKILL_KILLS=[3,15,37,62];
const SKILL_ORDER=['missile','counter','emp','wingmen','lance','phase'];
const SKILL_START={storm:0,harbor:1,ice:2};
const AIRFRAME_KILLS=[6,23,46];
const EXPEDITION_SKILL_KILLS=[2,10,22,34];
const EXPEDITION_AIRFRAME_KILLS=[5,17,31];
const MODULE_KILL=30;
const {halfWidth:W,halfHeight:H}=FIELD;
const DROP_EDGE=W-.8;
const FULL_STATUS={
  shield:'护盾已满',shieldCell:'护盾已满',repair:'机体完好',charge:'充能已满',airframe:'已是当前战机',
  railGraze:'沿用当前模块',counterPulse:'沿用当前模块'
};
const isEquipment=item=>item.kind==='skill' || item.kind==='airframe';
const isConsumable=item=>!item.pair && !isEquipment(item);

function queue(mission,pickup) {
  if(mission.pickups.length===MAX_PICKUPS) {
    const index=mission.pickups.findIndex(isConsumable);
    if(index<0 && isConsumable(pickup)) return;
    mission.pickups.splice(index<0?0:index,1);
  }
  mission.pickups.push(pickup);
}

function dropAtEnemy(mission,enemy,item,drift=0) {
  queue(mission,{
    ...item,x:clamp(enemy.x,-DROP_EDGE,DROP_EDGE),y:clamp(enemy.y,-H+1.4,H-.75),drift,age:0
  });
}

export function dropCacheSupply(mission,cache) {
  const nearby=mission.pickups.filter(isConsumable);
  if(nearby.length>=MAX_CONSUMABLES) mission.pickups.splice(mission.pickups.indexOf(nearby[0]),1);
  dropAtEnemy(mission,cache,{kind:cache.kind});
}

export function dropPickup(mission,enemy) {
  const {operation}=mission;
  const skillDrop=(operation?EXPEDITION_SKILL_KILLS:SKILL_KILLS).indexOf(mission.kills);
  if(skillDrop!==-1) {
    const offset=SKILL_START[mission.routeId] ?? mission.route.skillStart ?? 0;
    const skillId=operation?.skills[skillDrop] ?? SKILL_ORDER[(skillDrop+offset)%SKILL_ORDER.length];
    dropAtEnemy(mission,enemy,{kind:'skill',skillId});
    mission.setRadio(`${SKILLS[skillId].name} · 技能掉落`,2.15);
  }
  const airframe=(operation?.airframes ?? mission.route.airframes)[
    (operation?EXPEDITION_AIRFRAME_KILLS:AIRFRAME_KILLS).indexOf(mission.kills)];
  if(airframe) {
    dropAtEnemy(mission,enemy,{kind:'airframe',airframe});
    mission.setRadio(`${AIRCRAFT[airframe].name} · 战机改装掉落`,2.4);
  }
  const sinceFirst=mission.kills-FIRST_CONSUMABLE;
  if(sinceFirst>=0 && sinceFirst%KILLS_PER_CONSUMABLE===0 &&
    mission.pickups.filter(isConsumable).length<MAX_CONSUMABLES) {
    const supplies=mission.route.supplies ?? ORDER;
    const kind=supplies[(sinceFirst/KILLS_PER_CONSUMABLE)%supplies.length];
    dropAtEnemy(mission,enemy,{kind},enemy.id%2?.38:-.38);
  }
  const moduleKill=operation?21:MODULE_KILL;
  if(mission.kills!==moduleKill || operation && mission.stage%5!==1) return;
  const p=mission.player;
  const late=mission.stage>=2,spacing=late?2.28:1.77,inset=spacing+.48;
  const x=clamp(p.x,-W+inset,W-inset),y=Math.min(p.y+5.3,H-.55);
  const modules=late?['railGraze','counterPulse']:['cannon','support'];
  for(const [i,kind] of modules.entries()) {
    const side=i===0?-1:1;
    queue(mission,{kind,x:x+side*spacing,y,drift:0,age:0,pair:mission.kills});
  }
  mission.setRadio('战术补给 · 任选其一',2.6);
}

function apply(mission,{kind,skillId,airframe}) {
  if(kind==='skill') return equipSkill(mission.skill,skillId);
  if(kind==='airframe') return upgradeAirframe(mission,airframe);
  const p=mission.player;
  if(kind==='shield') return refillShield(mission);
  if(kind==='shieldCell') return refillShield(mission,2);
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
  } else if(kind==='railGraze' || kind==='counterPulse') {
    if(p.combatModule===kind) return false;
    p.combatModule=kind;
    p.pulseSpreadReady=false;
  } else if(kind==='capacitor') {
    p.weapons.rail.cooldown=0;
    p.railBoost=6;
  } else if(kind==='splitCell') {
    p.splitBursts=3;
    p.weapons.pulse.cooldown=0;
  } else if(kind==='decoy') {
    p.decoy=8;
    mission.enemyMissileLock=null;
    mission.flash(p.x,p.y,'emp',1.25);
  } else if(kind==='rapid') {
    p.boost=Math.max(p.boost,6.5);
  }
  return true;
}

// Measure separation over the relative motion of the ship and falling item.
function closestDistanceSquared(x,y,endX,endY) {
  const dx=endX-x,dy=endY-y,length=dx*dx+dy*dy;
  const t=length?clamp(-(x*dx+y*dy)/length,0,1):0;
  return (x+dx*t)**2+(y+dy*t)**2;
}

export function updatePickups(mission,dt,startX=mission.player.x,startY=mission.player.y) {
  if(!mission.pickups.length) return;
  const {player}=mission;
  for(const item of mission.pickups) {
    if(item.expired) continue;
    const {x,y}=item;
    item.age+=dt;
    const equipment=isEquipment(item);
    item.y-=dt*(item.kind==='airframe'?1.6:equipment?1.95:item.pair?2.2:2.8);
    if(item.drift) item.x=clamp(item.x+Math.sin(item.age*2.1)*item.drift*dt,-DROP_EDGE,DROP_EDGE);
    const radius=player.pickupRadius+PICKUP_SPRITE_SIZE*pickupScale(item)*.5;
    const distanceSq=closestDistanceSquared(startX-x,startY-y,player.x-item.x,player.y-item.y);
    item.contactDistanceSq=distanceSq<=radius*radius?distanceSq:Infinity;
    if(Number.isFinite(item.contactDistanceSq)) continue;
    if(item.y < -H-1 || item.age>=(equipment?13:10)) {
      item.expired=true;
    }
  }
  for(const item of mission.pickups) {
    if(item.expired || !Number.isFinite(item.contactDistanceSq)) continue;
    if(item.pair && mission.pickups.some(other=>!other.expired && other.pair===item.pair &&
      other.contactDistanceSq<item.contactDistanceSq)) continue;
    item.expired=true;
    if(item.pair) {
      for(const other of mission.pickups) if(other.pair===item.pair) other.expired=true;
    }
    const applied=apply(mission,item);
    const refit=applied && item.kind==='airframe';
    mission.audio.push(refit?'levelUp':'pickup');
    mission.flash(item.x,item.y,refit?'levelUp':'pickup',refit?1.63:.76);
    if(!applied) {
      const message=FULL_STATUS[item.kind];
      if(message && mission.radioUntil<=mission.time) mission.setRadio(message,1.15);
    } else if(refit) {
      const {name,description}=AIRCRAFT[item.airframe];
      mission.setRadio(`${name} · ${description}`,2.4);
    } else if(item.kind==='skill') {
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
