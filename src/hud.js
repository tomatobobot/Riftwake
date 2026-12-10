import {BOSS_TIME} from './mission.js';

const FONT='"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
const MONO='"SF Mono",ui-monospace,monospace';
const MINT='#c6f4e4', AMBER='#ffce97';
const SHIELD='#9febff';
const SHIELD_HIT_TIME=.34, SHIELD_REFILL_TIME=.42;

export class FlightHud {
  constructor(canvas,view) {
    this.canvas=canvas;
    this.view=view;
    this.ctx=canvas.getContext('2d');
  }

  resize(w,h) {
    this.w=w;
    this.h=h;
    this.dpr=this.view.pixelRatio;
    this.canvas.width=Math.round(w*this.dpr);
    this.canvas.height=Math.round(h*this.dpr);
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
    this.plate(14,14,151,49);
    this.text(game.score.toLocaleString('en-US'),24,28,{size:14,mono:true});
    for(let i=0;i<p.maxHull;i++) {
      c.fillStyle=i<p.hull?'#e8edb9':'#b1d4d238';
      c.fillRect(25+i*12,43,9,4);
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
    for(let i=0;i<5;i++) {
      c.fillStyle=i<p.shield?SHIELD:'#b1d4d238';
      c.fillRect(110+i*9,43,6,4);
    }
    this.bar(25,54,129,2,game.time/BOSS_TIME,'#b1d5c4');
  }

  shield(player,time) {
    const impact=player.shieldImpact;
    const hitAge=impact?time-impact.at:Infinity;
    const refillAge=player.shieldRefillAt===null?Infinity:time-player.shieldRefillAt;
    const hit=hitAge<SHIELD_HIT_TIME,refill=refillAge<SHIELD_REFILL_TIME;
    if(!player.hull || !player.shield && !hit) return;

    const c=this.ctx,p=this.world(player.x,player.y),unit=this.w/(this.view.worldW*2);
    const rx=unit*1.23,ry=unit*1.37;
    const line=1/rx,steady=this.view.reduced;
    c.save();
    c.translate(p.x,p.y);
    c.scale(rx,ry);
    const ring=(r,start,end,color,width)=>{
      c.strokeStyle=color;
      c.lineWidth=width*line;
      c.beginPath();
      c.arc(0,0,r,start,end);
      c.stroke();
    };
    const full=Math.PI*2;

    if(player.shield) {
      const glass=c.createRadialGradient(0,0,.42,0,0,1.12);
      glass.addColorStop(0,'#1bdbff00');
      glass.addColorStop(.57,'#45ccfa0b');
      glass.addColorStop(.79,'#5de1ff29');
      glass.addColorStop(.88,'#81e8ff69');
      glass.addColorStop(.94,'#48d4ff36');
      glass.addColorStop(1,'#43bafa00');
      c.fillStyle=glass;
      c.beginPath();
      c.arc(0,0,1.12,0,full);
      c.fill();
      ring(1,0,full,'#8ce5ff9c',1);
      ring(.96,-2.74,-.96,'#c5f7ffb8',1.3);
      ring(.96,.44,1.35,'#a9ecff74',1);
    }

    if(hit) {
      const t=hitAge/SHIELD_HIT_TIME,swell=steady?0:1-(1-t)**3;
      c.globalAlpha=(1-t)**1.3;
      if(impact.broken) {
        ring(1+swell*.25,0,full,'#aceaffd7',2);
        for(let i=0;i<8;i++){
          const angle=impact.angle+i*full/8;
          ring(1+swell*(.13+i%3*.06),angle-.15,angle+.11,'#d9f8ff',2.3);
        }
      } else {
        ring(1+swell*.16,impact.angle-.95,impact.angle+.95,'#c0f7ff',2.7);
        ring(.97,impact.angle-.62,impact.angle+.62,'#fff9de',2);
      }
      const x=Math.cos(impact.angle),y=Math.sin(impact.angle);
      const flare=c.createRadialGradient(x,y,0,x,y,.36+swell*.18);
      flare.addColorStop(0,'#effefff4');
      flare.addColorStop(.3,'#baf8ffbc');
      flare.addColorStop(1,'#53ccff00');
      c.fillStyle=flare;
      c.fillRect(x-.55,y-.55,1.1,1.1);
    }

    if(refill) {
      const t=refillAge/SHIELD_REFILL_TIME;
      c.globalAlpha=1-t;
      ring(1+(steady?0:.23*(1-(1-t)**3)),0,full,'#cbffd7',2.1);
    }
    c.restore();
  }

  target(object,kind,color,progress=0) {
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
    } else {
      c.moveTo(p.x-4,iconY-1);c.lineTo(p.x,iconY+2.5);c.lineTo(p.x+4,iconY-1);
    }
    c.stroke();
    if(progress>0) this.bar(p.x-17,p.y+r,34,3,progress,color);
  }

  draw(game,mode) {
    const c=this.ctx,w=this.w,h=this.h;
    c.setTransform(this.dpr,0,0,this.dpr,0,0);
    c.clearRect(0,0,w,h);
    if(!game || !['playing','paused'].includes(mode)) return;

    const boss=game.boss;
    if(boss?.beam) this.beam(boss.beam);
    this.shield(game.player,game.time);
    for(const effect of game.effects) this.effect(effect);

    const rescue=game.rescue,drop=game.supply;
    if(rescue?.state==='waiting') this.target(rescue,'rescue',MINT,rescue.hold/.48);
    if(rescue?.state==='flight') this.target(rescue,'rescue',MINT,rescue.hp/3);
    if(drop?.state==='falling') {
      this.target(drop,'supply',AMBER,drop.claim/2.6);
      if(!drop.thief.dead) this.target(drop.thief,'enemy','#ffa182');
    }

    this.playerStatus(game);
    if(boss) this.bossStatus(boss);
    if(game.radioUntil>game.time) {
      const width=game.radio.length*13+22,y=boss?111:80;
      this.plate((w-width)/2,y-12,width,24);
      this.text(game.radio,w/2,y,{align:'center'});
    }
  }

  bossStatus(boss) {
    const width=Math.min(this.w*.48,204),left=(this.w-width)/2;
    this.plate(left,70,width,26);
    this.text('潮汐平台',this.w/2,80,{color:AMBER,size:10,align:'center'});
    const padding=8;
    if(boss.phase===1) {
      const segment=width/2-padding-3;
      this.bar(left+padding,88,segment,3,boss.parts[0].hp/boss.parts[0].maxHp,AMBER);
      this.bar(this.w/2+3,88,segment,3,boss.parts[1].hp/boss.parts[1].maxHp,AMBER);
    } else {
      this.bar(left+padding,88,width-padding*2,3,boss.parts[2].hp/boss.parts[2].maxHp,'#ffa383');
    }
  }

  beam({x,from,width,age,warning}) {
    const c=this.ctx,left=this.world(x-width/2,from),right=this.world(x+width/2,from);
    const span=right.x-left.x,firing=age>=warning;
    const glow=c.createLinearGradient(left.x,0,right.x,0);
    const edge=firing?'#ff8c6590':'#ff996720';
    glow.addColorStop(0,edge);
    glow.addColorStop(.5,firing?'#fff0c9e0':'#ffc18c40');
    glow.addColorStop(1,edge);
    c.fillStyle=glow;
    c.fillRect(left.x,left.y,span,this.h-left.y);
    c.strokeStyle=firing?'#ffe1a2':`rgba(255,182,128,${.32+.56*age/warning})`;
    c.lineWidth=firing?2:1;
    c.strokeRect(left.x,left.y,span,this.h-left.y);
  }

  effect(e) {
    const c=this.ctx,p=this.world(e.x,e.y),progress=1-e.age/e.life;
    const scale=this.w/(this.view.worldW*2);
    const radius=scale*e.size*(e.kind==='emp'?Math.max(.03,progress):.23+progress*1.75);
    if(radius<=0) return;
    c.save();
    c.globalAlpha=Math.max(0,1-progress);
    if(e.kind==='shield' || e.kind==='emp') {
      c.strokeStyle=e.kind==='emp'?'#b4ffee':'#b5e6fa';
      c.lineWidth=e.kind==='emp'?2.4:1.2;
      c.beginPath();
      c.arc(p.x,p.y,radius,0,Math.PI*2);
      c.stroke();
    } else {
      const glow=c.createRadialGradient(p.x,p.y,0,p.x,p.y,radius);
      glow.addColorStop(0,'#ffffe2');
      glow.addColorStop(.25,'#ffd48b');
      glow.addColorStop(.64,'#ff8c5975');
      glow.addColorStop(1,'#f2763d00');
      c.fillStyle=glow;
      c.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
      if(e.kind==='blast') {
        c.strokeStyle='#ffdb9f';
        c.lineWidth=1.3;
        c.lineCap='round';
        c.beginPath();
        for(let i=0;i<9;i++) {
          const angle=i*2.4+e.x,reach=radius*(.39+(i%3)*.29);
          const dx=Math.cos(angle)*reach,dy=Math.sin(angle)*reach;
          c.moveTo(p.x+dx*.68,p.y+dy*.68);
          c.lineTo(p.x+dx,p.y+dy);
        }
        c.stroke();
      }
    }
    c.restore();
  }
}
