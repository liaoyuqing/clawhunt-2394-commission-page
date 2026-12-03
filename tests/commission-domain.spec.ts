import { describe, expect, it } from "vitest";
import {
  MAX_DISPUTE_REASON_LENGTH,
  SETTLEMENT_STATES,
  formatYuan,
  groupRulesForSales,
  previousMonth,
  stateToActions,
  stateLabel,
  sumByMonth,
  validateReason,
  workdaysRemaining,
} from "../src/domain/commission";
import { CURRENT_SALES_ID, MOCK_RECORDS, MOCK_RULES, SALES_ROLE_MAP } from "../src/api/mock";

/**
 * 域纯函数单测：金额口径、工作日倒计时、状态机、异议说明校验、规则分组。
 * 这些函数是页面所有数字与按钮的来源，页面组件只做展示。
 */
describe("domain/commission 纯函数", () => {
  describe("sumByMonth：顶部四个数字卡口径", () => {
    it("当月（2026-12）四个数字卡与逐条记录手算一致", () => {
      const summary = sumByMonth(MOCK_RECORDS, "2026-12", CURRENT_SALES_ID);
      // 本月 5 条：+1860000 +1240000 +780000 -260000 +320000
      expect(summary.accruedCents).toBe(1860000 + 1240000 + 780000 + 320000);
      expect(summary.deductedCents).toBe(-260000);
      expect(summary.totalCents).toBe(1860000 + 1240000 + 780000 - 260000 + 320000);
      expect(summary.totalCents).toBe(3940000);
      expect(summary.recordCount).toBe(5);
    });

    it("上月结转取上一期净额，本版为负数余额（渲染必须带减号）", () => {
      const summary = sumByMonth(MOCK_RECORDS, "2026-12", CURRENT_SALES_ID);
      // 上月 4 条：+2100000 +1500000 -900000 -4800000 = -2100000（净赤字 → 负余额）
      expect(summary.carryOverCents).toBe(-2100000);
      expect(summary.carryOverCents).toBeLessThan(0);
      const nov = sumByMonth(MOCK_RECORDS, "2026-11", CURRENT_SALES_ID);
      // 结转口径＝上期合计，本期 11 月自身也是 -2100000
      expect(nov.totalCents).toBe(-2100000);
      expect(nov.accruedCents).toBe(3600000);
      expect(nov.deductedCents).toBe(-5700000);
      // 构造一个负结转场景：只看 2026-12 时，结转来自 11 月
      const negative = sumByMonth(
        MOCK_RECORDS.filter((r) => r.period === "2026-12"),
        "2026-12",
        CURRENT_SALES_ID,
      );
      expect(negative.carryOverCents).toBe(0);
    });

    it("只汇总本人数据：换个 salesId 就是另一个人的口径，绝不串数", () => {
      const mine = sumByMonth(MOCK_RECORDS, "2026-12", CURRENT_SALES_ID);
      const other = sumByMonth(MOCK_RECORDS, "2026-12", "S-2043");
      expect(other.totalCents).toBe(3300000 + 1750000);
      expect(other.recordCount).toBe(2);
      expect(mine.totalCents).not.toBe(other.totalCents);
      expect(mine.totalCents).toBe(3940000);
    });

    it("已计提 + 扣回 恒等于 本月合计", () => {
      for (const period of ["2026-11", "2026-12"]) {
        const summary = sumByMonth(MOCK_RECORDS, period, CURRENT_SALES_ID);
        expect(summary.accruedCents + summary.deductedCents).toBe(summary.totalCents);
      }
    });
  });

  describe("previousMonth", () => {
    it("跨年与同月都正确", () => {
      expect(previousMonth("2026-12")).toBe("2026-11");
      expect(previousMonth("2026-01")).toBe("2025-12");
      expect(previousMonth("2026-06")).toBe("2026-05");
    });
  });

  describe("formatYuan：负数要真的渲染出减号", () => {
    it("负数用半角减号，不用括号", () => {
      expect(formatYuan(-260000)).toBe("-2,600.00");
      expect(formatYuan(-260000)).not.toContain("(");
      expect(formatYuan(3940000)).toBe("39,400.00");
      expect(formatYuan(0)).toBe("0.00");
    });
  });

  describe("workdaysRemaining：剩余工作日数跳过周末", () => {
    it("2026-12-03（周四）到 2026-12-11（周五）＝ 6 个工作日", () => {
      // 12/4 五、12/7 一、12/8 二、12/9 三、12/10 四、12/11 五
      expect(workdaysRemaining("2026-12-03", "2026-12-11")).toBe(6);
    });

    it("区间内的周六周日不计", () => {
      // 12/4 周五 ~ 12/8 周二：工作日只有 12/4、12/7、12/8 共 3 天
      expect(workdaysRemaining("2026-12-03", "2026-12-08")).toBe(3);
    });

    it("只到周末的区间为 0 工作日", () => {
      // 12/4 周五 ~ 12/6 周日，只含工作日 12/4 一天
      expect(workdaysRemaining("2026-12-03", "2026-12-06")).toBe(1);
      // 12/5 周六 ~ 12/6 周日，全是周末
      expect(workdaysRemaining("2026-12-04", "2026-12-06")).toBe(0);
    });

    it("截止日在基准日之前返回 0", () => {
      expect(workdaysRemaining("2026-12-11", "2026-12-03")).toBe(0);
    });

    it("基准日当天不计入", () => {
      expect(workdaysRemaining("2026-12-03", "2026-12-03")).toBe(0);
    });
  });

  describe("stateToActions：只有「已发送」有按钮", () => {
    it("六种状态的动作真值表", () => {
      expect(stateToActions("sent")).toEqual(["confirm", "dispute"]);
      expect(stateToActions("draft")).toEqual([]);
      expect(stateToActions("confirmed")).toEqual([]);
      expect(stateToActions("disputed")).toEqual([]);
      expect(stateToActions("approved")).toEqual([]);
      expect(stateToActions("locked")).toEqual([]);
    });

    it("状态表覆盖六种状态且中文名正确", () => {
      expect(SETTLEMENT_STATES.map((s) => s.state)).toEqual([
        "draft",
        "sent",
        "confirmed",
        "disputed",
        "approved",
        "locked",
      ]);
      expect(SETTLEMENT_STATES.map((s) => s.label)).toEqual([
        "草稿",
        "已发送",
        "已确认",
        "有异议",
        "已审批",
        "已锁定",
      ]);
      expect(stateLabel("sent")).toBe("已发送");
    });
  });

  describe("validateReason：异议说明 ≤500 字且不能为空", () => {
    it("空说明不合法并给出提示", () => {
      const result = validateReason("");
      expect(result.valid).toBe(false);
      expect(result.message).toContain("请填写异议说明");
      expect(result.length).toBe(0);
    });

    it("全是空格也视为空", () => {
      expect(validateReason("   \n  ").valid).toBe(false);
    });

    it("恰好 500 字合法", () => {
      const reason = "a".repeat(MAX_DISPUTE_REASON_LENGTH);
      const result = validateReason(reason);
      expect(result.length).toBe(500);
      expect(result.valid).toBe(true);
      expect(result.overflow).toBe(0);
    });

    it("501 字不合法并报出超出的字数", () => {
      const result = validateReason("a".repeat(MAX_DISPUTE_REASON_LENGTH + 1));
      expect(result.valid).toBe(false);
      expect(result.overflow).toBe(1);
      expect(result.message).toContain("500");
    });
  });

  describe("groupRulesForSales：只展示与本人相关的规则行", () => {
    it("渠道合作看不到「仅招商主管」那条规则", () => {
      const groups = groupRulesForSales(MOCK_RULES, CURRENT_SALES_ID, SALES_ROLE_MAP);
      const ids = groups.flatMap((g) => g.rules.map((r) => r.id));
      expect(ids).toContain("RULE-NEW-001");
      expect(ids).toContain("RULE-VAS-004");
      expect(ids).not.toContain("RULE-LEAD-009");
    });

    it("按交易类型分组，组内条数与规则一致", () => {
      const groups = groupRulesForSales(MOCK_RULES, CURRENT_SALES_ID, SALES_ROLE_MAP);
      const types = groups.map((g) => g.type);
      expect(types).toContain("新签会员");
      expect(types).toContain("退费扣回");
      expect(groups.reduce((sum, g) => sum + g.rules.length, 0)).toBe(4);
    });

    it("招商主管能看到「仅招商主管」那条，但看不到只给渠道合作的增值服务行", () => {
      const groups = groupRulesForSales(MOCK_RULES, "S-2043", SALES_ROLE_MAP);
      const ids = groups.flatMap((g) => g.rules.map((r) => r.id));
      expect(ids).toContain("RULE-LEAD-009");
      expect(ids).not.toContain("RULE-VAS-004");
    });
  });
});
