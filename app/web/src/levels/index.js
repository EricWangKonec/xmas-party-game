// 关卡注册表：每关一个组件。组件收到 props { level, info, submit }
//   info   = 服务器 /open 的返回（第 7 关含 6 个数字；开发模式含答案）
//   submit = async (answer) => 服务器判定结果；对错的动效和弹窗由外层 Level.vue 处理
// 每关对应的手绘图（components/Art.vue）
export const LEVEL_ART = { 1: 'reindeer', 2: 'candy', 3: 'sleigh', 4: 'tree', 5: 'bell', 6: 'star', 7: 'santa' };

export const LEVEL_COMPONENTS = {
  1: () => import('./Placeholder.vue'),
  2: () => import('./Placeholder.vue'),
  3: () => import('./Placeholder.vue'),
  4: () => import('./Placeholder.vue'),
  5: () => import('./Placeholder.vue'),
  6: () => import('./Placeholder.vue'),
  7: () => import('./Final.vue'),
};
