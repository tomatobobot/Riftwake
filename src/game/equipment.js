export const AIRCRAFT={
  player:{name:'海鹰',description:'均衡速度 · 6 格机体',hull:6,shield:1,speed:1,damage:1,hitbox:1},
  scout:{name:'疾隼',description:'高速小机身 · 5 格机体',hull:5,shield:1,speed:1.24,damage:.94,hitbox:.86},
  heavy:{name:'重明',description:'低速重火力 · 8 格机体 · 双护盾',hull:8,shield:2,speed:.81,damage:1.19,hitbox:1.18},
  wing:{name:'夜蝠',description:'擦弹 3 次就能过载 · 无初始护盾',hull:5,shield:0,speed:1.12,damage:.98,hitbox:.89,grazes:3},
  tender:{name:'信天翁',description:'拾取范围扩大 · 技能电池双倍补充',hull:6,shield:1,speed:.93,damage:.94,hitbox:1.06,pickupRadius:1.6,chargeGain:2},
  manta:{name:'银魟',description:'每四轮聚焦炮追加一轮双翼侧射',hull:7,shield:1,speed:.91,damage:1.04,hitbox:1.15,pods:true},
  lark:{name:'金翎',description:'释放技能后自动进入短时火力过载',hull:5,shield:1,speed:1.17,damage:.91,hitbox:.9,skillOverdrive:2.6},
  thunder:{name:'雷枭',description:'电磁轨炮蓄能加快，适合贯穿编队',hull:6,shield:1,speed:1.02,damage:1.03,hitbox:1.02,railRate:1.27},
  petrel:{name:'海燕',description:'护盾破裂时清除近处的敌弹',hull:6,shield:1,speed:1.13,damage:.96,hitbox:.93,shieldBurst:true}
};

export const SKILLS={
  emp:{name:'电磁脉冲',short:'EMP',description:'清除附近敌弹并震伤敌机',cooldown:1.35,color:'#9ceeff'},
  phase:{name:'相位冲刺',short:'冲刺',description:'沿操控方向冲刺，期间可穿过敌弹',cooldown:1.1,color:'#83ffd6'},
  lance:{name:'紫电贯穿',short:'贯穿',description:'直线贯穿前方的编队和部件',cooldown:1.55,color:'#d5b4ff'},
  counter:{name:'偏转矩阵',short:'偏转',description:'短时间把近处敌弹返射向敌机',cooldown:1.85,color:'#e3adff'},
  wingmen:{name:'僚机支援',short:'僚机',description:'两架僚机随行并各自瞄准敌机',cooldown:2.5,color:'#aee9ff'},
  missile:{name:'追踪导弹',short:'导弹',description:'发射四枚导弹，自动锁定并造成范围伤害',cooldown:2.25,color:'#ffc98b'}
};

export const PICKUPS={
  rapid:{name:'速射电池',short:'速射',reward:'加速射击',color:'#ffc67b'},
  shield:{name:'护盾芯片',short:'护盾',reward:'护盾 +1',color:'#94eaff'},
  charge:{name:'技能电池',short:'充能',reward:'技能 +1',color:'#d9b0ff'},
  repair:{name:'维修包',short:'维修',reward:'机体 +1',color:'#a7efbe'}
};

export const MODULES={
  cannon:{name:'火控模块',short:'增伤',reward:'本局主炮 +18%',color:'#ffbc71'},
  support:{name:'战术模块',short:'技能',reward:'技能 +2 · 本局增强',color:'#85f0da'}
};

export const MAX_SHIELD=6;
export const MAX_SKILL_CHARGES=5;
export const MAX_PICKUPS=12;
