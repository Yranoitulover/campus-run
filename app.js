/* =========================================================
   跑得了 · 校园跑问题申诉与统计平台
   ---------------------------------------------------------
   数据流：表单输入 → 校验 → 存本地 → 归类统计 → 看板/建议书
   ========================================================= */

const KEY = "paodeliao.v1";

const state = {
  records: [],
  view: "submit",
  pickedTypes: new Set(),
  mineFilter: "all",
  storageOK: true
};

/* ---------------- 工具 ---------------- */
const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
const todayStr = () => toDateStr(Date.now());

/* ---------------- 存储 ---------------- */
function loadStore() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    return Array.isArray(obj.records) ? obj.records : null;
  } catch (e) {
    state.storageOK = false;
    return null;
  }
}
function saveStore() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ records: state.records }));
  } catch (e) {
    state.storageOK = false;
  }
}

/* ---------------- 统计 ---------------- */
function stats() {
  const rs = state.records;
  const total = rs.length;
  const done = rs.filter(r => r.status === "已解决").length;
  const wait = rs.filter(r => r.status === "待处理").length;

  const byType = {}, byApp = {};
  rs.forEach(r => {
    r.types.forEach(t => byType[t] = (byType[t] || 0) + 1);
    byApp[r.app] = (byApp[r.app] || 0) + 1;
  });

  const typeRank = Object.entries(byType).sort((a, b) => b[1] - a[1]);
  const appRank = Object.entries(byApp).sort((a, b) => b[1] - a[1]);

  // 近 14 天趋势
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const ts = Date.now() - i * 86400000;
    const key = toDateStr(ts);
    days.push({
      key,
      label: key.slice(5).replace("-", "/"),
      count: rs.filter(r => r.date === key).length
    });
  }

  // App × 问题 的高频组合
  const combo = {};
  rs.forEach(r => r.types.forEach(t => {
    const k = `${r.app}|${t}`;
    combo[k] = (combo[k] || 0) + 1;
  }));
  const comboRank = Object.entries(combo)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k, v]) => { const [app, type] = k.split("|"); return { app, type, n: v }; });

  return { total, done, wait, typeRank, appRank, days, comboRank, byType, byApp };
}

/* ---------------- 视图切换 ---------------- */
function switchView(name) {
  state.view = name;
  $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + name));
  $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.view === name));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (name === "board") renderBoard();
  if (name === "mine") renderMine();
  if (name === "advice") renderAdvice();
}

/* ---------------- 首页 Hero ---------------- */
function renderHero() {
  const s = stats();
  $("#heroStats").innerHTML = `
    <div class="hero-stat"><b class="hl">${s.total}</b><span>条申诉已记录</span></div>
    <div class="hero-stat"><b>${pct(s.done, s.total)}%</b><span>已得到解决</span></div>
    <div class="hero-stat"><b>${s.appRank.length}</b><span>个 App 被反馈</span></div>`;
  $("#mineCount").textContent = state.records.length;
}

function renderMini() {
  const s = stats();
  const top = s.typeRank.slice(0, 4);
  const max = top.length ? top[0][1] : 1;
  $("#miniTypes").innerHTML = top.map(([name, n]) => `
    <div class="mini-row">
      <span class="t">${esc(name)}</span>
      <span class="n">${n} 条</span>
      <span class="mini-bar"><i style="width:${(n / max * 100).toFixed(0)}%"></i></span>
    </div>`).join("") || `<p class="hint">还没有数据</p>`;
}

/* ---------------- 表单：类型选择 ---------------- */
const TYPE_ICON = {
  "no-record": "📝", "distance": "📏", "gps": "📍", "checkpoint": "🚩",
  "invalid": "⚠️", "time": "⏰", "crash": "💥", "other": "💬"
};

function renderChips() {
  $("#typeChips").innerHTML = PROBLEM_TYPES.map(t => {
    const on = state.pickedTypes.has(t.name);
    const dis = !on && state.pickedTypes.size >= 3;
    return `<span class="chip ${on ? "on" : ""} ${dis ? "dis" : ""}" data-type="${esc(t.name)}" title="${esc(t.hint)}">
      <span class="ico">${TYPE_ICON[t.id] || "•"}</span>${esc(t.name)}</span>`;
  }).join("");
}

function toggleType(name) {
  if (state.pickedTypes.has(name)) state.pickedTypes.delete(name);
  else {
    if (state.pickedTypes.size >= 3) return;
    state.pickedTypes.add(name);
  }
  renderChips();
  syncOtherDetailField();
}

// 选中「其他问题」时显示补充输入框，否则隐藏
function syncOtherDetailField() {
  const field = $("#otherDetailField");
  if (!field) return;
  const hasOther = state.pickedTypes.has("其他问题");
  field.classList.toggle("hidden", !hasOther);
}

/* ---------------- 提交 ---------------- */
function submitForm(e) {
  e.preventDefault();
  const msg = $("#formMsg");
  msg.textContent = "";

  const app = $("#fApp").value;
  const date = $("#fDate").value;
  const desc = $("#fDesc").value.trim();

  if (!app) { msg.textContent = "请选择你使用的校园跑 App"; $("#fApp").focus(); return; }
  if (!date) { msg.textContent = "请选择问题发生的日期"; $("#fDate").focus(); return; }
  if (state.pickedTypes.size === 0) { msg.textContent = "请至少选择一个问题类型"; return; }
  if (desc.length < 10) { msg.textContent = "描述太短了，请至少写 10 个字，方便判断问题"; $("#fDesc").focus(); return; }

  // 若勾选了「其他问题」，必须填写具体说明
  const otherDetail = $("#fOtherDetail") ? $("#fOtherDetail").value.trim() : "";
  if (state.pickedTypes.has("其他问题") && !otherDetail) {
    msg.textContent = "请填写「其他问题」的具体说明"; $("#fOtherDetail").focus(); return;
  }

  const now = Date.now();
  const rec = {
    id: makeId(now, state.records.length + Math.floor(Math.random() * 900)),
    createdAt: now,
    name: $("#fName").value.trim(),
    klass: $("#fClass").value.trim(),
    app,
    types: [...state.pickedTypes],
    otherDetail: otherDetail || "",
    date,
    desc,
    expect: $("#fExpect").value,
    status: "待处理",
    demo: false
  };

  state.records.unshift(rec);
  saveStore();

  $("#okId").textContent = rec.id;
  $("#okTip").textContent = state.storageOK
    ? "已保存到本机浏览器。可在「我的申诉」里查看进度。"
    : "当前浏览器禁用了本地存储，记录仅在本次打开期间有效。";
  $("#modal").classList.remove("hidden");

  resetForm();
  renderHero(); renderMini(); renderBoard();
}

function resetForm() {
  $("#appealForm").reset();
  state.pickedTypes.clear();
  renderChips();
  syncOtherDetailField();
  $("#fDate").value = todayStr();
  $("#descCount").textContent = "0";
  $("#formMsg").textContent = "";
}

/* ---------------- 我的申诉 ---------------- */
function renderMine() {
  const list = state.mineFilter === "all"
    ? state.records
    : state.records.filter(r => r.status === state.mineFilter);

  $("#mineSub").textContent = `本机共 ${state.records.length} 条记录` +
    (state.mineFilter === "all" ? "" : `，当前筛选「${state.mineFilter}」${list.length} 条`);

  const box = $("#mineList");
  const empty = $("#mineEmpty");

  if (!list.length) {
    box.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");

  const cls = s => s === "已解决" ? "done" : s === "处理中" ? "doing" : "wait";

  box.innerHTML = list.map(r => `
    <div class="item">
      <div class="item-top">
        <span class="item-id">${esc(r.id)}</span>
        <span class="badge ${cls(r.status)}">${esc(r.status)}</span>
      </div>
      <div class="item-types">${r.types.map(t => `<span class="tchip">${esc(t)}</span>`).join("")}</div>
      ${r.otherDetail ? `<p class="item-other">其他问题说明：${esc(r.otherDetail)}</p>` : ""}
      <p class="item-desc">${esc(r.desc)}</p>
      <div class="item-meta">
        <span>${esc(r.app)}</span>
        <span>${esc(r.date)}</span>
        <span>期望：${esc(r.expect)}</span>
        ${r.klass ? `<span>${esc(r.klass)}</span>` : ""}
        <span>${esc(r.name || "匿名同学")}</span>
      </div>
      <div class="item-actions">
        ${r.status !== "已解决" ? `<button class="btn sm" data-act="next" data-id="${esc(r.id)}">
          ${r.status === "待处理" ? "标记为处理中" : "标记为已解决"}</button>` : ""}
        <button class="btn sm danger" data-act="del" data-id="${esc(r.id)}">删除</button>
      </div>
    </div>`).join("");
}

function handleMineClick(e) {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;
  const id = btn.dataset.id;
  const rec = state.records.find(r => r.id === id);
  if (!rec) return;

  if (btn.dataset.act === "del") {
    state.records = state.records.filter(r => r.id !== id);
  } else if (btn.dataset.act === "next") {
    rec.status = rec.status === "待处理" ? "处理中" : "已解决";
  }
  saveStore();
  renderMine(); renderHero(); renderMini(); renderBoard();
}

/* ---------------- 数据看板 ---------------- */
function renderBoard() {
  const s = stats();

  $("#kpis").innerHTML = `
    <div class="kpi">
      <div class="kpi-label">累计申诉</div>
      <div class="kpi-value">${s.total}<small>条</small></div>
      <div class="kpi-foot">来自本机所有提交记录</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">待处理</div>
      <div class="kpi-value">${s.wait}<small>条</small></div>
      <div class="kpi-foot">占比 ${pct(s.wait, s.total)}%，最需要被推动</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">已解决率</div>
      <div class="kpi-value">${pct(s.done, s.total)}<small>%</small></div>
      <div class="kpi-foot">${s.done} 条已标记解决</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">头号问题</div>
      <div class="kpi-value" style="font-size:19px;padding-top:5px">${esc(s.typeRank[0]?.[0] || "—")}</div>
      <div class="kpi-foot">${s.typeRank[0] ? s.typeRank[0][1] + " 条，占 " + pct(s.typeRank[0][1], s.total) + "%" : "暂无数据"}</div>
    </div>`;

  // 问题类型分布
  const maxT = s.typeRank[0]?.[1] || 1;
  $("#typeChart").innerHTML = s.typeRank.map(([name, n]) => `
    <div class="bar-row">
      <span class="bar-label" title="${esc(name)}">${esc(name)}</span>
      <span class="bar-track"><span class="bar-fill" style="width:${(n / maxT * 100).toFixed(1)}%"></span></span>
      <span class="bar-val"><b>${n}</b> 条 · ${pct(n, s.total)}%</span>
    </div>`).join("") || `<p class="hint">暂无数据</p>`;

  // App 环形图
  renderDonut(s);

  // 趋势
  const maxD = Math.max(1, ...s.days.map(d => d.count));
  $("#trendChart").innerHTML = s.days.map(d => `
    <div class="trend-col">
      <div class="trend-bar ${d.count ? "" : "zero"}" style="height:${Math.max(3, d.count / maxD * 100)}%">
        ${d.count ? `<span class="v">${d.count}</span>` : ""}
      </div>
      <span class="trend-x">${d.label}</span>
    </div>`).join("");

  // 高频组合
  const maxC = s.comboRank[0]?.n || 1;
  $("#comboChart").innerHTML = s.comboRank.map(c => `
    <div class="bar-row">
      <span class="bar-label" title="${esc(c.app + " · " + c.type)}">${esc(c.app)} · ${esc(c.type)}</span>
      <span class="bar-track"><span class="bar-fill alt" style="width:${(c.n / maxC * 100).toFixed(1)}%"></span></span>
      <span class="bar-val"><b>${c.n}</b> 条</span>
    </div>`).join("") || `<p class="hint">暂无数据</p>`;

  // 处理进度
  const st = STATUSES.map(k => ({ k, n: state.records.filter(r => r.status === k).length }));
  const color = { "待处理": "#f59e0b", "处理中": "#3b82f6", "已解决": "#10b981" };
  $("#statusChart").innerHTML = st.map(o => `
    <div class="prog-row">
      <span>${o.k}</span>
      <span class="prog-track"><span class="prog-fill" style="width:${pct(o.n, s.total)}%;background:${color[o.k]}"></span></span>
      <span class="prog-num">${o.n} 条</span>
    </div>`).join("");
}

function renderDonut(s) {
  const colors = ["#4f46e5", "#0d9488", "#f59e0b", "#ef4444", "#8b5cf6", "#64748b"];
  const total = s.total || 1;
  let acc = 0;
  const stops = s.appRank.map(([name, n], i) => {
    const from = acc / total * 100;
    acc += n;
    const to = acc / total * 100;
    return `${colors[i % colors.length]} ${from.toFixed(2)}% ${to.toFixed(2)}%`;
  }).join(", ");

  $("#appDonut").style.background = s.appRank.length
    ? `conic-gradient(${stops})`
    : "conic-gradient(#eef1f6 0 100%)";
  $("#appDonut").innerHTML = `<div class="donut-core"><b>${s.total}</b><span>条申诉</span></div>`;

  $("#appLegend").innerHTML = s.appRank.map(([name, n], i) => `
    <div class="legend-item">
      <span class="swatch" style="background:${colors[i % colors.length]}"></span>
      <span>${esc(name)}</span>
      <span class="pct">${n} 条 · ${pct(n, total)}%</span>
    </div>`).join("") || `<p class="hint">暂无数据</p>`;
}

/* ---------------- 整改建议书 ---------------- */
function renderAdvice() {
  const s = stats();
  const noData = s.total === 0;

  if (noData) {
    $("#report").innerHTML = `<div class="empty"><div class="empty-ico">📄</div>
      <h3>还没有数据</h3><p>至少需要 1 条申诉，才能生成建议书。</p></div>`;
    return;
  }

  const top = s.typeRank.slice(0, 3);
  const topLines = top.map(([name, n], i) =>
    `<li><b>${esc(name)}</b>：${n} 条，占全部申诉的 ${pct(n, s.total)}%${i === 0 ? "（最突出）" : ""}</li>`
  ).join("");

  const appRows = s.appRank.map(([name, n]) => {
    // 该 App 最集中的问题
    const sub = {};
    state.records.filter(r => r.app === name).forEach(r => r.types.forEach(t => sub[t] = (sub[t] || 0) + 1));
    const worst = Object.entries(sub).sort((a, b) => b[1] - a[1])[0];
    return `<tr>
      <td>${esc(name)}</td>
      <td class="num">${n}</td>
      <td class="num">${pct(n, s.total)}%</td>
      <td>${worst ? esc(worst[0]) + `（${worst[1]} 条）` : "—"}</td>
    </tr>`;
  }).join("");

  const suggestions = buildSuggestions(s);

  $("#report").innerHTML = `
    <h1>关于校园跑软件问题的整改建议书</h1>
    <p class="meta">数据截至 ${todayStr()} · 样本量 ${s.total} 条 · 由「跑得了」平台自动生成</p>

    <h2>一、背景</h2>
    <p>校园跑是多数高校体育课程的强制要求，成绩直接关系到学分。近期同学反馈中，频繁出现
      <b>成绩未录入、里程与实际不符、定位漂移</b> 等问题，导致“跑了却不算”，需要反复申诉。
      为便于开发方定位问题，现将同学们的申诉记录汇总为以下统计结果。</p>

    <h2>二、问题分布</h2>
    <p>在 ${s.total} 条申诉中，问题集中在以下几类：</p>
    <ul>${topLines}</ul>
    <div class="callout">
      <b>结论：</b>${pct(top[0][1], s.total)}% 的申诉都指向「${esc(top[0][0])}」，
      说明这不是个别现象，而是流程/机制层面的系统性问题，建议优先排查。
    </div>

    <h2>三、各 App 表现</h2>
    <table>
      <thead><tr><th>App</th><th>申诉数</th><th>占比</th><th>最集中的问题</th></tr></thead>
      <tbody>${appRows}</tbody>
    </table>

    <h2>四、具体整改建议</h2>
    <ol>${suggestions}</ol>

    <h2>五、预期效果</h2>
    <p>若能落实以上前 3 项建议，按当前样本估算，可减少约
      <b>${pct(top.slice(0, 3).reduce((a, [, n]) => a + n, 0), s.total)}%</b> 的重复申诉，
      学生不必再为“跑了却没成绩”反复沟通，体育课成绩争议也会明显下降。</p>

    <h2>六、数据说明与局限</h2>
    <ul>
      <li>数据来源：同学在「跑得了」平台自主提交的申诉记录，共 ${s.total} 条，覆盖 ${s.appRank.length} 个 App。</li>
      <li>本样本为自愿反馈，<b>不代表全体学生</b>，比例仅用于反映问题结构，不宜外推为绝对发生率。</li>
      <li>同一问题可能被重复提交，已提示用户避免；如需更严谨，可增加学号去重与后台审核。</li>
    </ul>

    <p class="sign">提交方：校园跑问题反馈学生小组<br/>${todayStr()}</p>`;
}

function buildSuggestions(s) {
  const byType = s.byType;
  const has = name => (byType[name] || 0) > 0;
  const out = [];

  if (has("成绩未录入")) {
    out.push(`<li><b>建立成绩同步失败的重试与告警机制。</b>当前有 ${byType["成绩未录入"]} 条申诉指向成绩未录入。
      建议在服务端增加“轨迹上传成功但成绩未落库”的定时对账任务，失败自动重试 3 次，并在 App 内明确提示
      “成绩同步中 / 同步失败”，而不是让学生自己发现没成绩。</li>`);
  }
  if (has("里程不符") || has("定位漂移")) {
    const n = (byType["里程不符"] || 0) + (byType["定位漂移"] || 0);
    out.push(`<li><b>优化定位采样与里程算法。</b>里程不符与定位漂移合计 ${n} 条。
      建议提高采样频率、增加室内/遮挡场景的纠偏，并在结算页展示“有效轨迹段”，让学生能看懂为什么少了距离。</li>`);
  }
  if (has("打卡点识别失败")) {
    out.push(`<li><b>放宽打卡点判定半径并支持手动补卡。</b>${byType["打卡点识别失败"]} 条申诉与打卡点识别有关。
      建议将识别半径从固定值改为按定位精度动态调整，并允许学生在现场拍照申请人工补卡。</li>`);
  }
  if (has("配速异常判无效")) {
    out.push(`<li><b>把“异常判定”从直接作废改为提示复核。</b>${byType["配速异常判无效"]} 条申诉显示正常跑被误判。
      建议先给出黄色提示并保留成绩，由人工复核后再决定是否作废，同时公示判定规则。</li>`);
  }
  if (has("时段限制不合理")) {
    out.push(`<li><b>增加可跑时段，或按课表个性化推荐。</b>${byType["时段限制不合理"]} 条申诉与开放时间有关。
      建议至少覆盖早 6:00—晚 23:00，并在 App 内提供“避开上课时间”的推荐时段。</li>`);
  }
  if (has("App 闪退卡顿")) {
    out.push(`<li><b>解决后台被杀导致的数据丢失。</b>${byType["App 闪退卡顿"]} 条申诉涉及闪退。
      建议跑步过程中本地缓存轨迹并支持断点续跑，闪退重进后自动恢复。</li>`);
  }
  out.push(`<li><b>建立公开的问题反馈与处理进度看板。</b>目前学生提交后无法知道处理到哪一步。
      建议每月公示一次问题统计与整改进度，形成“反馈—整改—验证”的闭环。</li>`);
  return out.join("");
}

/* ---------------- 导出 ---------------- */
function download(filename, text) {
  const blob = new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toCSV(rows) {
  const head = ["单号", "提交时间", "姓名", "班级", "App", "问题类型", "其他问题说明", "发生日期", "描述", "期望", "状态"];
  const body = rows.map(r => [
    r.id,
    new Date(r.createdAt).toLocaleString("zh-CN"),
    r.name || "匿名",
    r.klass || "",
    r.app,
    r.types.join(" / "),
    r.otherDetail || "",
    r.date,
    r.desc.replace(/"/g, '""'),
    r.expect,
    r.status
  ].map(v => `"${String(v)}"`).join(","));
  return [head.join(","), ...body].join("\r\n");
}

/* ---------------- 事件绑定 ---------------- */
function bind() {
  // 顶部 tab + 所有 data-view 按钮
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-view]");
    if (el) { e.preventDefault(); switchView(el.dataset.view); }
  });

  // 类型 chips
  $("#typeChips").addEventListener("click", e => {
    const chip = e.target.closest(".chip");
    if (chip) toggleType(chip.dataset.type);
  });

  // 表单
  $("#appealForm").addEventListener("submit", submitForm);
  $("#btnReset").addEventListener("click", resetForm);

  $("#fDesc").addEventListener("input", e => {
    $("#descCount").textContent = e.target.value.length;
  });

  // 弹层
  $("#btnGoMine").addEventListener("click", () => {
    $("#modal").classList.add("hidden");
    switchView("mine");
  });
  $("#btnAgain").addEventListener("click", () => $("#modal").classList.add("hidden"));

  // 我的申诉
  $("#mineFilter").addEventListener("change", e => {
    state.mineFilter = e.target.value;
    renderMine();
  });
  $("#mineList").addEventListener("click", handleMineClick);
  $("#btnExportMine").addEventListener("click", () => {
    if (!state.records.length) return alert("还没有可导出的记录");
    download("我的申诉.csv", toCSV(state.records));
  });

  // 看板
  $("#btnExportAll").addEventListener("click", () => {
    if (!state.records.length) return alert("还没有可导出的记录");
    download("校园跑申诉汇总.csv", toCSV(state.records));
  });
  $("#btnClear").addEventListener("click", () => {
    if (!confirm("确定清空本机所有申诉记录吗？此操作不可恢复。")) return;
    state.records = [];
    saveStore();
    renderHero(); renderMini(); renderMine(); renderBoard();
    alert("已清空。可以重新提交申诉，或刷新页面恢复演示数据。");
  });

  // 建议书
  $("#btnCopyAdvice").addEventListener("click", async () => {
    const text = $("#report").innerText;
    try {
      await navigator.clipboard.writeText(text);
      alert("已复制，可直接粘贴到文档或聊天窗口。");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
      alert("已复制（兼容模式）。");
    }
  });
  $("#btnPrint").addEventListener("click", () => window.print());

  // 提示条
  $("#closeNotice").addEventListener("click", () => $("#demoNotice").classList.add("hidden"));
}

/* ---------------- 启动 ---------------- */
document.addEventListener("DOMContentLoaded", () => {
  // 载入或初始化数据
  const stored = loadStore();
  if (stored) {
    state.records = stored;
  } else {
    state.records = buildSeedData();
    saveStore();
  }

  // 下拉选项
  $("#fApp").innerHTML = `<option value="">请选择</option>` +
    APPS.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join("");
  $("#fExpect").innerHTML = EXPECTS.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join("");

  // 默认日期
  $("#fDate").value = todayStr();
  $("#fDate").max = todayStr();

  renderChips();
  bind();
  renderHero();
  renderMini();
  renderMine();
  renderBoard();

  if (!state.storageOK) {
    const n = $("#demoNotice");
    n.classList.remove("hidden");
    n.querySelector("div").innerHTML =
      `<b>提示：</b>当前浏览器禁用了本地存储（常见于直接双击打开 HTML 的情况），
       本次提交的记录<strong>刷新后会丢失</strong>。建议用本地服务器打开，或改用 Chrome / Edge 双击打开。`;
  }
});
