import type { Example } from './catalog.js';

export const overlayExamples: Example[] = [
  {
    id: 'drawer', name: 'Drawer', title: '从边缘展开，保留页面上下文', category: 'overlay',
    description: '边缘像翻开的纸页：层叠纸边、装订刻度与方向收势；仍共用 Dialog 的真实模态和焦点生命周期。',
    preview: '<div class="overlay-example"><koma-button variant="secondary" data-dialog-open>打开侧边纸面</koma-button><koma-drawer heading="本地布局演示" description="只展示内容，不提交数据。" placement="end"><div class="material-study"><koma-typography level="3">给内容一个完整的边界</koma-typography><koma-input label="保留的输入" value="试着修改，再关闭重开"></koma-input><koma-typography variant="caption">Tab 保持在纸面里，Escape 返回触发器。</koma-typography></div><koma-button slot="footer" variant="secondary" data-dialog-close>关闭说明</koma-button></koma-drawer></div>',
    initial: '原生模态 · 立即关闭 · 输入保留', keywords: '抽屉 侧边栏 模态 drawer end start rtl sheet',
    code: '<button id="open-drawer" type="button">打开筛选</button>\n<koma-drawer id="filters" heading="筛选" placement="end">\n  <label>关键词 <input name="query"></label>\n</koma-drawer>\n<script type="module">\n  const drawer = document.querySelector("#filters");\n  document.querySelector("#open-drawer").addEventListener("click", () => drawer.showModal());\n  drawer.addEventListener("close", () => console.log(drawer.returnValue));\n</script>',
    states: [
      { name: '逻辑起点', html: '<div class="overlay-example" dir="rtl"><koma-button variant="secondary" data-dialog-open>RTL · start</koma-button><koma-drawer heading="逻辑起点" placement="start"><p>RTL 时从右侧展开；end 从左侧展开。</p></koma-drawer></div>', note: '纸边、握柄和入场方向一起跟随 start/end；top/bottom 使用上下纸面。' },
      { name: '底部纸面', html: '<div class="overlay-example"><koma-button variant="secondary" data-dialog-open>打开底部纸面</koma-button><koma-drawer heading="底部说明" placement="bottom"><p>从下方递进一张纸，正文独立滚动。数值与关闭不会等待装饰动画。</p></koma-drawer></div>', note: '完整模式保留纸面收势，轻柔模式缩短位移，关闭或系统减动直接收稳。' },
    ],
    api: [['placement · .placement', 'start / end（默认）/ top / bottom；start 与 end 尊重 RTL'], ['size', 'sm / md / lg；控制侧边抽屉宽度，始终限制在视口内'], ['heading · description', '原生 dialog 的名称与说明'], ['showModal() · close(value?) · open', '继承 Dialog 的原生模态、焦点限制与返回行为'], ['cancel · close · returnValue', 'cancel 可 preventDefault() 阻止 Escape；close 携带 { returnValue }'], ['默认 slot · footer slot', '保留真实内容、输入值和事件监听器']],
  },
  {
    id: 'popconfirm', name: 'Popconfirm', title: '确认意图，不替业务宣布成功', category: 'overlay',
    description: '一张有警示折角的决定纸签：标题、说明、确认与取消各有层次；按下只表达意图，不替业务宣布成功。',
    preview: '<koma-popconfirm heading="确认这次本地演示？" description="确认仅关闭这张确认片，不修改或删除任何内容。" confirm-label="确认演示" label="演示确认"><button slot="trigger" type="button">打开本地确认</button></koma-popconfirm>',
    initial: '确认只表示意图 · 不推断任务成功', keywords: '气泡确认 确认 取消 popconfirm confirm danger preventDefault',
    code: '<koma-popconfirm id="decision" heading="更新本地说明？" description="只修改下方本地文字。">\n  <button slot="trigger" type="button">更新说明</button>\n</koma-popconfirm>\n<output id="local-note">尚未确认</output>\n<script type="module">\n  document.querySelector("#decision").addEventListener("confirm", () => {\n    document.querySelector("#local-note").textContent = "已确认这次本地说明";\n  });\n  // 异步业务可先 event.preventDefault()，自行设置 loading，\n  // 在真实操作完成后调用 hide()。库不会执行操作或宣告成功。\n</script>',
    states: [
      { name: '谨慎确认', html: '<koma-popconfirm danger heading="确认本地选择？" description="这只是危险语义样式演示，不会删除内容。" confirm-label="确认选择"><button slot="trigger" type="button">危险语义示例</button></koma-popconfirm>', note: '危险纸签有独立对比色，键盘打开先聚焦取消；Escape 返回触发器，外部点击不抢回焦点。' },
      { name: '忙碌状态', html: '<koma-popconfirm loading heading="等待调用方处理" description="静态 loading 样式示例，没有后台任务。"><button slot="trigger" type="button">查看忙碌样式</button></koma-popconfirm>', note: 'loading 只限制确认，不伪造进度；取消与关闭仍立即生效。' },
      { name: '禁用', html: '<koma-popconfirm disabled heading="暂不可用" label="不可确认"></koma-popconfirm>', note: '禁用阻止用户打开和重复确认；并不假装已完成任何事情。' },
    ],
    api: [['heading · description', '清晰的确认标题与说明；用文本节点呈现'], ['confirm-label · cancel-label', '按钮文字，默认“确认”/“取消”'], ['danger · .danger', '危险语义色与谨慎的键盘初始焦点'], ['loading · .loading · disabled', 'loading 只禁用确认；disabled 阻止打开与操作'], ['confirm', '冒泡、composed、可取消；preventDefault() 保持打开，库从不执行业务'], ['cancel', '仅取消按钮发出一次；不更改真实 slotted 内容'], ['show() · hide() · toggle() · open', '继承 Popover 的原生 top-layer、定位与外部/Escape 关闭行为']],
  },
];
