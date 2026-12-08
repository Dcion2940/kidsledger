import React, { useEffect, useRef, useState } from "react";
import { X, ChevronLeft } from "lucide-react";
import { twd, treemap } from "./domain";
import { categoryName, type LedgerCategory, type LedgerEntry } from "./types";

export default function ReportDrilldown({ rows, selection, level, chart, catalog, hidden, onClose, onEntry }: {
  rows: LedgerEntry[]; selection: string; level: "major" | "minor"; chart: "ring" | "area";
  catalog: LedgerCategory[]; hidden: boolean; onClose: () => void; onEntry: (entry: LedgerEntry) => void;
}) {
  const [sub, setSub] = useState<string | null>(null), [all, setAll] = useState(false);
  const dialog = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null);
  const [major, ...minorParts] = selection.split("|");
  const minor = minorParts.join("|");
  const title = categoryName(major, catalog) + (level === "minor" ? " · " + (minor || "未分小類") : "");
  const showingEntries = level === "minor" || all || sub !== null;
  const entries = rows.filter(r => sub === null || r.subcategory === sub).sort((a,b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const total = rows.reduce((sum,r) => sum+r.twdCents,0);
  const groups = Object.values(rows.reduce<Record<string,{key:string;label:string;value:number;count:number}>>((acc,row) => {
    const key = row.subcategory;
    const group = Object.hasOwn(acc,key) ? acc[key] : (acc[key] = {key,label:key || "未分小類",value:0,count:0});
    group.value += row.twdCents; group.count++; return acc;
  },Object.create(null))).sort((a,b) => b.value-a.value);
  useEffect(() => { body.current?.scrollTo({top:0}); },[sub,all]);
  useEffect(() => {
    if (hidden) return;
    const previous = document.activeElement as HTMLElement;
    dialog.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  },[hidden]);
  const openSub = (key: string) => { setSub(key); setAll(false); };
  const dates = [...new Set(entries.map(e => e.date))];
  return <div className="hl-sheet-overlay" hidden={hidden}>
    <button className="hl-sheet-backdrop" aria-label="關閉分類分析" onClick={onClose} />
    <section className="hl-bottom-sheet hl-report-sheet" role="dialog" aria-modal="true" aria-label="分類分析" ref={dialog} onKeyDown={e => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "Tab") {
        const targets = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button,[tabindex="0"]') || []);
        const first = targets[0],last = targets.at(-1);
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }}>
      <header className="hl-sheet-heading">
        {showingEntries && level === "major" ? <button className="hl-back" aria-label="返回小類統計" onClick={() => {setSub(null);setAll(false);}}><ChevronLeft /></button> : <button className="hl-back" aria-label="關閉分類分析" onClick={onClose}><X /></button>}
        <h3>{sub !== null ? (sub || "未分小類") : title}{showingEntries ? `（共${entries.length}筆）` : ""}</h3>
        {showingEntries && level === "major" && <button className="hl-back" aria-label="關閉分類分析" onClick={onClose}><X /></button>}
      </header>
      <div className="hl-report-body" ref={body}>
        <p className="hl-receipt-info">{title} · {rows.length} 筆 · {twd(total)}</p>
        {!showingEntries ? <>
          <h4>小類統計</h4>
          {chart === "ring" ? <div className="hl-ring-wrap">
            <svg className="hl-chart" viewBox="0 0 240 240" role="group" aria-label="小類環形圖">
              {groups.map((g,i) => <circle key={g.key} cx="120" cy="120" r="82" fill="none" stroke={`color-mix(in srgb,var(--hl-mint) ${95-(i%5)*13}%,var(--hl-panel))`} strokeWidth="36" strokeDasharray={`${Math.max(0,g.value/total*515.22-2)} 515.22`} strokeDashoffset={-groups.slice(0,i).reduce((s,g)=>s+g.value,0)/total*515.22} transform="rotate(-90 120 120)" role="button" tabIndex={0} aria-label={`${g.label} ${twd(g.value)}，查看帳目明細`} onClick={() => openSub(g.key)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") {e.preventDefault();openSub(g.key);} }}><title>{g.label} {twd(g.value)}</title></circle>)}
            </svg><div className="hl-ring-center">{title}</div>
          </div> : <div className="hl-area-wrap" aria-label="小類矩形面積圖">{treemap(groups).map(cell => <button className="hl-area-cell" key={cell.key} aria-label={`${groups.find(g=>g.key===cell.key)?.label} ${twd(cell.value)}，查看帳目明細`} style={{left:cell.x/3.2+"%",top:cell.y/1.8+"%",width:cell.width/3.2+"%",height:cell.height/1.8+"%",background:"var(--hl-mint)",border:"2px solid var(--hl-paper)"}} onClick={() => openSub(cell.key)}>{cell.width>45 && cell.height>25 && groups.find(g=>g.key===cell.key)?.label}</button>)}</div>}
          {groups.map(g => <button className="hl-row" key={g.key} onClick={() => openSub(g.key)}><span className="hl-row-main"><span className="hl-row-name">{g.label}</span><span className="hl-row-note">{(g.value/total*100).toFixed(1)}% · {g.count} 筆</span><span className="hl-report-bar"><span style={{width:g.value/total*100+"%"}} /></span></span><span className="hl-money">{twd(g.value)} ›</span></button>)}
          {!groups.length && <p className="hl-empty">這個分類沒有帳目</p>}
          <button className="hl-ghost" onClick={() => setAll(true)}>查看全部帳目明細</button>
        </> : <>
          <div className="hl-between"><h4>帳目明細</h4><span className="hl-mini">合計 {twd(entries.reduce((s,e)=>s+e.twdCents,0))}</span></div>
          {dates.map(date => <section className="hl-date-group" key={date}><p className="hl-date-head">{date} · {twd(entries.filter(e=>e.date===date).reduce((s,e)=>s+e.twdCents,0))}</p>{entries.filter(e=>e.date===date).map(e => <button className="hl-row" key={e.id} onClick={() => onEntry(e)}><span className="hl-row-main"><span className="hl-row-name">{categoryName(e.category,catalog)}{e.subcategory && " · "+e.subcategory}</span><span className="hl-row-note">{e.memo || "無備註"}</span></span><span className="hl-money">{e.type==="EXPENSE"?"−":"+"}{twd(e.twdCents)}</span></button>)}</section>)}
          {!entries.length && <p className="hl-empty">這個分類沒有帳目</p>}
        </>}
      </div>
    </section>
  </div>;
}
