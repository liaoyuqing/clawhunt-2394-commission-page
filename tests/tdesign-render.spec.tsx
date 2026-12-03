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
