/* =========================================================
   data.js — 常量与演示数据
   真实使用时这些常量不变，只是申诉记录会由用户自己产生
   ========================================================= */

// 问题类型（id 用于存储，name 用于展示）
const PROBLEM_TYPES = [
  { id: "no-record",  name: "成绩未录入",       hint: "跑完了，系统里却没有这条成绩" },
  { id: "distance",   name: "里程不符",         hint: "实际跑的距离和记录差很多" },
  { id: "gps",        name: "定位漂移",         hint: "轨迹乱飞，跑到河里或校园外" },
  { id: "checkpoint", name: "打卡点识别失败",   hint: "明明到了点，却打不上卡" },
  { id: "invalid",    name: "配速异常判无效",   hint: "正常跑完却被判定作弊/无效" },
  { id: "time",       name: "时段限制不合理",   hint: "开放时间太窄，和课表冲突" },
  { id: "crash",      name: "App 闪退卡顿",     hint: "跑到一半闪退，数据全丢" },
  { id: "other",      name: "其他问题",         hint: "规则不清、客服无回应等" }
];

const APPS = ["步道乐跑", "阳光体育", "闪动校园", "Keep 校园跑", "其他"];

const STATUSES = ["待处理", "处理中", "已解决"];

// 期望解决方式
const EXPECTS = ["补录成绩", "给予重跑机会", "修正里程数据", "修复软件问题", "只要解释原因"];

/* ---------- 演示数据生成（确定性，每次打开结果一致） ---------- */
function buildSeedData() {
  // 简易线性同余随机，保证每次生成同一批数据
  let seed = 20261123;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = arr => arr[Math.floor(rnd() * arr.length)];

  // 让分布更接近真实：成绩未录入最多，其次里程与定位
  const typePool = [
    "no-record", "no-record", "no-record", "no-record",
    "distance", "distance", "distance",
    "gps", "gps", "gps",
    "checkpoint", "checkpoint",
    "invalid", "invalid",
    "time",
    "crash",
    "other"
  ];
  const appPool = [
    "步道乐跑", "步道乐跑", "步道乐跑", "步道乐跑",
    "阳光体育", "阳光体育", "阳光体育",
    "闪动校园", "闪动校园",
    "Keep 校园跑",
    "其他"
  ];

  const descByType = {
    "no-record": [
      "晚上 9 点跑完 2 公里，App 显示上传成功，但第二天成绩里没有记录。",
      "跑完提示“已保存”，回到宿舍再打开就查不到这条成绩了。",
      "连续两天都没有录入成绩，同寝室同学也一样。"
    ],
    "distance": [
      "实际跑了 2.4 公里，系统只记录了 1.6 公里，导致没达标。",
      "沿着操场跑了 5 圈，记录里程比实际少了将近 1 公里。",
      "跑了 3 公里，App 显示 2.1 公里，怀疑是定位采样间隔太长。"
    ],
    "gps": [
      "轨迹飘到校外马路上，实际一直在操场跑。",
      "跑到教学楼附近时定位突然跳到隔壁校区。",
      "轨迹断成好几段，中间一大段直线，明显是漂移。"
    ],
    "checkpoint": [
      "到达指定打卡点，App 一直提示“请靠近打卡点”，但我就站在点位上。",
      "连续两个打卡点都识别失败，只能退出重跑。",
      "打卡点设在施工区域，根本过不去。"
    ],
    "invalid": [
      "配速 6 分半，属于正常慢跑，却被判“配速异常”。",
      "跑完显示“存在作弊嫌疑，成绩无效”，但我全程按规则跑。",
      "中途停下来系了个鞋带，就被判定为异常。"
    ],
    "time": [
      "只允许早上 6 点到 7 点跑，和早课完全冲突。",
      "晚上 10 点后就不计入成绩，但那个时间才有空。",
      "周末不允许跑，可平时课太多。"
    ],
    "crash": [
      "跑到 1.8 公里时 App 闪退，重新打开数据全没了。",
      "后台运行一段时间就被系统杀掉，轨迹中断。",
      "App 卡在加载页面，进不去。"
    ],
    "other": [
      "客服电话一直打不通，反馈也没人回复。",
      "规则说明里没写清楚什么情况算无效。",
      "换手机后历史成绩全部消失。"
    ]
  };

  const names = ["", "", "", "张同学", "", "李同学", "", "", "王同学", ""];
  const classes = ["", "", "计算机 2301", "", "自动化 2202", "", "", "软件工程 2103", "", ""];
  const expects = ["补录成绩", "补录成绩", "补录成绩", "给予重跑机会", "修正里程数据", "修复软件问题", "只要解释原因"];

  const now = Date.now();
  const DAY = 86400000;
  const list = [];

  for (let i = 0; i < 42; i++) {
    const typeId = pick(typePool);
    const type = PROBLEM_TYPES.find(t => t.id === typeId);
    const dayOff = Math.floor(rnd() * 14);
    const created = now - dayOff * DAY - Math.floor(rnd() * DAY * 0.6);
    const status = dayOff > 8 ? "已解决" : dayOff > 3 ? (rnd() > 0.45 ? "处理中" : "待处理") : "待处理";

    // 约 1/4 的申诉会同时勾选第二个类型
    const types = [type.name];
    if (rnd() > 0.76) {
      const second = PROBLEM_TYPES[Math.floor(rnd() * PROBLEM_TYPES.length)].name;
      if (second !== type.name) types.push(second);
    }

    list.push({
      id: makeId(created, i),
      createdAt: created,
      name: pick(names),
      klass: pick(classes),
      app: pick(appPool),
      types,
      date: toDateStr(created),
      desc: pick(descByType[typeId]),
      expect: pick(expects),
      status,
      demo: true
    });
  }
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

function makeId(ts, n) {
  const d = new Date(ts);
  const s = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `PDL${s}${String(1000 + (n % 9000)).slice(-4)}`;
}

function toDateStr(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
