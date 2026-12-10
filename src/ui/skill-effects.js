import {SKILLS} from '../game/equipment.js';

export function drawArc(hud,effect,reduced) {
  const c=hud.ctx,points=effect.links,fade=effect.age/effect.life;
  c.save();
  c.globalCompositeOperation='lighter';
  c.lineJoin='round';
  c.beginPath();
  let from=hud.world(points[0].x,points[0].y);
  c.moveTo(from.x,from.y);
  for(let i=1;i<points.length;i++) {
    const to=hud.world(points[i].x,points[i].y);
    for(let j=1;j<5;j++) {
      const u=j/5,jitter=reduced?0:Math.sin(j*3.5+i+fade*4)*.092;
      c.lineTo(from.x+(to.x-from.x)*u+(to.y-from.y)*jitter,
        from.y+(to.y-from.y)*u-(to.x-from.x)*jitter);
    }
    c.lineTo(to.x,to.y);
    from=to;
  }
  c.lineWidth=6*fade+1;
  c.globalAlpha=fade*.38;
  c.strokeStyle=SKILLS.arc.color;
  c.stroke();
  c.globalAlpha=fade;
  c.lineWidth=1.25;
  c.strokeStyle='#e4ffff';
  c.stroke();
  c.restore();
}

export function drawCounter(c,field,center,unit,time,reduced) {
  const radius=field.radius*unit,rotation=reduced?0:time*.62;
  c.save();
  c.globalAlpha=.42+.32*field.left/field.duration;
  c.strokeStyle=SKILLS.counter.color;
  c.lineWidth=1.9;
  for(let i=0;i<6;i++) {
    const start=i*Math.PI/3+rotation;
    c.beginPath();
    c.arc(center.x,center.y,radius,start,start+.76);
    c.stroke();
  }
  c.globalAlpha*=.45;
  c.lineWidth=1;
  c.beginPath();
  c.arc(center.x,center.y,radius*.93,0,Math.PI*2);
  c.stroke();
  c.restore();
}

export function drawPhase(c,{x,y,left,duration},center,unit,reduced) {
  const opacity=.42+.31*Math.min(1,left/duration);
  c.save();
  c.translate(center.x,center.y);
  c.rotate(Math.atan2(x,y));
  c.strokeStyle=SKILLS.phase.color;
  c.globalAlpha=opacity;
  c.lineWidth=1.5;
  c.beginPath();
  c.ellipse(0,0,unit*1.08,unit*1.49,0,-2.86,-.28);
  c.stroke();
  if(!reduced) {
    const length=unit*2.9;
    const tail=c.createLinearGradient(0,-unit,0,length);
    tail.addColorStop(0,'#caffef00');
    tail.addColorStop(.37,'#a2ffeac0');
    tail.addColorStop(1,'#35c59c00');
    c.strokeStyle=tail;
    c.lineWidth=2.4;
    for(const side of [-1,1]) {
      c.beginPath();
      c.moveTo(side*unit*.45,-unit*.97);
      c.quadraticCurveTo(side*unit*1.49,.42*unit,side*unit*.51,length);
      c.stroke();
    }
  }
  c.restore();
}

export function drawLance(c,e,center,unit,reduced) {
  const left=Math.max(0,e.age/e.life);
  const width=unit*e.size*(reduced?1:Math.min(1,left*1.65));
  const length=Math.max(0,center.y);
  if(!width || !length) return;
  const {x}=center;
  c.save();
  c.globalAlpha=left;
  c.globalCompositeOperation='lighter';
  const glow=c.createLinearGradient(x-width,0,x+width,0);
  glow.addColorStop(0,'#8e45ff00');
  glow.addColorStop(.24,'#773dff8f');
  glow.addColorStop(.42,'#b997ffdd');
  glow.addColorStop(.5,'#ffefffff');
  glow.addColorStop(.58,'#b997ffdd');
  glow.addColorStop(.76,'#773dff8f');
  glow.addColorStop(1,'#8e45ff00');
  c.fillStyle=glow;
  c.fillRect(x-width,0,width*2,length);
  if(!reduced) {
    c.strokeStyle='#c5a1ff';
    c.lineWidth=1.5;
    c.beginPath();
    c.moveTo(x-width*.58,length);c.lineTo(x-width*.58,0);
    c.moveTo(x+width*.58,length);c.lineTo(x+width*.58,0);
    c.stroke();
  }
  c.restore();
}
