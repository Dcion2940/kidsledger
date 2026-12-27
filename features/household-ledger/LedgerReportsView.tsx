import React from "react";
import DonutChart from "./DonutChart";
import EntryGlyph from "./EntryGlyph";
import {percentageLabel} from "./donutLayout";
import {reportAmount} from "./reportFormatting";
import type { LedgerReportsViewProps } from "./presentationTypes";

export default function LedgerReportsView({
  filters,
  filterError,
  summary,
  reportType,
  level,
  chart,
  groups,
  reportTotal,
  catalog,
  areaCells,
  onReportTypeChange,
  onToggleLevel,
  onChartChange,
  onCenterToggleLevel,
  onSelectGroup,
}: LedgerReportsViewProps) {
  return (
    <>
      {filters}
      {filterError ? (
        <p className="hl-error" role="alert">
          {filterError}
        </p>
      ) : (
        <>
          <div className="hl-panel">{summary}</div>
          <div className="hl-chip-row">
            <button
              className="hl-chip"
              aria-pressed={reportType === "EXPENSE"}
              onClick={() => onReportTypeChange("EXPENSE")}
            >
              支出
            </button>
            <button
              className="hl-chip"
              aria-pressed={reportType === "INCOME"}
              onClick={() => onReportTypeChange("INCOME")}
            >
              收入
            </button>
            <button
              className="hl-chip"
              onClick={onToggleLevel}
            >
              {level === "major" ? "大類" : "小類"} ⇄
            </button>
            <button
              className="hl-chip"
              aria-pressed={chart === "ring"}
              onClick={() => onChartChange("ring")}
            >
              環形
            </button>
            <button
              className="hl-chip"
              aria-pressed={chart === "area"}
              onClick={() => onChartChange("area")}
            >
              面積
            </button>
          </div>
          <>
              {!groups.length ? (
                <p className="hl-empty">
                  這個範圍沒有可統計的帳目
                </p>
              ) : chart === "area" ? (
                <div
                  className="hl-area-wrap"
                  aria-label="分類矩形面積圖"
                >
                  {areaCells.map((cell, i) => (
                    <button
                      key={cell.key}
                      className="hl-area-cell"
                      style={{
                        left: cell.x / 3.2 + "%",
                        top: cell.y / 1.8 + "%",
                        width: cell.width / 3.2 + "%",
                        height: cell.height / 1.8 + "%",
                        border: "2px solid var(--hl-paper)",
                        background: `color-mix(in srgb,var(--hl-mint) ${95 - (i % 5) * 13}%,var(--hl-panel))`,
                      }}
                      aria-label={
                        groups.find((g) => g.key === cell.key)
                          ?.label +
                        " " +
                        reportAmount(cell.value)
                      }
                      onClick={() => onSelectGroup(cell.key)}
                    >
                      {cell.width > 45 &&
                        cell.height > 25 && (
                          <span className="hl-area-copy">
                            <span className="hl-area-label">
                              {
                                groups.find(
                                  (g) => g.key === cell.key,
                                )?.label
                              }
                            </span>
                            <span className="hl-area-percent">
                              {(
                                (cell.value / reportTotal) *
                                100
                              ).toFixed(1)}
                              %
                            </span>
                          </span>
                        )}
                    </button>
                  ))}
                </div>
              ) : (
                <DonutChart groups={groups} title={(reportType==='EXPENSE'?'支出':'收入')+(level==='major'?'大類':'小類')} label={"分類環形圖，總額 "+reportAmount(reportTotal)} onSelect={onSelectGroup} onCenter={onCenterToggleLevel}/>
              )}
              {groups.map((g) => (
                <button
                  className="hl-row hl-report-row"
                  key={g.key}
                  onClick={() => onSelectGroup(g.key)}
                >
                  <EntryGlyph entry={{category: level === "major" ? g.key : g.key.split("|")[0], subcategory: level === "minor" ? g.key.split("|").slice(1).join("|") : ""}} catalog={catalog}/>
                  <span className="hl-row-main">
                    <span className="hl-row-name">
                      {g.label}
                    </span>
                    <span
                      className="hl-row-note"
                      style={{ display: "block" }}
                    >
                      {percentageLabel(g.value,reportTotal)} · {g.count} 筆
                    </span>
                  </span>
                  <span className="hl-money">
                    {reportAmount(g.value)}
                  </span>
                </button>
              ))}
            </>
        </>
      )}
    </>
  );
}
