import {Mission} from '../game/mission.js';
import {AIRCRAFT, SKILLS} from '../game/equipment.js';
import {LOADOUTS} from '../game/rules.js';
import {ROUTES} from '../game/routes.js';
import {buyUpgrade, loadProfile, recordRun, writeProfile} from '../game/progress.js';
import {FlightAudio} from './audio.js';
import {GameDisplay} from './display.js';
import {FrameClock} from './frame-clock.js';
import {FlightInput} from './input.js';

const STEP=1/60;

export function startGame(root) {
  const profile=loadProfile();
  const aircraftPage=Object.keys(AIRCRAFT).indexOf(profile.aircraft)>=6?1:0;
  const state={screen:'ready',profile,session:null,report:null,hangarTab:'aircraft',hangarMessage:'',aircraftPage};
  const clock=new FrameClock();
  const audio=new FlightAudio(profile.muted);
  const display=new GameDisplay(root,state,activate);
  const mobile=matchMedia('(max-width: 640px) and (pointer: coarse)');
  let input,elapsed=0,budget=0,aftermath=0,aftermathDuration=0;

  function setScreen(screen,focus) {
    state.screen=screen;
    input?.clear();
    budget=0;
    clock.reset(performance.now());
    display.showScreen(focus);
  }

  function go(screen,focus) {
    if(screen==='ready' && state.session?.status==='playing') {
      setScreen('paused','resume');
      return;
    }
    state.hangarMessage='';
    setScreen(screen,focus);
  }

  function begin() {
    audio.unlock();
    state.session=new Mission(profile);
    state.report=null;
    aftermath=0;
    aftermathDuration=0;
    display.resetBattle();
    setScreen('playing','stage');
    display.syncBattle();
  }

  function resume() {
    if(state.session?.status!=='playing') return;
    audio.unlock();
    setScreen('playing','stage');
  }

  function finish() {
    state.report=state.session.report();
    aftermathDuration=state.session.effects.reduce(
      (remaining,effect)=>effect.kind==='blast' || effect.kind==='missileBlast'?Math.max(remaining,effect.age):remaining,0
    );
    recordRun(profile,state.report);
    writeProfile(profile);
    setScreen('results','retry');
  }

  function launchSkill() {
    if(state.screen==='playing' && state.session.useSkill(input.read())) display.syncBattle();
  }

  function activate(id) {
    if(state.screen==='error') return;
    if(id.startsWith('nav-')) {
      go(id.slice(4));
      return;
    }
    if(id.startsWith('loadout-') && state.screen==='ready') {
      const loadout=id.slice(8);
      if(!Object.hasOwn(LOADOUTS,loadout)) return;
      profile.loadout=loadout;
      writeProfile(profile);
      display.refreshInterface();
      return;
    }
    if(id==='hangar-aircraft-page' && state.screen==='hangar' && state.hangarTab==='aircraft') {
      state.aircraftPage=1-state.aircraftPage;
      display.refreshInterface();
      return;
    }
    if(state.screen==='routes' && id.startsWith('route-')) {
      const route=id.slice(6);
      if(!Object.hasOwn(ROUTES,route)) return;
      profile.route=route;
      writeProfile(profile);
      display.refreshInterface({scene:true});
      display.announce(`已选择${ROUTES[route].name}`);
      return;
    }
    if(state.screen==='hangar' && id.startsWith('hangar-tab-')) {
      const tab=id.slice(11);
      if(!['aircraft','skill','upgrades','pickups'].includes(tab)) return;
      state.hangarTab=tab;
      display.refreshInterface();
      return;
    }
    const equipment=/^(aircraft|skill)-(.+)$/.exec(id);
    if(equipment && state.screen==='hangar' && state.session?.status!=='playing') {
      const [,slot,option]=equipment,choices=slot==='aircraft'?AIRCRAFT:SKILLS;
      if(!Object.hasOwn(choices,option)) return;
      profile[slot]=option;
      if(slot==='aircraft') state.aircraftPage=Object.keys(AIRCRAFT).indexOf(option)>=6?1:0;
      writeProfile(profile);
      display.refreshInterface();
      display.announce(`已装备${choices[option].name}`);
      return;
    }
    if(id.startsWith('upgrade-') && state.screen==='hangar' && state.session?.status!=='playing') {
      if(buyUpgrade(profile,id.slice(8))) {
        writeProfile(profile);
        state.hangarMessage='升级完成';
        display.refreshInterface();
        display.announce(state.hangarMessage);
      }
      return;
    }
    switch(id) {
      case 'start':
      case 'restart':
      case 'retry': begin();break;
      case 'resume': resume();break;
      case 'pause': setScreen('paused','resume');break;
      case 'skill': launchSkill();break;
      case 'route-open': go('routes');break;
      case 'brand':
      case 'back': go('ready');break;
      case 'result-hangar': go('hangar','nav-hangar');break;
      case 'audio':
        audio.muted=profile.muted=!profile.muted;
        audio.unlock();
        writeProfile(profile);
        display.refreshInterface();
        break;
    }
  }

  function escape() {
    if(state.screen==='playing') setScreen('paused','resume');
    else if(state.screen==='paused') resume();
    else if(state.screen!=='ready' && state.screen!=='error') go('ready');
  }

  function suspend() {
    if(state.screen==='playing') setScreen('paused');
    else input.clear();
  }

  function fail() {
    state.screen='error';
    input?.clear();
    display.showError();
  }

  function advance(dt) {
    const session=state.session;
    budget+=dt;
    const controls=input.read();
    while(budget>=STEP && session.status==='playing') {
      session.step(STEP,controls);
      budget-=STEP;
    }
    for(const type of session.audio) audio.play(type);
    session.audio.length=0;
    if(session.status!=='playing') finish();
    else display.syncBattle();
  }

  function frame(now) {
    if(state.screen==='error') return;
    requestAnimationFrame(frame);
    const playing=state.screen==='playing';
    const settling=state.screen==='results' && aftermath<aftermathDuration;
    const preview=state.screen==='ready' && !display.view.reduced;
    const fps=playing || settling?(mobile.matches?40:60):preview?(mobile.matches?16:24):0;
    const dt=fps?clock.tick(now,fps):null;
    if(dt!==null) {
      if(playing) advance(dt);
      if(settling) aftermath=Math.min(aftermathDuration,aftermath+dt);
      elapsed+=dt;
    }
    display.draw(elapsed,dt!==null,aftermath);
  }

  try {
    display.initializeWorld(fail);
    input=new FlightInput(display.stage,{
      canFly:()=>state.screen==='playing',
      flight:()=>({player:state.session.player,worldW:display.view.worldW,worldH:display.view.worldH}),
      onEscape:escape,onSkill:launchSkill,onSuspend:suspend
    });
    setScreen('ready');
    requestAnimationFrame(frame);
  } catch(error) {
    console.error(error);
    fail();
  }
  display.observeLayout(()=>input?.cancelDrag());
}
