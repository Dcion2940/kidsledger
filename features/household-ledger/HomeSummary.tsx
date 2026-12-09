import React, {useState} from "react";
import {ArrowRightLeft, Eye, EyeOff, Plus} from "lucide-react";
import {total} from "./domain";
import type {LedgerEntry} from "./types";

const amount = (cents: number) => "NT$ " + new Intl.NumberFormat("zh-TW", {minimumFractionDigits: 2, maximumFractionDigits: 2}).format(cents / 100);

export default function HomeSummary({rows, month, onAdd}: {rows: LedgerEntry[]; month: string; onAdd: () => void}) {
  const [hidden, setHidden] = useState(false), [mode, setMode] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const expense = total(rows, "EXPENSE"), income = total(rows, "INCOME");
  const display = (value: number) => hidden ? "••••••" : amount(value);
  const primary = display(mode === "EXPENSE" ? expense : income);
  return <section className="hl-home-summary" aria-label="本月收支摘要">
    <div className="hl-home-card-top">
      <button className={"hl-home-metric " + (mode === "EXPENSE" ? "hl-expense" : "hl-income")} aria-label="切換本月支出或收入" onClick={() => setMode(mode === "EXPENSE" ? "INCOME" : "EXPENSE")}>
        本月{mode === "EXPENSE" ? "支出" : "收入"}（元）<span><ArrowRightLeft size={14}/></span>
      </button>
      <span className="hl-home-month">{month.replace("-", "年")}月</span>
    </div>
    <div className="hl-home-primary">
      <div className="hl-home-value" style={{"--hl-amount-length": primary.length} as React.CSSProperties}><strong>{primary}</strong></div>
      <button className="hl-home-visibility" aria-label={hidden ? "顯示摘要金額" : "隱藏摘要金額"} aria-pressed={hidden} onClick={() => setHidden(!hidden)}>{hidden ? <EyeOff size={23}/> : <Eye size={23}/>}</button>
    </div>
    <div className="hl-home-secondary">
      <p><span>本月{mode === "EXPENSE" ? "收入" : "支出"}</span><strong>{display(mode === "EXPENSE" ? income : expense)}</strong></p>
      <p><span>月結餘</span><strong>{display(income - expense)}</strong></p>
    </div>
    <button className="hl-primary hl-wide" onClick={onAdd}><Plus size={18}/> 記一筆</button>
  </section>;
}
