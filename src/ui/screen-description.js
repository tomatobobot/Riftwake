import {AIRCRAFT} from '../game/equipment.js';
import {ROUTES} from '../game/routes.js';
import {EXPEDITION_LENGTH, OVERDRIVE} from '../game/rules.js';

export function describeScreen({screen,profile,session,campaign}) {
  if(screen==='records') {
    return profile.history.map(run=>{
      const level=run.level?`达到 ${run.level} 级，`:'';
      return `${ROUTES[run.route].name}，${run.victory?'突破成功':'任务结束'}，${run.score} 分，${level}完成 ${run.markCount} 项，${run.time} 秒。`;
    }).join('') || '暂无战绩';
  }
  if(screen==='results') {
    if(campaign?.nextRoute) return '本关通过。';
    return session.status==='victory'?'远征完成。':'任务结束。';
  }
  if(screen==='error') return '图形初始化失败。请用支持 WebGL2 的浏览器打开游戏。';
  const player=screen==='playing' || screen==='paused'?session.player:null;
  const grazes=player?.grazeGoal ?? OVERDRIVE.grazes;
  const aircraft=player?`第 ${session.stage} 关，共 ${session.stageCount} 关。${session.route.name}。当前战机是${AIRCRAFT[player.aircraft].name}。`:
    `${EXPEDITION_LENGTH} 关远征自动安排航线，进度在关卡之间保存。`;
  return `${aircraft}方向键、WASD 或拖动飞行。主炮自动开火，拾取改装会升级战机。近距离擦过 ${grazes} 发敌弹会触发火力过载。拾取的技能会视战况自动使用。空格或点击技能键可提前释放，Esc 暂停。`;
}
