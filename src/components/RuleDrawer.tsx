import { Drawer, Tag } from "tdesign-react";
import type { CommissionRule } from "../domain/commission";

interface RuleDrawerProps {
  visible: boolean;
  version: string;
  /** 已按交易类型分组、且只含与本人相关的规则行。 */
  groups: Array<{ type: string; rules: CommissionRule[] }>;
  onClose: () => void;
}

/**
 * 「规则说明」抽屉（TDesign Drawer）。
 *
 * 展示当前生效版本中与本人相关的规则行，按交易类型分组，每组一个标题 + 若干条通俗说明。
 * 分组与过滤已由纯函数 groupRulesForSales 完成，这里只渲染。
 */
export default function RuleDrawer({ visible, version, groups, onClose }: RuleDrawerProps) {
  return (
    <Drawer
      header={`规则说明（生效版本 ${version}）`}
      visible={visible}
      size="560px"
      footer={false}
      onClose={onClose}
      body={
        <div className="rule-drawer" data-testid="rule-drawer" data-version={version}>
          {groups.length === 0 ? (
            <p className="rule-drawer__empty" data-testid="rule-drawer-empty">
              当前没有与你相关的规则行
            </p>
          ) : (
            groups.map((group) => (
              <section key={group.type} className="rule-group" data-testid={`rule-group-${group.type}`}>
                <h3 className="rule-group__title">
                  {group.type}
                  <Tag size="small" variant="light" theme="primary">
                    {group.rules.length} 条
                  </Tag>
                </h3>
                {group.rules.map((rule) => (
                  <article key={rule.id} className="rule-item" data-testid={`rule-item-${rule.id}`}>
                    <h4 className="rule-item__title">{rule.title}</h4>
                    <p className="rule-item__text">{rule.plainText}</p>
                    <p className="rule-item__meta">
                      规则编号 {rule.id} · 生效版本 {rule.version}
                    </p>
                  </article>
                ))}
              </section>
            ))
          )}
        </div>
      }
    />
  );
}
