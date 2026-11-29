import '../src/components/breadcrumb.js';
import '../src/components/icon.js';
import '../src/components/link.js';
import { setMotion } from '../src/core/motion.js';
import { exampleHref, examplePages, exampleSources, type ExamplePage, type ExampleSource } from './example-pages.js';

const root = document.documentElement;
let theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
try {
  const savedTheme = localStorage.getItem('koma-gallery-theme');
  if (savedTheme === 'light' || savedTheme === 'dark') theme = savedTheme;
  const motion = localStorage.getItem('koma-gallery-motion');
  if (motion === 'full' || motion === 'subtle' || motion === 'off') {
    setMotion(motion);
    root.dataset.motion = motion;
  }
} catch { /* The pages remain usable when storage is unavailable. */ }
root.dataset.theme = theme;

const query = new URLSearchParams(location.search);
const requested = query.get('view') || 'workspace';
const page = Object.hasOwn(examplePages, requested) ? requested as ExamplePage : undefined;
const from = query.get('from') || '';
const source = Object.hasOwn(exampleSources, from) ? from as ExampleSource : undefined;
const href = (destination: ExamplePage): string => exampleHref(destination, source);
const returnLink = document.querySelector<HTMLAnchorElement>('#example-return')!;
if (source) {
  returnLink.href = `./#component-${source}`;
  returnLink.textContent = `返回 ${exampleSources[source]} 示例 ↗`;
}
for (const link of document.querySelectorAll<HTMLAnchorElement>('#example-page-nav [data-view]')) {
  link.href = href(link.dataset.view as ExamplePage);
  if (link.dataset.view === page) link.setAttribute('aria-current', 'page');
}

const projectCard = `<article class="example-project">
  <p class="eyebrow">READ-ONLY PROJECT / 01</p>
  <h3>分镜练习</h3>
  <p>一份十二关键帧的练习计划，包含动作拆解、画面安排与检查清单。</p>
  <koma-link href="${href('project')}">查看分镜练习 <koma-icon name="arrow-right"></koma-icon></koma-link>
</article>`;

const contents: Record<ExamplePage, string> = {
  workspace: `<section aria-labelledby="workspace-projects">
    <h2 id="workspace-projects">继续浏览项目</h2>
    <div class="example-cards">
      ${projectCard}
      <article class="example-project">
        <p class="eyebrow">PROJECT DIRECTORY</p>
        <h3>项目目录</h3>
        <p>从工作台进入目录，再打开具体项目；面包屑和浏览器后退都能沿原路径返回。</p>
        <koma-link href="${href('projects')}">浏览项目目录 <koma-icon name="arrow-right"></koma-icon></koma-link>
      </article>
    </div>
  </section>
  <section aria-labelledby="workspace-guides">
    <h2 id="workspace-guides">组件使用指南</h2>
    <ul><li><koma-link href="${href('icon-notes')}">图标与文字的配合</koma-link></li><li><koma-link href="${href('link-notes')}">链接使用说明</koma-link></li></ul>
    <p class="example-callout">需要操作真实本地表单、查询和编辑？<a class="inline-link" href="./#workbench">打开组件总览中的组合工作台 ↗</a>。这里不把只读页面伪装成已保存的业务数据。</p>
  </section>`,
  projects: `<section aria-labelledby="project-directory">
    <h2 id="project-directory">示例项目 · 1 项</h2>
    <div class="example-cards">${projectCard}</div>
    <p>项目名称指向具体说明，不指向表单实验室。返回上级可使用面包屑中的「工作台」。</p>
  </section>`,
  project: `<article aria-label="分镜练习项目说明">
    <section aria-labelledby="project-goal">
      <h2 id="project-goal">练习目标</h2>
      <p>选择「拿起桌上的杯子」这样的日常动作，用十二个关键帧表达预备、接触、抬起和收势。重点是让观者读懂动作，而不是增加无关的装饰。</p>
    </section>
    <section aria-labelledby="project-steps">
      <h2 id="project-steps">练习步骤</h2>
      <ol><li>观察起始姿势与重心，记录手、杯子和身体的位置关系。</li><li>用三帧建立预备动作，再用四帧说明接触与抬起。</li><li>用三帧表现移动，最后两帧让动作自然停稳。</li><li>按顺序检查轮廓、视线和道具位置，删掉妨碍阅读的细节。</li></ol>
    </section>
    <section aria-labelledby="project-review">
      <h2 id="project-review">检查清单</h2>
      <ul><li>不依赖文字，也能看出动作的开始和结束。</li><li>关键姿势有清楚的重心和动作方向。</li><li>相邻画面的杯子大小与空间关系一致。</li><li>十二帧服务于叙事，不把帧数当作真实任务进度。</li></ul>
    </section>
    <p class="example-callout">这是一份可阅读的项目计划，不是上传的文件或已完成的作品。<koma-link href="${href('projects')}">返回项目目录</koma-link>。</p>
  </article>`,
  'icon-notes': `<article aria-label="图标使用指南">
    <section aria-labelledby="decorative-icons">
      <h2 id="decorative-icons">已有文字，图标只做装饰</h2>
      <p>当旁边的文字已经说明用途时，不再给图标重复的名称。例如下面的链接，读到一次「阅读项目说明」就足够。</p>
      <p><koma-link href="${href('project')}"><koma-icon name="file"></koma-icon> 阅读项目说明</koma-link></p>
      <pre><code>&lt;koma-link href="./examples.html?view=project"&gt;
  &lt;koma-icon name="file"&gt;&lt;/koma-icon&gt; 阅读项目说明
&lt;/koma-link&gt;</code></pre>
    </section>
    <section aria-labelledby="named-icons">
      <h2 id="named-icons">独立传达信息，提供名称</h2>
      <p>没有邻近文字、需要独立传达信息时，使用 label。图标会成为具名图片，而不是一个没有动作的按钮。</p>
      <p class="example-icon-sample"><koma-icon name="calendar" label="计划日期"></koma-icon><span>这里的图标拥有「计划日期」这个图片名称。</span></p>
      <pre><code>&lt;koma-icon name="calendar" label="计划日期"&gt;&lt;/koma-icon&gt;</code></pre>
    </section>
    <section aria-labelledby="action-icons">
      <h2 id="action-icons">操作属于按钮，导航属于链接</h2>
      <p>不要直接在装饰 SVG 上模拟按钮。把图标放进原生 button 或链接，并用可见文字或 aria-label 命名操作。方向图标表示方向，不会替你判断目的地。</p>
      <koma-link href="${href('link-notes')}">继续阅读链接使用说明 <koma-icon name="arrow-right"></koma-icon></koma-link>
    </section>
  </article>`,
  'link-notes': `<article aria-label="链接使用指南">
    <section aria-labelledby="link-destinations">
      <h2 id="link-destinations">名称和目的地保持一致</h2>
      <p>「查看项目」应打开项目说明，「项目」应进入目录，「工作台」应打开工作台。只有明确写着「跳到本页某处」的链接才使用页内锚点。</p>
      <p><koma-link href="${href('project')}">查看分镜练习项目说明 <koma-icon name="arrow-right"></koma-icon></koma-link></p>
      <pre><code>&lt;koma-link href="./examples.html?view=project"&gt;
  查看分镜练习项目说明
&lt;/koma-link&gt;</code></pre>
    </section>
    <section aria-labelledby="link-browser">
      <h2 id="link-browser">保留浏览器本来的操作</h2>
      <p>KomaLink 内部是真实的 a 元素。Enter、浏览器后退、复制链接地址和修饰键打开新标签页仍然有效；调用方的 preventDefault() 也仍然能够取消导航。</p>
      <p><koma-link href="${href('project')}" target="_blank" rel="help">在新窗口阅读项目说明 <koma-icon name="arrow-right"></koma-icon></koma-link></p>
      <p>新窗口会合并 noopener 和 noreferrer，避免新页面控制原来的窗口。</p>
    </section>
    <section aria-labelledby="link-disabled">
      <h2 id="link-disabled">禁用与按钮不是一回事</h2>
      <p>disabled 链接不导航，也不进入 Tab 顺序。提交、删除、展开等当前页面动作应使用按钮，不要用没有目的地的链接伪装。</p>
      <p><koma-link href="${href('projects')}" disabled>暂不可访问的项目目录</koma-link></p>
    </section>
  </article>`,
};

const breadcrumb = document.querySelector('#example-breadcrumb')!;
const main = document.querySelector('#example-main')!;
if (page) {
  const meta = examplePages[page];
  document.title = `${meta.title} — KOMA 导航示例`;
  const parents = page === 'workspace' ? '' : `<a href="${href('workspace')}">工作台</a>${page === 'project' ? `<a href="${href('projects')}">项目</a>` : ''}`;
  breadcrumb.innerHTML = `${parents}<span aria-current="page">${meta.crumb}</span>`;
  main.innerHTML = `<header class="example-header"><p class="eyebrow">KOMA / NAVIGATION EXAMPLE</p><h1 id="example-title">${meta.title}</h1><p>${meta.description}</p></header><div class="example-body">${contents[page]}</div>`;
} else {
  document.title = '未找到示例页面 — KOMA';
  breadcrumb.innerHTML = `<a href="${href('workspace')}">工作台</a><span aria-current="page">未找到页面</span>`;
  main.innerHTML = `<header class="example-header"><h1 id="example-title">未找到示例页面</h1><p>这个地址没有对应的导航示例。</p></header><p class="example-body"><koma-link href="${href('workspace')}">打开项目工作台</koma-link></p>`;
}
