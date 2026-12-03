import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Mine from "../src/pages/commission/Mine";
import { CURRENT_SALES_ID, MOCK_RECORDS } from "../src/api/mock";
import { SETTLEMENT_STATES, sumByMonth } from "../src/domain/commission";
import { pickSelectOption } from "./tdesign-helpers";

/** 页面渲染在 MemoryRouter 里，查询参数用 MemoryRouter 的 initialEntries 传入。 */
function renderMine(query = "") {
  return render(
    <MemoryRouter initialEntries={[`/commission/mine${query}`]}>
      <Mine />
    </MemoryRouter>,
  );
}

const ALL_STATES = SETTLEMENT_STATES.map((item) => item.state);

/**
 * AC1：月结单 6 种状态各有截图，按钮与状态对应。
 *
 * 这里用 it.each 把「状态 → 期望可见的人工动作」写成用例表，
 * 断言读的是真实 DOM（按钮存在/不存在），不是函数返回值。
 */
describe("AC1 月结单六种状态 × 按钮可见性（用例表）", () => {
  it.each(ALL_STATES)("状态 %s 的按钮可见性与状态一致", async (state) => {
    const meta = SETTLEMENT_STATES.find((item) => item.state === state)!;
    renderMine(`?state=${state}`);

    const panel = await screen.findByTestId("settlement-panel");
    await waitFor(() => expect(panel.getAttribute("data-state")).toBe(state));

    const confirm = screen.queryByTestId("settlement-confirm");
    const dispute = screen.queryByTestId("settlement-dispute");

    if (meta.actions.length === 0) {
      expect(confirm).toBeNull();
      expect(dispute).toBeNull();
      expect(screen.getByTestId("settlement-no-action")).toBeInTheDocument();
    } else {
      expect(confirm).not.toBeNull();
      expect(dispute).not.toBeNull();
      expect(screen.queryByTestId("settlement-no-action")).toBeNull();
    }

    // 状态标签文案必须与状态对应
    expect(screen.getByTestId("settlement-state-tag")).toHaveTextContent(meta.label);
  });

  it("六种状态都渲染出来过（用例表覆盖完整性）", () => {
    expect(ALL_STATES).toHaveLength(6);
    expect(new Set(ALL_STATES).size).toBe(6);
  });
});

/**
 * AC3：记录列表金额合计 == 顶部「本月合计」。
 *
 * 断言读的是 DOM 上 data-amount-cents 属性（列表逐行读一遍再相加），
 * 再和顶部卡片的 data-amount-cents 比较，两边都来自渲染结果，不是内存变量。
 */
describe("AC3 记录列表金额合计 = 顶部本月合计（机器断言）", () => {
  it("2026-12：逐行金额相加等于顶部合计，且等于纯函数口径", async () => {
    renderMine();
    await screen.findByTestId("record-table");

    const rows = Array.from(document.querySelectorAll("tr[data-amount-cents]"));
    expect(rows.length).toBe(5);
    const domSum = rows.reduce((sum, row) => sum + Number(row.getAttribute("data-amount-cents")), 0);

    const card = screen.getByTestId("stat-card-total");
    const cardCents = Number(card.getAttribute("data-amount-cents"));
    const expected = sumByMonth(MOCK_RECORDS, "2026-12", CURRENT_SALES_ID).totalCents;

    expect(domSum).toBe(cardCents);
    expect(cardCents).toBe(expected);
    // 页面上的「列表金额合计」文案也必须是同一个数
    expect(screen.getByTestId("records-sum").getAttribute("data-amount-cents")).toBe(String(domSum));
  });

  it("2026-11：逐行金额相加同样等于顶部合计", async () => {
    renderMine();
    await screen.findByTestId("record-table");
    // 切到 11 月（走 TDesign Select 的真实交互路径）
    await pickSelectOption("month-picker-select", "2026-11");
    await waitFor(() => expect(screen.getByTestId("commission-mine-page").getAttribute("data-period")).toBe("2026-11"));

    const rows = Array.from(document.querySelectorAll("tr[data-amount-cents]"));
    expect(rows.length).toBe(4);
    const domSum = rows.reduce((sum, row) => sum + Number(row.getAttribute("data-amount-cents")), 0);
    const cardCents = Number(screen.getByTestId("stat-card-total").getAttribute("data-amount-cents"));
    expect(domSum).toBe(cardCents);
    expect(cardCents).toBe(sumByMonth(MOCK_RECORDS, "2026-11", CURRENT_SALES_ID).totalCents);
  });

  it("顶部四张卡的数值互相对得上：已计提 + 扣回 = 合计", async () => {
    renderMine();
    await screen.findByTestId("record-table");
    const read = (key: string) => Number(screen.getByTestId(`stat-card-${key}`).getAttribute("data-amount-cents"));
    expect(read("accrued") + read("deducted")).toBe(read("total"));
  });
});

/**
 * AC2：提出异议未填说明时无法提交。
 */
describe("AC2 提出异议未填说明时无法提交", () => {
  it("空说明：提交按钮 disabled + 红色提示可见", async () => {
    const { fireEvent } = await import("@testing-library/react");
    renderMine("?state=sent");
    await screen.findByTestId("settlement-panel");

    fireEvent.click(screen.getByTestId("settlement-dispute"));
    await screen.findByTestId("dispute-dialog");

    const submit = screen.getByTestId("dispute-submit") as HTMLButtonElement;
    expect(submit.tagName).toBe("BUTTON");
    expect(submit.disabled).toBe(true);

    const error = screen.getByTestId("dispute-error");
    expect(error).toBeVisible();
    expect(error.textContent).toContain("请填写异议说明");
  });

  it("填了说明后提交按钮变为可用，且能提交成功", async () => {
    const { fireEvent } = await import("@testing-library/react");
    renderMine("?state=sent");
    await screen.findByTestId("settlement-panel");

    fireEvent.click(screen.getByTestId("settlement-dispute"));
    await screen.findByTestId("dispute-dialog");

    const textarea = screen.getByTestId("dispute-reason").querySelector("textarea") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "HT-2026-0821 的角色权重与规则版本不一致，申请复核。" } });

    await waitFor(() => expect((screen.getByTestId("dispute-submit") as HTMLButtonElement).disabled).toBe(false));
    expect(screen.queryByTestId("dispute-error")).toBeNull();

    fireEvent.click(screen.getByTestId("dispute-submit"));
    await waitFor(() => expect(screen.getByTestId("settlement-panel").getAttribute("data-state")).toBe("disputed"));
  });

  it("说明超过 500 字时提交按钮保持禁用并提示超出字数", async () => {
    const { fireEvent } = await import("@testing-library/react");
    renderMine("?state=sent");
    await screen.findByTestId("settlement-panel");
    fireEvent.click(screen.getByTestId("settlement-dispute"));
    await screen.findByTestId("dispute-dialog");

    const textarea = screen.getByTestId("dispute-reason").querySelector("textarea") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "a".repeat(501) } });
    await waitFor(() => expect(screen.getByTestId("dispute-error")).toBeVisible());
    expect((screen.getByTestId("dispute-submit") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId("dispute-error").textContent).toContain("500");
  });
});

/**
 * 页面只展示本人数据。
 */
describe("只展示本人数据", () => {
  it("页面里不出现他人的记录与他人企业简称", async () => {
    renderMine();
    await screen.findByTestId("record-table");
    const text = document.body.textContent ?? "";
    expect(text).not.toContain("景元材料");
    expect(text).not.toContain("拓野智能");
    expect(text).not.toContain("岭上乳业");
    expect(text).not.toContain("HT-2026-0901");
    // 本人的记录在
    expect(text).toContain("青柏科技");
    expect(text).toContain("HT-2026-0812");
  });

  it("记录条数等于本人当期条数（他人 3 条不计入）", async () => {
    renderMine();
    await screen.findByTestId("record-table");
    expect(document.querySelectorAll("tr[data-amount-cents]").length).toBe(5);
    expect(screen.getByTestId("record-table").getAttribute("data-row-count")).toBe("5");
  });
});

/**
 * 规则说明抽屉：按交易类型分组，只展示与本人相关的行。
 */
describe("规则说明抽屉", () => {
  it("打开后按交易类型分组，且不含仅招商主管的规则行", async () => {
    const { fireEvent } = await import("@testing-library/react");
    renderMine();
    await screen.findByTestId("record-table");

    fireEvent.click(screen.getByTestId("open-rule-drawer"));
    const drawer = await screen.findByTestId("rule-drawer");

    expect(within(drawer).getByTestId("rule-group-新签会员")).toBeInTheDocument();
    expect(within(drawer).getByTestId("rule-group-退费扣回")).toBeInTheDocument();
    expect(within(drawer).queryByTestId("rule-item-RULE-LEAD-009")).toBeNull();
    expect(within(drawer).getByTestId("rule-item-RULE-VAS-004")).toBeInTheDocument();
  });
});

/**
 * 倒计时：剩余工作日数（跳周末）。
 */
describe("自动确认倒计时（剩余工作日数）", () => {
  it("基准日 2026-12-03 到 2026-12-11 显示 6 个工作日", async () => {
    renderMine("?state=sent");
    const countdown = await screen.findByTestId("settlement-countdown");
    expect(countdown.getAttribute("data-remaining-workdays")).toBe("6");
    expect(countdown).toHaveTextContent("6 个工作日");
  });
});
