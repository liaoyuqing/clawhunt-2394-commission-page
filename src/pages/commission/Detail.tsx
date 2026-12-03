import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Descriptions, Tag } from "tdesign-react";
import { fetchRecordDetail } from "../../api/mock";
import { formatYuan } from "../../domain/commission";
import type { DetailViewModel } from "../../types";

/**
 * 单笔提成计算过程详情页（/commission/mine/:id）。
 *
 * 展示这笔提成是怎么算出来的：合同金额 → 命中规则 → 角色权重 → 最终金额，
 * 并回链到列表页。金额一律由 domain 的 formatYuan 渲染（分 → 元，负数带减号）。
 */
export default function Detail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [model, setModel] = useState<DetailViewModel | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    fetchRecordDetail(id)
      .then((result) => {
        if (alive) setModel(result);
      })
      .catch((err: Error) => {
        if (alive) setError(err.message);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (error) {
    return (
      <div className="page" data-testid="commission-detail-page" data-error="true">
        <p className="page__loading">记录不存在：{error}</p>
        <Button onClick={() => navigate("/commission/mine")}>返回列表</Button>
      </div>
    );
  }

  if (!model) {
    return (
      <div className="page" data-testid="commission-detail-page">
        <p className="page__loading">正在加载计算过程…</p>
      </div>
    );
  }

  const { record, rule, steps } = model;
  return (
    <div className="page" data-testid="commission-detail-page" data-record-id={record.id} data-ui-kit="tdesign-react">
      <header className="page__head">
        <div>
          <h1 className="page__title">单笔提成计算过程</h1>
          <p className="page__subtitle">{record.companyShortName} · {record.contractNo}</p>
        </div>
        <Button variant="outline" data-testid="detail-back" onClick={() => navigate("/commission/mine")}>
          返回我的提成
        </Button>
      </header>

      <section className="detail-card" data-testid="detail-card">
        <Descriptions title="记录信息" column={2} bordered>
          <Descriptions.DescriptionsItem label="回款日期">{record.paidAt}</Descriptions.DescriptionsItem>
          <Descriptions.DescriptionsItem label="企业简称">{record.companyShortName}</Descriptions.DescriptionsItem>
          <Descriptions.DescriptionsItem label="合同编号">{record.contractNo}</Descriptions.DescriptionsItem>
          <Descriptions.DescriptionsItem label="角色">{record.role}</Descriptions.DescriptionsItem>
          <Descriptions.DescriptionsItem label="类型">{record.type}</Descriptions.DescriptionsItem>
          <Descriptions.DescriptionsItem label="状态">
            <Tag variant="light" size="small">
              {record.status}
            </Tag>
          </Descriptions.DescriptionsItem>
          <Descriptions.DescriptionsItem label="最终金额（元）">
            <span
              className={"record-amount" + (record.amountCents < 0 ? " record-amount--neg" : "")}
              data-testid="detail-amount"
              data-amount-cents={record.amountCents}
            >
              {formatYuan(record.amountCents)}
            </span>
          </Descriptions.DescriptionsItem>
          <Descriptions.DescriptionsItem label="账期">{record.period}</Descriptions.DescriptionsItem>
        </Descriptions>
      </section>

      <section className="detail-steps" data-testid="detail-steps">
        <h2 className="detail-steps__title">计算过程</h2>
        <ol className="detail-steps__list">
          {steps.map((step) => (
            <li key={step.label} className="detail-step" data-testid={`detail-step-${step.label.split(" ")[0]}`}>
              <span className="detail-step__label">{step.label}</span>
              <span className="detail-step__detail">{step.detail}</span>
            </li>
          ))}
        </ol>
      </section>

      {rule ? (
        <section className="detail-rule" data-testid={`detail-rule-${rule.id}`}>
          <h2 className="detail-steps__title">命中规则：{rule.title}</h2>
          <p className="detail-rule__text">{rule.plainText}</p>
        </section>
      ) : null}
    </div>
  );
}
