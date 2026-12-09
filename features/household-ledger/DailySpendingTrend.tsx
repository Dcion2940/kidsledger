import React,{useEffect,useMemo,useRef,useState} from "react";
import {dateDays,spendingBuckets} from "./periods";
import {todayTaipei,total,twd} from "./domain";
import type {LedgerEntry} from "./types";
export default function DailySpendingTrend({rows,start,end}:{rows:LedgerEntry[];start:string;end:string}) {
  const [mode,setMode]=useState<'expense'|'income'>('expense'),[selected,setSelected]=useState(0);
  const dragging=useRef(false),container=useRef<HTMLDivElement>(null);
  const [width,setWidth]=useState(360);
  useEffect(()=>{const element=container.current;if(!element)return;const measure=()=>setWidth(Math.max(100,element.getBoundingClientRect().width));measure();const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();},[]);
  const {unit,buckets}=useMemo(()=>spendingBuckets(rows,start,end),[rows,start,end]);
  useEffect(()=>setSelected(0),[start,end]);
  const index=Math.min(selected,Math.max(0,buckets.length-1)),item=buckets[index];
  const expense=total(rows,'EXPENSE'),income=total(rows,'INCOME');
  const today=todayTaipei(),averageEnd=today>=start&&today<end?today:end;
  const days=Math.max(1,dateDays(start,averageEnd));
  const maximum=Math.max(1,...buckets.map(b=>b[mode]));
  const pick=(e:React.PointerEvent<HTMLDivElement>)=>{const box=e.currentTarget.getBoundingClientRect(),fraction=(e.clientX-box.left-12)/Math.max(1,box.width-24);setSelected(Math.max(0,Math.min(buckets.length-1,Math.floor(fraction*buckets.length))));};
  if(!item)return null;
  const x=(i:number)=>12+(i+.5)/buckets.length*(width-24),y=(v:number)=>120-v/maximum*91;
  const barWidth=Math.max(.4,Math.min(12,(width-24)/buckets.length*.62));
  return <section className="hl-panel hl-spending-trend" aria-label="期間收支趨勢">
    <div className="hl-two hl-trend-totals">{(['expense','income'] as const).map(m=><button key={m} aria-pressed={mode===m} className={m==='expense'?'hl-expense':'hl-income'} onClick={()=>setMode(m)}>{m==='expense'?'期間支出':'期間收入'} <strong>{twd(m==='expense'?expense:income)}</strong></button>)}</div>
    <p className="hl-trend-readout" role="status" aria-live="polite">{unit==='day'?item.date.replace('-','年').replace('-','月')+'日':unit==='month'?item.date.replace('-','年')+'月':item.date+'年'}　{mode==='expense'?'支出':'收入'} <strong>{twd(item[mode])}</strong></p>
    <div ref={container} className="hl-trend-interactive" role="slider" tabIndex={0} aria-label={unit==='day'?'選擇每日收支日期':'選擇期間收支'} aria-valuemin={0} aria-valuemax={buckets.length-1} aria-valuenow={index} aria-valuetext={`${item.date} ${mode==='expense'?'支出':'收入'} ${twd(item[mode])}`} onPointerDown={e=>{dragging.current=true;e.currentTarget.setPointerCapture(e.pointerId);pick(e);}} onPointerMove={e=>{if(dragging.current)pick(e);}} onPointerUp={e=>{dragging.current=false;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}} onPointerCancel={()=>{dragging.current=false;}} onKeyDown={e=>{
      let next=index;if(e.key==='ArrowLeft')next--;else if(e.key==='ArrowRight')next++;else if(e.key==='Home')next=0;else if(e.key==='End')next=buckets.length-1;else return;e.preventDefault();setSelected(Math.max(0,Math.min(buckets.length-1,next)));
    }}>
      <svg viewBox={`0 0 ${width} 145`} aria-hidden="true"><line x1="12" x2={width-12} y1="120" y2="120" stroke="var(--hl-line)"/>{buckets.map((b,i)=><rect key={b.date} x={x(i)-barWidth/2} y={y(b[mode])} width={barWidth} height={Math.max(0,120-y(b[mode]))} rx={Math.min(2,barWidth/2)} fill={mode==='expense'?'var(--hl-expense)':'var(--hl-income)'}/>)}<line x1={x(index)} x2={x(index)} y1="18" y2="120" stroke="var(--hl-secondary)" strokeDasharray="2 3"/><circle cx={x(index)} cy={y(item[mode])} r="3.5" fill={mode==='expense'?'var(--hl-expense)':'var(--hl-income)'}/>{[0,Math.floor((buckets.length-1)/2),buckets.length-1].filter((n,i,a)=>a.indexOf(n)===i).map(i=><text key={i} x={x(i)} y="139" textAnchor={i===0?'start':i===buckets.length-1?'end':'middle'} fill="var(--hl-secondary)" fontSize="10">{buckets[i].label}</text>)}</svg>
    </div>
    <div className="hl-between hl-trend-footer"><span>期間結餘 {twd(income-expense)}</span><span>日均支出 {twd(Math.round(expense/days))}</span></div>
    {unit!=='day'&&<p className="hl-receipt-info">長期間按{unit==='month'?'月':'年'}彙總顯示</p>}
  </section>;
}
