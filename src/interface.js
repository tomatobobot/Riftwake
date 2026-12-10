import {UPGRADES} from './mission.js';

const FONT='Inter,"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
const PAGE='#0c171d', INK='#edf4f1', MUTED='#a6b9bb', ACCENT='#e4efc4', LINE='#9dbcb45c';
const money=value=>value.toLocaleString('en-US');

export class GameInterface {
  constructor(canvas,controls,activate,invalidate) {
    this.canvas=canvas;
    this.controls=controls;
    this.ctx=canvas.getContext('2d');
    this.buttons=new Map();
    this.touch=matchMedia('(pointer: coarse)');
    this.hover=matchMedia('(hover: hover) and (pointer: fine)');
    controls.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(button && !button.disabled) activate(button.id);
    });
    for(const type of ['pointerover','pointerout','pointerdown','pointerup','pointercancel','focusin','focusout']) {
      controls.addEventListener(type,invalidate);
    }
    this.touch.addEventListener('change',invalidate);
  }

  resize(w,h,stage) {
    this.w=w;
    this.h=h;
    this.stage=stage;
    const dpr=Math.min(devicePixelRatio || 1,2.5,Math.sqrt(1750000/(w*h)));
    this.canvas.width=Math.round(w*dpr);
    this.canvas.height=Math.round(h*dpr);
  }

  focus(id) {
    this.buttons.get(id)?.focus({preventScroll:true});
  }

  box(x,y,w,h,r,fill,stroke) {
    const c=this.ctx;
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    if(fill) {c.fillStyle=fill;c.fill();}
    if(stroke) {c.lineWidth=1;c.strokeStyle=stroke;c.stroke();}
  }

  text(value,x,y,{size=13,color=INK,weight=600,align='left',width}={}) {
    const c=this.ctx;
    c.font=`${weight} ${size}px ${FONT}`;
    c.textAlign=align;
    c.textBaseline='middle';
    c.fillStyle=color;
    if(width) c.fillText(value,x,y,width);
    else c.fillText(value,x,y);
  }

  icon(name,x,y,color) {
    const c=this.ctx;
    c.save();
    c.translate(x,y);
    c.fillStyle=color;
    c.strokeStyle=color;
    c.lineWidth=1.65;
    c.lineCap='round';
    c.lineJoin='round';
    c.beginPath();
    if(name==='plane' || name==='muted' || name==='sound') {
      const shape=name==='plane'
        ? [[0,-10],[2,-4],[9,4],[9,7],[2,4],[1,10],[-1,10],[-2,4],[-9,7],[-9,4],[-2,-4]]
        : [[-11,-4],[-7,-4],[-2,-8],[-2,8],[-7,4],[-11,4]];
      c.moveTo(...shape[0]);
      for(const point of shape.slice(1)) c.lineTo(...point);
      c.closePath();
      c.fill();
      if(name!=='plane') {
        c.beginPath();
        if(name==='muted') {c.moveTo(2,5);c.lineTo(10,-4);}
        else c.arc(1,0,7,-.85,.85);
        c.stroke();
      }
    } else if(name==='pause') {
      c.fillRect(-5,-7,3,14);
      c.fillRect(2,-7,3,14);
    } else if(name==='emp') {
      c.moveTo(1,-8);c.lineTo(-4,1);c.lineTo(3,1);c.lineTo(-1,8);c.stroke();
    } else if(name==='arrow') {
      c.moveTo(-8,0);c.lineTo(8,0);c.moveTo(3,-5);c.lineTo(8,0);c.lineTo(3,5);c.stroke();
    } else {
      const angles=name==='focus'?[-3,3]:[-5,0,5];
      for(const offset of angles) {
        c.moveTo(name==='focus'?offset:offset*.5,4);c.lineTo(offset,-5);
      }
      c.stroke();
    }
    c.restore();
  }

  button(id,text,x,y,w,h,options={}) {
    const {kind='quiet',icon,selected=false,disabled=false,pressed,label=text,current,title,description}=options;
    const existing=this.buttons.get(id);
    const hovering=this.hover.matches && existing?.matches(':hover') && !disabled;
    const active=existing?.matches(':active') && !disabled;
    const focused=existing?.matches(':focus-visible');
    this.visible.set(id,{label,rect:[x,y,w,h],disabled,pressed,current,title,description});

    const primary=kind==='primary', nav=kind==='nav', plain=kind==='brand'||nav&&!selected;
    const fill=primary?(active?'#c6d4a4':hovering?'#f2f9dc':ACCENT):
      active?'#12252b':selected||hovering?'#263f43':disabled?'#142a33':'#10252deb';
    const color=primary?'#172721':disabled?MUTED:selected&&!nav?ACCENT:plain&&nav&&!hovering?MUTED:INK;
    if(!plain || hovering) this.box(x,y,w,h,8,fill,primary?null:selected&&!nav?'#e4efc491':LINE);
    if(focused) this.box(x-2,y-2,w+4,h+4,10,null,ACCENT);
    const cy=y+h/2;
    if(kind==='brand') {
      this.icon(icon,text?x+11:x+w/2,cy,ACCENT);
      if(text) this.text(text,x+28,cy,{weight:750,size:14});
    } else if(primary) {
      this.text(text,x+w/2,cy,{weight:800,size:16,align:'center',color});
      this.icon('arrow',x+w-25,cy,color);
    } else if(icon && text) {
      const size=kind==='emp'?11:13,iconWidth=14,gap=7;
      this.ctx.font=`600 ${size}px ${FONT}`;
      const labelLeft=x+(w-this.ctx.measureText(text).width-iconWidth-gap)/2+iconWidth+gap;
      this.icon(icon,labelLeft-gap-iconWidth/2,cy,selected?ACCENT:color);
      this.text(text,labelLeft,cy,{color,size});
    } else if(icon) {
      this.icon(icon,x+w/2,cy,color);
    } else {
      this.text(text,x+w/2,cy,{align:'center',color,width:w-10});
    }
  }

  syncButtons() {
    for(const [id,button] of this.buttons) {
      if(!this.visible.has(id)) {button.remove();this.buttons.delete(id);}
    }
    let previous=null;
    for(const [id,{label,rect,disabled,pressed,current,title,description}] of this.visible) {
      let button=this.buttons.get(id);
      if(!button) {
        button=document.createElement('button');
        button.type='button';
        button.id=id;
        button.className='game-control';
        this.buttons.set(id,button);
      }
      const next=previous?previous.nextElementSibling:this.controls.firstElementChild;
      if(button!==next) this.controls.insertBefore(button,next);
      previous=button;
      const [x,y,w,h]=rect;
      Object.assign(button.style,{left:`${x}px`,top:`${y}px`,width:`${w}px`,height:`${h}px`});
      button.disabled=disabled;
      button.setAttribute('aria-label',label);
      button.title=title || '';
      if(pressed===undefined) button.removeAttribute('aria-pressed');
      else button.setAttribute('aria-pressed',String(pressed));
      if(current) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
      if(description) button.setAttribute('aria-describedby','screen-details');
      else button.removeAttribute('aria-describedby');
    }
  }

  header(screen,profile) {
    const left=Math.max(4,(this.w-590)/2),right=this.w-left;
    const style=getComputedStyle(this.canvas.parentElement);
    const safeTop=parseFloat(style.paddingTop)-parseFloat(style.getPropertyValue('--header-height'));
    const y=(this.stage.y+safeTop-44)/2,cx=this.w/2,step=this.w<390?44:54;
    const compact=this.w<310;
    this.button('brand',compact?'':'打飞机',left,y,compact?44:72,44,{kind:'brand',icon:'plane',label:'打飞机，返回出击'});
    const tab=['hangar','records'].includes(screen)?screen:'ready';
    for(const [i,[name,label]] of [['ready','出击'],['hangar','机库'],['records','战绩']].entries()){
      this.button(`nav-${name}`,label,cx+(i-1.5)*step,y,step,44,{kind:'nav',selected:tab===name,current:tab===name});
    }
    this.button('audio','',right-44,y,44,44,{
      icon:profile.muted?'muted':'sound',pressed:!profile.muted,label:profile.muted?'开启游戏音效':'关闭游戏音效'
    });
  }

  ready(profile) {
    const {x,y,w,h}=this.stage,c=this.ctx;
    const shade=c.createLinearGradient(0,y,0,y+h);
    shade.addColorStop(0,'#06171db5');
    shade.addColorStop(.31,'#06171d00');
    shade.addColorStop(.57,'#081a2000');
    shade.addColorStop(.91,'#081a20dc');
    shade.addColorStop(1,'#07181efa');
    c.fillStyle=shade;
    c.fillRect(x,y,w,h);
    const cx=x+w/2,short=h<450;
    const size=short?34:Math.min(70,Math.max(45,innerWidth*.094));
    const titleY=short?30:Math.min(92,Math.max(42,innerHeight*.1))+size/2;
    this.text('风暴水道',cx,y+titleY,{size,align:'center',weight:850,color:'#f5f7e8'});
    const bw=Math.min(290,w-42),bx=cx-bw/2;
    const startH=short?44:52,ctaY=y+h-(short?12:Math.min(42,Math.max(20,innerHeight*.05)))-20-startH;
    for(const [i,[id,label,description]] of [['focus','聚焦','聚焦主炮，双束直射'],['spread','扫荡','扫荡主炮，五路散射']].entries()) {
      const selected=profile.loadout===id;
      this.button(`loadout-${id}`,label,bx+i*(bw+8)/2,ctaY-54,(bw-8)/2,44,{
        selected,pressed:selected,label:description,icon:id
      });
    }
    this.button('start','开始出击',bx,ctaY,bw,startH,{kind:'primary',description:true});
    this.text(this.touch.matches?'拖动飞行 · 主炮自动开火':'WASD 移动 · 主炮自动开火',cx,ctaY+startH+15,{
      align:'center',size:12,color:'#c2d0ce',weight:500
    });
  }

  battle(session) {
    const {x,y,w,h}=this.stage,count=session.emp.left;
    this.button('pause','',x+w-58,y+14,44,44,{icon:'pause',label:'暂停游戏',title:'暂停 · Esc'});
    this.button('emp',`EMP ${count}`,x+w-94,y+h-60,80,46,{
      kind:'emp',icon:'emp',disabled:count===0 || session.emp.cooldown>0,
      label:`释放 EMP，剩余 ${count} 次`,title:'EMP · 空格'
    });
  }

  panel(title,height,aside='') {
    const stage=this.stage,w=Math.min(stage.w-24,360);
    const x=stage.x+(stage.w-w)/2,y=stage.y+(stage.h-height)/2;
    this.box(x,y,w,height,12,'#11262ef5',LINE);
    const left=x+18,right=x+w-18,top=y+28;
    this.text(title,left,top,{size:24,weight:750,width:right-left});
    if(aside) this.text(aside,right,top,{size:12,color:ACCENT,align:'right',width:w-125});
    return {left,right,top,width:right-left};
  }

  paused() {
    const {left,top,width}=this.panel('已暂停',170);
    this.button('resume','继续战斗',left,top+24,width,46,{kind:'primary'});
    this.button('restart','重新出击',left,top+78,width,44);
  }

  results(report) {
    const {left,top,width}=this.panel(report.victory?'突破成功':'任务结束',244);
    for(const [i,[name,key]] of [['平台','victory'],['救援','rescue'],['补给','supply']].entries()) {
      const x=left+i*62,done=report[key];
      this.box(x,top+23,55,24,5,done?'#d9eac52b':'#a9c5c01a');
      this.text(`${done?'✓':'◇'} ${name}`,x+27.5,top+35,{align:'center',size:11,color:done?ACCENT:MUTED});
    }
    const stats=[['得分',money(report.score)],['回收点',`+${report.salvage}`],['击落',report.kills],['受击',report.hits]];
    const tile=(width-15)/4;
    for(const [i,[label,value]] of stats.entries()) {
      const x=left+i*(tile+5);
      this.box(x,top+55,tile,45,5,'#a9c5c00d',LINE);
      this.text(label,x+tile/2,top+68,{align:'center',color:MUTED,size:10});
      this.text(value,x+tile/2,top+86,{align:'center',weight:750,width:tile-7});
    }
    this.button('retry','再次出击',left,top+112,width,46,{kind:'primary',description:true});
    this.button('result-hangar','前往机库',left,top+166,width,44);
  }

  hangar(profile,locked,message) {
    const status=locked?'任务结束后可升级':message;
    const {left,right,top,width}=this.panel('机库',status?249:233,`${money(profile.credits)} 回收点`);
    for(const [i,[id,upgrade]] of Object.entries(UPGRADES).entries()) {
      const level=profile.upgrades[id],price=upgrade.prices[level],y=top+18+i*44;
      this.text(`${upgrade.name} · ${level}/${upgrade.prices.length}`,left,y+13,{size:13});
      this.text(upgrade.description,left,y+31,{color:MUTED,size:11,width:width-85});
      const label=price===undefined?'满级':`${price} 点升级`;
      this.button(`upgrade-${id}`,label,right-75,y,75,44,{
        disabled:locked || price===undefined || price>profile.credits,
        label:`${upgrade.name} ${level} 级，${upgrade.description}，${label}`,description:true
      });
    }
    if(status) this.text(status,left,top+159,{color:MUTED,size:11});
    this.button('back','返回出击',left,top+(status?169:153),width,44,{description:true});
  }

  records(profile) {
    const rows=profile.history,rowH=this.stage.h<360?26:38,listH=Math.max(34,rows.length*rowH);
    const {left,right,top,width}=this.panel('战绩',112+listH,rows.length?`最佳 ${money(profile.best)}`:'');
    if(!rows.length) this.text('暂无战绩',left,top+36,{color:MUTED});
    for(const [i,run] of rows.entries()) {
      const y=top+22+i*rowH;
      this.text(run.victory?'突破成功':'任务结束',left,y+8,{size:12});
      this.text(`${run.markCount}/3 · ${run.time} 秒`,left,y+21,{color:MUTED,size:10});
      this.text(money(run.score),right,y+13,{size:14,align:'right',color:ACCENT});
    }
    this.button('back','返回出击',left,top+26+listH,width,44,{description:true});
  }

  draw({screen,profile,session,report,hangarMessage}) {
    const c=this.ctx,{x,y,w,h,radius}=this.stage;
    c.setTransform(this.canvas.width/this.w,0,0,this.canvas.height/this.h,0,0);
    c.clearRect(0,0,this.w,this.h);
    this.visible=new Map();
    const backdrop=c.createRadialGradient(this.w/2,y+Math.min(250,h/2),0,this.w/2,y+Math.min(250,h/2),this.w/2);
    backdrop.addColorStop(0,'#25424a');
    backdrop.addColorStop(1,'#25424a00');
    c.fillStyle=backdrop;
    c.fillRect(0,0,this.w,this.h);
    this.header(screen,profile);
    c.save();
    c.beginPath();
    c.roundRect(x,y,w,h,radius);
    c.clip();
    c.clearRect(x,y,w,h);
    if(screen==='ready') this.ready(profile);
    else if(screen==='playing') this.battle(session);
    else {
      c.fillStyle='#07151bab';
      c.fillRect(x,y,w,h);
      if(screen==='paused') this.paused();
      if(screen==='results') this.results(report);
      if(screen==='hangar') this.hangar(profile,session?.status==='playing',hangarMessage);
      if(screen==='records') this.records(profile);
      if(screen==='error') {
        c.fillStyle=PAGE;
        c.fillRect(x,y,w,h);
        const {left,top,width}=this.panel('图形初始化失败',96);
        this.text('请用支持 WebGL2 的浏览器打开游戏。',left,top+35,{color:MUTED,width});
      }
    }
    c.restore();
    this.box(x+.5,y+.5,w-1,h-1,radius,null,'#8caaa760');
    this.syncButtons();
  }
}
