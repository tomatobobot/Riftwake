export class CanvasControls {
  constructor(canvas,activate,invalidate) {
    this.canvas=canvas;
    this.activate=activate;
    this.invalidate=invalidate;
    this.buttons=new Map();
    this.hover=matchMedia('(hover: hover) and (pointer: fine)');
    canvas.tabIndex=0;
    canvas.setAttribute('role','application');
    canvas.setAttribute('aria-label','风暴水道游戏');

    canvas.addEventListener('pointerdown',event=>this.pointerDown(event));
    canvas.addEventListener('pointermove',event=>this.pointerMove(event));
    canvas.addEventListener('pointerup',event=>{
      const press=this.press;
      if(press?.pointer!==event.pointerId) return;
      const hit=this.hitTest(event);
      this.clearPress();
      if(hit?.id===press.id && !hit.disabled) this.activate(hit.id);
    });
    for(const type of ['pointercancel','lostpointercapture']) {
      canvas.addEventListener(type,event=>{
        if(this.press?.pointer===event.pointerId) this.clearPress();
      });
    }
    canvas.addEventListener('pointerleave',()=>this.setHover(null));
    canvas.addEventListener('focus',()=>{
      if(!this.settingFocus && canvas.matches(':focus-visible')) {
        this.keyboard=true;
        this.focused=this.enabled()[0]?.id;
      }
      this.updateFocus();
    });
    canvas.addEventListener('blur',()=>{
      this.focused=null;
      this.updateFocus();
    });
    canvas.addEventListener('keydown',event=>this.keyDown(event));
  }

  begin() {
    this.visible=new Map();
  }

  reset() {
    this.clearPress();
    this.setHover(null);
    this.focused=null;
  }

  register(id,control) {
    this.visible.set(id,{id,...control});
    return {
      hovering:this.hovered===id && !control.disabled,
      active:this.press?.id===id && this.press.inside && !control.disabled,
      focused:this.keyboard && this.focused===id && !control.disabled
    };
  }

  sync() {
    this.buttons=this.visible;
    if(this.buttons.get(this.hovered)?.disabled || !this.buttons.has(this.hovered)) this.setHover(null);
    if(this.buttons.get(this.focused)?.disabled || !this.buttons.has(this.focused)) this.focused=null;
    this.updateLabel();
  }

  hitTest(event) {
    const {left,top}=this.canvas.getBoundingClientRect();
    const x=event.clientX-left,y=event.clientY-top;
    let hit=null;
    for(const control of this.buttons.values()) {
      const [bx,by,w,h]=control.rect;
      if(x>=bx && x<bx+w && y>=by && y<by+h) hit=control;
    }
    return hit;
  }

  pointerDown(event) {
    if(event.button!==0) return;
    const hit=this.hitTest(event);
    this.keyboard=false;
    this.focused=null;
    this.updateFocus();
    if(!hit) return;
    event.preventDefault();
    if(hit.disabled || this.press) return;
    this.press={id:hit.id,pointer:event.pointerId,inside:true};
    this.canvas.setPointerCapture(event.pointerId);
  }

  pointerMove(event) {
    if(!this.hover.matches && this.press?.pointer!==event.pointerId) return;
    const hit=this.hitTest(event);
    if(this.press?.pointer===event.pointerId) {
      const inside=hit?.id===this.press.id && !hit.disabled;
      if(inside!==this.press.inside) {
        this.press.inside=inside;
        this.invalidate();
      }
    }
    if(this.hover.matches && event.pointerType!=='touch') this.setHover(hit && !hit.disabled?hit.id:null);
  }

  setHover(id) {
    if(this.hovered===id) return;
    this.hovered=id;
    this.canvas.style.cursor=id?'pointer':'';
    this.invalidate();
  }

  clearPress() {
    if(!this.press) return;
    const {pointer}=this.press;
    this.press=null;
    if(this.canvas.hasPointerCapture(pointer)) this.canvas.releasePointerCapture(pointer);
    this.invalidate();
  }

  enabled() {
    return [...this.buttons.values()].filter(control=>!control.disabled);
  }

  focus(id) {
    this.focused=id;
    this.settingFocus=true;
    this.canvas.focus({preventScroll:true});
    this.settingFocus=false;
    this.updateFocus();
  }

  updateLabel() {
    const label=this.buttons.get(this.focused)?.label;
    const name=label?`风暴水道游戏，${label}`:'风暴水道游戏';
    if(this.canvas.getAttribute('aria-label')!==name) this.canvas.setAttribute('aria-label',name);
  }

  updateFocus() {
    this.updateLabel();
    this.invalidate();
  }

  keyDown(event) {
    if(event.ctrlKey || event.metaKey || event.altKey) return;
    this.keyboard=true;
    if(event.code==='Tab') {
      const options=this.enabled();
      const index=options.findIndex(control=>control.id===this.focused);
      const next=index<0?(event.shiftKey?options.at(-1):options[0]):options[index+(event.shiftKey?-1:1)];
      if(next) event.preventDefault();
      this.focused=next?.id;
      this.updateFocus();
      return;
    }
    if(event.code!=='Enter' && event.code!=='NumpadEnter' && event.code!=='Space') return;
    const selected=this.buttons.get(this.focused);
    if(!selected || selected.disabled) return;
    event.preventDefault();
    if(!event.repeat) this.activate(selected.id);
  }
}
