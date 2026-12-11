import {MAX_SHIELD, MAX_SKILL_CHARGES} from './equipment.js';
import {Mission} from './mission.js';
import {airframeTraits} from './player.js';
import {buildExpedition} from './expedition.js';

function checkpointFrom({player,skill,flight,marks,stage}) {
  const {aircraft,maxHull,frameHull,frameShield,frameDamage,damage,combatModule,refits}=player;
  const resupply=stage%10===0;
  return {
    airframe:{
      aircraft,maxHull,frameHull,frameShield,frameDamage,damage,combatModule,refits,
      hull:resupply?maxHull:Math.min(maxHull,Math.max(4,player.hull+1+(marks.rescue?2:0))),
      shield:Math.min(MAX_SHIELD,Math.max(resupply?2:0,player.shield+Number(marks.supply)))
    },
    burstCount:player.weapons.pulse.burstCount,
    flight:{...flight,lastUpgrade:null},
    skill:{...skill,cooldown:0,left:Math.min(MAX_SKILL_CHARGES,skill.left+Number(marks.supply && Boolean(skill.id)))}
  };
}

export class Campaign {
  constructor(profile,random=Math.random,saved=null) {
    this.seed=saved?.seed ?? Math.floor(random()*4294967296);
    this.stages=buildExpedition(this.seed);
    this.profile=profile;
    this.index=saved?saved.stage-1:0;
    this.checkpoint=saved?.checkpoint ?? null;
    this.retry();
  }

  get nextOperation() {
    return this.stages[this.index+1];
  }

  get nextRoute() {
    return this.session.status==='victory'?this.nextOperation?.routeId:undefined;
  }

  retry() {
    const mission=new Mission(this.profile,{
      stage:this.index+1,stageCount:this.stages.length,operation:this.stages[this.index]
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

  save() {
    if(this.session.status==='victory') {
      if(!this.nextRoute) return null;
      return {version:1,seed:this.seed,stage:this.index+2,checkpoint:checkpointFrom(this.session)};
    }
    return {version:1,seed:this.seed,stage:this.index+1,checkpoint:this.checkpoint};
  }
}
