import {AIRCRAFT_IMAGES, PICKUP_IMAGES, SKILL_IMAGES} from '../assets.js';
import {AIRCRAFT, MODULES, PICKUPS, SKILLS} from '../game/equipment.js';
import {UPGRADES} from '../game/rules.js';

const INK='#edf4f1',MUTED='#a6b9bb',MINT='#e4efc4';
const ITEMS={...PICKUPS,...MODULES};

export function drawHangar(ui,{profile,session,hangarTab,hangarMessage,aircraftPage}) {
  const locked=session?.status==='playing';
  const upgrading=hangarTab==='upgrades';
  const viewingItems=hangarTab==='pickups';
  const choosingAircraft=hangarTab==='aircraft';
  const compact=ui.stage.h<(choosingAircraft?406:360);
  const paged=choosingAircraft && compact;
  const height=Math.min(upgrading?264:compact?249:choosingAircraft?396:320,ui.stage.h-6);
  const {left,top,width}=ui.panel('机库',height,`${profile.credits.toLocaleString('en-US')} 回收点`);
  const cell=(width-12)/3;
  const tabWidth=(width-12)/4;
  for(const [index,[key,name]] of [['aircraft','战机'],['skill','技能'],['upgrades','升级'],['pickups','道具']].entries()) {
    const selected=key===hangarTab;
    ui.button(`hangar-tab-${key}`,name,left+index*(tabWidth+4),top+18,tabWidth,44,{kind:'nav',selected,pressed:selected});
  }

  let note;
  if(upgrading) {
    for(const [index,[id,upgrade]] of Object.entries(UPGRADES).entries()) {
      const level=profile.upgrades[id],price=upgrade.prices[level];
      const x=left+index*(cell+6);
      ui.text(upgrade.name,x+cell/2,top+79,{align:'center',size:13,width:cell-4});
      ui.text(`${level}/${upgrade.prices.length}`,x+cell/2,top+96,{align:'center',size:11,color:MUTED});
      ui.button(`upgrade-${id}`,price===undefined?'满级':`${price} 点`,x,top+109,cell,44,{
        disabled:locked || price===undefined || price>profile.credits,
        label:`${upgrade.name} ${level} 级，${upgrade.description}，${price===undefined?'满级':price+' 点升级'}`,
        description:true
      });
    }
    note=hangarMessage || '选择强化项目';
  } else {
    const entries=viewingItems?ITEMS:choosingAircraft?AIRCRAFT:SKILLS;
    const frames=viewingItems?PICKUP_IMAGES:choosingAircraft?AIRCRAFT_IMAGES:SKILL_IMAGES;
    const selected=profile[hangarTab];
    const columns=3;
    const cell=(width-(columns-1)*6)/columns;
    const horizontal=compact && !choosingAircraft;
    const options=Object.entries(entries);
    const visible=paged?options.slice(aircraftPage*6,aircraftPage*6+6):options;

    for(const [index,[id,option]] of visible.entries()) {
      const row=Math.floor(index/columns),column=index%columns;
      const x=left+column*(cell+6),y=top+68+row*(compact?46:75),cx=x+cell/2;
      const active=selected===id;
      if(!viewingItems) {
        ui.button(`${hangarTab}-${id}`,'',x,y,cell,compact?44:70,{
          disabled:locked,selected:active,pressed:active,label:`${option.name}，${option.description}`
        });
      }

      const color=viewingItems?option.color:active?MINT:INK;
      const art=Math.min(horizontal?25:compact?23:45,cell-8);
      const artX=horizontal?x+4:cx-art/2;
      const artY=horizontal?y+(44-art)/2:y+4;
      if(!ui.sprite(frames[id],artX,artY,art)) {
        ui.icon(choosingAircraft?'plane':id==='missile'?id:'emp',artX+art/2,artY+art/2,color);
      }
      const labelX=horizontal?x+(cell+art+3)/2:cx;
      const labelWidth=horizontal?cell-art-7:cell-6;
      const labelY=y+(horizontal?viewingItems?14:22:compact?34:viewingItems?51:57);
      ui.text(viewingItems?option.short:option.name,labelX,labelY,{size:12,align:'center',color,width:labelWidth});
      if(viewingItems) {
        ui.text(option.reward,labelX,y+(compact?30:65),{size:10,align:'center',color:MUTED,width:labelWidth});
      }
    }
    note=viewingItems?'击落 12、28 架时，两个模块可二选一':entries[selected].description;
  }
  const noteY=upgrading?161:compact?166:224+(choosingAircraft?75:0);
  const backY=upgrading?174:compact?176:237+(choosingAircraft?75:0);
  ui.text(locked && !viewingItems?'任务结束后可更换或升级':note,left+width/2,top+noteY,{
    color:MUTED,size:11,align:'center',width
  });
  if(paged) {
    const pageWidth=(width-6)*.42;
    ui.button('hangar-aircraft-page',aircraftPage?'上一页':'更多战机',left,top+backY,pageWidth,44);
    ui.button('back','返回出击',left+pageWidth+6,top+backY,width-pageWidth-6,44,{description:true});
  } else {
    ui.button('back','返回出击',left,top+backY,width,44,{description:true});
  }
}
