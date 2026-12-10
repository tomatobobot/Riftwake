import {AIRCRAFT, PICKUPS, SKILLS} from '../game/equipment.js';

const FLIGHT_HELP='方向键、WASD 或拖动飞行。主炮自动开火。近距离擦过 5 发敌弹会触发火力过载。空格释放技能，Esc 暂停。';

export function describeScreen({screen,profile,session,report,hangarMessage,hangarTab}) {
  if(screen==='records') {
    return profile.history.map(run=>`${run.victory?'突破成功':'任务结束'}，${run.score} 分，完成 ${run.markCount} 项，${run.time} 秒。`).join('') || '暂无战绩';
  }
  if(screen==='hangar') {
    if(hangarTab==='pickups') {
      return Object.values(PICKUPS).map(item=>`${item.name}，${item.reward}`).join('。')+'。靠近掉落道具即可拾取。';
    }
    const status=session?.status==='playing'?'任务结束后可更换或升级。':hangarMessage;
    return `机库，${profile.credits} 回收点。已装备${AIRCRAFT[profile.aircraft].name}与${SKILLS[profile.skill].name}。${status}`;
  }
  if(screen==='results') {
    const objectives=[['平台',report.victory],['救援',report.rescue],['补给',report.supply]];
    const progress=objectives.map(([name,done])=>`${name}${done?'已完成':'未完成'}`).join('，');
    return `${report.victory?'突破成功':'任务结束'}，${report.score} 分，回收点加 ${report.salvage}，击落 ${report.kills}，受击 ${report.hits}。${progress}。`;
  }
  if(screen==='error') return '图形初始化失败。请用支持 WebGL2 的浏览器打开游戏。';
  return FLIGHT_HELP;
}
