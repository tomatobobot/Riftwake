import {approach, clamp, distance} from './math.js';
import {FIELD} from './rules.js';

const {halfWidth:W,halfHeight:H}=FIELD;
const DIVE_WARNING=.72;
const DIVE_DURATION=.85;
const FLANK_WARNING=.52;

function steer(enemy,x,y,dt,speed=enemy.speed) {
  const dx=x-enemy.x,dy=y-enemy.y;
  const distance=Math.hypot(dx,dy);
  const scale=distance?Math.min(speed,distance*5)/distance:0;
  enemy.vx=approach(enemy.vx,dx*scale,dt*14);
  enemy.vy=approach(enemy.vy,dy*scale,dt*14);
  enemy.x+=enemy.vx*dt;
  enemy.y+=enemy.vy*dt;
}

function enter(enemy,phase) {
  enemy.phase=phase;
  enemy.phaseAge=0;
}

function aimAhead(player,seconds) {
  return {
    x:clamp(player.x+player.vx*seconds,-W+.55,W-.55),
    y:clamp(player.y+player.vy*seconds,-H+.95,H-3.2)
  };
}

function flank(mission,enemy,dt) {
  const player=mission.player;
  const {side,lowIntercept}=enemy;
  if(enemy.phase==='entry') {
    const holdY=lowIntercept?-10.2:clamp(player.y+6.8,-.3,8.2);
    steer(enemy,side*5.75,holdY,dt);
    if(enemy.y>holdY+.7 || Math.abs(enemy.x)>W-.5) return;
    enter(enemy,'lock');
    enemy.lock={...aimAhead(player,lowIntercept?.34:.16),duration:lowIntercept?.72:FLANK_WARNING};
  } else if(enemy.phase==='lock') {
    steer(enemy,side*5.65,enemy.y,dt);
    if(lowIntercept && enemy.phaseAge<.29) Object.assign(enemy.lock,aimAhead(player,.34));
    if(enemy.phaseAge<enemy.lock.duration) return;
    mission.fan(enemy,enemy.lock,.13,lowIntercept?5:3,lowIntercept?10.8:9.4,'enemy','strike');
    enemy.lock=null;
    enter(enemy,'sweep');
  } else if(enemy.phase==='sweep') {
    steer(enemy,-side*6.8,enemy.y-2.4,dt,6.8);
    if(enemy.x*side>.2) return;
    enter(enemy,'breakaway');
  } else {
    steer(enemy,-side*(W+2.6),enemy.y-3,dt,7.8);
  }
}

function dive(mission,enemy,dt) {
  if(enemy.phase==='entry' || enemy.phase==='climb') {
    const perchX=enemy.side*(enemy.phase==='entry'?2.8:4.8);
    steer(enemy,perchX,enemy.phase==='entry'?7.65:7.1,dt);
    if(enemy.phaseAge<.8 || Math.abs(enemy.x-perchX)>1.5 || enemy.y>9.15 || enemy.y<5.8) return;
    const target=aimAhead(mission.player,.13);
    const endY=Math.min(enemy.y-3.4,target.y);
    enemy.lock={x:target.x,y:endY,cx:(enemy.x+target.x)/2+enemy.side*.75,
      cy:enemy.y-(enemy.y-endY)*.21,duration:DIVE_WARNING};
    enemy.vx=enemy.vy=0;
    enter(enemy,'lock');
  } else if(enemy.phase==='lock') {
    if(enemy.phaseAge<DIVE_WARNING) return;
    const {x,y,cx,cy}=enemy.lock;
    enemy.pass={x0:enemy.x,y0:enemy.y,cx,cy,x,y,fired:false};
    enemy.lock=null;
    enter(enemy,'dive');
  } else if(enemy.phase==='dive') {
    const pass=enemy.pass;
    const u=Math.min(1,enemy.phaseAge/DIVE_DURATION),v=1-u;
    enemy.x=v*v*pass.x0+2*v*u*pass.cx+u*u*pass.x;
    enemy.y=v*v*pass.y0+2*v*u*pass.cy+u*u*pass.y;
    if(u>=.38 && !pass.fired) {
      mission.fan(enemy,pass,.20,3,8.5,'enemy','strike');
      pass.fired=true;
    }
    if(u<1) return;
    enemy.passes++;
    enemy.side*=-1;
    enemy.pass=null;
    enemy.vx=enemy.side*4;
    enemy.vy=0;
    enter(enemy,enemy.passes<2?'climb':'breakaway');
  } else {
    steer(enemy,enemy.side*(W+2.6),H+3.5,dt,7.1);
  }
}

function shieldShip(mission,enemy,dt) {
  if(enemy.phase==='entry') {
    const targetX=clamp(mission.player.x*.53+enemy.originX*.48,-4.9,4.9);
    steer(enemy,targetX,enemy.y-2,dt);
    if(enemy.clock>5.5) enter(enemy,'breakaway');
  } else {
    steer(enemy,enemy.side*(W+2.6),enemy.y-3.5,dt);
  }
}

function dodgeShot(mission,enemy,dt) {
  const p=mission.player;
  const fracture=enemy.type==='fracture',mirror=enemy.type==='mirror',spider=enemy.type==='spider';
  if(spider && enemy.phase==='recover' && enemy.phaseAge>=1.18) {
    enemy.originX=enemy.x;
    enemy.side*=-1;
    enter(enemy,'entry');
  }
  if(enemy.phase==='entry' && enemy.y<H-.8 && enemy.y>p.y+1.7 && Math.abs(enemy.x-p.x)<1.05) {
    const side=Math.abs(enemy.x)>3.7?-Math.sign(enemy.x):enemy.side;
    enemy.shiftX=clamp(enemy.x+side*(fracture || spider?4:3.2),-W+.7,W-.7);
    enter(enemy,'sidestep');
  }
  if(enemy.phase==='sidestep') {
    steer(enemy,enemy.shiftX,enemy.y-1.4,dt,fracture || spider?9.9:7.9);
    if(enemy.phaseAge>=(spider?.46:.59)) {
      if(spider) {
        mission.fan(enemy,aimAhead(p,.18),.22,3,10.8,'enemy','ionEnemy');
      } else if(fracture) {
        const aim=aimAhead(p,.23);
        for(const side of [-1,1]) mission.fan({x:enemy.x+side*.53,y:enemy.y-.2},aim,.12,2,10.1,'enemy','ionEnemy');
      } else {
        mission.fan(enemy,aimAhead(p,mirror?.25:.14),mirror?.12:.19,mirror?4:3,mirror?10.3:9.1,'enemy','strike');
      }
      enemy.timer=1.4;
      enter(enemy,'recover');
    }
  } else {
    const weave=mirror || fracture || spider?Math.sin(enemy.clock*(fracture || spider?2.4:1.7))*1.36*enemy.drift:0;
    const targetX=enemy.phase==='recover'?enemy.shiftX+Math.sin(enemy.phaseAge*2.15)*1.15:enemy.originX+weave;
    steer(enemy,clamp(targetX,-W+.6,W-.6),enemy.y-2.1,dt);
  }
}

function siegeVolley(mission,enemy,dt) {
  const needle=enemy.type==='needle',relay=enemy.type==='relay';
  if(enemy.phase==='entry') {
    steer(enemy,enemy.side*(needle?4.5:3.3),7.05,dt);
    if(enemy.y>8.1) return;
    enemy.lock={...aimAhead(mission.player,needle?.31:.16),duration:needle?.74:.82};
    enemy.vx=enemy.vy=0;
    enter(enemy,'lock');
  } else if(enemy.phase==='lock') {
    if(enemy.phaseAge<enemy.lock.duration) return;
    enemy.mark=enemy.lock;
    enemy.lock=null;
    enemy.bursts=0;
    enemy.timer=0;
    enter(enemy,'volley');
  } else if(enemy.phase==='volley') {
    if(enemy.timer>0) return;
    const offset=relay?(enemy.bursts===0?-2.2:2.2):(enemy.bursts-1)*1.8;
    const x=clamp(enemy.mark.x+enemy.side*offset,-W+.3,W-.3);
    mission.fan(enemy,{x:needle?enemy.mark.x:x,y:enemy.mark.y},needle?.068:.14,needle || relay?3:2,
      needle?15:10.4,'enemy',relay?'ionEnemy':'strike');
    enemy.timer=relay?.37:.22;
    if(++enemy.bursts===(needle?1:relay?2:3)) enter(enemy,'breakaway');
  } else {
    steer(enemy,enemy.side*(W+2.6),enemy.y-1.55,dt,4.6);
  }
}

function broadside(mission,enemy,dt) {
  const side=enemy.side;
  if(enemy.phase==='entry') {
    steer(enemy,side*4.45,7.3,dt);
    if(enemy.y>8.4) return;
    enemy.lock={...aimAhead(mission.player,.28),duration:.76};
    enemy.vx=enemy.vy=0;
    enter(enemy,'lock');
  } else if(enemy.phase==='lock') {
    if(enemy.phaseAge<enemy.lock.duration) return;
    enemy.mark=enemy.lock;
    enemy.lock=null;
    enemy.bursts=0;
    enemy.timer=0;
    enter(enemy,'volley');
  } else if(enemy.phase==='volley') {
    steer(enemy,-side*4.8,6,dt,5.6);
    if(enemy.timer>0) return;
    const x=clamp(enemy.mark.x+side*(enemy.bursts-1)*2.1,-W+.5,W-.5);
    mission.fan(enemy,{x,y:enemy.mark.y},.14,3,11.8,'enemy','ionEnemy');
    enemy.timer=.45;
    if(++enemy.bursts===3) enter(enemy,'breakaway');
  } else {
    steer(enemy,-side*(W+2.6),enemy.y-1.7,dt,5.6);
  }
}

function tridentPass(mission,enemy,dt) {
  const side=enemy.side;
  if(enemy.phase==='entry') {
    steer(enemy,side*4.65,7.9,dt);
    if(enemy.y>9.1) return;
    enemy.lock={...aimAhead(mission.player,.24),duration:.71};
    enemy.vx=enemy.vy=0;
    enter(enemy,'lock');
  } else if(enemy.phase==='lock') {
    if(enemy.phaseAge<enemy.lock.duration) return;
    enemy.mark=enemy.lock;
    enemy.lock=null;
    enemy.vx=-side*8.4;
    enter(enemy,'slash');
  } else if(enemy.phase==='slash') {
    steer(enemy,-side*5.75,enemy.y-1.9,dt,9.8);
    if(enemy.phaseAge>.24 && enemy.bursts===undefined) {
      enemy.bursts=1;
      mission.fan(enemy,enemy.mark,.095,3,13.6,'enemy','ionEnemy');
    }
    if(enemy.phaseAge>.97 || enemy.x*side<-4.9) enter(enemy,'breakaway');
  } else {
    steer(enemy,-side*(W+2.5),enemy.y-1.9,dt,8.2);
  }
}

export function protectedBy(enemy) {
  const guard=enemy.guard;
  return guard && !guard.dead && guard.phase==='entry' && guard.y<=H && distance(enemy,guard)<=3.15?guard:null;
}

export function moveEnemy(mission,enemy,drone,dt) {
  const x=enemy.x,y=enemy.y;
  const combatY=mission.player.y;
  if(enemy.cargo) {
    if(enemy.phase==='entry' && enemy.phaseAge>=1.35) enter(enemy,'breakaway');
    const escaping=enemy.phase==='breakaway';
    steer(enemy,enemy.side*(escaping?W+2.8:3.7),escaping?10.4:6.3,dt,escaping?4.5:3.7);
  } else if(enemy.type==='flanker') flank(mission,enemy,dt);
  else if(enemy.type==='diver') dive(mission,enemy,dt);
  else if(enemy.type==='warden') shieldShip(mission,enemy,dt);
  else if(enemy.type==='weaver' || enemy.type==='mirror' || enemy.type==='fracture' || enemy.type==='spider') dodgeShot(mission,enemy,dt);
  else if(enemy.type==='siege' || enemy.type==='needle' || enemy.type==='relay') siegeVolley(mission,enemy,dt);
  else if(enemy.type==='magnetar') broadside(mission,enemy,dt);
  else if(enemy.type==='trident') tridentPass(mission,enemy,dt);
  else if(enemy.type==='thief' && mission.supply?.state==='falling') {
    const drop=mission.supply;
    enemy.x=approach(x,drop.x,dt*enemy.speed);
    enemy.y=approach(y,drop.y,dt*enemy.speed);
  } else if(drone) {
    steer(enemy,drone.x,drone.y,dt,2.6);
  } else if(enemy.guard && !enemy.guard.dead && enemy.guard.phase==='entry') {
    const guard=enemy.guard;
    steer(enemy,guard.x+enemy.drift*1.85,guard.y-.8,dt,4.5);
  } else {
    enemy.y-=enemy.speed*dt;
    if(enemy.type==='interceptor') {
      const span=1.75+Math.abs(enemy.originX)*.81;
      const target=enemy.originX+enemy.drift*span*Math.sin(enemy.clock*.99);
      enemy.x=approach(x,clamp(target,-W+.35,W-.35),dt*5.4);
    } else if(enemy.type==='skimmer') {
      enemy.x=approach(x,enemy.originX+Math.sin(enemy.clock*1.15)*enemy.drift*1.6,dt*4.6);
    } else if(enemy.type==='gunship' || enemy.type==='carrier' || enemy.type==='bastion' || enemy.type==='gate') {
      const target=clamp(enemy.originX+Math.sin(enemy.clock*.9)*1.5+mission.player.x*.34,-W+.85,W-.85);
      enemy.x=approach(x,target,dt*2.2);
    } else if(enemy.type==='raider') {
      const weave=enemy.drift*(2.75*Math.sin(enemy.clock*1.52)+.56*Math.sin(enemy.clock*4.2));
      const bias=enemy.y>combatY+2?mission.player.x*.35:0;
      enemy.x=approach(x,clamp(enemy.originX*.62+weave+bias,-W+.46,W-.46),dt*5.9);
    }
  }
  const dx=enemy.x-x,dy=enemy.y-y;
  if(enemy.type==='turret') return;
  const step=Math.max(dt,.001);
  enemy.flightVx=dx/step;
  enemy.flightVy=dy/step;
  let heading=enemy.heading;
  if(enemy.lock) heading=Math.atan2(enemy.lock.x-enemy.x,enemy.lock.y-enemy.y);
  else if(Math.abs(dx)+Math.abs(dy)>.0001) heading=Math.atan2(dx,dy);
  const change=Math.atan2(Math.sin(heading-enemy.heading),Math.cos(heading-enemy.heading));
  enemy.heading+=clamp(change,-dt*7.5,dt*7.5);
  enemy.bank=approach(enemy.bank,clamp(change*.8,-.57,.57),dt*3.8);
}
