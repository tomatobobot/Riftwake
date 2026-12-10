import {Mission} from '../game/mission.js';
import {AIRCRAFT, SKILLS} from '../game/equipment.js';
import {ROUTES} from '../game/routes.js';
import {loadProfile, recordRun, writeProfile} from '../game/progress.js';
import {FlightAudio} from './audio.js';
import {GameDisplay} from './display.js';
import {FrameClock} from './frame-clock.js';
import {FlightInput} from './input.js';

const STEP=1/60;

export function startGame(root) {
  const profile=loadProfile();
  const state={screen:'ready',profile,session:null,report:null};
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
    if(state.screen==='routes' && id.startsWith('route-')) {
      const route=id.slice(6);
      if(!Object.hasOwn(ROUTES,route)) return;
      profile.route=route;
      writeProfile(profile);
      display.refreshInterface({scene:true});
      display.announce(`已选择${ROUTES[route].name}`);
      return;
    }
    const equipment=/^(aircraft|skill)-(.+)$/.exec(id);
    if(equipment && state.screen===equipment[1] && state.session?.status!=='playing') {
      const [,slot,option]=equipment,choices=slot==='aircraft'?AIRCRAFT:SKILLS;
      if(!Object.hasOwn(choices,option)) return;
      profile[slot]=option;
      writeProfile(profile);
      display.refreshInterface({scene:slot==='aircraft'});
      display.announce(`已装备${choices[option].name}`);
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
      case 'aircraft-open': go('aircraft',`aircraft-${profile.aircraft}`);break;
      case 'skill-open': go('skill',`skill-${profile.skill}`);break;
      case 'nav-records': go('records');break;
      case 'nav-ready':
      case 'brand':
      case 'back': {
        const focus=state.screen==='aircraft' || state.screen==='skill'?`${state.screen}-open`:undefined;
        go('ready',focus);
        break;
      }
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
