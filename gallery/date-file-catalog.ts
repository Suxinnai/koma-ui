import type { Example } from './catalog.js';

export const dateFileExamples: Example[] = [
  {
    id: 'date-picker', name: 'Date Picker', title: '翻开一张纸上日历', category: 'input',
    description: '原生日期分段编辑配上自绘六周日历；墨线翻月、青柠选日，范围与步长仍由真实日期输入校验。',
    preview: '<koma-date-picker name="date" label="计划日期" value="2026-11-20" min="2026-01-01" max="2026-12-31" helper="点击右侧展开纸历；可用方向键选日，提交 ISO 日期。"></koma-date-picker>',
    initial: '自绘纸历 + 原生分段编辑 · 选日立即生效', keywords: '日期 日历 date native browser locale ISO min max step required calendar',
    code: '<koma-date-picker name="date" label="计划日期" value="2026-11-20" min="2026-01-01" max="2026-12-31" required helper="显示格式跟随浏览器和地区设置。"></koma-date-picker>\n<!-- .value 为 YYYY-MM-DD；value 属性是表单重置默认值。 -->',
    states: [
      { name: '原生范围', html: '<koma-date-picker label="可选日期" min="2026-11-01" max="2026-11-30" value="2026-11-20" required></koma-date-picker>', note: 'min / max / step / required 使用原生校验。不可选日期仍可聚焦阅读但不能提交；翻月不改变值，Escape 取消，清空会保留必填错误。' },
      { name: '只读与禁用', html: '<div class="variant-stack"><koma-date-picker label="已确认日期" value="2026-11-20" readonly></koma-date-picker><koma-date-picker label="等待确认" disabled></koma-date-picker></div>', note: '只读值仍会提交；禁用与 disabled fieldset 中的值不提交。' },
      { name: '错误说明', html: '<koma-date-picker label="计划日期" error="请选择项目允许的日期。" helper="日期不包含时区。"></koma-date-picker>', note: '帮助与错误通过 aria-describedby 关联；错误也进入原生 customError。' },
    ],
    api: [['value · .value', '默认 ISO 日期 / 当前字符串；无效日期规范化为空字符串'], ['min · max · step', '原生日期约束；step 单位为天'], ['required · readonly · disabled', '原生编辑、校验与表单语义；只读或禁用不打开面板'], ['input · change', '用户选日或清空各发一对；选择相同日期、程序赋值与重置静默'], ['日历键盘', 'F4 / Alt+↓ 打开；方向键 / Home / End / PageUp / PageDown 导航；Enter 选择；Escape 关闭'], ['公开 parts', 'field / control / label / helper / error / picker-trigger / picker-panel']],
  },
  {
    id: 'time-picker', name: 'Time Picker', title: '一列一列，排好本地时间', category: 'input',
    description: '纸面时分列与待选时间墨线，必要时展开秒和毫秒。应用才提交，取消不改值；原生分段编辑和范围步长继续有效。',
    preview: '<koma-time-picker name="time" label="开始时间" value="09:30" min="09:00" max="18:00" step="900" helper="每 15 分钟；面板中选择后点击应用，不转换时区。"></koma-time-picker>',
    initial: '自绘 24 小时时间列 · 草稿与已提交值分开', keywords: '时间 time native browser locale HH:mm seconds step milliseconds paper',
    code: '<koma-time-picker name="time" label="开始时间" value="09:30" min="09:00" max="18:00" step="900" required></koma-time-picker>\n<!-- .value 为 HH:mm[:ss[.sss]]；step 单位为秒，不进行时区转换。 -->',
    states: [
      { name: '分钟与秒', html: '<div class="variant-stack"><koma-time-picker label="每刻钟" value="09:30" step="900"></koma-time-picker><koma-time-picker label="精确到秒" value="09:30:15" step="1"></koma-time-picker></div>', note: '保留原生分段键盘编辑。面板方向键切换时间，跨列用左右键，符合原生约束后才可应用；待选过程不派发表单事件。' },
      { name: '三种尺寸', html: '<div class="variant-stack"><koma-time-picker label="紧凑" size="sm" value="09:30"></koma-time-picker><koma-time-picker label="标准" value="09:30"></koma-time-picker><koma-time-picker label="宽松" size="lg" value="09:30"></koma-time-picker></div>', note: '非对称纸边、虚线装订和提交墨线共用主题 token；关闭或减少动效不延迟值和焦点。' },
      { name: '毫秒与跨午夜', html: '<div class="variant-stack"><koma-time-picker label="毫秒精度" value="12:34:56.500" step="0.001"></koma-time-picker><koma-time-picker label="夜间时段" value="23:00" min="22:00" max="02:00" step="900"></koma-time-picker></div>', note: '毫秒用 000–999 有界输入，不生成上百万选项。跨午夜范围及 step 仍由原生 time 校验；取消不会丢失已有精度。' },
    ],
    api: [['value · .value', '默认值 / 当前 HH:mm[:ss[.sss]] 本地时间字符串'], ['min · max · step', '原生本地时间约束；step 单位为秒，支持小数、any 和跨午夜范围'], ['helper · error', '关联说明 / 原生 customError；错误不锁死面板编辑'], ['input · change', '应用或清空后的值改变才发一对；草稿、取消、相同值和程序写入静默'], ['面板键盘', 'F4 / Alt+↓ 打开；上下 / Home / End 选值，左右切列；Escape 取消'], ['公开 parts', 'field / control / label / helper / error / picker-trigger / picker-panel']],
  },
  {
    id: 'upload', name: 'Upload', title: '选择真实文件，不假装上传', category: 'input',
    description: '仅选择本地文件并列出文件名与大小。没有自动网络请求、虚构进度或成功状态；accept 只是客户端选择提示，不能代替服务端校验。',
    preview: '<koma-upload name="attachments" label="项目附件" accept=".txt,.pdf,image/*" multiple helper="仅本地选择。accept 不代替服务端的类型、内容与大小校验。"></koma-upload>',
    initial: '本地文件选择 · 文件仍需由你的真实表单或请求发送', keywords: '文件 附件 file upload local selection multipart FormData accept multiple remove clear',
    code: '<form method="post" enctype="multipart/form-data" action="/attachments">\n  <koma-upload name="attachments" label="项目附件" accept=".txt,.pdf" multiple required helper="accept 只作选择提示；服务端仍须校验文件。"></koma-upload>\n  <button type="submit">提交真实表单</button>\n</form>\n<!-- .files 为只读 File[] 快照；clear() 静默清空。组件本身不会发起请求。 -->',
    states: [
      { name: '单文件', html: '<koma-upload label="选择一个文件" helper="文件名安全地显示为文本，不会作为 HTML 解析。"></koma-upload>', note: '原生文件按钮保留键盘与可访问标签。文件不会被伪造成路径或文件名字符串提交。' },
      { name: '多文件与移除', html: '<koma-upload label="参考资料" name="references" multiple helper="选择后可逐项移除或清空。"></koma-upload>', note: 'FormData 在同一 name 下为每个实际 File 添加一条记录；移除和清空按钮不会提交外层表单。' },
      { name: '必填与禁用', html: '<div class="variant-stack"><koma-upload label="必需附件" required></koma-upload><koma-upload label="暂不可选择" disabled></koma-upload></div>', note: 'required 使用原生 valueMissing；重置清空选择，禁用字段不提交任何文件。' },
    ],
    api: [['name · multiple · accept', '表单字段名 / 多选 / 客户端选择提示（非服务端校验）'], ['.files', '只读 File[] 快照，内容为真实 File 对象；不可通过组件写入文件路径'], ['clear()', '静默清空；表单 reset 同样清空'], ['input · change', '选择、用户移除或清空各触发一次；程序 clear/reset 静默'], ['required · disabled · helper · error', '原生必填、fieldset 禁用、关联说明与错误']],
  },
];
