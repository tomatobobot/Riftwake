import {Campaign} from '../game/campaign.js';
import {ROUTES} from '../game/routes.js';
import {loadProfile, recordRun, writeProfile} from '../game/progress.js';
import {FlightAudio} from './audio.js';
import {GameDisplay} from './display.js';
import {FrameClock} from './frame-clock.js';
import {FlightInput} from './input.js';
import {RenderBudget} from '../render/render-budget.js';

const STEP=1/60;

export function startGame(root) {
  const profile=loadProfile();
  const state={screen:'ready',profile,campaign:null,session:null,report:null};
  const clock=new FrameClock();
  const audio=new FlightAudio(profile.muted);
  const renderBudget=new RenderBudget(matchMedia('(pointer: coarse)').matches);
  const display=new GameDisplay(root,state,activate,renderBudget,requestFrame);
  let input,elapsed=0,budget=0,aftermath=0,aftermathDuration=0;
  let frameId=null,lastUpdate=performance.now();

  function requestFrame() {
    if(frameId===null && !document.hidden && state.screen!=='error') {
      frameId=requestAnimationFrame(frame);
    }
  }

  function setScreen(screen,focus) {
    state.screen=screen;
    input?.clear();
    budget=0;
    lastUpdate=performance.now();
    clock.reset(lastUpdate);
    renderBudget.resetTiming();
    display.showScreen(focus);
  }

  function go(screen,focus) {
    if(screen==='ready' && state.session) {
      if(state.session.status==='playing') {
        setScreen('paused','resume');
        return;
      }
      if(state.report && state.screen!=='results') {
        setScreen('results',resultsFocus());
        return;
      }
      state.campaign=state.session=state.report=null;
    }
    setScreen(screen,focus);
  }

  function begin() {
    state.campaign=new Campaign(profile);
    deploy(state.campaign.session);
  }

  function deploy(session) {
    audio.unlock();
    state.session=session;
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
    setScreen('results',resultsFocus());
  }

  function resultsFocus() {
    return state.campaign?.nextRoute?'next-stage':'retry';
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
      return;
    }
    switch(id) {
      case 'start': begin();break;
      case 'next-stage': {
        const next=state.campaign?.advance();
        if(next) deploy(next);
        break;
      }
      case 'restart':
      case 'retry':
        if(state.campaign && !state.report?.victory) deploy(state.campaign.retry());
        else begin();
        break;
      case 'resume': resume();break;
      case 'pause': setScreen('paused','resume');break;
      case 'skill': launchSkill();break;
      case 'route-open': go('routes');break;
      case 'nav-records': go('records');break;
      case 'nav-ready':
      case 'brand':
      case 'back': go('ready');break;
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
    display.showScreen();
  }

  function advance(dt) {
    const session=state.session;
    budget+=dt;
    if(budget<STEP) return;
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
    frameId=null;
    if(state.screen==='error' || document.hidden) return;
    const simulationStep=Math.max(0,Math.min(.1,(now-lastUpdate)/1000));
    lastUpdate=now;
    if(state.screen==='playing') advance(simulationStep);
    const playing=state.screen==='playing';
    const settling=state.screen==='results' && aftermath<aftermathDuration;
    const preview=state.screen==='ready' && !renderBudget.lowPower && !display.view.reduced;
    const fps=playing || settling?renderBudget.fps:preview?24:0;
    const dt=fps?clock.tick(now,fps):null;
    if(dt!==null) {
      if(settling) aftermath=Math.min(aftermathDuration,aftermath+dt);
      elapsed+=dt;
      if(playing && renderBudget.observe(now)) display.view.updateResolution();
    }
    display.draw(elapsed,dt!==null,aftermath);
    if(playing || preview || settling && aftermath<aftermathDuration) requestFrame();
  }

  try {
    display.initializeWorld(fail);
    input=new FlightInput(display.interfaceCanvas,display.world,{
      canFly:()=>state.screen==='playing',
      flight:()=>({player:state.session.player,worldW:display.view.worldW,worldH:display.view.worldH}),
      onEscape:escape,onSkill:launchSkill,onSuspend:suspend
    });
    setScreen('ready');
    document.addEventListener('visibilitychange',requestFrame);
  } catch(error) {
    console.error(error);
    fail();
  }
  display.observeLayout(()=>input?.cancelDrag());
}
