import { ROUTES } from './routes.js';
import { MAX_FLIGHT_LEVEL } from './flight-level.js';
import { AIRCRAFT, MODULES, SKILLS, MAX_SHIELD, MAX_SKILL_CHARGES } from './equipment.js';
import { EXPEDITION_LENGTH } from './rules.js';

const KEY='storm_channel_air_shooter_v1';
const emptyUpgrades=()=>({cannon:0,shield:0,emp:0});
const num=value=>Number.isFinite(value) ? Math.max(0,Math.floor(value)) : 0;
const level=value=>num(value)?Math.min(MAX_FLIGHT_LEVEL,num(value)):null;
const stage=value=>num(value)?Math.min(EXPEDITION_LENGTH,num(value)):null;
const markTotal=value=>value===4?4:3;
export function blankProfile() {
  return {credits:0,best:0,muted:true,upgrades:emptyUpgrades(),history:[],expedition:null};
}

function readExpedition(raw) {
  if(raw?.version!==1 || !Number.isInteger(raw.seed) || raw.seed<0 || raw.seed>0xffffffff ||
    !Number.isInteger(raw.stage) || raw.stage<1 || raw.stage>EXPEDITION_LENGTH) return null;
  const {seed,stage:entry,checkpoint}=raw;
  if(entry===1) return {version:1,seed,stage:entry,checkpoint:null};
  const {airframe,flight,skill,burstCount}=checkpoint ?? {};
  if(!airframe || !flight || !skill || !Object.hasOwn(AIRCRAFT,airframe.aircraft)) return null;
  const bounded=(value,min,max)=>Number.isFinite(value)?Math.max(min,Math.min(value,max)):min;
  const savedFrame=AIRCRAFT[airframe.aircraft];
  const maxHull=bounded(num(airframe.maxHull),savedFrame.hull,12);
  return {
    version:1,seed,stage:entry,checkpoint:{
      airframe:{
        aircraft:airframe.aircraft,maxHull,hull:bounded(num(airframe.hull),1,maxHull),
        shield:bounded(num(airframe.shield),0,MAX_SHIELD),
        frameHull:bounded(num(airframe.frameHull),savedFrame.hull,maxHull),
        frameShield:bounded(num(airframe.frameShield),savedFrame.shield,MAX_SHIELD),
        frameDamage:bounded(airframe.frameDamage,savedFrame.damage,2),
        combatModule:Object.hasOwn(MODULES,airframe.combatModule)?airframe.combatModule:null,
        damage:bounded(airframe.damage,.85,8),refits:bounded(num(airframe.refits),0,8)
      },
      burstCount:bounded(num(burstCount),3,5),
      flight:{level:bounded(num(flight.level),1,MAX_FLIGHT_LEVEL),experience:num(flight.experience),lastUpgrade:null},
      skill:{id:Object.hasOwn(SKILLS,skill.id)?skill.id:null,rank:bounded(num(skill.rank),0,8),
        left:bounded(num(skill.left),0,MAX_SKILL_CHARGES),cooldown:0,radius:bounded(skill.radius,7.4,12.2)}
    }
  };
}
export function loadProfile(storage) {
  try {
    const raw=JSON.parse((storage ?? globalThis.localStorage)?.getItem(KEY)) || {},profile=blankProfile();
    profile.credits=num(raw.credits);profile.best=num(raw.best);profile.muted=raw.muted!==false;
    profile.expedition=readExpedition(raw.expedition);
    for(const id of Object.keys(profile.upgrades)) profile.upgrades[id]=Math.min(3,num(raw.upgrades?.[id]));
    profile.history=Array.isArray(raw.history)?raw.history.filter(r=>r && Number.isFinite(r.score) && Number.isFinite(r.time)).slice(0,5).map(r=>({
      score:num(r.score),time:num(r.time),victory:r.victory===true,markTotal:markTotal(r.markTotal),
      markCount:Math.min(markTotal(r.markTotal),num(r.markCount)),level:level(r.level),
      route:Object.hasOwn(ROUTES,r.route)?r.route:'storm',stage:stage(r.stage)
    })):[];
    return profile;
  } catch {return blankProfile();}
}
export function writeProfile(profile,storage) {
  try {(storage ?? globalThis.localStorage)?.setItem(KEY,JSON.stringify(profile));} catch { /* Gameplay remains available without storage. */ }
}
export function recordRun(profile,report) {
  profile.best=Math.max(profile.best,report.score);
  profile.history.unshift({score:report.score,time:Math.floor(report.time),victory:report.victory,
    markCount:report.markCount,markTotal:markTotal(report.markTotal),level:level(report.level),route:report.route ?? 'storm',stage:stage(report.stage)});
  profile.history.length=Math.min(5,profile.history.length);
}
