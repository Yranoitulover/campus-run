// 逻辑自检：在 Node 里用假 DOM 加载 data.js + app.js，验证统计口径
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const noop = () => {};
const fakeEl = {
  innerHTML: "", textContent: "", value: "", style: {}, dataset: {},
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  addEventListener: noop, focus: noop, reset: noop, querySelector: () => fakeEl,
  appendChild: noop, click: noop
};
const document = {
  addEventListener: noop,
  querySelector: () => fakeEl,
  querySelectorAll: () => [],
  createElement: () => fakeEl,
  body: { appendChild: noop }
};

const ctx = { console, document, window: {}, navigator: {}, localStorage: null, alert: noop, confirm: () => true };
ctx.globalThis = ctx;
vm.createContext(ctx);

const src =
  fs.readFileSync(path.join(__dirname, "data.js"), "utf8") + "\n" +
  fs.readFileSync(path.join(__dirname, "app.js"), "utf8") +
  "\n;globalThis.__T = { buildSeedData, stats, state, toCSV, PROBLEM_TYPES, APPS, STATUSES };";

vm.runInContext(src, ctx);
const T = ctx.__T;

// 生成演示数据
const seed = T.buildSeedData();
T.state.records = seed;

console.log("演示数据条数:", seed.length);
const s = T.stats();
console.log("总申诉:", s.total, "| 待处理:", s.wait, "| 已解决:", s.done);

console.log("\n问题类型分布:");
s.typeRank.forEach(([n, c], i) => console.log(` ${i + 1}. ${n}  ${c} 条  (${Math.round(c / s.total * 100)}%)`));

console.log("\nApp 分布:");
s.appRank.forEach(([n, c]) => console.log(` ${n}  ${c} 条  (${Math.round(c / s.total * 100)}%)`));

console.log("\n近14天趋势:", s.days.map(d => d.count).join(","));
console.log("高频组合:", s.comboRank.map(c => `${c.app}·${c.type}:${c.n}`).join("  "));

// 断言
let fail = 0;
const ok = (cond, msg) => { console.log((cond ? "✅ " : "❌ ") + msg); if (!cond) fail++; };

console.log("\n--- 断言 ---");
ok(seed.length === 42, "演示数据为 42 条");
ok(s.typeRank.reduce((a, [, c]) => a + c, 0) >= s.total, "类型计数合计 ≥ 总数（多选会有重复计入）");
ok(s.days.length === 14, "趋势固定 14 天");
ok(s.days.reduce((a, d) => a + d.count, 0) <= s.total, "趋势覆盖不多于总记录（部分日期超出 14 天）");
ok(s.appRank.length <= T.APPS.length, "App 种类不超过预设");
ok(seed.every(r => r.types.length >= 1 && r.types.length <= 2), "每条申诉 1~2 个问题类型");
ok(seed.every(r => T.STATUSES.includes(r.status)), "状态取值合法");
ok(seed.every(r => r.id && r.id.startsWith("PDL")), "单号格式正确");
ok(seed.every(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date)), "日期格式为 YYYY-MM-DD");

// 唯一性
const ids = new Set(seed.map(r => r.id));
ok(ids.size === seed.length, "单号不重复");

// CSV
const csv = T.toCSV(seed.slice(0, 2));
ok(csv.split("\r\n").length === 3, "CSV 为表头+2行");
ok(csv.startsWith("单号"), "CSV 表头正确");

console.log(fail === 0 ? "\n全部通过" : `\n${fail} 项失败`);
process.exit(fail ? 1 : 0);
