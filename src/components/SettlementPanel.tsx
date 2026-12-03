import { useState } from "react";
import { Button, Dialog, Tag, Textarea } from "tdesign-react";
import type { Settlement, SettlementState } from "../domain/commission";
import {
  MAX_DISPUTE_REASON_LENGTH,
  SETTLEMENT_STATES,
  stateLabel,
  stateToActions,
  validateReason,
  workdaysRemaining,
} from "../domain/commission";

interface SettlementPanelProps {
  settlement: Settlement;
  /** 倒计时基准日，固定传入以便复现。 */
  asOf: string;
  /** 提交异议后的回调（页面负责更新状态与提示）。 */
  onDispute?: (reason: string) => void;
  /** 确认无误后的回调。 */
  onConfirm?: () => void;
}

/**
 * 月结单区：状态标签 + 自动确认倒计时（剩余工作日数）+ 人工动作按钮。
 *
 * 按钮可见性完全由纯函数 stateToActions 决定：只有「已发送」显示「确认无误」与「提出异议」，
 * 其余五种状态不渲染任何人工动作按钮。
 * 异议弹窗里说明未填时提交按钮 disabled，并给出红色提示（validateReason 的 message）。
 */
export default function SettlementPanel({ settlement, asOf, onDispute, onConfirm }: SettlementPanelProps) {
  const [dialogVisible, setDialogVisible] = useState(false);
  const [reason, setReason] = useState("");
  const actions = stateToActions(settlement.state);
  const remaining = workdaysRemaining(asOf, settlement.autoConfirmDeadline);
  const check = validateReason(reason);
  const meta = SETTLEMENT_STATES.find((item) => item.state === settlement.state);
  const state = settlement.state as SettlementState;

  const submitDispute = () => {
    if (!check.valid) return;
    onDispute?.(reason.trim());
    setDialogVisible(false);
    setReason("");
  };

  return (
    <section className="settlement-panel" data-testid="settlement-panel" data-state={state}>
      <header className="settlement-panel__head">
        <h2 className="settlement-panel__title">当期月结单</h2>
        <Tag theme={meta?.tagTheme ?? "default"} variant="light" data-testid="settlement-state-tag">
          {stateLabel(state)}
        </Tag>
      </header>

      <dl className="settlement-panel__meta">
        <div className="settlement-panel__meta-item">
          <dt>账期</dt>
          <dd data-testid="settlement-period">{settlement.period}</dd>
        </div>
        <div className="settlement-panel__meta-item">
          <dt>自动确认截止</dt>
          <dd data-testid="settlement-deadline">{settlement.autoConfirmDeadline}</dd>
        </div>
        <div className="settlement-panel__meta-item">
          <dt>剩余工作日数</dt>
          <dd data-testid="settlement-countdown" data-remaining-workdays={remaining}>
            {remaining} 个工作日
          </dd>
        </div>
        {settlement.sentAt ? (
          <div className="settlement-panel__meta-item">
            <dt>发送时间</dt>
            <dd data-testid="settlement-sent-at">{settlement.sentAt}</dd>
          </div>
        ) : null}
      </dl>

      {settlement.disputeReason ? (
        <p className="settlement-panel__reason" data-testid="settlement-existing-reason">
          已提交的异议说明：{settlement.disputeReason}
        </p>
      ) : null}

      <div className="settlement-panel__actions" data-testid="settlement-actions">
        {actions.includes("confirm") ? (
          <Button theme="primary" data-testid="settlement-confirm" onClick={() => onConfirm?.()}>
            确认无误
          </Button>
        ) : null}
        {actions.includes("dispute") ? (
          <Button theme="danger" variant="outline" data-testid="settlement-dispute" onClick={() => setDialogVisible(true)}>
            提出异议
          </Button>
        ) : null}
        {actions.length === 0 ? (
          <span className="settlement-panel__no-action" data-testid="settlement-no-action">
            当前状态无需本人操作
          </span>
        ) : null}
      </div>

      <Dialog
        header="提出异议"
        visible={dialogVisible}
        confirmBtn={
          <Button
            theme="primary"
            tag="button"
            disabled={!check.valid}
            data-testid="dispute-submit"
            onClick={submitDispute}
          >
            提交异议
          </Button>
        }
        cancelBtn="取消"
        onClose={() => setDialogVisible(false)}
        onCancel={() => setDialogVisible(false)}
        onConfirm={submitDispute}
      >
        <div className="dispute-form" data-testid="dispute-dialog">
          <p className="dispute-form__label">
            异议说明（不超过 {MAX_DISPUTE_REASON_LENGTH} 字）
          </p>
          <div data-testid="dispute-reason">
            <Textarea
              value={reason}
              placeholder="请说明本期月结单中需要复核的记录与原因"
              onChange={(value) => setReason(String(value ?? ""))}
            />
          </div>
          <div className="dispute-form__counter" data-testid="dispute-counter" data-length={check.length}>
            {check.length} / {MAX_DISPUTE_REASON_LENGTH}
          </div>
          {check.valid ? null : (
            <p className="dispute-form__error" data-testid="dispute-error" role="alert">
              {check.message}
            </p>
          )}
        </div>
      </Dialog>
    </section>
  );
}
