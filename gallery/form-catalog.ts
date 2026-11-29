import type { Example } from './catalog.js';

export const formExamples: Example[] = [
  {
    id: 'form', name: 'Form', title: '保留真正的原生表单', category: 'input',
    description: '纸面字段、校验批注与明确的动作层次；仍由真正的原生 form 拥有值与提交。',
    preview: '<koma-form error-summary><form class="form-study" data-form-study><koma-form-item for="form-preview-name" label="项目名称" helper="试着清空标题，再点校验。" required><input id="form-preview-name" name="project" value="纸上计划"></koma-form-item><koma-space gap="sm"><koma-button type="submit" size="sm">校验并读取</koma-button><koma-button type="reset" size="sm" variant="secondary">恢复默认</koma-button></koma-space><output data-form-study-output class="study-result" role="status">只读取这份本地表单，不发送请求。</output></form></koma-form>',
    initial: '清空可看校验批注；有效提交会读取真实 FormData', keywords: 'form 原生表单 FormData 校验 错误汇总 controlled 受控',
    code: `<koma-form id="editor" error-summary summary-label="请检查以下字段">
  <form>
    <koma-input name="project" label="项目名称" required></koma-input>
    <button type="submit">保存</button>
    <button type="reset">重置</button>
  </form>
</koma-form>
<script type="module">
  const editor = document.querySelector('#editor');
  editor.nativeForm.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(editor.nativeForm, event.submitter);
    // 在这里使用真实的表单数据。
  });
  // 受控模式由调用方读取事件并写回属性；不需要任何框架包装。
  const field = editor.querySelector('koma-input');
  field.addEventListener('input', () => { const current = field.value; });
  field.value = '代码赋值不发出 input 或 change';
</script>`,
    states: [
      { name: '真正的表单归属', html: '<koma-form><form class="form-study" data-form-study><koma-input name="draft" label="草稿标题" value="新的想法"></koma-input><koma-space><koma-button size="sm" type="submit">读取草稿</koma-button><koma-button size="sm" type="reset" variant="secondary">重置草稿</koma-button></koma-space><output data-form-study-output class="study-result" role="status">原生 form 保持所有权。</output></form></koma-form>', note: '必须提供直接的原生 form；按钮执行真实的本地读取/重置，组件不伪造提交或网络保存。' },
      { name: '按需错误汇总', html: '<koma-form error-summary><form class="form-study" data-form-study><koma-input name="email" label="联系邮箱" type="email" required></koma-input><koma-button size="sm" type="submit">检查这个字段</koma-button><output data-form-study-output class="study-result" role="status">点击检查，或在字段中按 Enter。</output></form></koma-form>', note: '校验失败即出现批注，点击条目可聚焦真实字段；修正后再读取，批注收起，不让输入本身不停晃动。' },
    ],
    api: [['nativeForm', '直接的 light-DOM HTMLFormElement；不存在时为 null'], ['checkValidity() · reportValidity()', '委托原生方法；保留 invalid 与原生交互校验'], ['requestSubmit(submitter?) · reset()', '保留 submit/reset 事件与 preventDefault；无原生 form 时抛 InvalidStateError'], ['error-summary · summary-label', '可选错误汇总和可访问标题；不接管提交逻辑'], ['受控使用', '外部属性写入 + 原生/组件 input、change；.value 写入保持安静']],
  },
  {
    id: 'form-item', name: 'FormItem', title: '一项字段，一份清楚的说明', category: 'input',
    description: '用明确的 for 关联一个字段。原生字段使用同根 light-DOM 描述；KOMA 字段复用已有 label/helper/error 属性。',
    preview: '<koma-form-item for="item-preview-field" label="项目说明" helper="这一段提示与输入框真实关联。" required><input id="item-preview-field" name="details"></koma-form-item>',
    initial: '保留已有标签；只管理本组件添加的关联', keywords: 'form item label helper error 字段 布局 提示 关联',
    code: `<koma-form-item for="project-title" label="项目名称" helper="使用简短且具体的名称。" required>
  <koma-input id="project-title" name="project"></koma-input>
</koma-form-item>
<!-- 原生控件也可以；已有 label / aria-label 不会被覆盖。 -->
<koma-form-item for="native-title" label="原生标题" helper="同根描述关联。">
  <input id="native-title" name="nativeTitle">
</koma-form-item>`,
    states: [
      { name: '控件自己的内部标签', html: '<koma-form-item for="item-koma-field" label="说明" helper="复用内部消息区域，不重复绘制标签。"><koma-input id="item-koma-field" name="notes"></koma-input></koma-form-item>', note: '明确设置的 label/helper/error/required 暂时镜像到 KOMA 控件，取消 for 或断开连接时恢复控件原来的属性。' },
      { name: '错误说明', html: '<koma-form-item for="item-native-error" label="项目代号" error="请使用团队约定的代号。"><input id="item-native-error" name="code" value="待确认"></koma-form-item>', note: '原生字段的 error 是说明和 aria-invalid，不伪造原生有效性；业务错误由调用方使用字段的 setCustomValidity() 管理。KOMA 字段沿用自己的 error 行为。' },
    ],
    api: [['for', '显式目标 ID；只关联相同 DOM 根中的一个字段'], ['label · helper · error', '文字使用安全文本节点；保留消费者原有原生标签及描述'], ['required', '必填属性和视觉提示；移除时恢复目标原有值'], ['动态关联', '自动观察组件及局部父容器内的字段变动；跨局部容器移动后重设 for 或重连'], ['边界', '不同 shadow root 的 IDREF 不可互指；请把组件与原生目标放在同一根中']],
  },
  {
    id: 'label', name: 'Label', title: '独立的字段标题', category: 'input',
    description: '显式 for 提供实际的可访问名称、聚焦和激活；required 只呈现必填提示，不代替字段自身的 required。',
    preview: '<div class="label-study"><koma-checkbox id="label-preview-check" aria-label="同意公开这份草稿" required><span aria-hidden="true"></span></koma-checkbox><koma-label for="label-preview-check" required>同意公开这份草稿</koma-label></div>',
    initial: '点击标签，聚焦并切换真实复选框', keywords: 'label for required 可访问 标签 必填',
    code: `<div>
  <koma-label for="publish" required>同意公开草稿</koma-label>
  <input id="publish" type="checkbox" name="publish" required>
</div>`,
    states: [
      { name: '原生输入框', html: '<koma-form-item for="label-preview-name"><koma-label for="label-preview-name">显示名称</koma-label><input id="label-preview-name" name="displayName"></koma-form-item>', note: '独立 Label 提供同根关联；FormItem 为真实原生输入提供同一套纸墨字段样式，不把 ID 指向另一个 shadow root。' },
      { name: 'KOMA 字段的边界', html: '<koma-input label="项目标题" name="project" helper="已有内部标签时，直接使用 label，不重复叠加标题。"></koma-input>', note: 'KOMA 字段已有自己的标签和说明。独立 Label 适合外置字段标题；不要为了组件数量反复绘制相同标签。' },
    ],
    api: [['for', '同根目标 ID；点击聚焦并激活真实字段，禁用字段不激活'], ['required', '仅视觉必填提示；提示不加入可访问名称'], ['标签优先级', '原生 label、aria-label 或已有 aria-labelledby 优先；KOMA 复用内部 label API'], ['局部动态目标', '放在共同局部父容器中可自动处理插入、改名与重连；不观察整个 document']],
  },
];
