import {FIELD, OVERDRIVE} from '../game/rules.js';
import {AIRCRAFT, MAX_SHIELD, MODULES, SKILLS} from '../game/equipment.js';
import {flightLevelProgress, MAX_FLIGHT_LEVEL} from '../game/flight-level.js';
import {drawBeam, drawHitEffect, drawRailCharge, drawShield, drawVolley} from './battle-effects.js';
import {drawArc, drawCounter, drawLance, drawPhase} from './skill-effects.js';
import {drawEnemySignals, drawMissileLock} from './enemy-signals.js';
import {drawStageChallenge} from './stage-challenges.js';

const FONT='"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
const MONO='"SF Mono",ui-monospace,monospace';
const MINT='#c6f4e4', AMBER='#ffce97';
const SHIELD='#9febff';

export class FlightHud {
  constructor(canvas,view) {
    this.canvas=canvas;
    this.view=view;
    this.ctx=canvas.getContext('2d');
  }

  resize(w,h,dpr) {
    this.w=w;
    this.h=h;
    this.canvas.width=Math.floor(w*dpr);
    this.canvas.height=Math.floor(h*dpr);
  }

  world(x,y) {
    return {x:this.w/2*(1+x/this.view.worldW),y:this.h/2*(1-y/this.view.worldH)};
  }

  text(value,x,y,{color='#edf4ef',size=12,align='left',mono=false}={}) {
    const c=this.ctx;
    c.fillStyle=color;
    c.textAlign=align;
    c.textBaseline='middle';
    c.font=`600 ${size}px ${mono?MONO:FONT}`;
    c.fillText(value,x,y);
  }

  plate(x,y,w,h) {
    const c=this.ctx;
    c.fillStyle='#0c2029e8';
    c.strokeStyle='#a4c9c34d';
    c.lineWidth=1;
    c.beginPath();
    c.roundRect(x,y,w,h,8);
    c.fill();
    c.stroke();
  }

  bar(x,y,w,h,part,color) {
    const c=this.ctx;
    c.fillStyle='#b1d4d238';
    c.fillRect(x,y,w,h);
    c.fillStyle=color;
    c.fillRect(x,y,w*Math.min(1,Math.max(0,part)),h);
  }

  playerStatus(game) {
    const c=this.ctx,p=game.player;
    this.plate(14,14,151,54);
    this.text(game.score.toLocaleString('en-US'),24,28,{size:14,mono:true});
    const hullStep=72/p.maxHull;
    for(let i=0;i<p.maxHull;i++) {
      c.fillStyle=i<p.hull?'#e8edb9':'#b1d4d238';
      c.fillRect(25+i*hullStep,43,hullStep-3,4);
    }
    const shieldColor=p.shield?SHIELD:'#99acb4';
    c.strokeStyle=shieldColor;
    c.lineWidth=1.2;
    c.beginPath();
    c.moveTo(116,23);
    c.lineTo(122,25);
    c.lineTo(121,31);
    c.lineTo(116,35);
    c.lineTo(111,31);
    c.lineTo(110,25);
    c.closePath();
    c.stroke();
    this.text(p.shield,154,29,{color:shieldColor,align:'right',mono:true});
    for(let i=0;i<MAX_SHIELD;i++) {
      c.fillStyle=i<p.shield?SHIELD:'#b1d4d238';
      c.fillRect(110+i*7.5,43,5,4);
    }
    this.text(`Lv.${game.flight.level}`,25,56,{size:10,color:MINT,mono:true});
    this.bar(67,54,87,4,flightLevelProgress(game.flight),game.flight.level===MAX_FLIGHT_LEVEL?AMBER:MINT);
    this.bar(25,63,129,1,game.time/game.route.bossTime,'#b1d5c466');
  }

  levelNotice(game,center,unit) {
    const event=game.flight.lastUpgrade;
    if(!event || game.time-event.at>=1.6 || !game.player.hull) return;
    const c=this.ctx;
    const message=`Lv.${game.flight.level} · ${event.label}`;
    c.save();
    c.font=`600 11px ${FONT}`;
    const width=c.measureText(message).width+18;
    const x=Math.max(width/2+6,Math.min(this.w-width/2-6,center.x));
    const y=Math.max(100,center.y-unit*1.55-16);
    c.globalAlpha=Math.min(1,(1.6-game.time+event.at)*2.7);
    this.plate(x-width/2,y-11,width,22);
    this.text(message,x,y,{align:'center',size:11,color:MINT});
    c.restore();
  }

  weaponStatus(game) {
    const {player}=game;
    const c=this.ctx,wide=this.w>=348;
    const x=wide?174:14,y=wide?14:this.h-53;
    const active=player.overdrive>0;
    const module=MODULES[player.combatModule];
    const color=active?'#ffe3a3':module?.color ?? '#a9d9df';
    const spread=player.pulseSpreadReady || player.splitBursts>0;
    const label=active?'火力过载':spread?'散射待发':module?.short ?? '擦弹充能';
    this.plate(x,y,108,wide?49:39);
    this.text(label,x+9,y+13,{size:11,color});
    if(game.stageCount>1) this.text(`${game.stage}/${game.stageCount}`,x+99,y+13,{size:10,color:MINT,align:'right',mono:true});
    if(active) {
      this.bar(x+9,y+(wide?34:25),90,4,player.overdrive/OVERDRIVE.duration,color);
    } else {
      const step=90/player.grazeGoal;
      for(let i=0;i<player.grazeGoal;i++) {
        c.fillStyle=i<player.charge?'#ffc56c':'#b1d4d238';
        c.fillRect(x+9+i*step,y+(wide?34:25),step-4,4);
      }
    }
  }

  target(object,kind,color,progress=0,remaining=0) {
    const c=this.ctx,p=this.world(object.x,object.y);
    if(p.y<10 || p.y>this.h-10) return;
    const r=Math.max(12,this.w/33),y=p.y-r-7;
    const iconY=y<12?p.y+r+7:y;
    c.fillStyle='#0d252ce6';
    c.strokeStyle=color;
    c.lineWidth=1.25;
    c.beginPath();
    c.arc(p.x,iconY,7.5,0,Math.PI*2);
    c.fill();
    c.stroke();
    c.beginPath();
    if(kind==='rescue') {
      c.moveTo(p.x-3.5,iconY);c.lineTo(p.x+3.5,iconY);
      c.moveTo(p.x,iconY-3.5);c.lineTo(p.x,iconY+3.5);
    } else if(kind==='supply') {
      c.rect(p.x-3.5,iconY-3,7,6);
      c.moveTo(p.x-3.5,iconY-1);c.lineTo(p.x+3.5,iconY-1);
    } else if(kind==='jammer') {
      c.moveTo(p.x,iconY+4);c.lineTo(p.x,iconY-2);
      c.moveTo(p.x-4,iconY-2);c.lineTo(p.x+4,iconY-2);
      c.moveTo(p.x-3,iconY+4);c.lineTo(p.x+3,iconY+4);
    } else {
      c.moveTo(p.x-4,iconY-1);c.lineTo(p.x,iconY+2.5);c.lineTo(p.x+4,iconY-1);
    }
    c.stroke();
    if(remaining>0) {
      c.beginPath();
      c.arc(p.x,iconY,10,-Math.PI/2,-Math.PI/2+2*Math.PI*Math.min(1,remaining));
      c.stroke();
    }
    if(progress>0) this.bar(p.x-17,p.y+r,34,3,progress,color);
  }

  pickupLabel(item,player,unit) {
    const isAirframe=item.kind==='airframe';
    const isSkill=item.kind==='skill';
    if(!isAirframe && !isSkill && !item.pair) return;
    if(!item.pair && Math.hypot(item.x-player.x,item.y-player.y)>4.5) return;
    const {x,y}=this.world(item.x,item.y);
    if(y<20 || y+unit>this.h-10) return;
    const c=this.ctx;
    const spec=isAirframe?AIRCRAFT[item.airframe]:isSkill?SKILLS[item.skillId]:MODULES[item.kind];
    c.save();
    c.shadowColor='#030a10';
    c.shadowBlur=5;
    c.shadowOffsetY=1;
    const label=item.kind===player.combatModule?'已装备':spec.short ?? spec.name;
    this.text(label,x,y+unit*(isAirframe?1.02:.89),{align:'center',size:11,color:spec.color ?? MINT});
    c.restore();
  }

  draw(game,mode) {
    const c=this.ctx,w=this.w,h=this.h;
    c.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
    c.clearRect(0,0,w,h);
    if(!game || !['playing','paused'].includes(mode)) return;

    const {boss,player}=game,beam=boss?.beam;
    const unit=w/(this.view.worldW*2);
    if(beam?.kind==='column') {
      const {x,from,width}=beam;
      drawBeam(c,beam,this.world(x-width/2,from),this.world(x+width/2,from),h);
    }
    const attack=boss?.attack;
    if(attack?.kind==='wall' && attack.row<attack.gaps.length) {
      const gap=attack.gaps[attack.row],half=attack.width/2;
      const y=boss.y-2.48,left=this.world(-FIELD.halfWidth,y),right=this.world(FIELD.halfWidth,y);
      const entry=this.world(gap-half,y).x,exit=this.world(gap+half,y).x;
      c.fillStyle='#ff845c73';
      c.fillRect(left.x,left.y,entry-left.x,4);
      c.fillRect(exit,left.y,right.x-exit,4);
      c.fillStyle='#b7ffcaab';
      c.fillRect(entry,left.y,exit-entry,4);
    }
    const center=this.world(player.x,player.y),reduced=this.view.reduced;
    drawStageChallenge(this,game.challenge,game.time,unit,reduced);
    drawEnemySignals(this,game.enemies,unit,game.time);
    drawShield(c,player,game.time,center,unit,reduced);
    if(game.enemyMissileLock) drawMissileLock(this,game.enemyMissileLock,center,unit,reduced);
    if(player.counter) drawCounter(c,player.counter,center,unit,game.time,reduced);
    if(player.phase) drawPhase(c,player.phase,center,unit,reduced);
    drawRailCharge(c,player,center,unit);
    drawVolley(c,player,game.time,center,unit,reduced);
    for(const effect of game.effects) {
      if(effect.kind==='blast') continue;
      const position=this.world(effect.x,effect.y);
      if(effect.kind==='arc') drawArc(this,effect,reduced);
      else if(effect.kind==='lance') drawLance(c,effect,position,unit,reduced);
      else drawHitEffect(c,effect,position,unit,reduced);
    }
    for(const item of game.pickups) this.pickupLabel(item,player,unit);
    this.levelNotice(game,center,unit);

    const {rescue,supply:drop,jammer}=game,{dock,rescueAt}=game.route;
    if(rescue?.state==='waiting') {
      const remaining=dock?(rescueAt+dock.rescueWindow-game.time)/dock.rescueWindow:0;
      this.target(rescue,'rescue',MINT,rescue.hold/.48,remaining);
    }
    if(rescue?.state==='flight') this.target(rescue,'rescue',MINT,dock?rescue.escort/dock.escortTime:rescue.hp/3);
    if(jammer && !jammer.dead) {
      const remaining=(jammer.expiresAt-game.time)/dock.jammerWindow;
      this.target(jammer,'jammer',jammer.locked?'#93c3d3':AMBER,jammer.hp/jammer.maxHp,remaining);
    }
    if(drop?.state==='falling') {
      this.target(drop,'supply',AMBER,drop.claim/2.6);
      if(!drop.thief.dead) this.target(drop.thief,'enemy','#ffa182');
    }

    this.playerStatus(game);
    this.weaponStatus(game);
    if(boss) this.bossStatus(boss,game.route.bossName,game.route.fortressName);
    if(game.radioUntil>game.time) {
      const width=game.radio.length*13+22,y=boss?111:80;
      this.plate((w-width)/2,y-12,width,24);
      this.text(game.radio,w/2,y,{align:'center'});
    }
  }

  bossStatus(boss,name,fortressName) {
    const width=Math.min(this.w*.48,204),left=(this.w-width)/2;
    this.plate(left,70,width,26);
    const core=boss.parts[2],exposed=boss.final && boss.phase>1 && !core.locked;
    const fortress=boss.finale?'终极堡垒':boss.apex?'百关旗舰':fortressName ?? '深海堡垒';
    const label=boss.final?(exposed?`${fortress} · 核心开放`:boss.phase===1?fortress:`${fortress} · 装甲闭合`):name;
    this.text(label,this.w/2,80,{color:exposed?SHIELD:AMBER,size:10,align:'center'});
    const padding=8;
    if(boss.phase===1) {
      const segment=width/2-padding-3;
      this.bar(left+padding,88,segment,3,boss.parts[0].hp/boss.parts[0].maxHp,boss.weaponPods?'#ff91a3':AMBER);
      this.bar(this.w/2+3,88,segment,3,boss.parts[1].hp/boss.parts[1].maxHp,boss.weaponPods?SHIELD:AMBER);
    } else {
      this.bar(left+padding,87,width-padding*2,3,core.hp/core.maxHp,exposed?SHIELD:'#ffa383');
      if(exposed) {
        const window=boss.nextAttackAt-boss.openedAt;
        this.bar(left+padding,92,width-padding*2,1,(boss.nextAttackAt-boss.age)/window,'#e6fdff');
      }
    }
  }
}
