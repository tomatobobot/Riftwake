import {AIRCRAFT_IMAGES, PICKUP_IMAGES, SKILL_IMAGES} from '../assets.js';
import {AIRCRAFT, PICKUPS, SKILLS} from '../game/equipment.js';
import {UPGRADES} from '../game/rules.js';

const INK='#edf4f1',MUTED='#a6b9bb',MINT='#e4efc4';

export function drawHangar(ui,{profile,session,hangarTab,hangarMessage}) {
  const locked=session?.status==='playing';
  const height=Math.min(264,ui.stage.h-6);
  const {left,top,width}=ui.panel('机库',height,`${profile.credits.toLocaleString('en-US')} 回收点`);
  const cell=(width-12)/3;
  const tabWidth=(width-12)/4;
  for(const [index,[key,name]] of [['aircraft','战机'],['skill','技能'],['upgrades','升级'],['pickups','道具']].entries()) {
    const selected=key===hangarTab;
    ui.button(`hangar-tab-${key}`,name,left+index*(tabWidth+4),top+18,tabWidth,44,{kind:'nav',selected,pressed:selected});
  }

  let note;
  if(hangarTab==='pickups') {
    for(const [index,[id,item]] of Object.entries(PICKUPS).entries()) {
      const x=left+index*(tabWidth+4),cx=x+tabWidth/2;
      const art=Math.min(46,tabWidth-4);
      if(!ui.sprite({atlas:'equipment',...PICKUP_IMAGES[id]},cx-art/2,top+73,art)) {
        ui.icon('emp',cx,top+93,item.color);
      }
      ui.text(item.short,cx,top+130,{size:12,align:'center',color:item.color,width:tabWidth});
      ui.text(item.reward,cx,top+145,{size:10,align:'center',color:MUTED,width:tabWidth});
    }
    note='击落敌机获得掉落道具，靠近拾取';
  } else if(hangarTab==='upgrades') {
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
    const choosingAircraft=hangarTab==='aircraft';
    const data=choosingAircraft?AIRCRAFT:SKILLS,frames=choosingAircraft?AIRCRAFT_IMAGES:SKILL_IMAGES;
    const selected=profile[hangarTab];
    for(const [index,[id,option]] of Object.entries(data).entries()) {
      const x=left+index*(cell+6),y=top+68,cx=x+cell/2;
      const active=selected===id;
      ui.button(`${hangarTab}-${id}`,'',x,y,cell,78,{
        disabled:locked,selected:active,pressed:active,label:`${option.name}，${option.description}`
      });
      const color=active?MINT:INK;
      const artSize=Math.min(50,cell-10);
      if(!ui.sprite(frames[id],cx-artSize/2,y+4,artSize)) ui.icon(choosingAircraft?'plane':'emp',cx,y+26,color);
      ui.text(option.name,cx,y+62,{size:12,align:'center',color,width:cell-6});
    }
    note=data[selected].description;
  }
  ui.text(locked && hangarTab!=='pickups'?'任务结束后可更换或升级':note,left+width/2,top+161,{
    color:MUTED,size:11,align:'center',width
  });
  ui.button('back','返回出击',left,top+(height<260?170:174),width,44,{description:true});
}
