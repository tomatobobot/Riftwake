import {FIELD} from './rules.js';
import {approach, distance} from './math.js';
import {refillShield} from './pickups.js';
import {earnExperience} from './flight-level.js';

const H=FIELD.halfHeight;

export function updateObjectives(mission,dt) {
  const p=mission.player;
  const {rescueAt,rescueX,supplyAt,supplyX}=mission.route;
  if(mission.time>=rescueAt && !mission.rescue) {
    mission.rescue={x:rescueX,y:10.5,hold:0,hp:3,state:'waiting',age:0};
    mission.setRadio('靠近信标救援',4);
  }
  const rescue=mission.rescue;
  if(rescue?.state==='waiting') {
    rescue.y-=2.05*dt;
    rescue.hold=distance(rescue,p)<2.25?rescue.hold+dt:Math.max(0,rescue.hold-dt*1.8);
    if(rescue.hold>=.48) {rescue.state='flight';rescue.age=0;mission.setRadio('护送无人机');mission.audio.push('pickup');}
    else if(rescue.y<-H-1) rescue.state='missed';
  } else if(rescue?.state==='flight') {
    rescue.age+=dt;rescue.y-=2.75*dt;rescue.x=approach(rescue.x,Math.sign(rescueX)*6.8,dt*1.65);
    if(rescue.age>=3.15) {
      rescue.state='saved';mission.marks.rescue=true;mission.score+=1000;earnExperience(mission,95);
      mission.setRadio('救援成功');mission.audio.push('pickup');
    }
  }
  if(mission.time>=supplyAt && !mission.supply) {
    const thief=mission.spawn('thief',-Math.sign(supplyX)*5.6,13.5);
    mission.supply={x:supplyX,y:10.1,thief,state:'falling',age:0,claim:0};
    mission.setRadio('靠近补给箱回收',4);
  }
  const drop=mission.supply;
  if(drop?.state!=='falling') return;
  drop.age+=dt;drop.y-=2.1*dt;
  if(drop.age<.75) return;
  if(distance(drop,p)<1.28) {
    drop.state='taken';mission.marks.supply=true;
    const refilled=refillShield(mission);
    p.boost=8;mission.score+=820;earnExperience(mission,80);
    mission.setRadio(refilled?'护盾恢复 · 射速提升':'射速提升');mission.audio.push('pickup');
  } else if(!drop.thief.dead && distance(drop,drop.thief)<1.15) {
    drop.claim+=dt;
    if(drop.claim>=2.6) {
      drop.state='stolen';drop.thief.dead=true;
      mission.spawn('gunship',drop.x,Math.min(H+1,drop.y+4));
      mission.setRadio('补给被夺');mission.audio.push('warning');
    }
  } else if(drop.y<-H-1) drop.state='missed';
}
