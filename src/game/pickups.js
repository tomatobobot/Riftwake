import {FIELD} from './rules.js';
import {AIRCRAFT, MAX_PICKUPS, MAX_SKILL_CHARGES, MODULES, PICKUPS, SKILLS} from './equipment.js';
import {clamp, distance} from './math.js';
import {equipSkill, improveSkill} from './skills.js';
import {refillShield, upgradeAirframe} from './player.js';

const ORDER=Object.keys(PICKUPS);
const FIRST_CONSUMABLE=10;
const KILLS_PER_CONSUMABLE=8;
const MAX_CONSUMABLES=2;
const SKILL_KILLS=[3,15,37,62];
const SKILL_ORDER=['missile','counter','emp','wingmen','lance','phase'];
const SKILL_START={storm:0,harbor:1,ice:2};
const AIRFRAME_KILLS=[6,23,46];
const MODULE_KILL=30;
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

function dropEquipment(mission,enemy,item) {
  const {halfWidth:W,halfHeight:H}=FIELD;
  queue(mission,{
    ...item,x:clamp(enemy.x,-W+.8,W-.8),y:clamp(enemy.y,-H+1.4,H-.75),drift:0,age:0
  });
}

export function dropPickup(mission,enemy) {
  const skillDrop=SKILL_KILLS.indexOf(mission.kills);
  if(skillDrop!==-1) {
    const skillId=SKILL_ORDER[(skillDrop+SKILL_START[mission.routeId])%SKILL_ORDER.length];
    dropEquipment(mission,enemy,{kind:'skill',skillId});
    mission.setRadio(`${SKILLS[skillId].name} · 技能掉落`,2.15);
  }
  const airframe=mission.route.airframes[AIRFRAME_KILLS.indexOf(mission.kills)];
  if(airframe) {
    dropEquipment(mission,enemy,{kind:'airframe',airframe});
    mission.setRadio(`${AIRCRAFT[airframe].name} · 战机改装掉落`,2.4);
  }
  const sinceFirst=mission.kills-FIRST_CONSUMABLE;
  if(sinceFirst>=0 && sinceFirst%KILLS_PER_CONSUMABLE===0 &&
    mission.pickups.filter(isConsumable).length<MAX_CONSUMABLES) {
    const kind=ORDER[(sinceFirst/KILLS_PER_CONSUMABLE)%ORDER.length];
    queue(mission,{kind,x:enemy.x,y:enemy.y,drift:enemy.id%2?.38:-.38,age:0});
  }
  if(mission.kills!==MODULE_KILL) return;
  const p=mission.player,w=FIELD.halfWidth,h=FIELD.halfHeight;
  const late=mission.stage>=2,spacing=late?2.28:1.77,inset=spacing+.48;
  const x=clamp(p.x,-w+inset,w-inset),y=Math.min(p.y+5.3,h-.55);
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
    const equipment=isEquipment(item);
    item.y-=dt*(item.kind==='airframe'?1.6:equipment?1.95:item.pair?2.2:2.8);
    item.x+=Math.sin(item.age*2.1)*item.drift*dt;
    if(item.y < -FIELD.halfHeight-1 || item.age>=(equipment?13:10)) {
      item.expired=true;
      continue;
    }
    if(item.age<.18 || distance(mission.player,item)>=mission.player.pickupRadius || !apply(mission,item)) continue;
    item.expired=true;
    if(item.pair) {
      for(const other of mission.pickups) if(other.pair===item.pair) other.expired=true;
    }
    const refit=item.kind==='airframe';
    mission.audio.push(refit?'levelUp':'pickup');
    mission.flash(item.x,item.y,refit?'levelUp':'pickup',refit?1.63:.76);
    if(refit) {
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
