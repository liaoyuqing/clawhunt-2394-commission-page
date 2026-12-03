import { Select } from "tdesign-react";

interface MonthPickerProps {
  value: string;
  options: ReadonlyArray<string>;
  onChange: (period: string) => void;
}

/**
 * 月份切换器（TDesign Select）。
 *
 * TDesign 的 Select 不是原生 <select>，所以它天然满足「页面无原生 select」的组件约束。
 * 容器上挂 data-testid / data-value，测试与截图脚本读的是组件真实回传值。
 */
export default function MonthPicker({ value, options, onChange }: MonthPickerProps) {
  return (
    <div className="month-picker" data-testid="month-picker" data-value={value}>
      <span className="month-picker__label">账期</span>
      <div className="month-picker__select" data-testid="month-picker-select">
      <Select
        className="month-picker__select-inner"
        value={value}
        options={options.map((item) => ({ label: item, value: item }))}
        onChange={(next) => {
          if (typeof next === "string" && next) onChange(next);
        }}
      />
      </div>
    </div>
  );
}
