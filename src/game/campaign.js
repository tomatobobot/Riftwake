import {MAX_SHIELD, MAX_SKILL_CHARGES} from './equipment.js';
import {Mission} from './mission.js';
import {airframeTraits} from './player.js';
import {ROUTES} from './routes.js';

const ROUTE_ORDER=Object.keys(ROUTES);

function checkpointFrom({player,skill,flight,marks}) {
  const {aircraft,maxHull,frameHull,frameShield,frameDamage,damage,combatModule}=player;
  return {
    airframe:{
      aircraft,maxHull,frameHull,frameShield,frameDamage,damage,combatModule,
      hull:Math.min(maxHull,player.hull+1+(marks.rescue?2:0)),
      shield:Math.min(MAX_SHIELD,player.shield+Number(marks.supply))
    },
    burstCount:player.weapons.pulse.burstCount,
    flight:{...flight,lastUpgrade:null},
    skill:{...skill,cooldown:0,left:Math.min(MAX_SKILL_CHARGES,skill.left+Number(marks.supply && Boolean(skill.id)))}
  };
}

export class Campaign {
  constructor(profile) {
    const start=Math.max(0,ROUTE_ORDER.indexOf(profile.route));
    this.routes=[...ROUTE_ORDER.slice(start),...ROUTE_ORDER.slice(0,start)];
    this.profile=profile;
    this.index=0;
    this.checkpoint=null;
    this.retry();
  }

  get nextRoute() {
    return this.session.status==='victory'?this.routes[this.index+1]:undefined;
  }

  retry() {
    const mission=new Mission({...this.profile,route:this.routes[this.index]},{
      stage:this.index+1,stageCount:this.routes.length
    });
    if(this.checkpoint) {
      const {airframe,burstCount,flight,skill}=this.checkpoint;
      Object.assign(mission.player,airframeTraits(airframe.aircraft),airframe);
      mission.player.weapons.pulse.burstCount=burstCount;
      Object.assign(mission.flight,flight);
      Object.assign(mission.skill,skill);
    }
    this.session=mission;
    return mission;
  }

  advance() {
    if(!this.nextRoute) return null;
    this.checkpoint=checkpointFrom(this.session);
    this.index++;
    return this.retry();
  }
}
