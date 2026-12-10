import {AtlasTextures} from '../render/atlas-textures.js';
import {OceanScene} from '../render/scene.js';
import {FlightHud} from '../ui/hud.js';
import {GameInterface} from '../ui/interface.js';
import {describeScreen} from '../ui/screen-description.js';

function makeCanvas(id) {
  const node=document.createElement('canvas');
  node.id=id;
  return node;
}

export class GameDisplay {
  constructor(root,state,activate,renderBudget,requestFrame) {
    this.state=state;
    this.root=root;
    this.renderBudget=renderBudget;
    this.requestFrame=requestFrame;
    this.sceneDirty=true;
    this.uiDirty=true;
    this.lastSkill='';
    this.lastAirframe=null;

    this.world=makeCanvas('world');
    this.hudCanvas=makeCanvas('hud');
    this.interfaceCanvas=makeCanvas('interface');
    for(const canvas of [this.world,this.hudCanvas]) canvas.setAttribute('aria-hidden','true');
    root.append(this.world,this.hudCanvas,this.interfaceCanvas);
    this.atlases=new AtlasTextures(renderBudget.lowPower,()=>{
      this.sceneDirty=true;
      this.uiDirty=true;
      this.requestFrame();
    });
    this.menu=new GameInterface(this.interfaceCanvas,activate,this.atlases,()=>{
      this.uiDirty=true;
      this.requestFrame();
    });
  }

  initializeWorld(onContextLost) {
    this.view=new OceanScene(this.world,()=>{
      this.sceneDirty=true;
      this.requestFrame();
    },this.renderBudget,this.atlases);
    this.hud=new FlightHud(this.hudCanvas,this.view);
    this.world.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      onContextLost();
    });
  }

  observeLayout(onResize) {
    this.resize();
    const observer=new ResizeObserver(()=>{
      if(this.resize()) onResize();
    });
    observer.observe(this.root);
    observer.observe(this.world);
  }

  resize() {
    const {clientWidth:w,clientHeight:h,offsetLeft:x,offsetTop:y}=this.world;
    if(!w || !h) return;
    const radius=parseFloat(getComputedStyle(this.world).borderTopLeftRadius);
    const sw=this.root.clientWidth,sh=this.root.clientHeight,dpr=globalThis.devicePixelRatio || 1;
    const layout=`${sw},${sh},${x},${y},${w},${h},${radius},${dpr}`;
    if(layout===this.layout) return;
    this.layout=layout;
    this.menu.resize(sw,sh,{x,y,w,h,radius},this.renderBudget.overlayRatio(sw,sh,dpr));
    if(this.view && this.state.screen!=='error') {
      this.view.resize(w,h);
      this.hud.resize(w,h,this.renderBudget.overlayRatio(w,h,dpr));
      this.sceneDirty=true;
    }
    this.drawInterface();
    this.requestFrame();
    return true;
  }

  showScreen(focus) {
    this.root.dataset.screen=this.state.screen;
    this.sceneDirty=true;
    this.updateDescription();
    this.drawInterface();
    this.requestFrame();
    if(focus) this.menu.focus(focus==='stage'?null:focus);
  }

  refreshInterface({scene=false}={}) {
    this.updateDescription();
    this.uiDirty=true;
    if(scene) this.sceneDirty=true;
    this.requestFrame();
  }

  updateDescription() {
    this.interfaceCanvas.setAttribute('aria-description',describeScreen(this.state));
  }

  resetBattle() {
    this.lastSkill='';
    this.lastAirframe=null;
  }

  syncBattle() {
    const {session}=this.state,{id,left,cooldown}=session.skill;
    const skill=`${id}:${left}:${cooldown>0}`;
    if(this.lastSkill!==skill) {
      this.lastSkill=skill;
      this.uiDirty=true;
    }
    if(this.lastAirframe!==session.player.aircraft) {
      this.lastAirframe=session.player.aircraft;
      this.updateDescription();
    }
  }

  drawInterface() {
    if(!this.menu.stage) return;
    this.menu.draw(this.state);
    this.uiDirty=false;
  }

  draw(elapsed,ticked,aftermath) {
    const {session,screen}=this.state;
    if(ticked || this.sceneDirty) {
      this.view.draw(session,screen,elapsed,aftermath,this.state.profile.route);
      this.hud.draw(session,screen);
      this.sceneDirty=false;
    }
    if(this.uiDirty) this.drawInterface();
  }
}
