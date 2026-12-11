import {FIELD} from './rules.js';
import {clamp} from './math.js';
import {dropBonusSupply} from './pickups.js';
import {sweptEllipseTime} from './swept-hit.js';

const {halfWidth:W,halfHeight:H}=FIELD;
const MINE_COLUMNS=[-6.3,-4.2,-2.1,0,2.1,4.2,6.3];
const MINE_ROW_DELAY=1.12;

function addPart(mission,challenge,part) {
  mission.structures.push(part);
  challenge.parts.push(part);
}

function startChallenge(mission,plan) {
  const challenge=mission.challenge={...plan,parts:[],nextAt:mission.time,round:0,lock:null};
  if(plan.kind==='mines') {
    mission.setRadio('前方雷区 · 穿缺口或开火清雷',2.9);
  } else {
    const hp=122+plan.tier*35;
    addPart(mission,challenge,{hazard:'battery',x:plan.side*4.65,y:10.15,radius:.94,hp,maxHp:hp,dead:false});
    challenge.nextAt+=1.25;
    mission.setRadio('火控信标 · 摧毁可中断炮击',2.9);
  }
  mission.audio.push('warning');
  return challenge;
}

function updateMines(mission,challenge,dt,fromX,fromY) {
  const {player,time}=mission,{tier,side}=challenge;
  const rows=2+Number(tier===2);
  if(challenge.round<rows && time>=challenge.nextAt) {
    const gap=3+side*(challenge.round%2===0?2:-1);
    const hp=77+tier*34;
    for(const [column,x] of MINE_COLUMNS.entries()) {
      if(column===gap || tier===0 && column===gap-side) continue;
      addPart(mission,challenge,{hazard:'mine',x,y:10.8,radius:.57,hp,maxHp:hp,dead:false});
    }
    challenge.round++;
    challenge.nextAt+=MINE_ROW_DELAY;
  }
  for(const mine of challenge.parts) {
    if(mine.dead) continue;
    const y=mine.y;
    mine.y-=dt*(5.5+tier*.5);
    const radius=mine.radius+.36*player.hitbox;
    if(mine.y<-H-1) mine.dead=true;
    else if(!player.phase && !player.invuln &&
      sweptEllipseTime(fromX-mine.x,fromY-y,player.x-mine.x,player.y-mine.y,radius,radius)!==Infinity) {
      mission.damagePlayer(mine,tier>0?2:1);
      mine.dead=true;
      mission.flash(mine.x,mine.y,'missileBlast',.66);
      mission.audio.push('missileImpact');
    }
  }
  return challenge.round===rows && challenge.parts.every(part=>part.dead);
}

function updateArtillery(mission,challenge,dt) {
  const {player,time}=mission,{tier}=challenge;
  const [battery]=challenge.parts;
  if(battery.dead || battery.y<-H-1) return true;
  battery.y-=dt*2.1;
  if(challenge.lock) {
    const mark=challenge.lock;
    if(time<mark.fireAt) return false;
    challenge.lock=null;
    challenge.round++;
    challenge.nextAt=time+1.13;
    if(mark.low) {
      if(player.y<=mark.top) mission.damagePlayer({x:player.x,y:mark.top},2);
      for(const x of [-4.9,0,4.9]) mission.flash(x,mark.top-1.65,'missileBlast',1.33);
    } else {
      if(Math.hypot(player.x-mark.x,player.y-mark.y)<=mark.radius) mission.damagePlayer(mark,2);
      mission.flash(mark.x,mark.y,'missileBlast',mark.radius*.83);
    }
    mission.audio.push('missileImpact');
  } else if(challenge.round<2+tier && time>=challenge.nextAt) {
    const x=clamp(player.x+player.vx*.19,-W+.75,W-.75);
    const y=clamp(player.y+player.vy*.16,-H+.95,7.7);
    const low=challenge.round%2===1 && player.y<-7.3;
    challenge.lock={x,y,radius:1.25+tier*.3,low,top:-6.7,fireAt:time+(low?1.45:1.12),startedAt:time};
    mission.audio.push('warning');
  }
  return false;
}

function finishChallenge(mission,challenge) {
  for(const part of challenge.parts) {
    part.dead=true;
    const index=mission.structures.indexOf(part);
    if(index>=0) mission.structures.splice(index,1);
  }
  mission.challenge=null;
}

export function updateStageChallenges(mission,dt,fromX,fromY) {
  if(mission.boss) return;
  let challenge=mission.challenge;
  if(mission.time>=mission.route.bossTime) {
    if(challenge) finishChallenge(mission,challenge);
    return;
  }
  if(!challenge) {
    const next=mission.operation?.challenges?.[mission.challengeIndex];
    if(!next || mission.time<next.at) return;
    mission.challengeIndex++;
    challenge=startChallenge(mission,next);
  }
  const done=challenge.kind==='mines'?updateMines(mission,challenge,dt,fromX,fromY):updateArtillery(mission,challenge,dt);
  if(done) finishChallenge(mission,challenge);
}

export function damageStageHazard(mission,part,amount) {
  if(part.dead) return;
  part.hp=Math.max(0,part.hp-amount);
  if(part.hp>0) return;
  part.dead=true;
  mission.score+=part.hazard==='battery'?360:50;
  mission.flash(part.x,part.y,'blast',part.hazard==='battery'?1.2:.55);
  mission.audio.push('blast');
  if(part.hazard==='battery') {
    mission.challenge.lock=null;
    dropBonusSupply(mission,part,'shield');
    mission.setRadio('信标摧毁 · 炮击取消',2);
  }
}
