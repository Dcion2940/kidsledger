import React from "react";
import DailySpendingTrend from "./DailySpendingTrend";
import type { LedgerBillsViewProps } from "./presentationTypes";

export default function LedgerBillsView({
  filters,
  filterError,
  entries,
  start,
  end,
  rowsContent,
  onAdd,
}: LedgerBillsViewProps) {
  return (
    <>
      {filters}
      {filterError ? (
        <p className="hl-error" role="alert">
          {filterError}
        </p>
      ) : (
        <>
          <DailySpendingTrend rows={entries} start={start} end={end} />
          <div className="hl-between">
            <h3 className="hl-section-title">完整帳單 · {entries.length} 筆</h3>
            <button className="hl-ghost" onClick={onAdd}>
              ＋ 記一筆
            </button>
          </div>
          {rowsContent}
        </>
      )}
    </>
  );
}
