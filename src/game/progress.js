import { ROUTES } from './routes.js';
import { MAX_FLIGHT_LEVEL } from './flight-level.js';

const KEY='storm_channel_air_shooter_v1';
const STAGE_COUNT=Object.keys(ROUTES).length;
const emptyUpgrades=()=>({cannon:0,shield:0,emp:0});
const num=value=>Number.isFinite(value) ? Math.max(0,Math.floor(value)) : 0;
const level=value=>num(value)?Math.min(MAX_FLIGHT_LEVEL,num(value)):null;
const stage=value=>num(value)?Math.min(STAGE_COUNT,num(value)):null;
const markTotal=value=>value===4?4:3;
export function blankProfile() {
  return {credits:0,best:0,route:'storm',muted:true,upgrades:emptyUpgrades(),history:[]};
}
export function loadProfile(storage) {
  try {
    const raw=JSON.parse((storage ?? globalThis.localStorage)?.getItem(KEY)) || {},profile=blankProfile();
    profile.credits=num(raw.credits);profile.best=num(raw.best);profile.muted=raw.muted!==false;
    if(Object.hasOwn(ROUTES,raw.route)) profile.route=raw.route;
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
