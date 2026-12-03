import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Mine from "../src/pages/commission/Mine";
import Detail from "../src/pages/commission/Detail";

/**
 * 组件库约束：界面必须跑在 TDesign React 上（买方技术约定：工作台前端 React + TypeScript + TDesign）。
 *
 * 每条都成对写：
 *   正例 —— TDesign 的 DOM 特征确实存在（.t-select / div.t-table / .t-button / .t-tag / .t-dialog / .t-drawer）；
 *   反例 —— 旧的原生实现彻底消失（原生 <select>、裸 <table>、手写遮罩）。
 * 只写正例的话「换回原生元素」也能过；只写反例的话「渲染成空 div」也能过。
 */
describe("界面由 TDesign React 渲染（反向对照）", () => {
  it("月份切换器是 TDesign Select：容器有 .t-select，全页没有原生 <select>", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/commission/mine"]}>
        <Mine />
      </MemoryRouter>,
    );
    await screen.findByTestId("record-table");

    const picker = screen.getByTestId("month-picker-select");
    // 正例
    expect(picker.querySelector(".t-select")).not.toBeNull();
    expect(picker.querySelector("input.t-input__inner")).not.toBeNull();
    // 反例
    expect(container.querySelectorAll("select").length).toBe(0);
    expect(container.querySelectorAll(".t-select").length).toBe(1);
  });

  it("记录列表是 TDesign Table：div.t-table 包着 table，且没有裸 table", async () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/commission/mine"]}>
        <Mine />
      </MemoryRouter>,
    );
    await screen.findByTestId("record-table");

    const wrap = screen.getByTestId("record-table");
    // 正例：TDesign Table 的结构（外层 div.t-table > div.t-table__content > table）
    expect(wrap.querySelector("div.t-table")).not.toBeNull();
    expect(wrap.querySelector("div.t-table > div.t-table__content > table")).not.toBeNull();
    // 反例：不是手写 table
    expect(wrap.querySelectorAll("table").length).toBe(1);
    expect(wrap.querySelector("table.t-table")).toBeNull();
    expect(container.querySelectorAll("div.t-table").length).toBe(1);
    // 表头 7 列由 columns 驱动
    expect(wrap.querySelectorAll("th[data-colkey]").length).toBe(7);
  });

  it("状态标签是 TDesign Tag：.t-tag 存在，页面上没有裸自定义标签", async () => {
    render(
      <MemoryRouter initialEntries={["/commission/mine?state=sent"]}>
        <Mine />
      </MemoryRouter>,
    );
    const tag = await screen.findByTestId("settlement-state-tag");
    expect(tag.className).toContain("t-tag");
    expect(tag.textContent).toContain("已发送");
  });

  it("按钮是真 <button class=\"t-button\">：禁用态落在原生 disabled 属性上", async () => {
    const { fireEvent } = await import("@testing-library/react");
    render(
      <MemoryRouter initialEntries={["/commission/mine?state=sent"]}>
        <Mine />
      </MemoryRouter>,
    );
    await screen.findByTestId("settlement-panel");
    fireEvent.click(screen.getByTestId("settlement-dispute"));
    await screen.findByTestId("dispute-dialog");

    const submit = screen.getByTestId("dispute-submit") as HTMLButtonElement;
    expect(submit.tagName).toBe("BUTTON");
    expect(submit.className).toContain("t-button");
    expect(submit.disabled).toBe(true);
  });

  it("异议弹窗是 TDesign Dialog：挂在 body 的 portal，且不是手写遮罩", async () => {
    const { fireEvent } = await import("@testing-library/react");
    render(
      <MemoryRouter initialEntries={["/commission/mine?state=sent"]}>
        <Mine />
      </MemoryRouter>,
    );
    await screen.findByTestId("settlement-panel");
    fireEvent.click(screen.getByTestId("settlement-dispute"));
    const dialog = await screen.findByTestId("dispute-dialog");

    // 正例：Dialog 根节点带 TDesign 类名，弹层挂在 body 上
    expect(dialog.closest(".t-dialog")).not.toBeNull();
    expect(document.querySelector(".t-dialog__mask")).not.toBeNull();
    expect(document.body.contains(dialog)).toBe(true);
    // 反例：没有手写的遮罩类名
    expect(document.querySelectorAll(".cf-dialog-mask").length).toBe(0);
  });

  it("规则说明是 TDesign Drawer：.t-drawer 存在", async () => {
    const { fireEvent } = await import("@testing-library/react");
    render(
      <MemoryRouter initialEntries={["/commission/mine"]}>
        <Mine />
      </MemoryRouter>,
    );
    await screen.findByTestId("record-table");
    fireEvent.click(screen.getByTestId("open-rule-drawer"));
    const drawer = await screen.findByTestId("rule-drawer");
    await waitFor(() => expect(drawer.closest(".t-drawer")).not.toBeNull());
  });
});

/**
 * 单笔计算过程详情页。
 */
describe("单笔提成计算过程详情页", () => {
  it("展示四步计算过程与命中规则", async () => {
    render(
      <MemoryRouter initialEntries={["/commission/mine/R-2026-12-001"]}>
        <Routes>
          <Route path="/commission/mine/:id" element={<Detail />} />
        </Routes>
      </MemoryRouter>,
    );
    const card = await screen.findByTestId("detail-card");
    expect(card.textContent).toContain("青柏科技");
    expect(card.textContent).toContain("HT-2026-0812");

    const steps = await screen.findByTestId("detail-steps");
    expect(steps.textContent).toContain("合同金额");
    expect(steps.textContent).toContain("命中规则");
    expect(steps.textContent).toContain("角色权重");
    expect(steps.textContent).toContain("计提金额");
    expect(screen.getByTestId("detail-rule-RULE-NEW-001")).toBeInTheDocument();
  });

  it("详情页金额与列表里同一笔一致", async () => {
    render(
      <MemoryRouter initialEntries={["/commission/mine/R-2026-12-004"]}>
        <Routes>
          <Route path="/commission/mine/:id" element={<Detail />} />
        </Routes>
      </MemoryRouter>,
    );
    const amount = await screen.findByTestId("detail-amount");
    // 扣回记录：负数，渲染必须带减号
    expect(amount.getAttribute("data-amount-cents")).toBe("-260000");
    expect(amount.textContent).toBe("-2,600.00");
    expect(amount.textContent).not.toContain("(");
  });
});

/**
 * 数字卡回归：为什么这里没有 TDesign `Statistic`。
 *
 * 早期版本在每张数字卡里同时渲染了 <Statistic value={cents/100} decimalPlaces={2} prefix={cents<0?"-":""} />
 * 与自定义的 `stat-card__value` 节点，实测造成两个买家可见的缺陷：
 *   1) tdesign-react 的 getFormatValue 用 toLocaleString 已经自带减号，prefix 又补一个 span，
 *      于是「本月扣回」渲染成 `--2,600.00`（负号叠加）；
 *   2) 两个值节点并列，同一个数字被打印两遍（`42,000.0042,000.00`）。
 * 修法是删掉 <Statistic>，只留承载 data-testid / data-amount-cents 的 formatYuan 节点。
 * 下面这条用例把「删掉 Statistic」锁死：一旦有人为了「多用一点 TDesign」把它加回来就会变红。
 */
describe("数字卡的值节点唯一（负号不叠加、数字不重复打印）", () => {
  it("每张卡只有一个带 data-amount-cents 的值节点，且值文本里的半角减号至多 1 个", async () => {
    render(
      <MemoryRouter initialEntries={["/commission/mine?state=sent"]}>
        <Mine />
      </MemoryRouter>,
    );
    await screen.findByTestId("record-table");

    // 四张卡的值节点全局恰好 4 个，不多不少
    expect(document.querySelectorAll('[data-testid^="stat-value-"]').length).toBe(4);

    const expected: Record<string, string> = {
      accrued: "42,000.00",
      deducted: "-2,600.00",
      total: "39,400.00",
      carryover: "-21,000.00",
    };

    for (const [key, text] of Object.entries(expected)) {
      const card = screen.getByTestId(`stat-card-${key}`);
      // 唯一性：卡片内带 data-amount-cents 的后代节点只有 1 个（并列两个值节点时会是 2）
      expect(card.querySelectorAll("[data-amount-cents]").length).toBe(1);
      // 不再有 TDesign Statistic：它的 prefix 会与 formatYuan 的减号叠加成双负号
      expect(card.querySelector(".t-statistic")).toBeNull();

      const value = screen.getByTestId(`stat-value-${key}`);
      // 负号不叠加：半角减号数量 0 或 1，绝不允许 2
      const minusCount = (value.textContent ?? "").split("-").length - 1;
      expect(minusCount).toBeLessThanOrEqual(1);
      // 数字只打印一次：整张卡的文本里这个金额字符串只出现 1 次
      expect((card.textContent ?? "").split(text).length - 1).toBe(1);
      // 文本与属性口径一致
      expect(value.textContent).toBe(text);
    }

    // 扣回卡是负数，必须真的渲染出且只渲染一个半角减号
    expect(screen.getByTestId("stat-value-deducted").textContent).toBe("-2,600.00");
    expect(screen.getByTestId("stat-card-deducted").getAttribute("data-amount-cents")).toBe("-260000");
    // 上月结转：本版 11 月净额 -2,100,000 分，负余额必须真的渲染成 -21,000.00（单个半角减号）
    expect(screen.getByTestId("stat-value-carryover").textContent).toBe("-21,000.00");
    expect(screen.getByTestId("stat-card-carryover").getAttribute("data-amount-cents")).toBe("-2100000");
    expect(screen.getByTestId("stat-value-carryover").textContent?.startsWith("-")).toBe(true);
  });
});
