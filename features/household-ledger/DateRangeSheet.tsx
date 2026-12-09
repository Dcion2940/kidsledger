import React, {useEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,X} from "lucide-react";
import {periodLabel,periodRange,type Period,type PeriodSelection} from "./periods";
import {shiftDate,todayTaipei,validDate} from "./domain";
export default function DateRangeSheet({value,onApply,onClose}:{value:PeriodSelection;onApply:(s:PeriodSelection)=>void;onClose:()=>void}) {
  const [draft,setDraft]=useState(value),[endpoint,setEndpoint]=useState<"start"|"end">("start");
  const [viewMonth,setViewMonth]=useState((value.period==="week"?value.week:value.start).slice(0,7)||todayTaipei().slice(0,7));
  const dialog=useRef<HTMLElement>(null);
  useEffect(()=>{const previous=document.activeElement as HTMLElement;dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();return()=>{if(previous?.isConnected)previous.focus();};},[]);
  const change=(patch:Partial<PeriodSelection>)=>setDraft(s=>({...s,...patch}));
  const year=Number(draft.year)||Number(todayTaipei().slice(0,4));
  const moveYear=(step:number)=>{if(year+step>=1900&&year+step<=2100)change({year:String(year+step),month:String(year+step)+draft.month.slice(4)});};
  const moveMonth=(step:number)=>{const [y,m]=viewMonth.split('-').map(Number),date=new Date(Date.UTC(y,m-1+step,1)).toISOString().slice(0,10);if(validDate(date))setViewMonth(date.slice(0,7));};
  const range=periodRange(draft),first=viewMonth+"-01";
  const calendarStart=shiftDate(first,-((new Date(first+"T00:00:00Z").getUTCDay()+6)%7));
  const pickDay=(date:string)=>{
    if(draft.period==="week")change({week:date});
    else {change({[endpoint]:date});if(endpoint==="start")setEndpoint("end");}
  };
  const yearsStart=Math.max(1900,Math.min(2089,year-5));
  return <div className="hl-sheet-overlay"><button className="hl-sheet-backdrop" aria-label="取消日期選擇" onClick={onClose}/>
    <section className="hl-bottom-sheet hl-period-sheet" ref={dialog} role="dialog" aria-modal="true" aria-label="選擇日期範圍" onKeyDown={e=>{
      if(e.key==="Escape"){e.stopPropagation();onClose();}
      if(e.key==="Tab"){const all=[...dialog.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')],first=all[0],last=all.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
    }}>
      <header className="hl-sheet-heading"><h3>選擇日期</h3><button className="hl-back" aria-label="取消日期選擇" onClick={onClose}><X/></button></header>
      <div className="hl-period-tabs">{([['week','週帳單'],['month','月帳單'],['year','年帳單'],['custom','自訂']] as [Period,string][]).map(([p,label])=><button key={p} className="hl-chip" aria-pressed={draft.period===p} onClick={()=>{change({period:p,...(p==='month'?{month:draft.year+draft.month.slice(4)}:{})});if(p==='week')setViewMonth(draft.week.slice(0,7));else if(p==='custom')setViewMonth(draft[endpoint].slice(0,7));}}>{label}</button>)}</div>
      <div className="hl-period-body">
        {(draft.period==='month'||draft.period==='year')?<>
          <div className="hl-period-year"><button className="hl-back" aria-label="上一年" disabled={year<=1900} onClick={()=>moveYear(-1)}><ChevronLeft/></button><strong>{year}年</strong><button className="hl-back" aria-label="下一年" disabled={year>=2100} onClick={()=>moveYear(1)}><ChevronRight/></button></div>
          {draft.period==='month'?<div className="hl-month-grid">{Array.from({length:12},(_,i)=>{const month=draft.year+'-'+String(i+1).padStart(2,'0');return <button key={month} className="hl-chip" aria-pressed={draft.month===month} onClick={()=>change({month})}>{i+1}月</button>;})}</div>:<div className="hl-year-grid">{Array.from({length:12},(_,i)=>yearsStart+i).map(y=><button key={y} className="hl-chip" aria-pressed={year===y} onClick={()=>change({year:String(y)})}>{y}年</button>)}</div>}
        </>:<>
          {draft.period==='custom'&&<div className="hl-two hl-period-endpoints">{(['start','end'] as const).map(e=><button key={e} className="hl-panel" aria-pressed={endpoint===e} aria-label={e==='start'?'選擇開始日期':'選擇結束日期'} onClick={()=>{setEndpoint(e);setViewMonth(draft[e].slice(0,7));}}><span>{e==='start'?'開始日期':'結束日期'}</span><strong>{draft[e]}</strong></button>)}</div>}
          <div className="hl-period-year"><button className="hl-back" aria-label="上個月" disabled={viewMonth==='1900-01'} onClick={()=>moveMonth(-1)}><ChevronLeft/></button><strong>{viewMonth.replace('-','年')}月</strong><button className="hl-back" aria-label="下個月" disabled={viewMonth==='2100-12'} onClick={()=>moveMonth(1)}><ChevronRight/></button></div>
          <div className="hl-calendar-grid">{['一','二','三','四','五','六','日'].map(d=><span key={d}>{d}</span>)}{Array.from({length:42},(_,i)=>{const date=shiftDate(calendarStart,i),inside=!!range&&date>=range[0]&&date<=range[1];return <button key={date} aria-label={date} aria-pressed={inside} disabled={!validDate(date)} className={(date.slice(0,7)!==viewMonth?'hl-outside-month ':'')+(inside?'hl-in-range':'')} onClick={()=>pickDay(date)}>{Number(date.slice(-2))}</button>;})}</div>
        </>}
        <p className={range?'hl-receipt-info':'hl-error'}>{range?periodLabel(draft):'請選擇有效日期，開始日期不能晚於結束日期'}</p>
      </div>
      <footer className="hl-period-actions"><button className="hl-ghost" onClick={onClose}>取消</button><button className="hl-primary" disabled={!range} onClick={()=>onApply(draft)}>確定</button></footer>
    </section>
  </div>;
}
