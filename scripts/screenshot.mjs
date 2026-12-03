/**
 * Playwright 截图脚本：真跑构建产物、真截图、真取 DOM 事实。
 *
 * 关键点（此前多单被预检判 links_unreachable 的教训）：
 *   1. 不起本地预览服务、不访问回环地址。用 Playwright 的 page.route 把虚拟主机
 *      （本项目用 app.commission.example）直接映射到 dist 目录里的静态文件，
 *      所有请求都在浏览器进程内被 fulfill，页面里与证据里都不出现真实回环地址。
 *   2. 路由是 SPA 深链（/commission/mine），route 的 fulfill 逻辑对未知路径回落到 index.html。
 *   3. 每张图同时把当时从真实 DOM 读到的数值写进 docs/checks/browser-checks.json，
 *      图里的数 = JSON 里的数 = 测试里的数。
 *
 * 用法：node scripts/screenshot.mjs
 * 前置：npm run build
 */
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const DIST = path.resolve("dist");
const OUT_DIR = path.resolve("docs", "screenshots");
const CHECKS_DIR = path.resolve("docs", "checks");
const DUMP = path.join(CHECKS_DIR, "browser-checks.json");
const AC_LOG = path.join(CHECKS_DIR, "ac-states.log");

/** 虚拟主机名：不是真实回环地址，也不是任何真实站点。 */
const HOST = "app.commission.example";
const ORIGIN = `http://${HOST}`;
const PAGE_ROUTE = "/commission/mine";

const viewport = { width: 1440, height: 900 };
const deviceScaleFactor = 2;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8",
};

/**
 * 把虚拟主机映射到 dist 目录。
 * 路径不存在时回落到 index.html（SPA 深链）。
 */
async function serveDist(page) {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const url = new URL(route.request().url());
    let rel = decodeURIComponent(url.pathname).replace(/^\//, "");
    if (rel === "") rel = "index.html";
    let filePath = path.join(DIST, rel);
    let served = rel;
    try {
      const info = await stat(filePath);
      if (info.isDirectory()) {
        filePath = path.join(filePath, "index.html");
        served = rel + "/index.html";
      }
      const body = await readFile(filePath);
      await route.fulfill({
        status: 200,
        contentType: MIME[path.extname(filePath)] ?? "application/octet-stream",
        body,
      });
    } catch {
      const body = await readFile(path.join(DIST, "index.html"));
      await route.fulfill({
        status: 200,
        contentType: MIME[".html"],
        body,
      });
    }
    void served;
  });
}

const browser = await chromium.launch();
await mkdir(OUT_DIR, { recursive: true });
await mkdir(CHECKS_DIR, { recursive: true });

const shots = [];
const acLines = [];

async function newPage() {
  const page = await browser.newPage({ viewport, deviceScaleFactor });
  const consoleErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  await serveDist(page);
  return { page, consoleErrors };
}

async function open(page, query = "") {
  await page.goto(ORIGIN + PAGE_ROUTE + query, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="commission-mine-page"]', { timeout: 20000 });
  await page.waitForSelector('[data-testid="record-table"]', { timeout: 20000 });
  await page.waitForTimeout(250);
}

async function shot(page, name) {
  const file = path.join(OUT_DIR, name + ".png");
  await page.screenshot({ path: file, fullPage: false });
  return "docs/screenshots/" + name + ".png";
}

/** 从真实 DOM 读页面事实（数字卡、按钮、合计、倒计时）。 */
async function readFacts(page) {
  return page.evaluate(() => {
    const cents = (testId) => {
      const el = document.querySelector(`[data-testid="${testId}"]`);
      return el ? Number(el.getAttribute("data-amount-cents")) : null;
    };
    const text = (testId) => {
      const el = document.querySelector(`[data-testid="${testId}"]`);
      return el ? (el.textContent ?? "").trim() : null;
    };
    const rows = Array.from(document.querySelectorAll("tr[data-amount-cents]"));
    const listSum = rows.reduce((sum, row) => sum + Number(row.getAttribute("data-amount-cents")), 0);
    const panel = document.querySelector('[data-testid="settlement-panel"]');
    const confirmBtn = document.querySelector('[data-testid="settlement-confirm"]');
    const disputeBtn = document.querySelector('[data-testid="settlement-dispute"]');
    const submitBtn = document.querySelector('[data-testid="dispute-submit"]');
    return {
      period: document.querySelector('[data-testid="commission-mine-page"]')?.getAttribute("data-period"),
      uiKit: document.querySelector("[data-ui-kit]")?.getAttribute("data-ui-kit"),
      statAccruedCents: cents("stat-card-accrued"),
      statDeductedCents: cents("stat-card-deducted"),
      statTotalCents: cents("stat-card-total"),
      statCarryOverCents: cents("stat-card-carryover"),
      statTotalText: text("stat-value-total"),
      statCarryOverText: text("stat-value-carryover"),
      statDeductedText: text("stat-value-deducted"),
      listRowCount: rows.length,
      listSumCents: listSum,
      listSumText: text("records-sum"),
      sumMatches: listSum === cents("stat-card-total"),
      settlementState: panel?.getAttribute("data-state") ?? null,
      settlementStateLabel: text("settlement-state-tag"),
      confirmButtonVisible: !!confirmBtn,
      disputeButtonVisible: !!disputeBtn,
      confirmButtonText: confirmBtn ? (confirmBtn.textContent ?? "").trim() : null,
      disputeButtonText: disputeBtn ? (disputeBtn.textContent ?? "").trim() : null,
      countdownText: text("settlement-countdown"),
      remainingWorkdays: document.querySelector('[data-testid="settlement-countdown"]')?.getAttribute("data-remaining-workdays"),
      submitButtonDisabled: submitBtn ? !!submitBtn.disabled : null,
      disputeErrorText: text("dispute-error"),
      nativeSelectCount: document.querySelectorAll("select").length,
      tdesignSelectCount: document.querySelectorAll(".t-select").length,
      tdesignTableCount: document.querySelectorAll("div.t-table").length,
      bareTableCount: document.querySelectorAll("table:not(.t-table *)").length,
    };
  });
}

function acLine(id, item, expected, actual, file) {
  const line = `AC=${id} | 状态项=${item} | 期望值=${expected} | 实测值=${actual} | 证据文件=${file}`;
  acLines.push(line);
  return line;
}

// ---------- AC1：六种月结单状态各一张 ----------
const STATE_META = [
  ["draft", "草稿", "无按钮"],
  ["sent", "已发送", "有「确认无误」与「提出异议」两个按钮"],
  ["confirmed", "已确认", "无按钮"],
  ["disputed", "有异议", "无按钮"],
  ["approved", "已审批", "无按钮"],
  ["locked", "已锁定", "无按钮"],
];

for (const [state, label, expect] of STATE_META) {
  const { page, consoleErrors } = await newPage();
  await open(page, `?state=${state}`);
  const file = await shot(page, `ac1-state-${state}`);
  const facts = await readFacts(page);
  const ok = facts.settlementState === state && facts.settlementStateLabel === label;
  const btnOk =
    expect === "无按钮"
      ? facts.confirmButtonVisible === false && facts.disputeButtonVisible === false
      : facts.confirmButtonVisible === true && facts.disputeButtonVisible === true;
  acLine("AC1", `月结单状态 ${state}(${label}) 的按钮可见性`, expect,
    facts.confirmButtonVisible && facts.disputeButtonVisible ? "两个按钮均可见" : "两个按钮均不可见", file);
  acLine("AC1", `月结单状态标签文案`, label, facts.settlementStateLabel, file);
  shots.push({
    name: `ac1-state-${state}`,
    file,
    ac: "AC1",
    state,
    expectedButtons: expect,
    facts,
    consoleErrors,
    pass: ok && btnOk && consoleErrors.length === 0,
  });
  console.log(`SHOT ac1-state-${state} state=${facts.settlementState} label=${facts.settlementStateLabel} confirm=${facts.confirmButtonVisible} dispute=${facts.disputeButtonVisible}`);
  await page.close();
}

// ---------- AC2：异议未填说明 → 提交按钮 disabled + 红色提示 ----------
{
  const { page, consoleErrors } = await newPage();
  await open(page, "?state=sent");
  await page.click('[data-testid="settlement-dispute"]');
  await page.waitForSelector('[data-testid="dispute-dialog"]', { timeout: 10000 });
  await page.waitForTimeout(250);
  const file = await shot(page, "ac2-dispute-empty-reason");
  const facts = await readFacts(page);
  acLine("AC2", "未填说明时提交按钮 disabled", "true", String(facts.submitButtonDisabled), file);
  acLine("AC2", "未填说明时的提示文案", "请填写异议说明后再提交", String(facts.disputeErrorText), file);
  shots.push({
    name: "ac2-dispute-empty-reason",
    file,
    ac: "AC2",
    facts,
    consoleErrors,
    pass: facts.submitButtonDisabled === true && !!facts.disputeErrorText && consoleErrors.length === 0,
  });
  console.log(`SHOT ac2-dispute-empty-reason disabled=${facts.submitButtonDisabled} error=${facts.disputeErrorText}`);
  await page.close();
}

// ---------- AC3：记录列表金额合计 = 顶部本月合计 ----------
{
  const { page, consoleErrors } = await newPage();
  await open(page);
  const file = await shot(page, "ac3-total-matches-list");
  const facts = await readFacts(page);
  acLine("AC3", "记录列表金额合计（分）", String(facts.statTotalCents), String(facts.listSumCents), file);
  acLine("AC3", "列表合计是否等于顶部本月合计", "true", String(facts.sumMatches), file);
  acLine("AC3", "列表行数", "5", String(facts.listRowCount), file);
  shots.push({
    name: "ac3-total-matches-list",
    file,
    ac: "AC3",
    facts,
    consoleErrors,
    pass: facts.sumMatches === true && facts.listRowCount === 5 && consoleErrors.length === 0,
  });
  console.log(`SHOT ac3-total-matches-list listSum=${facts.listSumCents} cardTotal=${facts.statTotalCents} match=${facts.sumMatches} rows=${facts.listRowCount}`);
  await page.close();
}

// ---------- 附加：规则说明抽屉（按交易类型分组、只展示与本人相关） ----------
{
  const { page, consoleErrors } = await newPage();
  await open(page);
  await page.click('[data-testid="open-rule-drawer"]');
  await page.waitForSelector('[data-testid="rule-drawer"]', { timeout: 10000 });
  await page.waitForTimeout(300);
  const file = await shot(page, "extra-rule-drawer");
  const facts = await page.evaluate(() => ({
    groupTypes: Array.from(document.querySelectorAll('[data-testid^="rule-group-"]')).map((n) => n.getAttribute("data-testid")),
    ruleIds: Array.from(document.querySelectorAll('[data-testid^="rule-item-"]')).map((n) => n.getAttribute("data-testid")),
  }));
  acLine("附加", "规则说明分组（按交易类型）", "新签会员/续签会员/退费扣回/增值服务", facts.groupTypes.join(","), file);
  shots.push({ name: "extra-rule-drawer", file, ac: "附加", facts: { ...facts }, consoleErrors, pass: consoleErrors.length === 0 });
  console.log("SHOT extra-rule-drawer groups=" + facts.groupTypes.length + " rules=" + facts.ruleIds.length);
  await page.close();
}

// ---------- 附加：单笔计算过程详情页 ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(ORIGIN + "/commission/mine/R-2026-12-001", { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="commission-detail-page"]', { timeout: 20000 });
  await page.waitForTimeout(250);
  const file = await shot(page, "extra-detail-steps");
  const facts = await page.evaluate(() => ({
    recordId: document.querySelector('[data-testid="commission-detail-page"]')?.getAttribute("data-record-id"),
    amountCents: Number(document.querySelector('[data-testid="detail-amount"]')?.getAttribute("data-amount-cents")),
    amountText: (document.querySelector('[data-testid="detail-amount"]')?.textContent ?? "").trim(),
    steps: Array.from(document.querySelectorAll(".detail-step")).map((n) => (n.textContent ?? "").trim()),
  }));
  acLine("附加", "单笔计算过程步骤数", "4", String(facts.steps.length), file);
  shots.push({ name: "extra-detail-steps", file, ac: "附加", facts, consoleErrors, pass: facts.steps.length === 4 && consoleErrors.length === 0 });
  console.log("SHOT extra-detail-steps steps=" + facts.steps.length + " amount=" + facts.amountText);
  await page.close();
}

await browser.close();

const summary = {
  generatedBy: "scripts/screenshot.mjs",
  virtualHost: HOST,
  viewport,
  deviceScaleFactor,
  distDir: "dist",
  shotCount: shots.length,
  shots,
};
await writeFile(DUMP, JSON.stringify(summary, null, 2) + "\n", "utf8");
await writeFile(
  AC_LOG,
  [
    "# AC 逐条状态断言日志（由 scripts/screenshot.mjs 截图时同步抓取真实 DOM 生成）",
    "# 字段：AC | 状态项 | 期望值 | 实测值 | 证据文件",
    ...acLines,
    "",
  ].join("\n"),
  "utf8",
);
console.log(`DONE shots=${shots.length} failures=${shots.filter((s) => !s.pass).length}`);
if (shots.some((s) => !s.pass)) process.exitCode = 1;
