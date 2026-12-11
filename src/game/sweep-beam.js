import {clamp} from './math.js';
import {BOSS_DAMAGE} from './rules.js';

export const SWEEP_MOUNT=2.3;
export const SWEEP_MUZZLE=.57;
export const SWEEP_SPREAD=.018;
export const SWEEP_SPEED=178;
const PLAYER_MARGIN=.26;

export function beginSweep(boss,player) {
  const from=boss.y-SWEEP_MOUNT;
  const start=clamp(Math.atan2(player.x-boss.x,Math.max(5.2,from-player.y)),-.86,.86);
  const end=clamp(start+(start>0?-.84:.84),-.77,.77);
  return {
    kind:'sweep',x:boss.x,from,start,end,heading:start,age:0,warning:1.15,
    width:boss.phase===3?1.42:1.22,active:boss.phase===3?1.28:1.44,release:.19
  };
}

export function hitsSweep(beam,player) {
  const firing=beam.age-beam.warning;
  if(firing<0 || firing>=beam.active) return false;
  const x=player.x-beam.x,y=beam.from-player.y;
  const sin=Math.sin(beam.heading),cos=Math.cos(beam.heading);
  const along=x*sin+y*cos,across=x*cos-y*sin;
  return along>=SWEEP_MUZZLE && along<=SWEEP_MUZZLE+firing*SWEEP_SPEED &&
    Math.abs(across)<beam.width*.5+along*SWEEP_SPREAD+PLAYER_MARGIN;
}

export function updateSweep(mission,beam,dt) {
  const wasCharging=beam.age<beam.warning;
  beam.age+=dt;
  const firing=beam.age-beam.warning;
  const t=clamp(firing/beam.active,0,1);
  beam.x=mission.boss.x;
  beam.from=mission.boss.y-SWEEP_MOUNT;
  beam.heading=beam.start+(beam.end-beam.start)*t*t*(3-2*t);
  if(wasCharging && firing>=0 && firing<beam.active) mission.audio.push('bossSweep');
  if(!beam.hit && hitsSweep(beam,mission.player)) {
    beam.hit=mission.damagePlayer({x:beam.x,y:beam.from},mission.boss.apex?BOSS_DAMAGE.flagshipSweep:BOSS_DAMAGE.beam);
  }
  if(firing>=beam.active+beam.release) mission.boss.beam=null;
}
