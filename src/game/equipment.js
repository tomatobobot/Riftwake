export const AIRCRAFT={
  player:{name:'海鹰',hull:6,shield:1,speed:1,damage:1,hitbox:1},
  scout:{name:'疾隼',description:'高速小机身',hull:5,shield:1,speed:1.24,damage:.94,hitbox:.86},
  heavy:{name:'重明',description:'强化机体与火力',hull:8,shield:2,speed:.81,damage:1.19,hitbox:1.18},
  wing:{name:'夜蝠',description:'擦弹 3 次就能过载',hull:5,shield:0,speed:1.12,damage:.98,hitbox:.89,grazes:3},
  tender:{name:'信天翁',description:'扩大拾取范围并双倍充能',hull:6,shield:1,speed:.93,damage:.94,hitbox:1.06,pickupRadius:1.6,chargeGain:2},
  manta:{name:'银魟',description:'追加双翼侧射',hull:7,shield:1,speed:.91,damage:1.04,hitbox:1.15,pods:true},
  lark:{name:'金翎',description:'释放技能触发过载',hull:5,shield:1,speed:1.17,damage:.91,hitbox:.9,skillOverdrive:2.6},
  thunder:{name:'雷枭',description:'加快电磁轨炮蓄能',hull:6,shield:1,speed:1.02,damage:1.03,hitbox:1.02,railRate:1.27},
  petrel:{name:'海燕',description:'破盾清除近处敌弹',hull:6,shield:1,speed:1.13,damage:.96,hitbox:.93,shieldBurst:true},
  kite:{name:'苍鸢',description:'轻机身与高速扫射',hull:6,shield:1,speed:1.29,damage:.96,hitbox:.82,spreadRate:1.32},
  shade:{name:'暮影',description:'低空掠过后快速充能',hull:6,shield:1,speed:1.14,damage:1.08,hitbox:.91,grazes:3,railRate:1.16},
  bulwark:{name:'铁鲲',description:'厚护盾与双侧火力',hull:9,shield:3,speed:.83,damage:1.17,hitbox:1.19,pods:true,shieldBurst:true},
  corona:{name:'日冕',description:'过载启动时释放环形等离子弹',hull:7,shield:2,speed:1.06,damage:1.03,hitbox:1.06,plasmaRing:true},
  prism:{name:'折光',description:'悬浮翼舱交叉扫射',hull:6,shield:1,speed:1.18,damage:1.03,hitbox:.94,crossPods:true},
  crescent:{name:'幽弦',description:'释放技能时追加两侧弧光齐射',hull:6,shield:1,speed:1.15,damage:1.07,hitbox:.93,skillWings:true},
  monolith:{name:'磁垒',description:'轨炮每命中四次回充一道护盾',hull:9,shield:2,speed:.9,damage:1.12,hitbox:1.14,railRecharge:true},
  comet:{name:'冰彗',description:'轻机体与高频脉冲',hull:6,shield:1,speed:1.23,damage:1.02,hitbox:.88,pulseRate:1.42},
  harpoon:{name:'星矛',description:'轨炮多贯穿一个目标',hull:8,shield:2,speed:.97,damage:1.13,hitbox:1.09,railPierce:1}
};

export const SKILLS={
  emp:{name:'电磁脉冲',short:'EMP',description:'清除附近敌弹并震伤敌机',cooldown:1.35,color:'#9ceeff'},
  phase:{name:'相位冲刺',short:'冲刺',description:'沿操控方向冲刺，期间可穿过敌弹',cooldown:1.1,color:'#83ffd6'},
  lance:{name:'紫电贯穿',short:'贯穿',description:'直线贯穿前方的编队和部件',cooldown:1.55,color:'#d5b4ff'},
  counter:{name:'偏转矩阵',short:'偏转',description:'短时间把近处敌弹返射向敌机',cooldown:1.85,color:'#e3adff'},
  wingmen:{name:'僚机支援',short:'僚机',description:'两架僚机随行并各自瞄准敌机',cooldown:2.5,color:'#aee9ff'},
  missile:{name:'追踪导弹',short:'导弹',description:'发射四枚导弹，自动锁定并造成范围伤害',cooldown:2.25,color:'#ffc98b'},
  arc:{name:'弧闪链雷',short:'链雷',description:'电弧在四个邻近目标之间传导',cooldown:2.1,color:'#9af9ff'},
  salvo:{name:'折光齐射',short:'齐射',description:'同时发射两排交错的扇形脉冲',cooldown:1.9,color:'#e2b8ff'},
  repairDrone:{name:'应急维修',short:'急修',description:'机体受损时恢复两点耐久',cooldown:3.4,color:'#a5ffbd'},
  aegis:{name:'回充护盾',short:'回盾',description:'敌弹即将命中时补充两道护盾',cooldown:2.8,color:'#ffe2a0'}
};

export const PICKUPS={
  rapid:{name:'速射电池',short:'速射',reward:'加速射击',color:'#ffc67b'},
  shield:{name:'护盾芯片',short:'护盾',reward:'护盾 +1',color:'#94eaff'},
  charge:{name:'技能电池',short:'充能',reward:'技能 +1',color:'#d9b0ff'},
  repair:{name:'维修包',short:'维修',reward:'机体 +1',color:'#a7efbe'},
  capacitor:{name:'轨炮电容',reward:'立即充能 · 短时加速',color:'#ffb363'},
  shieldCell:{name:'双层护盾',reward:'护盾 +2',color:'#82eaff'},
  splitCell:{name:'散射晶片',reward:'接下来三组脉冲散射',color:'#ddb0ff'},
  decoy:{name:'诱饵信标',reward:'解除导弹追踪',color:'#84f4ff'}
};

export const MODULES={
  cannon:{name:'火控模块',short:'增伤',reward:'本局主炮 +18%',color:'#ffbc71'},
  support:{name:'战术模块',short:'技能',reward:'技能 +2 · 本局增强',color:'#85f0da'},
  railGraze:{name:'擦弹蓄能',short:'擦弹蓄能',reward:'擦弹缩短轨炮蓄能',color:'#8de9f5'},
  counterPulse:{name:'偏转联动',short:'偏转联动',reward:'偏转后脉冲散射',color:'#e3adff'}
};

export const MAX_SHIELD=6;
export const MAX_SKILL_CHARGES=5;
export const MAX_PICKUPS=12;
export const PICKUP_SPRITE_SIZE=1.03;

export function pickupScale(item) {
  return item.kind==='airframe'?1.61:item.kind==='skill'?1.35:item.pair?1.22:1;
}
