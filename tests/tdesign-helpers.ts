import { fireEvent, screen, waitFor } from "@testing-library/react";

/**
 * 与 TDesign Select 交互的测试辅助。
 *
 * TDesign 的 Select 不是原生 <select>：真实 DOM 是「外层 div + 只读 input + 浮层里的 li.t-select-option」。
 * 所以「换账期」必须走真人路径：先在触发输入框上 mousedown + click 打开浮层，再点目标 li。
 * 找不到控件或选项直接抛错（让用例变红），不会静默跳过。
 */
export async function pickSelectOption(wrapperTestId: string, optionLabel: string): Promise<void> {
  const wrapper = screen.getByTestId(wrapperTestId);
  const trigger = wrapper.querySelector(".t-input__inner") as HTMLInputElement | null;
  if (!trigger) throw new Error(`[pickSelectOption] ${wrapperTestId} 内找不到 TDesign Select 的触发输入框`);

  fireEvent.mouseDown(trigger);
  fireEvent.click(trigger);

  const option = await waitFor(
    () => {
      const hit = Array.from(document.querySelectorAll(".t-select-option")).find(
        (node) => (node.textContent ?? "").trim() === optionLabel,
      );
      if (!hit) throw new Error(`[pickSelectOption] 浮层里找不到选项「${optionLabel}」`);
      return hit as HTMLElement;
    },
    { timeout: 5000 },
  );
  fireEvent.click(option);
}
