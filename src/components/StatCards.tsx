import { Card, Statistic } from "tdesign-react";
import type { MonthSummary } from "../domain/commission";
import { formatYuan } from "../domain/commission";

interface StatCardsProps {
  summary: MonthSummary;
  /** 当前周期，展示在卡片组标题上。 */
  period: string;
}

/**
 * 顶部四个数字卡：本月已计提 / 本月扣回 / 本月合计 / 上月结转。
 *
 * 口径全部来自 domain/commission.ts 的 sumByMonth（纯函数），组件只做展示，
 * 不自己算钱。负数（扣回、负余额结转）必须真的渲染出减号，不用括号。
 * 每个卡片的数值节点都带 data-testid 与 data-amount-cents，
 * 方便测试与截图脚本直接读 DOM 里的真实数值做机器断言。
 */
export default function StatCards({ summary, period }: StatCardsProps) {
  const cards = [
    { key: "accrued", label: "本月已计提", cents: summary.accruedCents, hint: "当期正数计提合计", tone: "up" },
    { key: "deducted", label: "本月扣回", cents: summary.deductedCents, hint: "当期退费扣回合计", tone: "down" },
    { key: "total", label: "本月合计", cents: summary.totalCents, hint: "当期全部记录金额之和", tone: "total" },
    { key: "carryover", label: "上月结转", cents: summary.carryOverCents, hint: "上月合计，负数即负余额", tone: "carry" },
  ];
  return (
    <div className="stat-cards" data-testid="stat-cards" data-period={period}>
      {cards.map((card) => (
        <div
          key={card.key}
          className={`stat-card__wrap stat-card__wrap--${card.tone}`}
          data-testid={`stat-card-${card.key}`}
          data-amount-cents={card.cents}
        >
        <Card
          className={`stat-card stat-card--${card.tone}`}
          title={card.label}
          bordered
        >
          <Statistic
            value={card.cents / 100}
            decimalPlaces={2}
            prefix={card.cents < 0 ? "-" : ""}
            color={card.cents < 0 ? "red" : card.key === "total" ? "blue" : "black"}
          />
          <div
            className={"stat-card__value" + (card.cents < 0 ? " stat-card__value--neg" : "")}
            data-testid={`stat-value-${card.key}`}
            data-amount-cents={card.cents}
          >
            {formatYuan(card.cents)}
          </div>
          <div className="stat-card__hint">{card.hint}</div>
        </Card>
        </div>
      ))}
    </div>
  );
}
