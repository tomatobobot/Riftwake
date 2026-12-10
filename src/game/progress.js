import { LOADOUTS, UPGRADES } from './rules.js';
import { AIRCRAFT, SKILLS } from './equipment.js';
import { ROUTES } from './routes.js';

const KEY='storm_channel_air_shooter_v1';
const emptyUpgrades=()=>({cannon:0,shield:0,emp:0});
const num=value=>Number.isFinite(value) ? Math.max(0,Math.floor(value)) : 0;
export function blankProfile() {
  return {credits:0,best:0,loadout:'focus',aircraft:'player',skill:'emp',route:'storm',muted:true,upgrades:emptyUpgrades(),history:[]};
}
export function loadProfile(storage) {
  try {
    const raw=JSON.parse((storage ?? globalThis.localStorage)?.getItem(KEY)) || {},profile=blankProfile();
    profile.credits=num(raw.credits);profile.best=num(raw.best);profile.muted=raw.muted!==false;
    if(Object.hasOwn(LOADOUTS,raw.loadout)) profile.loadout=raw.loadout;
    if(Object.hasOwn(AIRCRAFT,raw.aircraft)) profile.aircraft=raw.aircraft;
    if(Object.hasOwn(SKILLS,raw.skill)) profile.skill=raw.skill;
    if(Object.hasOwn(ROUTES,raw.route)) profile.route=raw.route;
    for(const id of Object.keys(UPGRADES)) profile.upgrades[id]=Math.min(UPGRADES[id].prices.length,num(raw.upgrades?.[id]));
    profile.history=Array.isArray(raw.history)?raw.history.filter(r=>r && Number.isFinite(r.score) && Number.isFinite(r.time)).slice(0,5).map(r=>({
      score:num(r.score),time:num(r.time),victory:r.victory===true,markCount:Math.min(3,num(r.markCount)),
      route:Object.hasOwn(ROUTES,r.route)?r.route:'storm'
    })):[];
    return profile;
  } catch {return blankProfile();}
}
export function writeProfile(profile,storage) {
  try {(storage ?? globalThis.localStorage)?.setItem(KEY,JSON.stringify(profile));} catch { /* Gameplay remains available without storage. */ }
}
export function buyUpgrade(profile,id) {
  if(!Object.hasOwn(UPGRADES,id)) return false;
  const level=profile.upgrades[id],price=UPGRADES[id].prices[level];
  if(price===undefined || profile.credits<price) return false;
  profile.credits-=price;profile.upgrades[id]++;return true;
}
export function recordRun(profile,report) {
  profile.credits+=report.salvage;profile.best=Math.max(profile.best,report.score);
  profile.history.unshift({score:report.score,time:Math.floor(report.time),victory:report.victory,
    markCount:report.markCount,route:report.route ?? 'storm'});
  profile.history.length=Math.min(5,profile.history.length);
}
