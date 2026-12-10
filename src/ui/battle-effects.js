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

export function drawBeam(c,{age,warning},left,right,height) {
  const span=right.x-left.x,firing=age>=warning;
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

export function drawHitEffect(c,e,p,scale) {
  const progress=1-e.age/e.life;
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
