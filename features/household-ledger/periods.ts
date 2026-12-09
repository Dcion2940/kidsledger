import { shiftDate, validDate } from "./domain";
import type { LedgerEntry } from "./types";
export type Period = "week" | "month" | "year" | "custom";
export interface PeriodSelection { period: Period; month: string; year: string; week: string; start: string; end: string }
export const dateDays = (start: string, end: string) => Math.round((Date.parse(end+"T00:00:00Z")-Date.parse(start+"T00:00:00Z"))/86400000)+1;
export function periodRange(s: PeriodSelection): [string,string] | null {
  let start=s.start,end=s.end;
  if(s.period==="month") {
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s.month))return null;
    start=s.month+"-01";
    const [year,month]=s.month.split('-').map(Number);
    end=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
  } else if(s.period==="year") { start=s.year+"-01-01";end=s.year+"-12-31"; }
  else if(s.period==="week") {
    if(!validDate(s.week))return null;
    start=shiftDate(s.week,-((new Date(s.week+"T00:00:00Z").getUTCDay()+6)%7));
    end=shiftDate(start,6);
  }
  return validDate(start)&&validDate(end)&&start<=end?[start,end]:null;
}
export function periodLabel(s: PeriodSelection) {
  if(s.period==="month")return s.month.replace('-',"年")+"月";
  if(s.period==="year")return s.year+"年";
  const range=periodRange(s);
  return range?range[0]+" ～ "+range[1]:"選擇日期範圍";
}
export interface SpendingBucket { date: string; label: string; expense: number; income: number }
export function spendingBuckets(rows: LedgerEntry[], start: string, end: string) {
  if(!validDate(start)||!validDate(end)||start>end)return {unit:"day" as const,buckets:[] as SpendingBucket[]};
  const days=dateDays(start,end),unit=days<=366?"day":days<=366*20?"month":"year";
  const key=(date:string)=>unit==="day"?date:date.slice(0,unit==="month"?7:4);
  const values=new Map<string,SpendingBucket>();
  for(let date=start;date<=end;){
    const k=key(date);
    values.set(k,{date:k,label:unit==="day"?date.slice(5).replace('-',"/"):unit==="month"?k:k+"年",expense:0,income:0});
    if(unit==="day")date=shiftDate(date,1);
    else if(unit==="month"){
      const [y,m]=date.split('-').map(Number);date=new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);
    }else date=(Number(date.slice(0,4))+1)+"-01-01";
  }
  for(const row of rows)if(row.date>=start&&row.date<=end){const b=values.get(key(row.date));if(b)b[row.type==="EXPENSE"?"expense":"income"]+=row.twdCents;}
  return {unit,buckets:[...values.values()]};
}
