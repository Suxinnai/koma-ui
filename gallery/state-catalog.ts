import type { Example } from './catalog.js';

const imageSource = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="280" viewBox="0 0 480 280"><rect width="480" height="280" fill="#fffef8"/><path d="M0 230 170 90l110 100 74-62 126 102" fill="#d5f36b" stroke="#202820" stroke-width="2" stroke-linejoin="round"/><circle cx="365" cy="65" r="23" fill="#202820"/><path d="M24 251h432" stroke="#202820" stroke-width="2"/></svg>')}`;
const failedSource = 'data:image/png,not-an-image';

export const stateExamples: Example[] = [
  {
    id: 'tag', name: 'Tag', title: '分类纸签，按需移除', category: 'display',
    description: '用于主题、分类和已选筛选条件；不是状态 Badge，也不会把移除解释为成功。',
    preview: '<div class="tag-demo"><div class="variant-row"><koma-tag>设计系统</koma-tag><koma-tag variant="accent" removable>纸与墨</koma-tag><koma-tag variant="outline" removable disabled>锁定分类</koma-tag></div><button class="small-text-button" type="button" data-tag-restore>恢复示例标签</button></div>',
    initial: '关闭立即隐藏原元素，取消 close 可阻止移除', keywords: 'tag 标签 分类 筛选 removable close disabled',
    code: `<koma-tag id="category" removable variant="accent">设计系统</koma-tag>
<script type="module">
  const tag = document.querySelector('#category');
  tag.addEventListener('close', event => {
    // 当前分类仍被使用时，保留它。事件只触发一次。
    if (tag.hasAttribute('data-in-use')) event.preventDefault();
  });
  // tag.close() 请求关闭；tag.show() 恢复同一节点，不丢失监听器。
</script>`,
    states: [
      { name: '分类而非状态', html: '<div class="variant-row"><koma-tag>界面</koma-tag><koma-tag variant="accent">动效</koma-tag><koma-tag variant="outline">文案</koma-tag></div>', note: 'neutral / accent / outline；不附带警告、成功等状态含义。' },
      { name: '尺寸与可移除', html: '<div class="variant-row"><koma-tag size="sm" removable>紧凑</koma-tag><koma-tag removable>标准</koma-tag><koma-tag size="lg" removable>宽松</koma-tag></div>', note: '关闭控件是真实 type="button"；close 为可取消冒泡事件，未阻止时同步设置 hidden。' },
      { name: '禁用与长内容', html: '<div class="variant-row"><koma-tag removable disabled>由管理员固定的分类</koma-tag><koma-tag removable style="max-width:220px">一个需要保留完整内容并自然换行的较长分类名称</koma-tag></div>', note: 'disabled 保留可读标签并禁用关闭按钮；原始默认插槽节点和监听器始终保留。' },
    ],
    api: [['removable · disabled', '显示原生关闭按钮 / 禁止用户或 close() 关闭'], ['variant · size', 'neutral（默认）/ accent / outline；sm / md / lg'], ['label · close-label', '关闭名称上下文 / 完整的自定义关闭按钮名称'], ['close() → boolean · close', '每次有效请求触发一个可取消事件；允许则立即隐藏，返回 true'], ['show() · hidden', '静默恢复 / 原生可见性；不移除或重建消费方 DOM']],
  },
  {
    id: 'image', name: 'Image', title: '内容图片，留好位置', category: 'display',
    description: '实际 img 负责加载；画框预留比例，失败时不露出损坏图标，也不会自行重试。',
    preview: `<div class="material-study image-study"><koma-image data-study-image data-example-src="${imageSource}" src="${imageSource}" alt="纸色背景上的青柠山形与墨色圆日" width="480" height="280"></koma-image><button class="study-action" type="button" data-image-state>加载失败 / 恢复图片</button></div>`,
    initial: '图片、等待和失败共用一个无障碍名称', keywords: 'image 图片 alt fit lazy fallback error load 内容图',
    code: `<koma-image id="cover" src="/images/project-cover.webp"
  alt="项目手绘封面" width="480" height="280"
  loading="lazy" fit="cover"></koma-image>
<script type="module">
  const image = document.querySelector('#cover');
  image.addEventListener('load', event => console.log(event.detail.naturalWidth));
  image.addEventListener('error', () => console.log('当前图片无法加载'));
  // 由调用方决定是否更新 src；组件不重试、不猜测进度。
</script>`,
    states: [
      { name: '完整图片', html: `<koma-image src="${imageSource}" alt="青柠山形插画" width="360" height="210" loading="lazy" fit="contain"></koma-image>`, note: 'width / height 传给实际 img，并提前确定画框比例；CSS 可以覆盖宿主宽度。' },
      { name: '加载失败', html: `<koma-image src="${failedSource}" alt="目前不可用的项目封面" width="360" height="210" fallback="封面暂时无法显示"></koma-image>`, note: '这个本地数据地址确实无效。失败保留画框和原始 alt；修改 src 后重新进入 loading，支持恢复。' },
      { name: '长替代文字', html: `<koma-image src="${imageSource}" alt="一张纸色背景的原创插画：前景是有细墨线轮廓的青柠色折线山脉，右上角是一轮墨色圆日，下方以水平细线收住画面" width="360" height="210"></koma-image>`, note: '完整 alt 是唯一图片身份；内部 img 与可见占位图不重复朗读，也不截短替代文字。alt="" 表示装饰图。' },
      { name: '尚无来源', html: '<koma-image alt="尚未选择的项目封面" width="360" height="210" fallback="尚未选择图片"></koma-image>', note: '无 src 时为 empty，不发起请求；组件不把缺少来源伪装成网络错误。' },
    ],
    api: [['src · alt', '属性及同名属性读写；alt 默认为空（装饰图）'], ['width · height', '正整数尺寸及保留比例；未提供时画框预留 320 × 180'], ['loading · fit', 'eager（默认）/ lazy；cover（默认）/ contain / fill / none / scale-down'], ['fallback · slot="fallback"', '纯文本占位说明 / 可选的纯视觉占位内容'], ['state · data-state', '只读 empty / loading / loaded / error；不代表下载进度'], ['load · error', '每个当前来源最多一次最终事件；detail.src 为请求来源，load 另有真实 naturalWidth / naturalHeight']],
  },
  {
    id: 'loading', name: 'Loading', title: '忙碌时，诚实等待', category: 'feedback',
    description: '只表示任务仍在进行，不猜测百分比、不自动完成；减少动态效果时保留静态标记和清楚文字。',
    preview: '<div class="material-study"><koma-loading data-study-loading label="加载状态样式演示"></koma-loading><button class="study-action" type="button" data-loading-motion>暂停 / 恢复笔触</button></div>',
    initial: '静态状态演示；当前没有读取任务', keywords: 'loading 加载 busy status 等待 reduced motion inline',
    code: `<koma-loading id="busy" label="正在读取本地数据" hidden></koma-loading>
<!-- 真实操作开始时 busy.hidden = false；结束时 busy.hidden = true。
     组件不启动请求、不设置完成计时器。 -->`,
    states: [
      { name: '独立区域', html: '<koma-loading label="正在读取项目"></koma-loading>', note: '真实 role="status" 与可访问名称；不使用 progressbar，也不暴露不存在的 aria-valuenow。' },
      { name: '行内与尺寸', html: '<div class="variant-stack"><koma-loading inline size="sm" label="正在保存草稿"></koma-loading><koma-loading inline size="lg" label="正在整理项目"></koma-loading></div>', note: 'inline 去掉区域留白；默认插槽可放消费方的原生辅助内容，不复制节点。' },
      { name: '轻柔与关闭动效', html: '<div class="variant-stack"><koma-loading inline motion="subtle" label="慢速等待标记"></koma-loading><koma-loading inline motion="off" label="静态等待标记"></koma-loading></div>', note: 'full 依次落下短墨线，subtle 只轻淡明暗；off、全局关闭与系统减少动态效果取消实际动画。没有旋转圆圈或虚构进度。' },
    ],
    api: [['label · aria-label', '可见说明 / 可选的可访问名称覆盖；默认 Loading'], ['inline · size', '行内布局；sm / md / lg'], ['motion', 'full / subtle / off；遵守系统减少动态效果与全局策略'], ['hidden', '原生隐藏并取消动画；再次显示仅恢复忙碌标记'], ['默认插槽', '消费方原生辅助内容；组件不会代为启动任务或移动焦点']],
  },
  {
    id: 'empty', name: 'Empty', title: '空白，也有清楚的说明', category: 'feedback',
    description: '原创折角纸张插画配语义标题与说明；没有数据就如实说明，后续操作由消费方决定。',
    preview: '<div class="material-study"><koma-empty data-study-empty heading="还没有项目" description="创建后，项目会出现在这里。"><koma-link href="#top">回到页首 ↗</koma-link></koma-empty><button class="study-action" type="button" data-empty-visibility>收起 / 展开空态</button></div>',
    initial: '静态无数据说明，不自动请求或抢占焦点', keywords: 'empty 空状态 no data feedback heading description action',
    code: `<koma-empty id="empty" heading="还没有本地草稿" description="可以先创建一份空白草稿。">
  <button id="create-draft" type="button">创建本地草稿</button>
</koma-empty>
<script type="module">
  const empty = document.querySelector('#empty');
  document.querySelector('#create-draft').addEventListener('click', () => {
    const draft = document.createElement('p');
    draft.textContent = '未命名本地草稿';
    empty.before(draft);
    empty.hidden = true;
  });
</script>`,
    states: [
      { name: '默认说明', html: '<koma-empty></koma-empty>', note: '不提供属性也有 No items yet 和说明文字，不制造一枚无效按钮。' },
      { name: '明确的本地操作', html: '<koma-empty heading="这里还没有内容" description="继续浏览组件，或返回页首。"><koma-link href="#top">返回页首 ↗</koma-link></koma-empty>', note: '链接保留真实导航；从状态弹窗跳向页首时先关闭弹窗，不把焦点困在旧示例里。' },
      { name: '紧凑筛选空状态', html: '<koma-empty size="sm" heading="没有匹配结果" description="请更换筛选条件后再试。"></koma-empty>', note: 'sm / md / lg 调整留白和插画尺寸；说明可以设为空字符串，标题始终清楚。插画不参与无障碍树。' },
    ],
    api: [['heading', '语义 h2 标题，默认 No items yet'], ['description', '与区域关联的说明；空字符串隐藏说明'], ['label', '可选区域名称覆盖，不更改可见标题'], ['size', 'sm / md（默认）/ lg'], ['默认插槽', '可选原生动作或补充内容；无内置按钮、请求或焦点管理'], ['动效', '重现时的局部纸签提示；改写说明不反复播放，关闭或减动直接就位']],
  },
];
