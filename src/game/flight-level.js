import {refillShield} from './pickups.js';
import {improveSkill} from './skills.js';

const LEVELS=[
  {xp:0},
  {xp:170,damage:1.07,label:'主炮强化'},
  {xp:410,shield:true,label:'护盾补充'},
  {xp:770,pulse:true,skill:true,label:'脉冲连发与技能强化'},
  {xp:1190,hull:true,label:'机体上限加一'},
  {xp:1720,damage:1.12,shield:true,skill:true,label:'主炮、护盾和技能强化'}
];
export const MAX_FLIGHT_LEVEL=LEVELS.length;

export function createFlightLevel() {
  return {level:1,experience:0,lastUpgrade:null};
}

export function earnExperience(mission,amount) {
  if(mission.status!=='playing') return;
  const flight=mission.flight,p=mission.player;
  flight.experience+=amount;
  let next=LEVELS[flight.level];
  while(next && flight.experience>=next.xp) {
    flight.level++;
    if(next.damage) p.damage*=next.damage;
    if(next.shield) refillShield(mission);
    if(next.skill) improveSkill(mission.skill,1);
    if(next.pulse) p.weapons.pulse.burstCount++;
    if(next.hull) {
      p.maxHull++;
      p.hull++;
    }
    flight.lastUpgrade={at:mission.time,label:next.label};
    mission.flash(p.x,p.y,'levelUp',1.5);
    mission.audio.push('levelUp');
    next=LEVELS[flight.level];
  }
}

export function flightLevelProgress(flight) {
  const next=LEVELS[flight.level];
  if(!next) return 1;
  const current=LEVELS[flight.level-1].xp;
  return (flight.experience-current)/(next.xp-current);
}
