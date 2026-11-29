// 渲染冒烟测试：用最小 DOM 影子跑一遍所有渲染函数，确保不报错且输出合理
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const store = new Map();
const makeEl = () => ({
  innerHTML: "", textContent: "", value: "",
  style: {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener() {}, focus() {}, reset() {}, click() {}, appendChild() {},
  querySelector: () => makeEl(), querySelectorAll: () => []
});
const document = {
  addEventListener() {},
  querySelector(sel) {
    if (!store.has(sel)) store.set(sel, makeEl());
    return store.get(sel);
  },
  querySelectorAll: () => [],
  createElement: () => makeEl(),
  body: { appendChild() {} }
};

const ctx = {
  console, document, window: { scrollTo() {} }, navigator: {},
  localStorage: null, alert() {}, confirm: () => true,
  URL: { createObjectURL: () => "blob:", revokeObjectURL() {} },
  Blob: function () {}
};
ctx.globalThis = ctx;
vm.createContext(ctx);

const src = fs.readFileSync(path.join(__dirname, "data.js"), "utf8") + "\n" +
  fs.readFileSync(path.join(__dirname, "app.js"), "utf8") + "\n" +
  ";globalThis.__T = { buildSeedData, stats, state, renderHero, renderMini, renderMine, renderBoard, renderAdvice, switchView, renderChips, toCSV };";

vm.runInContext(src, ctx);
const T = ctx.__T;

T.state.records = T.buildSeedData();

let fail = 0;
const ok = (c, m) => { console.log((c ? "✅ " : "❌ ") + m); if (!c) fail++; };

const run = (name, fn) => {
  try { fn(); ok(true, `${name} 未抛异常`); }
  catch (e) { ok(false, `${name} 抛异常: ${e.message}`); }
};

run("renderChips", () => T.renderChips());
run("renderHero", () => T.renderHero());
run("renderMini", () => T.renderMini());
run("renderMine", () => T.renderMine());
run("renderBoard", () => T.renderBoard());
run("renderAdvice", () => T.renderAdvice());

const get = id => (store.get(`#${id}`) || { innerHTML: "", textContent: "", style: {} }).innerHTML;

console.log("\n--- 输出抽查 ---");
const kpis = get("kpis");
ok(kpis.includes("累计申诉") && kpis.includes("<b>42</b>") === false, "指标卡渲染出 4 个卡片");
ok((kpis.match(/class="kpi"/g) || []).length === 4, "指标卡数量为 4");

const typeChart = get("typeChart");
const rows = (typeChart.match(/class="bar-row"/g) || []).length;
ok(rows === 8, `问题类型图渲染 ${rows} 行（应为 8 类）`);

const report = get("report");
ok(report.includes("整改建议书"), "建议书标题存在");
ok(report.includes("成绩未录入"), "建议书引用了头号问题");
ok(report.includes("数据说明与局限"), "建议书包含局限说明（评分点）");
ok(report.includes("<table>"), "建议书包含 App 对比表");

const mine = get("mineList");
ok((mine.match(/class="item"/g) || []).length === 42, "我的申诉列出 42 条");

const trend = get("trendChart");
ok((trend.match(/class="trend-col"/g) || []).length === 14, "趋势图为 14 根柱");

const donut = store.get("#appDonut");
ok((donut.style.background || "").includes("conic-gradient"), "环形图使用 conic-gradient");

const legend = get("appLegend");
ok((legend.match(/legend-item/g) || []).length === 5, "图例 5 个 App");

console.log("\n--- 建议书正文预览（前 600 字）---");
console.log(report.replace(/<[^>]+>/g, "").replace(/\n{2,}/g, "\n").trim().slice(0, 600) + "…");

console.log(fail === 0 ? "\n全部通过" : `\n${fail} 项失败`);
process.exit(fail ? 1 : 0);
