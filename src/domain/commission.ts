/**
 * 提成域纯函数：金额统计、工作日倒计时、状态机、异议说明校验。
 *
 * 设计约束：
 * 1. 本文件不 import 任何 React / DOM / 后端 SDK，保证可在 Node 与 jsdom 双环境直接单测；
 * 2. 金额一律以「分」为单位的整数参与运算，展示层才做单位换算（见 formatYuan）；
 * 3. 所有与「今天」相关的计算都必须显式传入基准日（asOf），不允许在函数内部读系统时钟，
 *    这样倒计时与截图才能可复现。
 */

/** 月结单状态机的六种状态。 */
export type SettlementState =
  | 'draft'
  | 'sent'
  | 'confirmed'
  | 'disputed'
  | 'approved'
  | 'locked';

/** 六种状态的展示元数据：中文名、TDesign Tag 主题色、允许的人工动作。 */
export const SETTLEMENT_STATES: ReadonlyArray<{
  state: SettlementState;
  label: string;
  tagTheme: 'default' | 'primary' | 'warning' | 'danger' | 'success';
  /** 该状态下业务员可执行的人工动作（纯函数 stateToActions 的真值表）。 */
  actions: ReadonlyArray<'confirm' | 'dispute'>;
}> = [
  { state: 'draft', label: '草稿', tagTheme: 'default', actions: [] },
  { state: 'sent', label: '已发送', tagTheme: 'primary', actions: ['confirm', 'dispute'] },
  { state: 'confirmed', label: '已确认', tagTheme: 'warning', actions: [] },
  { state: 'disputed', label: '有异议', tagTheme: 'danger', actions: [] },
  { state: 'approved', label: '已审批', tagTheme: 'warning', actions: [] },
  { state: 'locked', label: '已锁定', tagTheme: 'default', actions: [] },
] as const;

/** 单笔提成记录。金额单位：分。 */
export interface CommissionRecord {
  id: string;
  /** 归属业务员 id，用于「只展示本人数据」过滤。 */
  salesId: string;
  /** 归属周期，形如 2026-12。 */
  period: string;
  /** 回款日期，形如 2026-12-02。 */
  paidAt: string;
  /** 企业简称（虚构）。 */
  companyShortName: string;
  /** 合同编号。 */
  contractNo: string;
  /** 本人在该笔交易中的角色。 */
  role: string;
  /** 交易类型。 */
  type: string;
  /** 可分佣金额（分），退费记录同样记正数（合同原额）。 */
  baseCents: number;
  /** 金额（分）；扣回为负数。 */
  amountCents: number;
  /** 记录状态。 */
  status: string;
  /** 参与计算的角色权重（百分比，用于详情页展示计算过程）。 */
  roleWeightPct: number;
  /** 规则命中行 id，详情页要展示是哪条规则算出来的。 */
  ruleId: string;
}

/** 月结单。 */
export interface Settlement {
  id: string;
  period: string;
  salesId: string;
  state: SettlementState;
  /** 自动确认截止日（形如 2026-12-11）。 */
  autoConfirmDeadline: string;
  /** 已发送时间。 */
  sentAt?: string;
  /** 业务员的异议说明（已提交时）。 */
  disputeReason?: string;
}

/** 提成规则行（只展示与本人相关的行，按交易类型分组）。 */
export interface CommissionRule {
  id: string;
  /** 生效版本号。 */
  version: string;
  /** 交易类型分组键。 */
  type: string;
  /** 规则标题。 */
  title: string;
  /** 通俗说明。 */
  plainText: string;
  /** 命中的角色；空数组表示所有角色。 */
  roles: string[];
  /** 是否与本人相关（由调用方按当前登录人填充）。 */
  mine?: boolean;
}

/** 顶部四个数字卡的汇总结果。 */
export interface MonthSummary {
  /** 本月已计提（分）。 */
  accruedCents: number;
  /** 本月扣回（分，非正数）。 */
  deductedCents: number;
  /** 本月合计（分）＝ 已计提 + 扣回。 */
  totalCents: number;
  /** 上月结转（分，负数余额）。 */
  carryOverCents: number;
  /** 参与「本月合计」口径的记录条数。 */
  recordCount: number;
}

/** 金额（分）→ 展示字符串。负数必须出现半角减号，不用括号。 */
export function formatYuan(cents: number): string {
  const yuan = Math.abs(cents) / 100;
  const text = yuan.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return cents < 0 ? '-' + text : text;
}

/**
 * 按周期汇总四个数字卡。
 *
 * 口径（与顶部卡片文案一一对应）：
 * - 已计提 = 当期所有正数金额之和；
 * - 扣回   = 当期所有负数金额之和（本身即负数，展示时取其绝对值口径的负号）；
 * - 合计   = 当期全部金额之和 == 已计提 + 扣回；
 * - 结转   = 上一个周期的净额（上期合计）。上期净额为负时即为「负数余额」，页面必须渲染出减号。
 *
 * @param records 全部记录（含他人记录，函数内部按 period 与 salesId 过滤）
 * @param period  当期周期，形如 2026-12
 * @param salesId 当前登录业务员 id
 */
export function sumByMonth(records: CommissionRecord[], period: string, salesId: string): MonthSummary {
  const mine = records.filter((r) => r.salesId === salesId);
  const current = mine.filter((r) => r.period === period);
  const accruedCents = current
    .filter((r) => r.amountCents > 0)
    .reduce((sum, r) => sum + r.amountCents, 0);
  const deductedCents = current
    .filter((r) => r.amountCents < 0)
    .reduce((sum, r) => sum + r.amountCents, 0);
  const totalCents = current.reduce((sum, r) => sum + r.amountCents, 0);
  const previousPeriod = previousMonth(period);
  const carryOverCents = mine
    .filter((r) => r.period === previousPeriod)
    .reduce((sum, r) => sum + r.amountCents, 0);
  return {
    accruedCents,
    deductedCents,
    totalCents,
    carryOverCents,
    recordCount: current.length,
  };
}

/** 上一个周期，形如 2026-12 → 2026-11。 */
export function previousMonth(period: string): string {
  const [year, month] = period.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 2, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/**
 * 剩余工作日数（跳过周末）。
 *
 * 区间为「基准日之后」到「截止日（含）」，基准日当天不计入。
 * @param from 基准日，形如 2026-12-03
 * @param to   截止日，形如 2026-12-11
 */
export function workdaysRemaining(from: string, to: string): number {
  const start = parseDay(from);
  const end = parseDay(to);
  if (end.getTime() < start.getTime()) return 0;
  let count = 0;
  for (let cursor = new Date(start.getTime() + DAY_MS); cursor.getTime() <= end.getTime(); cursor = new Date(cursor.getTime() + DAY_MS)) {
    const weekday = cursor.getUTCDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** 把 YYYY-MM-DD 解析成 UTC 零点，避免本地时区导致跨天偏差。 */
function parseDay(day: string): Date {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date));
}

/**
 * 状态 → 可见的人工动作。
 *
 * 口径：只有「已发送」状态显示「确认无误」与「提出异议」；其余五种状态一律无按钮。
 */
export function stateToActions(state: SettlementState): ReadonlyArray<'confirm' | 'dispute'> {
  const meta = SETTLEMENT_STATES.find((s) => s.state === state);
  if (!meta) return [];
  return meta.actions;
}

/** 状态中文名。 */
export function stateLabel(state: SettlementState): string {
  const meta = SETTLEMENT_STATES.find((s) => s.state === state);
  return meta ? meta.label : state;
}

/** 异议说明的最大字数。 */
export const MAX_DISPUTE_REASON_LENGTH = 500;

/**
 * 异议说明校验。
 *
 * 规则：① 必须非空（去掉首尾空白后）；② 长度不超过 500 字。
 * 返回结构既给出可否提交，也给出给用户看的提示文案。
 */
export function validateReason(reason: string): {
  valid: boolean;
  message: string;
  /** 已填字数（按字符计，中文按 1 字）。 */
  length: number;
  /** 超出的字数（合法时为 0）。 */
  overflow: number;
} {
  const trimmed = (reason ?? '').trim();
  const length = trimmed.length;
  if (length === 0) {
    return { valid: false, message: '请填写异议说明后再提交', length: 0, overflow: 0 };
  }
  if (length > MAX_DISPUTE_REASON_LENGTH) {
    return {
      valid: false,
      message: `异议说明不能超过 ${MAX_DISPUTE_REASON_LENGTH} 字，当前 ${length} 字`,
      length,
      overflow: length - MAX_DISPUTE_REASON_LENGTH,
    };
  }
  return { valid: true, message: '', length, overflow: 0 };
}

/**
 * 规则说明按交易类型分组，且只保留与本人相关的规则行。
 * @param rules 全部规则行
 * @param salesId 当前登录业务员 id（用于判断角色相关；角色名从 roleOf 取）
 * @param roleOf 由调用方提供「业务员 id → 角色名」的映射（mock 阶段的身份桩）
 */
export function groupRulesForSales(
  rules: CommissionRule[],
  salesId: string,
  roleOf: Record<string, string>,
): Array<{ type: string; rules: CommissionRule[] }> {
  const myRole = roleOf[salesId];
  const mine = rules.filter((rule) => rule.roles.length === 0 || rule.roles.includes(myRole));
  const groups = new Map<string, CommissionRule[]>();
  for (const rule of mine) {
    const bucket = groups.get(rule.type);
    if (bucket) bucket.push(rule);
    else groups.set(rule.type, [rule]);
  }
  return [...groups.entries()].map(([type, items]) => ({ type, rules: items }));
}
