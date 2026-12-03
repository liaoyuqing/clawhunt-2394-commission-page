import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Alert, Button, MessagePlugin } from "tdesign-react";
import MonthPicker from "../../components/MonthPicker";
import RecordTable from "../../components/RecordTable";
import RuleDrawer from "../../components/RuleDrawer";
import SettlementPanel from "../../components/SettlementPanel";
import StatCards from "../../components/StatCards";
import type { CommissionRule, Settlement, SettlementState } from "../../domain/commission";
import { formatYuan, groupRulesForSales, sumByMonth } from "../../domain/commission";
import {
  AVAILABLE_PERIODS,
  CURRENT_SALES_ID,
  CURRENT_SALES_NAME,
  MOCK_AS_OF,
  MOCK_RECORDS,
  MOCK_RULE_VERSION,
  SALES_ROLE_MAP,
  fetchCommissionRecords,
  fetchCommissionRules,
  fetchSettlementsByState,
} from "../../api/mock";

/**
 * 业务员视角的「我的提成」页（/commission/mine）。
 *
 * 页面只展示本人数据：所有取数都带 salesId=CURRENT_SALES_ID，
 * 顶部汇总也只汇总本人的记录（sumByMonth 内部按 salesId 过滤）。
 *
 * 为便于逐状态截图与逐状态用例，页面支持通过查询参数 ?state=sent 指定
 * 当期月结单要展示的状态（只影响展示哪一条月结单，不改变业务规则）。
 */
export default function Mine() {
  const [period, setPeriod] = useState<string>(AVAILABLE_PERIODS[0]);
  const [records, setRecords] = useState<Awaited<ReturnType<typeof fetchCommissionRecords>>>([]);
  const [settlement, setSettlement] = useState<Settlement | null>(null);
  const [rules, setRules] = useState<CommissionRule[]>([]);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [loaded, setLoaded] = useState(false);

  /** 查询参数里的状态过滤（截图脚本用它逐状态渲染）。 */
  const location = useLocation();
  const stateFilter = useMemo<SettlementState[]>(() => {
    const raw = new URLSearchParams(location.search).get("state");
    if (!raw) return [];
    const valid: SettlementState[] = ["draft", "sent", "confirmed", "disputed", "approved", "locked"];
    return raw.split(",").filter((item) => valid.includes(item as SettlementState)) as SettlementState[];
  }, [location.search]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [nextRecords, nextSettlements, nextRules] = await Promise.all([
        fetchCommissionRecords(period, CURRENT_SALES_ID),
        fetchSettlementsByState(period, CURRENT_SALES_ID, stateFilter),
        fetchCommissionRules(MOCK_RULE_VERSION),
      ]);
      if (!alive) return;
      setRecords(nextRecords);
      setSettlement(nextSettlements[0] ?? null);
      setRules(nextRules);
      setLoaded(true);
    };
    void load();
    return () => {
      alive = false;
    };
  }, [period, stateFilter]);

  const summary = useMemo(() => sumByMonth(MOCK_RECORDS, period, CURRENT_SALES_ID), [period]);
  const ruleGroups = useMemo(
    () => groupRulesForSales(rules, CURRENT_SALES_ID, SALES_ROLE_MAP),
    [rules],
  );

  /** 记录列表金额合计（从渲染数据算出，供页面自检与 DOM 断言交叉验证）。 */
  const listTotalCents = useMemo(() => records.reduce((sum, r) => sum + r.amountCents, 0), [records]);

  const handleDispute = useCallback((reason: string) => {
    setSettlement((prev) => (prev ? { ...prev, state: "disputed", disputeReason: reason } : prev));
    MessagePlugin.success("异议已提交，月结单进入「有异议」状态");
  }, []);

  const handleConfirm = useCallback(() => {
    setSettlement((prev) => (prev ? { ...prev, state: "confirmed" } : prev));
    MessagePlugin.success("已确认无误");
  }, []);

  return (
    <div className="page" data-testid="commission-mine-page" data-period={period} data-ui-kit="tdesign-react">
      <header className="page__head">
        <div>
          <h1 className="page__title">我的提成</h1>
          <p className="page__subtitle">
            {CURRENT_SALES_NAME} · 仅展示本人数据 · 倒计时基准日 {MOCK_AS_OF}
          </p>
        </div>
        <div className="page__head-actions">
          <MonthPicker value={period} options={AVAILABLE_PERIODS} onChange={setPeriod} />
          <Button variant="outline" data-testid="open-rule-drawer" onClick={() => setDrawerVisible(true)}>
            规则说明
          </Button>
        </div>
      </header>

      {!loaded ? (
        <p className="page__loading" data-testid="page-loading">
          正在加载提成数据…
        </p>
      ) : null}

      <StatCards summary={summary} period={period} />

      {settlement ? (
        <SettlementPanel
          settlement={settlement}
          asOf={MOCK_AS_OF}
          onDispute={handleDispute}
          onConfirm={handleConfirm}
        />
      ) : (
        <Alert theme="info" message="当期没有月结单" data-testid="no-settlement" />
      )}

      <section className="records">
        <header className="records__head">
          <h2 className="records__title">提成记录</h2>
          <div className="records__summary" data-testid="records-sum" data-amount-cents={listTotalCents}>
            列表金额合计 {formatYuan(listTotalCents)}
          </div>
        </header>
        <RecordTable records={records} />
      </section>

      <RuleDrawer
        visible={drawerVisible}
        version={MOCK_RULE_VERSION}
        groups={ruleGroups}
        onClose={() => setDrawerVisible(false)}
      />
    </div>
  );
}
