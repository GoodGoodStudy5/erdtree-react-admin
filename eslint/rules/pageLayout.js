/**
 * 页面目录与页面模型的文件只能落在固定位置, 白名单是 conventions.js 里两块配置的 ignores, 规则本身只要被命中就报.
 * 做成独立规则而不是 `no-restricted-syntax` 的选择器, 理由同 noRawColor.
 */
export const pageLayout = {
  meta: {
    type: 'problem',
    docs: {
      description: '页面目录与页面模型 (model/) 的文件只落在固定位置',
    },
    schema: [{ enum: ['page', 'model'] }],
    messages: {
      page: '页面目录顶层只放入口与页面本体. 列定义, 表单项, 词表, 判据与它们要渲染的组件进 model/, 组合组件进 components/',
      model:
        'model/ 里只放 index, config (码表与词表), utils (判据与派生), columns (列定义, 搜索项与表单项) 与 PascalCase 的渲染件. 角色装不下时升级成同名目录',
    },
  },

  create(context) {
    const messageId = context.options[0] ?? 'page';
    return {
      Program(node) {
        context.report({ node, loc: { line: 1, column: 0 }, messageId });
      },
    };
  },
};
