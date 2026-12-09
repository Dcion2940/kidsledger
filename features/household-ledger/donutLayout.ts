export interface DonutGroup { key:string;label:string;value:number;count?:number }
export interface DonutLabel { key:string;side:'left'|'right';lines:string[];percent:string;top:number;height:number;y:number;points:[number,number][];angle:number;value:number }
export function percentageLabel(value:number,total:number) {
  if(total<=0)return "0%";
  const percent=value/total*100;
  return value>0&&percent<.01?"<0.01%":new Intl.NumberFormat("zh-TW",{maximumFractionDigits:2}).format(percent)+"%";
}
function wrapLabel(text:string) {
  const lines:string[]=[];let line='',width=0;
  for(const char of Array.from(text)){
    const size=/[\u0000-\u00ff]/.test(char)?(/[MWmw@#%&]/.test(char)?11:8):12;
    if(width+size>64&&line){lines.push(line);line='';width=0;}
    line+=char;width+=size;
  }
  if(line)lines.push(line);
  return lines.length?lines:['未分類'];
}
export function donutLayout(groups:DonutGroup[]) {
  const total=groups.reduce((sum,g)=>sum+g.value,0);let accumulated=0;
  const labels:DonutLabel[]=groups.map(g=>{
    const fraction=total>0?g.value/total:0,angle=-Math.PI/2+(accumulated+fraction/2)*Math.PI*2;accumulated+=fraction;
    const lines=wrapLabel(g.label);
    return {key:g.key,side:Math.cos(angle)>=0?'right':'left',lines,percent:percentageLabel(g.value,total),top:0,height:(lines.length+1)*14,y:0,points:[],angle,value:g.value};
  });
  const sideHeight=(side:string)=>labels.filter(l=>l.side===side).reduce((sum,l)=>sum+l.height+8,-8);
  const height=Math.max(270,sideHeight('left')+24,sideHeight('right')+24),cx=180,cy=height/2;
  for(const side of ['left','right'] as const){
    const same=labels.filter(l=>l.side===side).sort((a,b)=>Math.sin(a.angle)-Math.sin(b.angle));
    let previous=12;
    for(const l of same){l.top=Math.max(previous,cy+Math.sin(l.angle)*108-l.height/2);previous=l.top+l.height+8;}
    let bottom=height-12;
    for(const l of [...same].reverse()){l.top=Math.min(l.top,bottom-l.height);bottom=l.top-8;}
    previous=12;
    for(const l of same){l.top=Math.max(previous,l.top);previous=l.top+l.height+8;l.y=l.top+l.height/2;
      const c=Math.cos(l.angle),s=Math.sin(l.angle),elbow=side==='left'?76:284,end=side==='left'?72:288;
      l.points=[[cx+c*101,cy+s*101],[cx+c*108,cy+s*108],[elbow,cy+s*108],[elbow,l.y],[end,l.y]];
    }
  }
  return {width:360,height,cx,cy,radius:82,total,labels};
}
