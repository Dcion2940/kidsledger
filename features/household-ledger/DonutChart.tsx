import React from "react";
import {reportAmount} from "./reportFormatting";
import {donutLayout,type DonutGroup} from "./donutLayout";
export default function DonutChart({groups,title,label,onSelect,onCenter}:{groups:DonutGroup[];title:string;label:string;onSelect:(key:string)=>void;onCenter?:()=>void}) {
  const layout=donutLayout(groups),circumference=Math.PI*2*layout.radius;let offset=0;
  const centerStyle={left:(layout.cx-62)/layout.width*100+'%',top:(layout.cy-62)/layout.height*100+'%',width:124/layout.width*100+'%',height:124/layout.height*100+'%'};
  return <div className="hl-ring-wrap hl-labeled-ring">
    <svg className="hl-chart" viewBox={`0 0 ${layout.width} ${layout.height}`} role="group" aria-label={label}>
      {groups.map((g,i)=>{const start=offset,length=layout.total>0?g.value/layout.total*circumference:0;offset+=length;return <circle key={g.key} cx={layout.cx} cy={layout.cy} r={layout.radius} fill="none" stroke={`color-mix(in srgb,var(--hl-mint) ${95-(i%5)*13}%,var(--hl-panel))`} strokeWidth="36" strokeDasharray={`${Math.max(0,length-Math.min(2,length/3))} ${circumference}`} strokeDashoffset={-start} transform={`rotate(-90 ${layout.cx} ${layout.cy})`} role="button" tabIndex={0} aria-label={`${g.label} ${reportAmount(g.value)}，${layout.labels[i].percent}，查看分類明細`} onClick={()=>onSelect(g.key)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(g.key);}}}><title>{g.label} {reportAmount(g.value)}</title></circle>;})}
      {layout.labels.map(l=><g key={l.key} className="hl-ring-callout" aria-hidden="true" onClick={()=>onSelect(l.key)}>
        <polyline points={l.points.map(p=>p.join(',')).join(' ')} fill="none" stroke="var(--hl-secondary)" strokeWidth="1"/>
        <text x={l.side==='left'?68:292} y={l.top+11} textAnchor={l.side==='left'?'end':'start'} fill="var(--hl-text)" fontSize="12">{l.lines.map((line,i)=><tspan key={i} x={l.side==='left'?68:292} dy={i?14:0}>{line}</tspan>)}<tspan x={l.side==='left'?68:292} dy="14" fontSize="11.5">{l.percent}</tspan></text>
      </g>)}
    </svg>
    {onCenter?<button className="hl-ring-center" style={centerStyle} onClick={onCenter} aria-label="切換大類或小類"><strong>{title}</strong><span>點此切換 ⇄</span></button>:<div className="hl-ring-center" style={centerStyle}><strong>{title}</strong><span>{reportAmount(layout.total)}</span></div>}
  </div>;
}
