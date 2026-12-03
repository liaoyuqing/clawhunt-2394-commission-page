import { Table, Tag } from "tdesign-react";
import type { PrimaryTableCol } from "tdesign-react";
import { useNavigate } from "react-router-dom";
import type { CommissionRecord } from "../domain/commission";
import { formatYuan } from "../domain/commission";

interface RecordTableProps {
  records: CommissionRecord[];
  /** 点击行进入详情页。默认跳 /commission/mine/:id。 */
  onRowClick?: (record: CommissionRecord) => void;
}

const STATUS_THEME: Record<string, "default" | "warning" | "success" | "primary" | "danger"> = {
  已计提: "success",
  待复核: "warning",
  已扣回: "danger",
  已结算: "primary",
};

/**
 * 提成记录列表（TDesign Table）。
 *
 * 列：回款日期 / 企业简称 / 合同编号 / 角色 / 类型 / 金额 / 状态。
 * 每行通过 rowAttributes 把 data-testid、data-amount-cents 挂到真实 <tr> 上，
 * 金额合计的机器断言读的是 DOM 里的 data-amount-cents，不是组件内部数组。
 */
export default function RecordTable({ records, onRowClick }: RecordTableProps) {
  const navigate = useNavigate();

  const columns: PrimaryTableCol<CommissionRecord>[] = [
    { colKey: "paidAt", title: "回款日期", width: 120 },
    { colKey: "companyShortName", title: "企业简称", width: 140 },
    { colKey: "contractNo", title: "合同编号", width: 150 },
    { colKey: "role", title: "角色", width: 110 },
    { colKey: "type", title: "类型", width: 120 },
    {
      colKey: "amountCents",
      title: "金额（元）",
      width: 150,
      align: "right",
      cell: ({ row }) => (
        <span
          className={"record-amount" + (row.amountCents < 0 ? " record-amount--neg" : "")}
          data-testid={`record-amount-${row.id}`}
          data-amount-cents={row.amountCents}
        >
          {formatYuan(row.amountCents)}
        </span>
      ),
    },
    {
      colKey: "status",
      title: "状态",
      width: 110,
      cell: ({ row }) => (
        <Tag theme={STATUS_THEME[row.status] ?? "default"} variant="light" size="small">
          {row.status}
        </Tag>
      ),
    },
  ];

  const handleRowClick = (record: CommissionRecord) => {
    if (onRowClick) {
      onRowClick(record);
      return;
    }
    navigate(`/commission/mine/${record.id}`);
  };

  return (
    <div className="record-table" data-testid="record-table" data-row-count={records.length}>
      <Table<CommissionRecord>
        rowKey="id"
        data={records}
        columns={columns}
        size="medium"
        tableLayout="auto"
        hover
        onRowClick={({ row }) => handleRowClick(row)}
        rowAttributes={({ row }) => ({
          "data-testid": `record-row-${row.id}`,
          "data-record-id": row.id,
          "data-amount-cents": String(row.amountCents),
        })}
        empty="当期没有提成记录"
      />
    </div>
  );
}
