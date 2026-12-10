const LEFT=['ArrowLeft','KeyA'],RIGHT=['ArrowRight','KeyD'];
const DOWN=['ArrowDown','KeyS'],UP=['ArrowUp','KeyW'];
const MOVE_KEYS=new Set([...LEFT,...RIGHT,...DOWN,...UP]);
const axis=(held,positive,negative)=>Number(positive.some(key=>held.has(key)))-Number(negative.some(key=>held.has(key)));

export class FlightInput {
  constructor(surface,stage,{canFly,flight,onEscape,onSkill,onSuspend}) {
    this.surface=surface;
    this.held=new Set();
    this.drag=null;

    surface.addEventListener('pointerdown',e=>{
      if(e.defaultPrevented || !canFly() || this.drag || e.button!==0) return;
      const {left,right,top,bottom,width,height}=stage.getBoundingClientRect();
      if(e.clientX<left || e.clientX>=right || e.clientY<top || e.clientY>=bottom) return;
      const {player,worldW,worldH}=flight();
      this.drag={
        id:e.pointerId,startX:e.clientX,startY:e.clientY,shipX:player.x,shipY:player.y,
        target:{x:player.x,y:player.y},scaleX:worldW*2/width,scaleY:worldH*2/height
      };
      surface.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    surface.addEventListener('pointermove',e=>{
      const drag=this.drag;
      if(drag?.id!==e.pointerId) return;
      drag.target.x=drag.shipX+(e.clientX-drag.startX)*drag.scaleX;
      drag.target.y=drag.shipY-(e.clientY-drag.startY)*drag.scaleY;
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']) {
      surface.addEventListener(type,e=>{
        if(this.drag?.id===e.pointerId) this.drag=null;
      });
    }

    addEventListener('keydown',e=>{
      if(e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if(e.code==='Escape' && !e.repeat) {
        onEscape();
        return;
      }
      if(!canFly()) return;
      if(e.code==='Space') {
        e.preventDefault();
        if(!e.repeat) onSkill();
      }
      if(MOVE_KEYS.has(e.code)) {
        e.preventDefault();
        this.held.add(e.code);
      }
    });
    addEventListener('keyup',e=>this.held.delete(e.code));
    addEventListener('blur',onSuspend);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden && canFly()) onSuspend();
    });
  }

  read() {
    return {x:axis(this.held,RIGHT,LEFT),y:axis(this.held,UP,DOWN),touch:this.drag?.target};
  }

  cancelDrag() {
    if(this.drag) this.clear();
  }

  clear() {
    const drag=this.drag;
    this.drag=null;
    this.held.clear();
    if(drag && this.surface.hasPointerCapture(drag.id)) this.surface.releasePointerCapture(drag.id);
  }
}
