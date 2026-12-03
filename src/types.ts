/** 页面级共享类型定义（视图模型）。 */
import type { CommissionRecord, CommissionRule, Settlement } from './domain/commission';

export interface RecordRow extends CommissionRecord {
  /** 展示用金额（分）。 */
  amountCents: number;
}

export interface DetailViewModel {
  record: CommissionRecord;
  rule?: CommissionRule;
  steps: Array<{ label: string; detail: string }>;
}

export type { CommissionRecord, CommissionRule, Settlement };
