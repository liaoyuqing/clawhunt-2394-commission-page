/**
 * 接口桩（mock）：后端 S2-IAM / S6-COMM 的提成接口尚未就绪，先用本地数据顶替。
 *
 * 对接点（README「对接说明」一节同样列了这份清单）：
 *   GET  /api/v1/commission/mine/records?period=&salesId=   → fetchCommissionRecords
 *   GET  /api/v1/commission/mine/settlements?period=&salesId= → fetchSettlements
 *   GET  /api/v1/commission/mine/rules?version=            → fetchCommissionRules
 *   GET  /api/v1/commission/mine/summary?period=&salesId=  → fetchMonthSummary
 *   GET  /api/v1/commission/mine/records/:id               → fetchRecordDetail
 *
 * 所有数据均为虚构（企业简称、合同编号、金额均随手编造），不含任何真实企业或个人信息。
 * 金额单位统一为「分」，与平台「金额一律以分存整数」的约定一致。
 */
import type { CommissionRecord, CommissionRule, Settlement, SettlementState } from '../domain/commission';

/** 当前登录业务员（身份桩：真实环境由 S2-IAM 下发）。 */
export const CURRENT_SALES_ID = 'S-1007';
/** 当前登录业务员显示名（虚构）。 */
export const CURRENT_SALES_NAME = '业务员甲';
/** 业务员 id → 角色名（用于「规则说明」只展示与本人相关的规则行）。 */
export const SALES_ROLE_MAP: Record<string, string> = {
  'S-1007': '渠道合作',
  'S-2043': '招商主管',
};

/** 另一个业务员的数据，用于验证「页面只展示本人数据」。 */
export const OTHER_SALES_ID = 'S-2043';

/** 可选周期（两个月）。 */
export const AVAILABLE_PERIODS = ['2026-12', '2026-11'] as const;

/** 固定基准日：2026-12-03（周四），保证倒计时与截图可复现。 */
export const MOCK_AS_OF = '2026-12-03';

/**
 * 提成记录：跨 2 个月、2 个业务员，本人 9 条（当月 5 条 + 上月 4 条），他人 3 条。
 * amountCents 为正表示计提，为负表示扣回。
 */
export const MOCK_RECORDS: CommissionRecord[] = [
  {
    id: 'R-2026-12-001',
    baseCents: 6200000,
    salesId: 'S-1007',
    period: '2026-12',
    paidAt: '2026-12-01',
    companyShortName: '青柏科技',
    contractNo: 'HT-2026-0812',
    role: '渠道合作',
    type: '新签会员',
    amountCents: 1860000,
    status: '已计提',
    roleWeightPct: 30,
    ruleId: 'RULE-NEW-001',
  },
  {
    id: 'R-2026-12-002',
    baseCents: 4133333,
    salesId: 'S-1007',
    period: '2026-12',
    paidAt: '2026-12-02',
    companyShortName: '澜屿咨询',
    contractNo: 'HT-2026-0819',
    role: '渠道合作',
    type: '新签会员',
    amountCents: 1240000,
    status: '已计提',
    roleWeightPct: 30,
    ruleId: 'RULE-NEW-001',
  },
  {
    id: 'R-2026-12-003',
    baseCents: 3900000,
    salesId: 'S-1007',
    period: '2026-12',
    paidAt: '2026-12-02',
    companyShortName: '锦程物流',
    contractNo: 'HT-2026-0821',
    role: '渠道合作',
    type: '续签会员',
    amountCents: 780000,
    status: '待复核',
    roleWeightPct: 20,
    ruleId: 'RULE-RENEW-002',
  },
  {
    id: 'R-2026-12-004',
    baseCents: 866667,
    salesId: 'S-1007',
    period: '2026-12',
    paidAt: '2026-12-02',
    companyShortName: '云栖数据',
    contractNo: 'HT-2026-0824',
    role: '渠道合作',
    type: '退费扣回',
    amountCents: -260000,
    status: '已扣回',
    roleWeightPct: 30,
    ruleId: 'RULE-REFUND-003',
  },
  {
    id: 'R-2026-12-005',
    baseCents: 3200000,
    salesId: 'S-1007',
    period: '2026-12',
    paidAt: '2026-12-03',
    companyShortName: '未名生物',
    contractNo: 'HT-2026-0830',
    role: '渠道合作',
    type: '增值服务',
    amountCents: 320000,
    status: '已计提',
    roleWeightPct: 10,
    ruleId: 'RULE-VAS-004',
  },
  {
    id: 'R-2026-11-001',
    baseCents: 7000000,
    salesId: 'S-1007',
    period: '2026-11',
    paidAt: '2026-11-03',
    companyShortName: '远山制造',
    contractNo: 'HT-2026-0705',
    role: '渠道合作',
    type: '新签会员',
    amountCents: 2100000,
    status: '已计提',
    roleWeightPct: 30,
    ruleId: 'RULE-NEW-001',
  },
  {
    id: 'R-2026-11-002',
    baseCents: 5000000,
    salesId: 'S-1007',
    period: '2026-11',
    paidAt: '2026-11-10',
    companyShortName: '长风能源',
    contractNo: 'HT-2026-0731',
    role: '渠道合作',
    type: '新签会员',
    amountCents: 1500000,
    status: '已计提',
    roleWeightPct: 30,
    ruleId: 'RULE-NEW-001',
  },
  {
    id: 'R-2026-11-003',
    baseCents: 3000000,
    salesId: 'S-1007',
    period: '2026-11',
    paidAt: '2026-11-18',
    companyShortName: '恒川医疗',
    contractNo: 'HT-2026-0748',
    role: '渠道合作',
    type: '退费扣回',
    amountCents: -900000,
    status: '已扣回',
    roleWeightPct: 30,
    ruleId: 'RULE-REFUND-003',
  },
  {
    id: 'R-2026-11-004',
    baseCents: 16000000,
    salesId: 'S-1007',
    period: '2026-11',
    paidAt: '2026-11-26',
    companyShortName: '北岸传媒',
    contractNo: 'HT-2026-0766',
    role: '渠道合作',
    type: '退费扣回',
    amountCents: -4800000,
    status: '已扣回',
    roleWeightPct: 30,
    ruleId: 'RULE-REFUND-003',
  },
  // —— 另一个业务员的数据：页面不得出现 ——
  {
    id: 'R-2026-12-901',
    baseCents: 8250000,
    salesId: 'S-2043',
    period: '2026-12',
    paidAt: '2026-12-01',
    companyShortName: '景元材料',
    contractNo: 'HT-2026-0901',
    role: '招商主管',
    type: '新签会员',
    amountCents: 3300000,
    status: '已计提',
    roleWeightPct: 40,
    ruleId: 'RULE-NEW-001',
  },
  {
    id: 'R-2026-12-902',
    baseCents: 7000000,
    salesId: 'S-2043',
    period: '2026-12',
    paidAt: '2026-12-02',
    companyShortName: '拓野智能',
    contractNo: 'HT-2026-0907',
    role: '招商主管',
    type: '续签会员',
    amountCents: 1750000,
    status: '待复核',
    roleWeightPct: 25,
    ruleId: 'RULE-RENEW-002',
  },
  {
    id: 'R-2026-11-901',
    baseCents: 2475000,
    salesId: 'S-2043',
    period: '2026-11',
    paidAt: '2026-11-20',
    companyShortName: '岭上乳业',
    contractNo: 'HT-2026-0790',
    role: '招商主管',
    type: '新签会员',
    amountCents: 990000,
    status: '已计提',
    roleWeightPct: 40,
    ruleId: 'RULE-NEW-001',
  },
];

/**
 * 月结单：覆盖六种状态，可通过 `settlementStates` 查询参数切换当期展示的状态，
 * 便于逐状态截图与逐状态用例。
 */
export const MOCK_SETTLEMENTS: Settlement[] = [
  {
    id: 'ST-2026-12-SENT',
    period: '2026-12',
    salesId: 'S-1007',
    state: 'sent',
    autoConfirmDeadline: '2026-12-11',
    sentAt: '2026-12-03',
  },
  {
    id: 'ST-2026-12-DRAFT',
    period: '2026-12',
    salesId: 'S-1007',
    state: 'draft',
    autoConfirmDeadline: '2026-12-11',
  },
  {
    id: 'ST-2026-12-CONFIRMED',
    period: '2026-12',
    salesId: 'S-1007',
    state: 'confirmed',
    autoConfirmDeadline: '2026-12-11',
    sentAt: '2026-12-03',
  },
  {
    id: 'ST-2026-12-DISPUTED',
    period: '2026-12',
    salesId: 'S-1007',
    state: 'disputed',
    autoConfirmDeadline: '2026-12-11',
    sentAt: '2026-12-03',
    disputeReason: '2026 年 11 月续签佣金口径与当时的规则版本不一致，申请复核。',
  },
  {
    id: 'ST-2026-12-APPROVED',
    period: '2026-12',
    salesId: 'S-1007',
    state: 'approved',
    autoConfirmDeadline: '2026-12-11',
    sentAt: '2026-12-03',
  },
  {
    id: 'ST-2026-12-LOCKED',
    period: '2026-12',
    salesId: 'S-1007',
    state: 'locked',
    autoConfirmDeadline: '2026-12-11',
    sentAt: '2026-12-03',
  },
  {
    id: 'ST-2026-11-LOCKED',
    period: '2026-11',
    salesId: 'S-1007',
    state: 'locked',
    autoConfirmDeadline: '2026-12-11',
    sentAt: '2026-11-28',
  },
];

/** 生效中的规则版本。 */
export const MOCK_RULE_VERSION = '2026.11';

/** 提成规则行（部分行只对特定角色生效）。 */
export const MOCK_RULES: CommissionRule[] = [
  {
    id: 'RULE-NEW-001',
    version: MOCK_RULE_VERSION,
    type: '新签会员',
    title: '新签会员首年佣金',
    plainText: '会员新签合同并完成首期回款后，按合同金额的 30% 计提渠道佣金；合同生效当月一次性入账。',
    roles: ['渠道合作', '招商主管'],
  },
  {
    id: 'RULE-RENEW-002',
    version: MOCK_RULE_VERSION,
    type: '续签会员',
    title: '续签佣金按角色权重拆分',
    plainText: '续签合同回款后入账。渠道合作角色拿 20%，招商主管拿 25%，其余权重分给其他参与角色。',
    roles: ['渠道合作', '招商主管'],
  },
  {
    id: 'RULE-REFUND-003',
    version: MOCK_RULE_VERSION,
    type: '退费扣回',
    title: '退费按原计提额同比例扣回',
    plainText: '发生退费时，把当初计提的佣金按原比例原路扣回，扣回记录出现在退费发生的当期。',
    roles: ['渠道合作', '招商主管'],
  },
  {
    id: 'RULE-VAS-004',
    version: MOCK_RULE_VERSION,
    type: '增值服务',
    title: '增值服务固定比例',
    plainText: '增值服务类收入（场地、路演、咨询）按可分佣金额的 10% 计提，不参与合同额折扣计算。',
    roles: ['渠道合作'],
  },
  {
    id: 'RULE-LEAD-009',
    version: MOCK_RULE_VERSION,
    type: '线索推荐',
    title: '线索推荐奖励（仅招商主管）',
    plainText: '推荐有效线索并成功转成会员的，招商主管额外拿 5% 的一次性奖励。该行只对招商主管可见。',
    roles: ['招商主管'],
  },
];

/** 模拟网络延迟（毫秒），设为 0 可让测试与截图立即拿到数据。 */
const LATENCY_MS = 0;

function delay<T>(value: T): Promise<T> {
  if (LATENCY_MS <= 0) return Promise.resolve(value);
  return new Promise((resolve) => {
    setTimeout(() => resolve(value), LATENCY_MS);
  });
}

/** 取当期提成记录（只返回指定业务员的）。 */
export function fetchCommissionRecords(period: string, salesId: string): Promise<CommissionRecord[]> {
  return delay(
    MOCK_RECORDS.filter((r) => r.period === period && r.salesId === salesId).sort((a, b) =>
      a.paidAt === b.paidAt ? a.id.localeCompare(b.id) : a.paidAt.localeCompare(b.paidAt),
    ),
  );
}

/** 取当期月结单。 */
export function fetchSettlements(period: string, salesId: string): Promise<Settlement[]> {
  return delay(MOCK_SETTLEMENTS.filter((s) => s.period === period && s.salesId === salesId));
}

/**
 * 取当期月结单；`states` 非空时按指定状态过滤（截图脚本用它逐状态渲染）。
 */
export function fetchSettlementsByState(period: string, salesId: string, states: SettlementState[]): Promise<Settlement[]> {
  return fetchSettlements(period, salesId).then((list) =>
    states.length === 0 ? list : list.filter((s) => states.includes(s.state)),
  );
}

/** 取生效规则行。 */
export function fetchCommissionRules(version = MOCK_RULE_VERSION): Promise<CommissionRule[]> {
  return delay(MOCK_RULES.filter((r) => r.version === version));
}

/** 取单笔记录详情（含命中规则）。 */
export function fetchRecordDetail(recordId: string): Promise<{
  record: CommissionRecord;
  rule?: CommissionRule;
  /** 计算过程分步说明。 */
  steps: Array<{ label: string; detail: string }>;
}> {
  const record = MOCK_RECORDS.find((r) => r.id === recordId);
  if (!record) return Promise.reject(new Error('记录不存在: ' + recordId));
  const rule = MOCK_RULES.find((r) => r.id === record.ruleId);
  const contractCents = record.baseCents;
  const steps = [
    { label: '第 1 步 · 合同金额', detail: `合同 ${record.contractNo}，可分佣金额 ${(contractCents / 100).toFixed(2)} 元` },
    { label: '第 2 步 · 命中规则', detail: `${rule ? rule.id + ' ' + rule.title : '无匹配规则'}` },
    { label: '第 3 步 · 角色权重', detail: `本人角色「${record.role}」权重 ${record.roleWeightPct}%` },
    {
      label: '第 4 步 · 计提金额',
      detail:
        record.amountCents >= 0
          ? `${(contractCents / 100).toFixed(2)} × ${record.roleWeightPct}% = ${(record.amountCents / 100).toFixed(2)} 元`
          : `退费同比例扣回 ${(record.amountCents / 100).toFixed(2)} 元`,
    },
  ];
  return delay({ record, rule, steps });
}
