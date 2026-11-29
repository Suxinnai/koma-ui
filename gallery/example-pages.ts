export const examplePages = {
  workspace: {
    title: '项目工作台',
    crumb: '工作台',
    description: '从项目目录开始，打开一份完整的项目说明；这里的链接会前往对应页面，而不是滚动到组件卡片。',
  },
  projects: {
    title: '项目',
    crumb: '项目',
    description: '这份只读目录收录一个分镜练习。打开项目可阅读目标、步骤和验收要点。',
  },
  project: {
    title: '分镜练习',
    crumb: '分镜练习',
    description: '用十二个关键帧，讲清楚一个日常动作的起承转合。',
  },
  'icon-notes': {
    title: '图标与文字的配合',
    crumb: '图标说明',
    description: '什么时候只画图形，什么时候需要名称，以及如何把图标放进真正可操作的元素。',
  },
  'link-notes': {
    title: '链接使用说明',
    crumb: '链接说明',
    description: '地址、链接名称与目的地应该一致；打开、返回和新窗口仍由浏览器完成。',
  },
} as const;

export const exampleSources = {
  icon: 'Icon',
  space: 'Space',
  breadcrumb: 'Breadcrumb',
  link: 'Link',
  menu: 'Menu',
  dropdown: 'Dropdown',
  flex: 'Flex',
} as const;

export type ExamplePage = keyof typeof examplePages;
export type ExampleSource = keyof typeof exampleSources;

export function exampleHref(page: ExamplePage, source?: ExampleSource): string {
  return `./examples.html?view=${page}${source ? `&from=${source}` : ''}`;
}
