import {BOSS_TIME, WAVES} from './rules.js';

export const ROUTES={
  storm:{
    name:'风暴水道',description:'浅礁、雨林与暴雨防波堤',bossTime:BOSS_TIME,bossName:'潮汐平台',
    rescueAt:27,rescueX:-4.3,supplyAt:52,supplyX:4.1,waves:WAVES,
    airframes:['scout','wing','thunder'],
    terrain:[{at:0,art:0},{at:11,art:1},{at:29,art:2},{at:46,art:3}]
  },
  harbor:{
    name:'夜港突围',description:'右侧救援，左侧拆塔压制堡垒',bossTime:76,bossName:'港口堡垒',
    rescueAt:24,rescueX:4.5,supplyAt:47,supplyX:-4.3,
    dock:{jammerX:-5.15,jammerWindow:8.1,rescueWindow:6.7,escortTime:2.55,escortRange:3.15},
    airframes:['tender','heavy','manta'],
    waves:[
      [1.2,'blockade',1],[5,'guard',-1],[9,'flank',-1],[13,'blockade',-1],
      [18,'siege',1],[22,'turrets',1],[26,'intercept',-1],[32,'blockade',1],
      [37,'dive',-1],[42,'escort',-1],[46,'blockade',-1],[51,'guard',1],
      [56,'turrets',-1],[61,'weavers',1],[66,'flank',-1],[71,'blockade',1],[74,'line',-1]
    ],
    terrain:[{at:0,art:4},{at:27,art:3},{at:49,art:4}]
  },
  ice:{
    name:'冰峡疾袭',description:'高速交错编队与冰雾伏击',bossTime:70,bossName:'冰峡哨站',
    rescueAt:21,rescueX:-3.8,supplyAt:43,supplyX:3.8,
    airframes:['lark','petrel','manta'],
    waves:[
      [1.1,'zipper',-1],[5,'dive',1],[8.8,'zipper',1],[13,'flank',1],
      [17,'weavers',-1],[22,'intercept',1],[26,'dive',-1],[31,'wedge',1],
      [35,'line',-1],[39,'flank',1],[44,'pincer',-1],[48,'guard',1],
      [52,'zipper',-1],[56,'siege',1],[61,'dive',1],[65,'wedge',-1],[68,'cross',1]
    ],
    terrain:[{at:0,art:5},{at:23,art:2},{at:42,art:5}]
  }
};
