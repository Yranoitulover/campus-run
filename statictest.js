// 静态校验：资源引用、id 一致性、标签配对、CSS 类覆盖
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const js = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const css = fs.readFileSync(path.join(__dirname, "style.css"), "utf8");

let fail = 0;
const ok = (c, m) => { console.log((c ? "✅ " : "❌ ") + m); if (!c) fail++; };

// 1. 资源
["style.css", "data.js", "app.js"].forEach(f => {
  ok(fs.existsSync(path.join(__dirname, f)), `文件存在: ${f}`);
  ok(html.includes(`"${f}"`), `index.html 引用 ${f}`);
});

// 2. JS 里用到的 id，HTML 里必须有
const ids = [...js.matchAll(/\$\("#([\w-]+)"\)/g)].map(m => m[1]);
const uniq = [...new Set(ids)];
const miss = uniq.filter(id => !html.includes(`id="${id}"`));
ok(miss.length === 0, `JS 引用的 ${uniq.length} 个 id 全部存在${miss.length ? "，缺失：" + miss.join(", ") : ""}`);

// 3. HTML 里 data-view 与 JS 的 switchView 分支一致
const views = [...html.matchAll(/data-view="([a-z]+)"/g)].map(m => m[1]);
ok(views.every(v => html.includes(`id="view-${v}"`)), "data-view 均有对应 section");
ok(/switchView\(name\)/.test(js), "存在视图切换函数");

// 4. 标签配对
const voidTags = new Set(["meta", "link", "br", "hr", "img", "input", "source", "area", "base", "col", "embed", "param", "track", "wbr"]);
const stack = [];
const re = /<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g;
let m, bad = null;
while ((m = re.exec(html))) {
  const [, close, name, , self] = m;
  const n = name.toLowerCase();
  if (voidTags.has(n) || self) continue;
  if (!close) stack.push(n);
  else {
    const top = stack.pop();
    if (top !== n) { bad = `<${n}> 关闭时栈顶为 <${top}>`; break; }
  }
}
ok(!bad && !stack.length, "HTML 标签配对正确" + (bad ? "：" + bad : stack.length ? "，未闭合：" + stack.join(",") : ""));

// 5. JS 中使用的关键 class 在 CSS 中有定义
const mustHave = [
  ".tab", ".view", ".card", ".chip", ".kpi", ".bar-row", ".bar-fill", ".donut",
  ".legend-item", ".trend-col", ".trend-bar", ".prog-row", ".item", ".badge",
  ".tchip", ".report", ".modal", ".notice", ".hero-stat", ".mini-row", ".empty"
];
const noCss = mustHave.filter(c => !css.includes(c + " ") && !css.includes(c + ",") && !css.includes(c + "{") && !css.includes(c + "::") && !css.includes(c + "\n"));
ok(noCss.length === 0, `关键样式类均已定义${noCss.length ? "，缺失：" + noCss.join(" ") : ""}`);

// 6. 离线可用（不能有外链）
ok(!/src="https?:/.test(html) && !/href="https?:/.test(html), "无外部 JS/CSS 依赖（离线可运行）");

// 7. 编码与语义
ok(html.includes('charset="UTF-8"'), "声明 UTF-8");
ok(html.includes('lang="zh-CN"'), "声明中文");
ok(/<form[^>]*id="appealForm"/.test(html), "申诉表单存在");

// 8. 关键功能点都在
const feats = {
  "多选问题类型": "toggleType",
  "本地存储": "saveStore",
  "提交校验": "submitForm",
  "统计聚合": "function stats",
  "整改建议生成": "buildSuggestions",
  "CSV 导出": "toCSV",
  "环形图": "conic-gradient",
};
Object.entries(feats).forEach(([name, key]) => {
  ok(js.includes(key) || css.includes(key), `功能实现: ${name}`);
});

console.log(fail === 0 ? "\n全部通过" : `\n${fail} 项失败`);
process.exit(fail ? 1 : 0);
