import {WEAPONS} from '../game/rules.js';

const SHIELD_HIT_TIME=.34, SHIELD_REFILL_TIME=.42;

export function drawShield(c,player,time,center,unit,reduced) {
  const impact=player.shieldImpact;
  const hitAge=impact?time-impact.at:Infinity;
  const refillAge=player.shieldRefillAt===null?Infinity:time-player.shieldRefillAt;
  const hit=hitAge<SHIELD_HIT_TIME,refill=refillAge<SHIELD_REFILL_TIME;
  if(!player.hull || !player.shield && !hit) return;

  const rx=unit*1.23,ry=unit*1.37;
  const line=1/rx,steady=reduced;
  c.save();
  c.translate(center.x,center.y);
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

export function drawBeam(c,{age,warning},left,right,height,sweepEdge) {
  const span=right.x-left.x,firing=age>=warning;
  if(!firing && sweepEdge!==undefined) {
    const x=Math.min(left.x,sweepEdge);
    c.fillStyle='#ff99671a';
    c.fillRect(x,left.y,Math.max(right.x,sweepEdge)-x,height-left.y);
  }
  const glow=c.createLinearGradient(left.x,0,right.x,0);
  const edge=firing?'#ff8c6590':'#ff996720';
  glow.addColorStop(0,edge);
  glow.addColorStop(.5,firing?'#fff0c9e0':'#ffc18c40');
  glow.addColorStop(1,edge);
  c.fillStyle=glow;
  c.fillRect(left.x,left.y,span,height-left.y);
  c.strokeStyle=firing?'#ffe1a2':`rgba(255,182,128,${.32+.56*age/warning})`;
  c.lineWidth=firing?2:1;
  c.strokeRect(left.x,left.y,span,height-left.y);
}

function light(c,x,y,r,colors) {
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  for(const [stop,color] of colors) glow.addColorStop(stop,color);
  c.fillStyle=glow;
  c.fillRect(x-r,y-r,r*2,r*2);
}

const HOT=[[0,'#fffde6'],[.24,'#ffc779'],[.59,'#ff7b3a88'],[1,'#ec693200']];
const COLD=[[0,'#f1feff'],[.24,'#a2f8ff'],[.58,'#44d9ff89'],[1,'#38b7ff00']];
const LIME=[[0,'#f5ffe0'],[.24,'#d9ffab'],[.58,'#8adb678c'],[1,'#8adb6700']];
const VIOLET=[[0,'#fff1ff'],[.27,'#d3a1ff'],[.61,'#ad78ff84'],[1,'#a877ff00']];
const WARNING=[[0,'#fff0cc'],[.32,'#ff5c7d'],[.62,'#e82d585e'],[1,'#e82d5800']];
const VOLLEY={focus:COLD,spread:LIME,overdrive:HOT,rail:VIOLET,pulse:COLD};

function ring(c,p,r,color,width) {
  c.strokeStyle=color;
  c.lineWidth=width;
  c.beginPath();
  c.arc(p.x,p.y,r,0,Math.PI*2);
  c.stroke();
}

function sparks(c,p,phase,length,count,angle,spread,color) {
  c.strokeStyle=color;
  c.lineWidth=Math.max(.65,1.8*(1-phase));
  c.lineCap='round';
  c.beginPath();
  for(let i=0;i<count;i++) {
    const ray=angle+spread*(i/Math.max(1,count-1)-.5);
    const reach=length*(.65+(i%4)*.14);
    const dx=Math.cos(ray)*reach,dy=Math.sin(ray)*reach;
    c.moveTo(p.x+dx*.58,p.y+dy*.58);
    c.lineTo(p.x+dx,p.y+dy);
  }
  c.stroke();
}

export function drawVolley(c,player,time,center,unit,reduced) {
  if(!player.hull) return;
  for(const [id,state] of Object.entries(player.weapons)) {
    if(state.lastVolley) drawMuzzle(c,state.lastVolley,WEAPONS[id],time,center,unit,reduced);
  }
}

function drawMuzzle(c,volley,weapon,time,center,unit,reduced) {
  if(reduced && volley.style!=='overdrive' && volley.style!=='rail') return;
  const age=time-volley.at;
  const lifespan=volley.style==='overdrive'?.115:.09;
  if(age<0 || age>=lifespan) return;
  const falloff=1-age/lifespan;
  const palette=VOLLEY[volley.style];
  const radius=Math.max(3,unit*(volley.style==='rail'?.81:volley.style==='overdrive'?.66:.47));
  const y=center.y-unit*weapon.muzzleY;
  const spacing=weapon.pierce?0:weapon.muzzleSpacing*(weapon.angles.length-1)*.5*unit;
  const muzzles=weapon.pierce?[center.x]:[center.x-spacing,center.x+spacing];
  c.save();
  c.globalAlpha=falloff*.97;
  c.globalCompositeOperation='lighter';
  for(const x of muzzles) light(c,x,y,radius,palette);
  if(!reduced) {
    const beamWidth=unit*(.025+falloff*.045);
    const flare=unit*(.25+falloff*.42);
    c.fillStyle=palette[0][1];
    c.beginPath();
    for(const x of muzzles) {
      c.moveTo(x-beamWidth,y);
      c.lineTo(x,y-flare);
      c.lineTo(x+beamWidth,y+unit*.1);
    }
    c.fill();
  }
  c.restore();
}

export function drawRailCharge(c,player,center,unit) {
  const {cooldown,lastVolley}=player.weapons.rail;
  const interval=lastVolley?WEAPONS.rail.interval:WEAPONS.rail.startup;
  const charge=Math.max(0,Math.min(1,1-cooldown/interval));
  if(charge<=.04 || !player.hull) return;
  const radius=unit*(.31+charge*.36);
  c.save();
  c.globalAlpha=.34+charge*.49;
  c.strokeStyle='#cfafff';
  c.lineWidth=1.55;
  for(const angle of [-.56,Math.PI+.56]) {
    c.beginPath();
    c.ellipse(center.x,center.y-unit*.52,radius,unit*.41,0,angle,angle+charge*1.09);
    c.stroke();
  }
  c.restore();
}

export function drawHitEffect(c,e,p,scale,reduced) {
  const progress=Math.min(1,Math.max(0,1-e.age/e.life));
  const fade=1-progress,size=scale*e.size;
  if(size<=0 || fade<=0) return;
  const movement=reduced?.3:1-fade**3;
  c.save();
  c.globalAlpha=fade;

  switch(e.kind) {
    case 'impact':
    case 'graze': {
      const isGraze=e.kind==='graze';
      const radius=size*(.46+movement*.86);
      if(!isGraze) c.globalCompositeOperation='lighter';
      light(c,p.x,p.y,radius,isGraze?HOT:COLD);
      if(!reduced) {
        const direction=isGraze?e.direction:e.direction+Math.PI;
        sparks(c,p,progress,radius*1.25,isGraze?3:5,direction,1.3,isGraze?'#ffd6a1':'#e5faff');
      }
      break;
    }
    case 'overdrive': {
      ring(c,p,size*(.67+movement*.78),'#ffd36cbf',2.3);
      if(!reduced) sparks(c,p,progress,size*(.84+movement*.88),10,-Math.PI/2,Math.PI*2,'#ffdb9c');
      break;
    }
    case 'levelUp':
      ring(c,p,size*(.64+movement*.84),'#bbf1d4',1.9);
      if(!reduced) sparks(c,p,progress,size*(.82+movement*.74),8,0,Math.PI*2,'#e7ffd7');
      break;
    case 'emp':
      ring(c,p,size*Math.max(.03,progress),'#b4ffee',2.4);
      break;
    case 'shield':
      ring(c,p,size*(.48+movement*.65),'#b5e6fa',1.4);
      break;
    case 'pickup':
      ring(c,p,size*(.52+movement*.73),'#c0ffe2',1.8);
      if(!reduced) sparks(c,p,progress,size*(.62+movement*.51),6,-Math.PI/2,Math.PI*2,'#c0ffe2');
      break;
    case 'counterSpark':
    case 'railHit':
      c.globalCompositeOperation='lighter';
      light(c,p.x,p.y,size*(.43+movement*.9),VIOLET);
      if(!reduced) sparks(c,p,progress,size*(.7+movement*.69),4,e.direction,1.1,'#e6c9ff');
      break;
    case 'missileLaunch':
      c.globalCompositeOperation='lighter';
      for(const side of [-1,1]) light(c,p.x+side*scale*.66,p.y,size*.51,HOT);
      break;
    case 'enemyMissileLaunch':
      c.globalCompositeOperation='lighter';
      light(c,p.x,p.y,size*(.62+movement*.62),WARNING);
      break;
    case 'missileUnlock':
      ring(c,p,size*(.45+movement*.83),'#ff9da4',1.35);
      if(!reduced) sparks(c,p,progress,size*.96,5,0,Math.PI*2,'#ffd9a7');
      break;
    case 'missileBlast': {
      const shock=Math.min(1,(e.life-e.age)/.29);
      if(shock>=1) break;
      c.globalAlpha=(1-shock)**1.3;
      const radius=size*(reduced?.77:.24+shock*.91);
      ring(c,p,radius,'#ffc991',1.6);
      if(!reduced && shock<.45) sparks(c,p,shock,radius*1.34,7,0,Math.PI*2,'#fff3c4');
      break;
    }
    default:
      light(c,p.x,p.y,size*(.42+movement*.85),HOT);
  }
  c.restore();
}
