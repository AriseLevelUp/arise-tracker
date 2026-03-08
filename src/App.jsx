import { useState, useEffect, useRef } from "react";

// ─── Config ───────────────────────────────────────────────────────────────────
const HUNTER_NAME = "ABC";

const CAT = {
  work:     { color:"#3b82f6", bg:"rgba(59,130,246,0.10)",  icon:"💼", label:"Work" },
  personal: { color:"#a855f7", bg:"rgba(168,85,247,0.10)", icon:"🌱", label:"Personal" },
  health:   { color:"#22c55e", bg:"rgba(34,197,94,0.10)",  icon:"💪", label:"Health" },
  learning: { color:"#f59e0b", bg:"rgba(245,158,11,0.10)", icon:"📚", label:"Learning" },
  creative: { color:"#ec4899", bg:"rgba(236,72,153,0.10)", icon:"🎨", label:"Creative" },
  other:    { color:"#94a3b8", bg:"rgba(148,163,184,0.10)", icon:"⚡", label:"Other" },
};
const STATUSES = ["Not Started","In Progress","Review","Done"];
const SCOL = {"Not Started":"#334","In Progress":"#38bdf8","Review":"#f59e0b","Done":"#4ade80"};
const POSITIVE = ["In Progress","Review","Done"];
const PERIODS = ["daily","weekly","monthly","yearly"];
const PERIOD_LABELS = {daily:"Today",weekly:"This Week",monthly:"This Month",yearly:"This Year"};
const SYS = "#38bdf8"; // system blue
const SYS2 = "#0ea5e9";
const SYS_DIM = "rgba(56,189,248,0.12)";
const SYS_BORDER = "rgba(56,189,248,0.25)";
const WARN = "#ef4444";

const METRICS = {
  time:       {icon:"⏱", label:"Time Spent",      unit:"",      isDecimal:false},
  pages:      {icon:"📄", label:"Pages Read",      unit:"pages", isDecimal:false},
  reps:       {icon:"🔁", label:"Reps / Sets",     unit:"reps",  isDecimal:false},
  km:         {icon:"🏃", label:"Distance (km)",   unit:"km",    isDecimal:true },
  words:      {icon:"✍️", label:"Words Written",   unit:"words", isDecimal:false},
  tasks_done: {icon:"✅", label:"Completions", unit:"done", isDecimal:false},
  custom:     {icon:"🎯", label:"Custom",          unit:"",      isDecimal:true },
};

const SEED = [
  {id:"t1",createdAt:new Date(Date.now()-6*86400000).toISOString(),title:"Gym",     desc:"Track gym sessions.",          cat:"health",  status:"Not Started",progress:0,  logs:[],total:0, metric:"custom",     customUnit:"sessions", goals:{weekly:{amount:"5"}}},
  {id:"t2",createdAt:new Date(Date.now()-6*86400000).toISOString(),title:"Content", desc:"Track posts published.",        cat:"creative",status:"Not Started",progress:0,  logs:[],total:0, metric:"custom",     customUnit:"posts",    goals:{weekly:{amount:"3"}}},
  {id:"t3",createdAt:new Date(Date.now()-6*86400000).toISOString(),title:"Edit",    desc:"Track editing time.",           cat:"work",    status:"Not Started",progress:0,  logs:[],total:0, metric:"time",       customUnit:"",         goals:{daily:{h:"1",m:"0"}}},
  {id:"t4",createdAt:new Date(Date.now()-6*86400000).toISOString(),title:"Read",    desc:"Track pages read.",             cat:"learning",status:"Not Started",progress:0,  logs:[],total:0, metric:"pages",      customUnit:"",         goals:{daily:{amount:"30"}}},
  {id:"t5",createdAt:new Date(Date.now()-6*86400000).toISOString(),title:"Learn",   desc:"Track learning time.",          cat:"learning",status:"Not Started",progress:0,  logs:[],total:0, metric:"time",       customUnit:"",         goals:{weekly:{h:"5",m:"0"}}},
];

// ─── Storage ──────────────────────────────────────────────────────────────────
function loadData(k){try{const r=localStorage.getItem(k);return r?JSON.parse(r):null;}catch{return null;}}
function saveData(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const uid=()=>`${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
function fmtMins(m){if(!m)return"0m";const h=Math.floor(m/60),r=m%60;return h?`${h}h${r?" "+r+"m":""}`:r+"m";}
const fmtDate=iso=>new Date(iso).toLocaleString("en-US",{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"});
function fmtAmount(amount,metric,customUnit){
  if(metric==="time")return fmtMins(amount);
  const u=metric==="custom"?(customUnit||""):METRICS[metric]?.unit||"";
  const n=metric==="km"?parseFloat(amount).toFixed(1):Math.round(amount);
  return u?`${n} ${u}`:String(n);
}

// ─── Date / Period Math ───────────────────────────────────────────────────────
function periodStart(period){
  const n=new Date();
  if(period==="daily"){const d=new Date(n);d.setHours(0,0,0,0);return d;}
  if(period==="weekly"){const d=new Date(n);d.setHours(0,0,0,0);d.setDate(d.getDate()-d.getDay());return d;}
  if(period==="monthly")return new Date(n.getFullYear(),n.getMonth(),1);
  if(period==="yearly")return new Date(n.getFullYear(),0,1);
  return new Date(0);
}
function periodEnd(period){
  const n=new Date();
  if(period==="daily"){const d=new Date(n);d.setHours(23,59,59,999);return d;}
  if(period==="weekly"){const d=new Date(n);d.setHours(23,59,59,999);d.setDate(d.getDate()+(6-d.getDay()));return d;}
  if(period==="monthly")return new Date(n.getFullYear(),n.getMonth()+1,0,23,59,59,999);
  if(period==="yearly")return new Date(n.getFullYear(),11,31,23,59,59,999);
  return new Date();
}
function realDaysInPeriod(period){
  const n=new Date();
  if(period==="daily")return 1;
  if(period==="weekly")return 7;
  if(period==="monthly")return new Date(n.getFullYear(),n.getMonth()+1,0).getDate();
  if(period==="yearly"){const y=n.getFullYear();return((y%4===0&&y%100!==0)||(y%400===0))?366:365;}
  return 1;
}
function daysLeftInPeriod(period){
  return Math.max(0,Math.ceil((periodEnd(period).getTime()-Date.now())/86400000));
}
function logsInPeriod(logs,period,metric){
  const s=periodStart(period).getTime();
  return logs.filter(l=>new Date(l.date).getTime()>=s&&(!metric||l.metric===metric));
}
function sumLogs(logs,metric){
  const matched=logs.filter(l=>!l.metric||l.metric===metric);
  if(metric==="time")return matched.reduce((a,l)=>a+(l.value?.totalMins||0),0);
  return matched.reduce((a,l)=>a+parseFloat(l.value?.amount||0),0);
}

// ─── Goal Math ────────────────────────────────────────────────────────────────
function goalToAmount(goal,metric){
  if(!goal)return 0;
  if(metric==="time")return(parseInt(goal.h||0)*60)+parseInt(goal.m||0);
  return parseFloat(goal.amount||0);
}
const PERIOD_ORDER=["daily","weekly","monthly","yearly"];
function getEffectiveGoalAmt(task,period){
  const goals=task.goals||{};
  const metric=task.metric;
  const own=goalToAmount(goals[period],metric);
  if(own>0)return own;
  if(period==="daily")return 0;
  const periodIdx=PERIOD_ORDER.indexOf(period);
  let best=null,bestDiff=Infinity;
  for(const p of PERIOD_ORDER){
    if(p===period||p==="daily")continue;
    const amt=goalToAmount(goals[p],metric);
    if(amt>0){const diff=Math.abs(PERIOD_ORDER.indexOf(p)-periodIdx);if(diff<bestDiff){bestDiff=diff;best=p;}}
  }
  if(best){
    const rate=goalToAmount(goals[best],metric)/realDaysInPeriod(best);
    return Math.round(rate*realDaysInPeriod(period)*100)/100;
  }
  const dailyAmt=goalToAmount(goals["daily"],metric);
  if(dailyAmt>0){const rate=dailyAmt/realDaysInPeriod("daily");return Math.round(rate*realDaysInPeriod(period)*100)/100;}
  return 0;
}
function getGoalSource(task,period){
  const goals=task.goals||{};
  if(goalToAmount(goals[period],task.metric)>0)return null;
  if(period==="daily")return null;
  const periodIdx=PERIOD_ORDER.indexOf(period);
  let best=null,bestDiff=Infinity;
  for(const p of PERIOD_ORDER){
    if(p===period||p==="daily")continue;
    const amt=goalToAmount(goals[p],task.metric);
    if(amt>0){const diff=Math.abs(PERIOD_ORDER.indexOf(p)-periodIdx);if(diff<bestDiff){bestDiff=diff;best=p;}}
  }
  if(best)return best;
  if(goalToAmount(goals["daily"],task.metric)>0)return "daily";
  return null;
}
function getPeriodProgress(task,period){
  const achieved=sumLogs(logsInPeriod(task.logs,period,task.metric),task.metric);
  const goalAmt=getEffectiveGoalAmt(task,period);
  const source=getGoalSource(task,period);
  const rawPct=goalAmt>0?Math.round((achieved/goalAmt)*100):null;
  const pct=rawPct!==null?Math.min(100,rawPct):null;
  const remaining=goalAmt>0?Math.max(0,Math.round((goalAmt-achieved)*100)/100):null;
  const overage=goalAmt>0&&achieved>goalAmt?Math.round((achieved-goalAmt)*100)/100:0;
  const met=goalAmt>0&&achieved>=goalAmt;
  // Behind pace: compare achieved vs expected based on days active in this period
  let behind=false;
  if(!met&&goalAmt>0){
    const pStart=periodStart(period).getTime();
    const created=task.createdAt?new Date(task.createdAt).getTime():pStart;
    const activeFrom=Math.max(pStart,created); // task started mid-period? use creation date
    const totalPeriodMs=periodEnd(period).getTime()-pStart;
    const elapsedMs=Math.max(0,Date.now()-activeFrom);
    const elapsedFraction=Math.min(1,elapsedMs/totalPeriodMs);
    const expectedByNow=goalAmt*elapsedFraction;
    behind=elapsedFraction>0.1&&achieved<expectedByNow*0.7; // only flag if 30%+ behind expected
  }
  return{achieved,goalAmt,pct,rawPct,remaining,overage,hasGoal:goalAmt>0,met,behind,isDerived:!!source,source};
}

// ─── Awakening Screen ─────────────────────────────────────────────────────────
function AwakeningScreen({onDone}){
  const [phase,setPhase]=useState(0);
  const lines=[
    {delay:0,   text:"A.R.I.S.E SYSTEM INITIALIZING", color:SYS,    size:12, spacing:4},
    {delay:800, text:"WELCOME BACK",                       color:"#fff", size:22, spacing:6},
    {delay:1500,text:HUNTER_NAME,                          color:SYS,    size:42, spacing:8},
    {delay:2400,text:"[ NEW DAY PROTOCOL ACTIVE ]",        color:SYS,    size:11, spacing:4},
    {delay:3100,text:"YOUR TARGETS AWAIT.",                color:"#aaa", size:14, spacing:3},
    {delay:3800,text:"WILL YOU ANSWER THE CALL?",          color:"#aaa", size:13, spacing:3},
  ];
  useEffect(()=>{
    const timers=lines.map((l,i)=>setTimeout(()=>setPhase(i+1),l.delay));
    return()=>{timers.forEach(clearTimeout);}
  },[]);

  return(
    <div onClick={onDone} style={{position:"fixed",inset:0,background:"#000",zIndex:9999,
      display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
      cursor:"pointer",overflow:"hidden"}}>
      {/* Scanlines */}
      <div style={{position:"absolute",inset:0,backgroundImage:"repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,0.15) 2px,rgba(0,0,0,0.15) 4px)",pointerEvents:"none",zIndex:1}}/>
      {/* Blue radial glow */}
      <div style={{position:"absolute",inset:0,background:"radial-gradient(ellipse at center, rgba(56,189,248,0.08) 0%, transparent 70%)",pointerEvents:"none",zIndex:1}}/>
      {/* Content */}
      <div style={{position:"relative",zIndex:3,textAlign:"center",padding:"0 30px"}}>
        {lines.map((l,i)=>(
          <div key={i} style={{
            fontFamily:"'Share Tech Mono','Courier New',monospace",
            fontSize:l.size,letterSpacing:l.spacing,color:l.color,
            marginBottom:i===2?24:10,
            opacity:phase>i?1:0,
            transform:phase>i?"translateY(0)":"translateY(10px)",
            transition:"opacity 0.6s ease, transform 0.6s ease",
            textShadow:l.color===SYS?`0 0 20px ${SYS},0 0 40px ${SYS}`:"none",
          }}>
            {l.text}
          </div>
        ))}
        {phase>=lines.length&&(
          <div style={{marginTop:40,fontSize:10,letterSpacing:3,color:"rgba(56,189,248,0.4)",
            fontFamily:"'Share Tech Mono',monospace",animation:"blink 1.2s infinite"}}>
            [ TAP TO ENTER ]
          </div>
        )}
      </div>
    </div>
  );
}

// ─── System Notification ──────────────────────────────────────────────────────
function SysNotif({msg,sub,type}){
  const color=type==="warn"?WARN:type==="success"?"#4ade80":SYS;
  return(
    <div style={{position:"fixed",top:18,left:"50%",transform:"translateX(-50%)",
      zIndex:8888,pointerEvents:"none",width:"90%",maxWidth:400,
      animation:"notifIn 0.35s cubic-bezier(0.34,1.56,0.64,1)"}}>
      <div style={{background:"rgba(2,6,14,0.97)",border:`1px solid ${color}55`,
        borderLeft:`3px solid ${color}`,borderRadius:10,padding:"11px 16px",
        boxShadow:`0 0 30px ${color}22, 0 8px 32px rgba(0,0,0,0.8)`}}>
        <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:11,letterSpacing:2,color,marginBottom:2}}>
          [ SYSTEM {type==="warn"?"WARNING":type==="success"?"NOTICE":"UPDATE"} ]
        </div>
        <div style={{fontSize:13,fontWeight:700,color:"#e2e2f0"}}>{msg}</div>
        {sub&&<div style={{fontSize:11,color:"#555",marginTop:2}}>{sub}</div>}
      </div>
    </div>
  );
}

// ─── Metric Input ─────────────────────────────────────────────────────────────
function MetricInput({metric,customUnit,value,onChange,compact}){
  const fs=compact?13:14;
  if(metric==="time"){
    return(
      <div style={{display:"flex",gap:14}}>
        <div style={{flex:1,position:"relative"}}>
          <input className="field" type="number" min="0" placeholder="0" value={value.h||""} onChange={e=>onChange({...value,h:e.target.value})} style={{paddingRight:34,fontSize:fs}}/>
          <span style={{position:"absolute",right:11,top:"50%",transform:"translateY(-50%)",fontSize:11,color:"#334"}}>hr</span>
        </div>
        <div style={{flex:1,position:"relative"}}>
          <input className="field" type="number" min="0" max="59" placeholder="0" value={value.m||""} onChange={e=>onChange({...value,m:e.target.value})} style={{paddingRight:34,fontSize:fs}}/>
          <span style={{position:"absolute",right:11,top:"50%",transform:"translateY(-50%)",fontSize:11,color:"#334"}}>min</span>
        </div>
      </div>
    );
  }
  const unit=metric==="custom"?(customUnit||"units"):METRICS[metric]?.unit;
  return(
    <div style={{position:"relative"}}>
      <input className="field" type="number" min="0" step={METRICS[metric]?.isDecimal?"0.1":"1"} placeholder="0"
        value={value.amount||""} onChange={e=>onChange({...value,amount:e.target.value})}
        style={{paddingRight:unit?unit.length*9+16:14,fontSize:fs}}/>
      {unit&&<span style={{position:"absolute",right:11,top:"50%",transform:"translateY(-50%)",fontSize:11,color:"#334"}}>{unit}</span>}
    </div>
  );
}

// ─── Metric Picker ────────────────────────────────────────────────────────────
function MetricPicker({value,customUnit,onChangeMetric,onChangeUnit}){
  return(
    <div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:value==="custom"?8:0}}>
        {Object.entries(METRICS).map(([id,m])=>(
          <button key={id} className="btn sys-btn" onClick={()=>onChangeMetric(id)}
            style={{padding:"5px 10px",fontSize:12,
              background:value===id?SYS_DIM:"rgba(255,255,255,0.03)",
              color:value===id?SYS:"#445",
              border:`1px solid ${value===id?SYS_BORDER:"rgba(255,255,255,0.06)"}`}}>
            {m.icon} {m.label}
          </button>
        ))}
      </div>
      {value==="custom"&&(
        <input className="field" placeholder="Unit name (e.g. pushups, sessions...)" value={customUnit||""}
          onChange={e=>onChangeUnit(e.target.value)} style={{marginTop:8,fontSize:13}}/>
      )}
    </div>
  );
}

// ─── Goal Editor ─────────────────────────────────────────────────────────────
function GoalEditor({task,onSave,onClose}){
  const [goals,setGoals]=useState(task.goals||{});
  const set=(p,v)=>setGoals(prev=>({...prev,[p]:v}));
  const clear=p=>setGoals(prev=>{const n={...prev};delete n[p];return n;});
  const hasG=(p)=>{const g=goals[p];return!!g&&(task.metric==="time"?(parseInt(g.h||0)+parseInt(g.m||0))>0:parseFloat(g.amount||0)>0);};
  return(
    <div className="sys-panel" style={{marginBottom:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
        <div>
          <div className="sys-label">[ TARGET PARAMETERS ]</div>
          <div style={{fontSize:13,fontWeight:700,color:"#fff",marginTop:3}}>{METRICS[task.metric]?.icon} {METRICS[task.metric]?.label}</div>
          <div style={{fontSize:11,color:"#445",marginTop:2}}>Set one — others auto-calculate</div>
        </div>
        <button onClick={onClose} className="sys-close">✕</button>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:9}}>
        {PERIODS.map(p=>{
          const g=goals[p];
          const active=hasG(p);
          const previewTask={...task,goals};
          const derived=active?0:getEffectiveGoalAmt(previewTask,p);
          const source=getGoalSource(previewTask,p);
          return(
            <div key={p} className={active?"sys-row-active":"sys-row"}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:active?10:0}}>
                <div style={{display:"flex",alignItems:"center",gap:7}}>
                  <span style={{fontSize:12,fontWeight:700,color:active?SYS:"#445",textTransform:"uppercase",letterSpacing:2}}>{p}</span>
                  {!active&&derived>0&&(
                    <span style={{fontSize:10,color:"#445",fontFamily:"monospace"}}>→ {fmtAmount(derived,task.metric,task.customUnit)} <span style={{color:"#334"}}>from {source}</span></span>
                  )}
                  {active&&<span className="sys-tag">SET</span>}
                </div>
                {!active
                  ?<button className="btn sys-btn-sm" onClick={()=>set(p,task.metric==="time"?{h:"",m:""}:{amount:""})}>+ Set</button>
                  :<button className="btn sys-btn-sm warn" onClick={()=>clear(p)}>Remove</button>
                }
              </div>
              {g!==undefined&&<MetricInput metric={task.metric} customUnit={task.customUnit} value={g||{}} onChange={v=>set(p,v)} compact/>}
            </div>
          );
        })}
      </div>
      <button className="btn sys-btn-primary" onClick={()=>onSave(goals)} style={{marginTop:14,width:"100%",padding:"12px"}}>
        [ CONFIRM PARAMETERS ]
      </button>
    </div>
  );
}

// ─── Dashboard Row ────────────────────────────────────────────────────────────
function DashRow({task,period,onClick}){
  const {achieved,goalAmt,pct,remaining,overage,hasGoal,met,behind,isDerived,source}=getPeriodProgress(task,period);
  if(!hasGoal)return null;
  const cfg=CAT[task.cat];
  return(
    <div onClick={onClick} style={{cursor:"pointer",padding:"10px 13px",borderRadius:8,marginBottom:10,
      background:met?"rgba(74,222,128,0.04)":behind?"rgba(239,68,68,0.04)":"rgba(56,189,248,0.03)",
      border:`1px solid ${met?"rgba(74,222,128,0.2)":behind?"rgba(239,68,68,0.15)":SYS_BORDER}`}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:5}}>
        <div style={{display:"flex",alignItems:"center",gap:7}}>
          <span style={{fontSize:11}}>{cfg.icon}</span>
          <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:12,color:"#aac"}}>{task.title}</span>
          {isDerived&&<span style={{fontSize:9,color:"#334",fontFamily:"monospace"}}>from {source}</span>}
        </div>
        <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:11,fontWeight:700}}>
          <span style={{color:met?"#4ade80":behind?WARN:SYS}}>{fmtAmount(achieved,task.metric,task.customUnit)}</span>
          <span style={{color:"#334"}}> / {fmtAmount(goalAmt,task.metric,task.customUnit)}</span>
        </div>
      </div>
      <div style={{height:3,background:"rgba(255,255,255,0.05)",borderRadius:2,overflow:"hidden",marginBottom:4}}>
        <div style={{height:"100%",borderRadius:2,transition:"width .5s ease",
          background:met?"linear-gradient(90deg,#4ade80,#22d3ee)":behind?`linear-gradient(90deg,${WARN},#f97316)`:`linear-gradient(90deg,${SYS},${SYS2})`,
          width:`${pct||0}%`}}/>
      </div>
      <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:10,color:met?"#4ade80":behind?WARN:"#445"}}>
        {met
          ? overage>0?`+${fmtAmount(overage,task.metric,task.customUnit)} EXCEEDED`:"COMPLETE"
          : behind?`⚠ ${fmtAmount(remaining,task.metric,task.customUnit)} REMAINING — BEHIND PACE`
          :`${fmtAmount(remaining,task.metric,task.customUnit)} remaining`
        }
      </div>
    </div>
  );
}

// ─── Metric Change Modal ──────────────────────────────────────────────────────
function MetricChangeModal({task,newMetric,onKeep,onReset,onCancel}){
  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.92)",zIndex:500,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
      <div className="sys-panel" style={{maxWidth:380,width:"100%"}}>
        <div className="sys-label" style={{marginBottom:8}}>[ SYSTEM OVERRIDE ]</div>
        <h3 style={{fontSize:16,fontWeight:800,color:"#fff",marginBottom:8}}>Change Tracking Metric?</h3>
        <p style={{fontSize:13,color:"#445",lineHeight:1.6,marginBottom:20}}>
          Target has <strong style={{color:"#aaa"}}>{task.logs.length} report{task.logs.length!==1?"s":""}</strong> in <strong style={{color:"#aaa"}}>{METRICS[task.metric]?.label}</strong>.
          Switching to <strong style={{color:SYS}}>{METRICS[newMetric]?.label}</strong>.
        </p>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <button className="btn sys-btn-block" onClick={onKeep}>
            <div style={{fontWeight:700,marginBottom:2}}>Preserve old reports</div>
            <div style={{fontSize:11,color:"#445"}}>Old reports stay. New reports use {METRICS[newMetric]?.label}.</div>
          </button>
          <button className="btn sys-btn-block warn" onClick={onReset}>
            <div style={{fontWeight:700,marginBottom:2}}>Purge all reports</div>
            <div style={{fontSize:11,color:"#445"}}>Start fresh with {METRICS[newMetric]?.label}.</div>
          </button>
          <button className="btn" onClick={onCancel} style={{padding:"10px",background:"none",color:"#445",border:`1px solid rgba(255,255,255,0.06)`,fontSize:13}}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

// ─── Card Scroller (horizontal zoom on active card) ──────────────────────────
function CardScroller({filtered,cardPeriod,openTask,quickLog}){
  const scrollRef=useRef(null);
  const [activeIdx,setActiveIdx]=useState(0);

  function onScroll(){
    const el=scrollRef.current;
    if(!el)return;
    const cards=[...el.children];
    const containerCenter=el.getBoundingClientRect().left+el.offsetWidth/2;
    let closest=0,closestDist=Infinity;
    cards.forEach((card,i)=>{
      const rect=card.getBoundingClientRect();
      const cardCenter=rect.left+rect.width/2;
      const dist=Math.abs(containerCenter-cardCenter);
      if(dist<closestDist){closestDist=dist;closest=i;}
    });
    setActiveIdx(closest);
  }

  useEffect(()=>{
    const el=scrollRef.current;
    if(!el)return;
    onScroll(); // run on mount so initial active card is correct
    el.addEventListener("scroll",onScroll,{passive:true});
    return()=>el.removeEventListener("scroll",onScroll);
  },[filtered]);

  if(filtered.length===0)return(
    <div style={{textAlign:"center",padding:"50px 0"}}>
      <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:10,letterSpacing:3,color:"rgba(56,189,248,0.4)"}}>[ NO TARGETS FOUND ]</div>
    </div>
  );

  return(
    <div ref={scrollRef} style={{
      display:"flex",flexDirection:"row",gap:14,
      overflowX:"auto",paddingBottom:20,paddingTop:8,
      paddingLeft:18,paddingRight:18,
      scrollSnapType:"x mandatory",
      WebkitOverflowScrolling:"touch",
      msOverflowStyle:"none",scrollbarWidth:"none",
      margin:"0 -18px",
    }}>
      {filtered.map((t,idx)=>{
        const cfg=CAT[t.cat];
        const {achieved,goalAmt,pct,remaining,overage,hasGoal,met,behind}=getPeriodProgress(t,cardPeriod);
        const hasAnyGoal=PERIODS.some(p=>getEffectiveGoalAmt(t,p)>0);
        const isActive=idx===activeIdx;
        return(
          <div key={t.id} className="card-target"
            style={{
              background:"rgba(4,12,28,0.9)",
              border:`1px solid ${met?"rgba(74,222,128,0.2)":behind?"rgba(239,68,68,0.15)":isActive?"rgba(56,189,248,0.35)":"rgba(56,189,248,0.12)"}`,
              borderRadius:14,overflow:"hidden",
              minWidth:272,maxWidth:272,flexShrink:0,
              scrollSnapAlign:"center",
              transform:isActive?"scale(1.06)":"scale(0.93)",
              opacity:isActive?1:0.55,
              boxShadow:isActive?`0 16px 48px rgba(56,189,248,0.15),0 0 0 1px rgba(56,189,248,0.2)`:"none",
              transition:"transform 0.4s cubic-bezier(0.25,0.46,0.45,0.94),opacity 0.4s ease,box-shadow 0.4s ease,border-color 0.4s ease",
              willChange:"transform,opacity",
            }}>
            <div style={{height:2,background:`linear-gradient(90deg,${cfg.color},transparent)`}}/>
            <div style={{padding:"16px 16px"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                <div style={{flex:1,cursor:"pointer"}} onClick={()=>openTask(t)}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,flexWrap:"wrap"}}>
                    <span style={{fontSize:10,color:cfg.color,fontFamily:"monospace",letterSpacing:2,textTransform:"uppercase"}}>{cfg.icon} {cfg.label}</span>
                    <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:10,
                      color:SCOL[t.status],background:`${SCOL[t.status]}15`,
                      padding:"1px 7px",borderRadius:4,border:`1px solid ${SCOL[t.status]}30`}}>
                      {t.status.toUpperCase()}
                    </span>
                    {behind&&<span style={{fontSize:9,color:WARN,fontFamily:"monospace",letterSpacing:1}}>⚠ BEHIND</span>}
                  </div>
                  <h3 style={{fontSize:15,fontWeight:700,color:"#ddeeff",marginBottom:3,letterSpacing:.3}}>{t.title}</h3>
                  <p style={{fontSize:12,color:"#334",lineHeight:1.4}}>{t.desc||"No description."}</p>
                </div>
                <button className="quick" onClick={e=>quickLog(e,t)}
                  style={{width:38,height:38,marginLeft:10,flexShrink:0,
                    background:`linear-gradient(135deg,${cfg.color}15,${cfg.color}08)`,
                    border:`1px solid ${cfg.color}44`,color:cfg.color}}>
                  +
                </button>
              </div>
              {hasGoal&&(
                <div style={{marginTop:4}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:5,fontFamily:"'Share Tech Mono',monospace",fontSize:10}}>
                    <span style={{color:"#334"}}>{PERIOD_LABELS[cardPeriod].toUpperCase()}</span>
                    <span style={{color:met?"#4ade80":behind?WARN:SYS}}>
                      {fmtAmount(achieved,t.metric,t.customUnit)} / {fmtAmount(goalAmt,t.metric,t.customUnit)}
                    </span>
                  </div>
                  <div className="ptrack">
                    <div className="pfill" style={{width:`${pct||0}%`,
                      background:met?"linear-gradient(90deg,#4ade80,#22d3ee)":behind?`linear-gradient(90deg,${WARN},#f97316)`:`linear-gradient(90deg,${SYS},${SYS2})`}}/>
                  </div>
                  <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:9,color:met?"#4ade80":behind?WARN:"#334",marginTop:4}}>
                    {met
                      ? overage>0?`+${fmtAmount(overage,t.metric,t.customUnit)} EXCEEDED`:"COMPLETE"
                      : behind?`⚠ ${fmtAmount(remaining,t.metric,t.customUnit)} REMAINING`
                      :`${fmtAmount(remaining,t.metric,t.customUnit)} remaining`
                    }
                  </div>
                </div>
              )}
              {!hasAnyGoal&&(
                <div style={{fontFamily:"monospace",fontSize:10,color:"#334",marginTop:6}}>
                  {METRICS[t.metric]?.icon} {fmtAmount(t.total,t.metric,t.customUnit)} total · {t.logs.length} report{t.logs.length!==1?"s":""}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Edit Target Modal ────────────────────────────────────────────────────────
function EditTargetModal({task,onSave,onClose}){
  const [title,setTitle]         = useState(task.title);
  const [cat,setCat]             = useState(task.cat);
  const [metric,setMetric]       = useState(task.metric);
  const [customUnit,setCustomUnit] = useState(task.customUnit||"");
  const [goals,setGoals]         = useState({});// reset goals when metric changes
  const setGoal=(p,v)=>setGoals(prev=>({...prev,[p]:v}));
  const clearGoal=p=>setGoals(prev=>{const n={...prev};delete n[p];return n;});
  const hasG=p=>goals[p]!==undefined;

  // When metric changes, reset goals since units are incompatible
  function handleMetricChange(m){
    setMetric(m);
    setCustomUnit("");
    setGoals({});
  }

  function save(){
    if(!title.trim())return;
    onSave(title.trim(), cat, metric, customUnit, goals);
  }

  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.95)",zIndex:8000,
      display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
      <div style={{background:"#030912",border:"1px solid rgba(56,189,248,0.25)",
        borderRadius:"18px 18px 0 0",width:"100%",maxWidth:560,maxHeight:"92vh",
        overflowY:"auto",padding:"22px 18px 40px",
        animation:"slideUp 0.3s cubic-bezier(.34,1.56,.64,1)"}}>

        {/* Header */}
        <div style={{height:2,background:"linear-gradient(90deg,rgba(56,189,248,0.8),transparent)",borderRadius:2,marginBottom:18}}/>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:22}}>
          <div>
            <div className="sys-label" style={{marginBottom:4}}>[ EDIT TARGET ]</div>
            <div style={{fontSize:11,color:"#445"}}>All changes update progress immediately</div>
          </div>
          <button onClick={onClose} className="sys-close" style={{fontSize:18}}>✕</button>
        </div>

        {/* Title */}
        <div style={{marginBottom:22}}>
          <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:8}}>TARGET NAME</div>
          <input className="field" value={title} onChange={e=>setTitle(e.target.value)}
            style={{fontSize:15,fontWeight:700}} autoFocus
            onKeyDown={e=>e.key==="Enter"&&save()}/>
        </div>

        {/* Category */}
        <div style={{marginBottom:22}}>
          <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:8}}>CATEGORY</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {Object.entries(CAT).map(([id,cfg])=>(
              <button key={id} className="btn" onClick={()=>setCat(id)}
                style={{padding:"6px 12px",fontSize:11,fontFamily:"'Share Tech Mono',monospace",letterSpacing:1,
                  background:cat===id?`${cfg.color}18`:"rgba(255,255,255,0.02)",
                  color:cat===id?cfg.color:"#445",
                  border:`1px solid ${cat===id?cfg.color+"44":"rgba(255,255,255,0.06)"}`}}>
                {cfg.icon} {cfg.label.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Metric */}
        <div style={{marginBottom:22}}>
          <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:8}}>WHAT TO TRACK</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            {Object.entries(METRICS).map(([id,m])=>(
              <button key={id} className="btn sys-btn" onClick={()=>handleMetricChange(id)}
                style={{padding:"6px 11px",fontSize:11,
                  background:metric===id?SYS_DIM:"rgba(255,255,255,0.02)",
                  color:metric===id?SYS:"#445",
                  border:`1px solid ${metric===id?SYS_BORDER:"rgba(255,255,255,0.06)"}`}}>
                {m.icon} {m.label}
              </button>
            ))}
          </div>
          {metric==="custom"&&(
            <input className="field" placeholder="Unit name (e.g. sessions, pushups...)"
              value={customUnit} onChange={e=>setCustomUnit(e.target.value)}
              style={{marginTop:10,fontSize:13}}/>
          )}
          {metric!==task.metric&&(
            <div style={{marginTop:8,fontFamily:"monospace",fontSize:10,color:WARN}}>
              ⚠ Metric changed — existing reports stay, goals reset
            </div>
          )}
        </div>

        {/* Goals */}
        <div style={{marginBottom:22}}>
          <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:8}}>TARGET PARAMETERS</div>
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {PERIODS.map(p=>{
              const g=goals[p];
              const isSet=hasG(p);
              const isFilled=!!g&&(metric==="time"?(parseInt(g.h||0)+parseInt(g.m||0))>0:parseFloat(g.amount||0)>0);
              const previewTask={metric,customUnit,goals,logs:[]};
              const derived=isSet?0:getEffectiveGoalAmt(previewTask,p);
              const src=getGoalSource(previewTask,p);
              return(
                <div key={p} className={isSet?"sys-row-active":"sys-row"}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:isSet?10:0}}>
                    <div style={{display:"flex",alignItems:"center",gap:7}}>
                      <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:11,letterSpacing:2,
                        color:isSet?SYS:"#445",textTransform:"uppercase"}}>{p}</span>
                      {isFilled&&<span className="sys-tag">SET</span>}
                      {!isSet&&derived>0&&(
                        <span style={{fontSize:10,color:"#445",fontFamily:"monospace"}}>
                          → {fmtAmount(derived,metric,customUnit)} <span style={{color:"#334"}}>from {src}</span>
                        </span>
                      )}
                    </div>
                    {!isSet
                      ?<button className="btn sys-btn-sm" onClick={()=>setGoal(p,metric==="time"?{h:"",m:""}:{amount:""})}>+ Set</button>
                      :<button className="btn sys-btn-sm warn" onClick={()=>clearGoal(p)}>Remove</button>
                    }
                  </div>
                  {isSet&&(
                    <MetricInput metric={metric} customUnit={customUnit}
                      value={g||{}} onChange={v=>setGoal(p,v)} compact/>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Save */}
        <button className="btn sys-btn-primary" onClick={save}
          style={{width:"100%",padding:"14px",fontSize:12}}>
          [ SAVE CHANGES ]
        </button>
      </div>
    </div>
  );
}

// ─── XP / Level System ───────────────────────────────────────────────────────
const DEFAULT_XP = 10;

// XP per single log = weeklyXP / sessions needed to meet weekly goal
function xpPerLog(task){
  const weeklyXP=task.xp||DEFAULT_XP;
  const goal=getEffectiveGoalAmt(task,"weekly");
  if(!goal||goal<=0)return weeklyXP;
  return weeklyXP/goal;
}

// Total XP = every log contributes xpPerLog
function calcTotalXP(tasks){
  return tasks.reduce((sum,t)=>sum+(t.logs||[]).length*xpPerLog(t),0);
}

// Lv1→2 threshold = sum of all weekly XP values set
function calcL1Threshold(tasks){
  return Math.max(1,tasks.reduce((s,t)=>s+(t.xp||DEFAULT_XP),0));
}

// Exponential: each level costs double the previous
function xpToLevel(totalXP,base){
  if(!base||base<=0)return{level:1,xpIntoLevel:0,xpForNext:100,pct:0};
  let level=1,threshold=base,accumulated=0;
  while(totalXP>=accumulated+threshold){accumulated+=threshold;level++;threshold=threshold*2;}
  const xpIntoLevel=Math.floor(totalXP-accumulated);
  const xpForNext=Math.round(threshold);
  const pct=Math.round((xpIntoLevel/xpForNext)*100);
  return{level,xpIntoLevel,xpForNext,pct};
}

function getWeekKey(){
  const d=new Date();
  const jan1=new Date(d.getFullYear(),0,1);
  const week=Math.ceil(((d-jan1)/86400000+jan1.getDay()+1)/7);
  return`${d.getFullYear()}-W${String(week).padStart(2,"0")}`;
}

// ─── Level Modal ──────────────────────────────────────────────────────────────
function LevelModal({tasks,onUpdateXP,onClose}){
  const [xpMap,setXpMap]=useState(()=>Object.fromEntries(tasks.map(t=>[t.id,String(t.xp||DEFAULT_XP)])));
  const previewTasks=tasks.map(t=>({...t,xp:parseInt(xpMap[t.id])||DEFAULT_XP}));
  const totalXP=calcTotalXP(previewTasks);
  const base=calcL1Threshold(previewTasks);
  const {level,xpIntoLevel,xpForNext,pct}=xpToLevel(totalXP,base);

  return(
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.95)",zIndex:8000,
      display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
      <div style={{background:"#030912",border:"1px solid rgba(56,189,248,0.25)",
        borderRadius:"18px 18px 0 0",width:"100%",maxWidth:560,maxHeight:"92vh",
        overflowY:"auto",padding:"22px 18px 40px",
        animation:"slideUp 0.3s cubic-bezier(.34,1.56,.64,1)"}}>

        <div style={{height:2,background:"linear-gradient(90deg,rgba(56,189,248,0.8),transparent)",borderRadius:2,marginBottom:18}}/>

        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:22}}>
          <div>
            <div className="sys-label" style={{marginBottom:4}}>[ HUNTER PROFILE ]</div>
            <div style={{fontSize:11,color:"#445"}}>Each log earns XP · weekly XP ÷ goal = XP per log</div>
          </div>
          <button onClick={onClose} className="sys-close" style={{fontSize:18}}>✕</button>
        </div>

        {/* Level card */}
        <div style={{background:SYS_DIM,border:`1px solid ${SYS_BORDER}`,borderRadius:12,padding:"16px 18px",marginBottom:22}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
            <div>
              <div className="sys-label" style={{marginBottom:4}}>CURRENT LEVEL</div>
              <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:36,fontWeight:800,
                color:SYS,textShadow:`0 0 24px ${SYS}`,lineHeight:1}}>{level}</div>
            </div>
            <div style={{textAlign:"right"}}>
              <div style={{fontFamily:"monospace",fontSize:10,color:"#445",marginBottom:2}}>TOTAL XP</div>
              <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:20,fontWeight:700,color:"#fff"}}>{Math.floor(totalXP)}</div>
              <div style={{fontFamily:"monospace",fontSize:9,color:"#334",marginTop:4}}>Lv1→2: {base} XP</div>
            </div>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",fontFamily:"monospace",fontSize:10,color:"#445",marginBottom:6}}>
            <span>{xpIntoLevel} / {xpForNext} XP → Level {level+1}</span>
            <span>{pct}%</span>
          </div>
          <div style={{height:4,background:"rgba(255,255,255,0.05)",borderRadius:2,overflow:"hidden"}}>
            <div style={{height:"100%",borderRadius:2,width:`${pct}%`,
              background:"linear-gradient(90deg,#38bdf8,#818cf8)",transition:"width 0.5s ease"}}/>
          </div>
          <div style={{marginTop:10,fontFamily:"monospace",fontSize:9,color:"#334",lineHeight:1.6}}>
            Lv{level}→{level+1}: {xpForNext} XP &nbsp;·&nbsp; Lv{level+1}→{level+2}: {xpForNext*2} XP &nbsp;·&nbsp; Lv{level+2}→{level+3}: {xpForNext*4} XP
          </div>
        </div>

        {/* Per task XP */}
        <div style={{marginBottom:8}}>
          <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:4}}>XP PER WEEKLY GOAL</div>
          <div style={{fontSize:11,color:"#445",fontFamily:"monospace",marginBottom:12}}>
            Weekly XP ÷ sessions to meet goal = XP per log
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {tasks.map(t=>{
              const cfg=CAT[t.cat];
              const weeklyXP=parseInt(xpMap[t.id])||DEFAULT_XP;
              const goal=getEffectiveGoalAmt(t,"weekly");
              const perLog=goal>0?Math.round((weeklyXP/goal)*100)/100:weeklyXP;
              const earned=Math.floor((t.logs||[]).length*perLog);
              return(
                <div key={t.id} style={{background:"rgba(255,255,255,0.02)",
                  border:"1px solid rgba(255,255,255,0.06)",borderRadius:10,padding:"10px 14px"}}>
                  <div style={{display:"flex",alignItems:"center",gap:12}}>
                    <div style={{flex:1}}>
                      <div style={{display:"flex",alignItems:"center",gap:7,marginBottom:4}}>
                        <span style={{fontSize:12}}>{cfg.icon}</span>
                        <span style={{fontWeight:700,color:"#ddeeff",fontSize:13}}>{t.title}</span>
                      </div>
                      <div style={{fontFamily:"monospace",fontSize:10,color:"#445",lineHeight:1.7}}>
                        {perLog} XP/log · {(t.logs||[]).length} logs · <span style={{color:SYS}}>{earned} XP earned</span>
                        {goal>0&&<><br/><span style={{color:"#334"}}>weekly goal: {goal} → full {weeklyXP} XP when met</span></>}
                      </div>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
                      <button onClick={()=>setXpMap(prev=>({...prev,[t.id]:String(Math.max(5,(parseInt(prev[t.id])||DEFAULT_XP)-5))}))}
                        style={{background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",
                          color:"#667",borderRadius:6,width:28,height:28,cursor:"pointer",fontSize:14,fontWeight:700}}>−</button>
                      <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:16,fontWeight:800,
                        color:SYS,minWidth:36,textAlign:"center"}}>{weeklyXP}</div>
                      <button onClick={()=>setXpMap(prev=>({...prev,[t.id]:String((parseInt(prev[t.id])||DEFAULT_XP)+5)}))}
                        style={{background:SYS_DIM,border:`1px solid ${SYS_BORDER}`,
                          color:SYS,borderRadius:6,width:28,height:28,cursor:"pointer",fontSize:14,fontWeight:700}}>+</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{marginTop:12,padding:"10px 14px",background:"rgba(56,189,248,0.05)",
            border:`1px solid ${SYS_BORDER}`,borderRadius:10,
            fontFamily:"monospace",fontSize:10,color:"#445",display:"flex",justifyContent:"space-between"}}>
            <span>Total weekly XP (Lv1→2 threshold)</span>
            <span style={{color:SYS,fontWeight:700}}>{Object.values(xpMap).reduce((s,v)=>s+(parseInt(v)||0),0)} XP</span>
          </div>
        </div>

        <button className="btn sys-btn-primary" onClick={()=>onUpdateXP(xpMap)}
          style={{width:"100%",padding:"14px",fontSize:12,marginTop:14}}>
          [ SAVE XP VALUES ]
        </button>
      </div>
    </div>
  );
}


// ─── App ──────────────────────────────────────────────────────────────────────
export default function App(){
  const [awakening,setAwakening] = useState(true);
  const [dashEnter,setDashEnter]   = useState(false);
  const [showLevelModal,setShowLevelModal] = useState(false);
  // Force awakening screen every time app opens
  useEffect(()=>{ setAwakening(true); setDashEnter(false); },[]);
  const [tasks,setTasks]           = useState([]);
  const [ready,setReady]           = useState(false);
  const [openId,setOpenId]         = useState(null);
  const [filterCat,setFilterCat]   = useState("all");
  const [cardPeriod,setCardPeriod] = useState("weekly");
  const [showAdd,setShowAdd]       = useState(false);
  const [notif,setNotif]           = useState(null);
  const [confirmDel,setConfirmDel] = useState(false);
  const [showEditModal,setShowEditModal] = useState(false);

  // Report form
  const [lVal,setLVal]       = useState({});
  const [lStatus,setLStatus] = useState("In Progress");
  const [lProg,setLProg]     = useState("0");
  const [lNote,setLNote]     = useState("");
  const [lDate,setLDate]     = useState("");

  // Edit report
  const [editId,setEditId]   = useState(null);
  const [eVal,setEVal]       = useState({});
  const [eStatus,setEStatus] = useState("");
  const [eProg,setEProg]     = useState("");
  const [eNote,setENote]     = useState("");

  // Sheet panels
  const [sheetPeriod,setSheetPeriod]       = useState("weekly");
  const [showMetricEdit,setShowMetricEdit] = useState(false);
  const [editingMetric,setEditingMetric]   = useState("time");
  const [pendingUnit,setPendingUnit]       = useState("");
  const [metricModal,setMetricModal]       = useState(false);

  // New target form
  const [nTitle,setNTitle]         = useState("");
  const [nDesc,setNDesc]           = useState("");
  const [nCat,setNCat]             = useState("work");
  const [nMetric,setNMetric]       = useState("time");
  const [nCustomUnit,setNCustomUnit] = useState("");
  const [nGoals,setNGoals]         = useState({});

  useEffect(()=>{
    function init(){
      ["tt_tasks","tasks_v3","tasks_v4","tasks_v5","tasks_v6","tasks_v7","tasks_v8"].forEach(k=>{try{localStorage.removeItem(k)}catch{}});
      const d=loadData("tasks_v9");
      if(d&&d.length)setTasks(d.map(t=>({...t,id:String(t.id),metric:t.metric||"time",goals:t.goals||{},createdAt:t.createdAt||new Date(Date.now()-30*86400000).toISOString()})));
      else setTasks(SEED);
      setReady(true);
    }
    init();
  },[]);
  useEffect(()=>{if(ready)saveData("tasks_v9",tasks);},[tasks,ready]);



  const task=tasks.find(t=>t.id===openId)??null;

  function showNotif(msg,sub,type="info"){
    setNotif({msg,sub,type});
    setTimeout(()=>setNotif(null),3000);
  }

  function openTask(t){
    setOpenId(t.id);
    setLVal({}); setLNote(""); setLDate(""); setLStatus("In Progress"); setLProg(String(t.progress)); setLDate("");
    setConfirmDel(false); setEditId(null); setShowEditModal(false);
    setShowMetricEdit(false); setSheetPeriod("weekly");
  }
  function closeSheet(){setOpenId(null);setEditId(null);setShowEditModal(false);setShowMetricEdit(false);setMetricModal(false);}

  function buildVal(metric,val){
    if(metric==="time")return{totalMins:(parseInt(val.h||0)*60)+parseInt(val.m||0)};
    return{amount:parseFloat(val.amount||0)};
  }
  function logDelta(metric,v){return metric==="time"?(v?.totalMins||0):parseFloat(v?.amount||0);}

  // Check if adding a log caused a level up — XP is log-based now
  function checkLevelUp(tasksBefore, tasksAfter){
    const base=calcL1Threshold(tasksAfter);
    const xpBefore=calcTotalXP(tasksBefore);
    const xpAfter=calcTotalXP(tasksAfter);
    const lvBefore=xpToLevel(xpBefore,base).level;
    const lvAfter=xpToLevel(xpAfter,base).level;
    if(lvAfter>lvBefore){
      setTimeout(()=>showNotif(`LEVEL UP — Lv.${lvAfter}`,`+${Math.floor(xpAfter-xpBefore)} XP, ${HUNTER_NAME}.`,"success"),200);
    }
  }

  function quickLog(e,t){
    e.stopPropagation();
    const unit=t.metric==="time"?{totalMins:1}:{amount:1};
    const entry={id:uid(),date:new Date().toISOString(),metric:t.metric,value:unit,status:"In Progress",progress:t.progress,note:""};
    setTasks(prev=>{
      const updated=prev.map(x=>x.id===t.id?{...x,status:"In Progress",total:x.total+1,logs:[entry,...x.logs]}:x);
      checkLevelUp(prev,updated);
      return updated;
    });
    showNotif("Report submitted.","Progress recorded, "+HUNTER_NAME+".","info");
  }

  function submitLog(){
    const tid=openId; if(!tid)return;
    const mv=buildVal(task.metric,lVal);
    const delta=logDelta(task.metric,mv);
    const prog=parseInt(lProg);
    const logDate=lDate?new Date(lDate+"T12:00:00").toISOString():new Date().toISOString();
    const entry={id:uid(),date:logDate,metric:task.metric,value:mv,status:lStatus,progress:prog,note:lNote.trim()};
    setTasks(prev=>{
      const updated=prev.map(t=>t.id===tid?{...t,status:lStatus,progress:prog,total:t.total+delta,logs:[entry,...t.logs]}:t);
      checkLevelUp(prev,updated);
      return updated;
    });
    setLVal({}); setLNote(""); setLDate("");
    const wp=getPeriodProgress({...task,logs:[entry,...task.logs]},"weekly");
    if(!wp.met&&POSITIVE.includes(lStatus))showNotif("Report filed.","Keep pushing, "+HUNTER_NAME+".","info");
  }

  function startEdit(log){
    setEditId(log.id);
    const lm=log.metric||task.metric;
    if(lm==="time"){const tm=log.value?.totalMins||0;setEVal({h:String(Math.floor(tm/60)),m:String(tm%60)});}
    else setEVal({amount:String(log.value?.amount||0)});
    setEStatus(log.status); setEProg(String(log.progress)); setENote(log.note||"");
  }
  function saveEdit(){
    const tid=openId; if(!tid||!editId)return;
    const newVal=buildVal(task.metric,eVal);
    const newDelta=logDelta(task.metric,newVal);
    setTasks(prev=>prev.map(t=>{
      if(t.id!==tid)return t;
      const old=t.logs.find(l=>l.id===editId);
      const oldDelta=logDelta(t.metric,old?.value||{});
      const logs=t.logs.map(l=>l.id===editId?{...l,value:newVal,metric:t.metric,status:eStatus,progress:parseInt(eProg),note:eNote.trim()}:l);
      const latest=logs[0];
      return{...t,total:Math.max(0,t.total+(newDelta-oldDelta)),logs,status:latest?.status||t.status,progress:latest?.progress??t.progress};
    }));
    setEditId(null);
    showNotif("Report amended.","","info");
  }
  function deleteLog(logId){
    const tid=openId; if(!tid)return;
    setTasks(prev=>prev.map(t=>{
      if(t.id!==tid)return t;
      const log=t.logs.find(l=>l.id===logId);
      const delta=logDelta(t.metric,log?.value||{});
      const logs=t.logs.filter(l=>l.id!==logId);
      const latest=logs[0];
      return{...t,total:Math.max(0,t.total-delta),logs,status:latest?.status||t.status,progress:latest?.progress??t.progress};
    }));
  }

  function saveTaskEdit(newTitle, newCat, newMetric, newCustomUnit, newGoals){
    setTasks(prev=>prev.map(t=>{
      if(t.id!==openId)return t;
      // Recalculate total from logs that match the new metric
      const newTotal=sumLogs(t.logs.filter(l=>l.metric===newMetric),newMetric);
      return{...t,
        title:newTitle,
        cat:newCat,
        metric:newMetric,
        customUnit:newCustomUnit||"",
        goals:newGoals,
        total:newTotal,
      };
    }));
    setShowEditModal(false);
    showNotif("Target updated.","Changes applied across all periods, "+HUNTER_NAME+".","success");
  }


  function saveGoals(goals){
    setTasks(prev=>prev.map(t=>t.id===openId?{...t,goals}:t));
    showNotif("Target parameters updated.","System acknowledged, "+HUNTER_NAME+".","success");
  }

  function requestMetricChange(){
    if(!task)return;
    if(task.logs.length===0){applyMetricChange(false);return;}
    setMetricModal(true);
  }
  function applyMetricChange(reset){
    setTasks(prev=>prev.map(t=>t.id!==openId?t:{...t,metric:editingMetric,customUnit:pendingUnit||"",total:reset?0:t.total,logs:reset?[]:t.logs,goals:{}}));
    setShowMetricEdit(false); setMetricModal(false);
  }

  function addTask(){
    if(!nTitle.trim())return;
    const t={id:uid(),createdAt:new Date().toISOString(),title:nTitle.trim(),desc:nDesc.trim(),cat:nCat,status:"Not Started",
      progress:0,logs:[],total:0,metric:nMetric,customUnit:nCustomUnit,goals:nGoals};
    setTasks(prev=>[t,...prev]);
    setNTitle("");setNDesc("");setNCat("work");setNMetric("time");setNCustomUnit("");setNGoals({});setShowAdd(false);
    showNotif("New target registered.","Good luck, "+HUNTER_NAME+".","info");
  }
  function saveXP(xpMap){
    setTasks(prev=>prev.map(t=>({...t,xp:parseInt(xpMap[t.id])||DEFAULT_XP})));
    setShowLevelModal(false);
    showNotif("XP values updated.","Level recalculated, "+HUNTER_NAME+".","success");
  }

  function deleteTask(){
    setTasks(prev=>prev.filter(t=>t.id!==openId));
    closeSheet();
    showNotif("Target removed from system.","","warn");
  }

  const filtered=filterCat==="all"?tasks:tasks.filter(t=>t.cat===filterCat);
  const dashTasks=tasks.filter(t=>getEffectiveGoalAmt(t,cardPeriod)>0);
  const dashDone=dashTasks.filter(t=>getPeriodProgress(t,cardPeriod).met).length;
  const totalDays=realDaysInPeriod(cardPeriod);
  const daysLeft=daysLeftInPeriod(cardPeriod);

  // ─── Render ───────────────────────────────────────────────────────────────
  return(
    <div style={{minHeight:"100vh",background:"#02060e",color:"#c8d8e8",fontFamily:"'Outfit','DM Sans',sans-serif"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Share+Tech+Mono&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        ::placeholder{color:#223}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:#0a1a2a;border-radius:2px}
        input,button,textarea{font-family:inherit}
        .sys-panel{background:rgba(4,12,24,0.98);border:1px solid ${SYS_BORDER};border-radius:12px;padding:20px}
        .sys-label{font-family:'Share Tech Mono',monospace;font-size:10px;letter-spacing:3px;color:${SYS};opacity:0.7}
        .sys-tag{font-family:'Share Tech Mono',monospace;font-size:9px;letter-spacing:2px;color:${SYS};background:${SYS_DIM};padding:2px 7px;border-radius:4px;border:1px solid ${SYS_BORDER}}
        .sys-row{background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.05);border-radius:9px;padding:10px 12px}
        .sys-row-active{background:${SYS_DIM};border:1px solid ${SYS_BORDER};border-radius:9px;padding:10px 12px}
        .sys-close{background:none;border:none;color:#334;cursor:pointer;font-size:16px;padding:2px 6px}
        .sys-btn{border-radius:8px;cursor:pointer;font-weight:600;font-family:'Share Tech Mono',monospace;letter-spacing:1px}
        .sys-btn-sm{padding:4px 10px;font-size:10px;letter-spacing:1px;font-family:'Share Tech Mono',monospace;border-radius:6px;background:${SYS_DIM};color:${SYS};border:1px solid ${SYS_BORDER};cursor:pointer;font-weight:700}
        .sys-btn-sm.warn{background:rgba(239,68,68,0.1);color:#ef4444;border-color:rgba(239,68,68,0.3)}
        .sys-btn-primary{background:${SYS_DIM};color:${SYS};border:1px solid ${SYS_BORDER};font-family:'Share Tech Mono',monospace;letter-spacing:2px;font-size:12px;font-weight:700;border-radius:9px;cursor:pointer}
        .sys-btn-primary:hover{background:rgba(56,189,248,0.18)}
        .sys-btn-block{padding:11px;background:rgba(255,255,255,0.03);color:#aac;border:1px solid rgba(255,255,255,0.07);font-size:13px;text-align:left;border-radius:9px;width:100%}
        .sys-btn-block.warn{background:rgba(239,68,68,0.06);color:#fca5a5;border-color:rgba(239,68,68,0.2)}
        .btn{border:none;border-radius:10px;cursor:pointer;font-weight:600;transition:all .15s}.btn:active{transform:scale(.95)}
        .overlay{position:fixed;inset:0;background:rgba(0,0,2,0.9);backdrop-filter:blur(8px);z-index:200;display:flex;align-items:flex-end;justify-content:center;animation:fadeIn .18s}
        .sheet{background:#030912;border-top:1px solid ${SYS_BORDER};border-radius:18px 18px 0 0;width:100%;max-width:560px;max-height:94vh;overflow-y:auto;padding-bottom:50px;animation:slideUp .3s cubic-bezier(.34,1.56,.64,1)}
        .field{background:rgba(56,189,248,0.04);border:1px solid rgba(56,189,248,0.15);border-radius:9px;color:#c8d8e8;padding:11px 13px;font-size:14px;outline:none;width:100%;transition:border-color .2s;font-family:'Outfit',sans-serif}
        .field:focus{border-color:${SYS};box-shadow:0 0 0 1px ${SYS_DIM}}
        .ptrack{height:4px;background:rgba(255,255,255,0.05);border-radius:2px;overflow:hidden}
        .pfill{height:100%;border-radius:2px;transition:width .5s ease}
        .quick{border:none;border-radius:8px;cursor:pointer;font-weight:800;font-size:18px;transition:all .15s;display:flex;align-items:center;justify-content:center;font-family:'Share Tech Mono',monospace}
        .quick:active{transform:scale(.85)}
        .ptab{border:none;border-radius:7px;cursor:pointer;font-size:10px;font-weight:700;padding:5px 10px;transition:all .15s;text-transform:uppercase;letter-spacing:2px;font-family:'Share Tech Mono',monospace}
        .card-target{transition:transform 0.35s cubic-bezier(0.25,0.46,0.45,0.94),box-shadow 0.35s ease,opacity 0.35s ease;cursor:pointer;will-change:transform}
        .card-target:active{transform:scale(.97)}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes dashReveal{
          0%{opacity:0;transform:translateY(32px) scale(0.96);filter:brightness(2.5) blur(4px)}
          40%{opacity:1;filter:brightness(1.4) blur(1px)}
          70%{transform:translateY(-4px) scale(1.01);filter:brightness(1)}
          100%{opacity:1;transform:translateY(0) scale(1);filter:brightness(1)}
        }
        @keyframes flashIn{
          0%{opacity:1}
          100%{opacity:0}
        }
        @keyframes linesScan{
          0%{transform:translateY(-100%)}
          100%{transform:translateY(100%)}
        }
        @keyframes slideUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
        @keyframes popIn{from{opacity:0;transform:translateY(-5px)}to{opacity:1;transform:translateY(0)}}
        @keyframes notifIn{from{opacity:0;transform:translateX(-50%) translateY(-14px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}
        @keyframes blink{0%,100%{opacity:0.4}50%{opacity:1}}
        @keyframes sparkFly{0%{opacity:1;transform:translate(0,0)}100%{opacity:0;transform:translate(var(--tx),var(--ty))}}
        .log-entry{animation:popIn .2s ease}
        input[type="date"]::-webkit-calendar-picker-indicator{filter:invert(0.3) sepia(1) saturate(3) hue-rotate(180deg);cursor:pointer}
        .card-target::-webkit-scrollbar{display:none}
        /* scanline overlay on main */
        .scanlines::after{content:'';position:fixed;inset:0;backgroundImage:repeating-linear-gradient(0deg,transparent,transparent 3px,rgba(0,0,0,0.04) 3px,rgba(0,0,0,0.04) 4px);pointer-events:none;z-index:1}
      `}</style>

      {awakening&&<AwakeningScreen onDone={()=>{setAwakening(false);setDashEnter(true);setTimeout(()=>setDashEnter(false),1400);}}/>}
      {/* Dramatic entry flash */}
      {dashEnter&&(
        <div style={{position:"fixed",inset:0,zIndex:9998,pointerEvents:"none"}}>
          {/* White flash */}
          <div style={{position:"absolute",inset:0,background:`radial-gradient(ellipse at center,rgba(56,189,248,0.35) 0%,rgba(0,0,0,0) 70%)`,animation:"flashIn 0.9s ease forwards"}}/>
          {/* Scan line sweep */}
          <div style={{position:"absolute",left:0,right:0,height:"30%",
            background:"linear-gradient(to bottom,transparent,rgba(56,189,248,0.06),transparent)",
            animation:"linesScan 0.8s ease forwards"}}/>
          {/* Corner brackets flash */}
          {[{top:0,left:0},{top:0,right:0},{bottom:0,left:0},{bottom:0,right:0}].map((pos,i)=>(
            <div key={i} style={{position:"absolute",...pos,width:40,height:40,
              borderTop:i<2?`2px solid ${SYS}`:"none",
              borderBottom:i>=2?`2px solid ${SYS}`:"none",
              borderLeft:i%2===0?`2px solid ${SYS}`:"none",
              borderRight:i%2===1?`2px solid ${SYS}`:"none",
              animation:"flashIn 1.2s ease forwards",opacity:0.8}}/>
          ))}
        </div>
      )}
      {notif&&<SysNotif msg={notif.msg} sub={notif.sub} type={notif.type}/>}
      {showLevelModal&&(
        <LevelModal tasks={tasks} onUpdateXP={saveXP} onClose={()=>setShowLevelModal(false)}/>
      )}
      {showEditModal&&task&&(
        <EditTargetModal task={task} onSave={saveTaskEdit} onClose={()=>setShowEditModal(false)}/>
      )}
      {metricModal&&task&&(
        <MetricChangeModal task={task} newMetric={editingMetric}
          onKeep={()=>applyMetricChange(false)} onReset={()=>applyMetricChange(true)}
          onCancel={()=>setMetricModal(false)}/>
      )}

      <div style={{maxWidth:560,margin:"0 auto",position:"relative",zIndex:2,
        animation:dashEnter?"dashReveal 0.9s cubic-bezier(0.16,1,0.3,1) forwards":"none"}}>

        {/* ── Header ── */}
        <div style={{padding:"26px 18px 0"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:24}}>
            <div>
              <div className="sys-label" style={{marginBottom:6}}>[ A·R·I·S·E ]</div>
              <div style={{fontSize:11,fontWeight:800,color:"#fff",letterSpacing:6,fontFamily:"'Share Tech Mono',monospace",marginBottom:2}}>ARISE</div>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <h1 style={{fontSize:22,fontWeight:800,color:SYS,letterSpacing:1,fontFamily:"'Share Tech Mono',monospace",textShadow:`0 0 20px ${SYS}`}}>
                  {HUNTER_NAME}
                </h1>
                <button onClick={()=>setShowLevelModal(true)}
                  style={{background:"none",border:"none",cursor:"pointer",padding:0,lineHeight:1}}>
                  <span style={{fontFamily:"monospace",fontSize:11,color:"#fff",letterSpacing:1}}>
                    Lv.{xpToLevel(calcTotalXP(tasks),calcL1Threshold(tasks)).level}
                  </span>
                </button>
              </div>
              <div style={{fontSize:11,color:"#334",marginTop:3,fontFamily:"monospace"}}>
                {new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}
              </div>
            </div>
            <button className="btn sys-btn-primary" onClick={()=>setShowAdd(true)} style={{padding:"9px 14px",fontSize:10,marginTop:4}}>
              + NEW TARGET
            </button>
          </div>

          {/* Period tabs */}
          <div style={{display:"flex",gap:3,background:"rgba(56,189,248,0.04)",borderRadius:10,padding:3,border:`1px solid ${SYS_BORDER}`,marginBottom:20}}>
            {PERIODS.map(p=>(
              <button key={p} className="ptab" onClick={()=>setCardPeriod(p)} style={{flex:1,
                background:cardPeriod===p?SYS_DIM:"transparent",
                color:cardPeriod===p?SYS:"#334"}}>
                {p}
              </button>
            ))}
          </div>

          {/* ── Dashboard ── */}
          {dashTasks.length>0&&(
            <div className="sys-panel" style={{marginBottom:24}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:24}}>
                <div>
                  <div className="sys-label" style={{marginBottom:4}}>[ {PERIOD_LABELS[cardPeriod].toUpperCase()} STATUS ]</div>
                  <div style={{fontSize:11,color:"#334",fontFamily:"monospace"}}>
                    {cardPeriod!=="daily"?`Day ${totalDays-daysLeft} of ${totalDays} · ${daysLeft}d remaining`:"Resets at midnight"}
                  </div>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{fontFamily:"'Share Tech Mono',monospace",fontSize:20,fontWeight:800,
                    color:dashDone===dashTasks.length?"#4ade80":SYS}}>
                    {dashDone}<span style={{color:"#334",fontSize:14}}>/{dashTasks.length}</span>
                  </div>
                  <div style={{fontSize:10,color:"#334",fontFamily:"monospace"}}>TARGETS COMPLETE</div>
                </div>
              </div>
              {dashTasks.map(t=><DashRow key={t.id} task={t} period={cardPeriod} onClick={()=>openTask(t)}/>)}
            </div>
          )}
        </div>

        {/* ── Target List ── */}
        <div style={{padding:"0 18px 90px"}}>
          {/* Category filter */}
          <div style={{display:"flex",gap:5,overflowX:"auto",paddingBottom:4,marginBottom:20}}>
            {[{id:"all",label:"ALL",color:SYS},...Object.entries(CAT).map(([id,c])=>({id,label:c.label.toUpperCase(),color:c.color}))].map(f=>(
              <button key={f.id} className="btn" onClick={()=>setFilterCat(f.id)}
                style={{padding:"5px 11px",fontSize:10,whiteSpace:"nowrap",flexShrink:0,
                  fontFamily:"'Share Tech Mono',monospace",letterSpacing:1,
                  background:filterCat===f.id?`${f.color}18`:"rgba(255,255,255,0.02)",
                  color:filterCat===f.id?f.color:"#334",
                  border:`1px solid ${filterCat===f.id?f.color+"44":"rgba(255,255,255,0.05)"}`}}>
                {f.id==="all"?"ALL":CAT[f.id]?.icon+" "+f.label}
              </button>
            ))}
          </div>

          <CardScroller filtered={filtered} cardPeriod={cardPeriod} openTask={openTask} quickLog={quickLog}/>
        </div>
      </div>

      {/* ── Target Sheet ── */}
      {task&&(
        <div className="overlay" onClick={e=>e.target===e.currentTarget&&closeSheet()}>
          <div className="sheet">
            {/* Header bar */}
            <div style={{padding:"22px 18px 0"}}>
              <div style={{height:2,background:`linear-gradient(90deg,${CAT[task.cat].color},${SYS},transparent)`,borderRadius:2,marginBottom:14}}/>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:6}}>
                <div style={{flex:1}}>
                  <div className="sys-label" style={{marginBottom:5}}>[ TARGET FILE ]</div>
                  <h2 style={{fontSize:18,fontWeight:800,color:"#ddeeff",letterSpacing:.3,marginBottom:4}}>{task.title}</h2>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:6}}>
                    <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:9,letterSpacing:2,
                      color:CAT[task.cat].color,background:`${CAT[task.cat].color}15`,
                      padding:"3px 9px",borderRadius:5,border:`1px solid ${CAT[task.cat].color}33`}}>
                      {CAT[task.cat].icon} {CAT[task.cat].label.toUpperCase()}
                    </span>
                    <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:9,letterSpacing:2,
                      color:SCOL[task.status],background:`${SCOL[task.status]}15`,
                      padding:"3px 9px",borderRadius:5,border:`1px solid ${SCOL[task.status]}30`}}>
                      {task.status.toUpperCase()}
                    </span>
                    <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:9,letterSpacing:1,
                      color:"#445",background:"rgba(255,255,255,0.03)",
                      padding:"3px 9px",borderRadius:5,border:"1px solid rgba(255,255,255,0.07)"}}>
                      {METRICS[task.metric]?.icon} {METRICS[task.metric]?.label}
                    </span>
                  </div>
                </div>
                {/* Action icons */}
                <div style={{display:"flex",gap:4,alignItems:"center",marginLeft:10,flexShrink:0}}>
                  <button title="Edit target" onClick={()=>setShowEditModal(true)}
                    style={{background:SYS_DIM,border:`1px solid ${SYS_BORDER}`,color:SYS,
                      borderRadius:8,width:34,height:34,cursor:"pointer",fontSize:15,
                      display:"flex",alignItems:"center",justifyContent:"center"}}>
                    ✏️
                  </button>
                  {!confirmDel
                    ?<button title="Delete target" onClick={()=>setConfirmDel(true)}
                        style={{background:"rgba(239,68,68,0.08)",border:"1px solid rgba(239,68,68,0.2)",color:WARN,
                          borderRadius:8,width:34,height:34,cursor:"pointer",fontSize:15,
                          display:"flex",alignItems:"center",justifyContent:"center"}}>
                        🗑
                      </button>
                    :<div style={{display:"flex",alignItems:"center",gap:5}}>
                        <span style={{fontSize:10,color:WARN,fontFamily:"monospace"}}>Sure?</span>
                        <button onClick={deleteTask} style={{background:WARN,border:"none",color:"white",borderRadius:6,padding:"4px 9px",cursor:"pointer",fontSize:11,fontWeight:700}}>Yes</button>
                        <button onClick={()=>setConfirmDel(false)} style={{background:"rgba(255,255,255,0.05)",border:"none",color:"#445",borderRadius:6,padding:"4px 9px",cursor:"pointer",fontSize:11}}>No</button>
                      </div>
                  }
                  <button onClick={closeSheet}
                    style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.07)",color:"#445",
                      borderRadius:8,width:34,height:34,cursor:"pointer",fontSize:14,
                      display:"flex",alignItems:"center",justifyContent:"center"}}>
                    ✕
                  </button>
                </div>
              </div>
              <p style={{fontSize:12,color:"#334",lineHeight:1.5,marginBottom:20}}>{task.desc||""}</p>
            </div>

            <div style={{padding:"0 18px"}}>
              {/* Metric editor */}
              {showMetricEdit&&(
                <div className="sys-panel" style={{marginBottom:24}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                    <div className="sys-label">[ CHANGE METRIC ]</div>
                    <button onClick={()=>setShowMetricEdit(false)} className="sys-close">✕</button>
                  </div>
                  <MetricPicker value={editingMetric} customUnit={pendingUnit} onChangeMetric={setEditingMetric} onChangeUnit={setPendingUnit}/>
                  <button className="btn sys-btn-primary" onClick={requestMetricChange} style={{marginTop:12,width:"100%",padding:"10px"}}>[ APPLY ]</button>
                </div>
              )}

              {/* Period progress */}
              <div className="sys-panel" style={{marginBottom:24}}>
                <div style={{display:"flex",gap:3,background:"rgba(0,0,0,0.3)",borderRadius:7,padding:3,marginBottom:24}}>
                  {PERIODS.map(p=>(
                    <button key={p} className="ptab" onClick={()=>setSheetPeriod(p)} style={{flex:1,
                      background:sheetPeriod===p?SYS_DIM:"transparent",color:sheetPeriod===p?SYS:"#334",fontSize:9,padding:"4px 6px"}}>
                      {p.toUpperCase()}
                    </button>
                  ))}
                </div>
                {(()=>{
                  const {achieved,goalAmt,pct,remaining,overage,hasGoal,met,behind,isDerived,source}=getPeriodProgress(task,sheetPeriod);
                  const tdays=realDaysInPeriod(sheetPeriod);
                  const dleft=daysLeftInPeriod(sheetPeriod);
                            return(
                    <>
                      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                        <div style={{display:"flex",alignItems:"center",gap:7}}>
                          <span className="sys-label">{PERIOD_LABELS[sheetPeriod].toUpperCase()}</span>
                          {isDerived&&<span style={{fontSize:9,color:"#334",fontFamily:"monospace"}}>from {source}</span>}
                          {met&&<span style={{fontSize:9,color:"#4ade80",fontFamily:"monospace",letterSpacing:1}}>COMPLETE</span>}
                          {behind&&<span style={{fontSize:9,color:WARN,fontFamily:"monospace",letterSpacing:1}}>⚠ BEHIND</span>}
                        </div>
                        <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:13,fontWeight:700,color:met?"#4ade80":behind?WARN:SYS}}>
                          {fmtAmount(achieved,task.metric,task.customUnit)}{hasGoal?` / ${fmtAmount(goalAmt,task.metric,task.customUnit)}`:""}
                        </span>
                      </div>
                      {hasGoal&&(
                        <div className="ptrack" style={{marginBottom:8}}>
                          <div className="pfill" style={{width:`${pct||0}%`,
                            background:met?"linear-gradient(90deg,#4ade80,#22d3ee)":behind?`linear-gradient(90deg,${WARN},#f97316)`:`linear-gradient(90deg,${SYS},${SYS2})`}}/>
                        </div>
                      )}
                      <div style={{display:"flex",justifyContent:"space-between",fontFamily:"monospace",fontSize:10,color:"#334"}}>
                        <span style={{color:met?"#4ade80":behind?WARN:"#445"}}>
                          {!hasGoal
                            ?`${METRICS[task.metric]?.icon} ${fmtAmount(task.total,task.metric,task.customUnit)} all time`
                            :met
                              ?overage>0?`+${fmtAmount(overage,task.metric,task.customUnit)} exceeded`:"target met"
                              :`${fmtAmount(remaining,task.metric,task.customUnit)} remaining`
                          }
                        </span>
                        {sheetPeriod!=="daily"&&<span>Day {tdays-dleft}/{tdays} · {dleft}d left</span>}
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Report form */}
              <div className="sys-panel" style={{marginBottom:24}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
                  <div className="sys-label">[ FILE REPORT — {METRICS[task.metric]?.label.toUpperCase()} ]</div>
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <span style={{fontFamily:"monospace",fontSize:9,color:"#334",letterSpacing:1}}>DATE</span>
                    <input type="date" value={lDate} onChange={e=>setLDate(e.target.value)}
                      max={new Date().toISOString().split("T")[0]}
                      style={{background:"rgba(56,189,248,0.06)",border:"1px solid rgba(56,189,248,0.2)",
                        borderRadius:7,color:lDate?"#38bdf8":"#445",padding:"4px 8px",fontSize:11,
                        fontFamily:"monospace",outline:"none",cursor:"pointer"}}/>
                    {lDate&&<button onClick={()=>setLDate("")}
                      style={{background:"none",border:"none",color:"#445",cursor:"pointer",fontSize:12,padding:"0 2px"}}>✕</button>}
                  </div>
                </div>
                <div style={{marginBottom:14}}><MetricInput metric={task.metric} customUnit={task.customUnit} value={lVal} onChange={setLVal}/></div>
                <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:6}}>STATUS</div>
                <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:14}}>
                  {STATUSES.map(s=>(
                    <button key={s} className="btn" onClick={()=>setLStatus(s)}
                      style={{padding:"5px 10px",fontSize:10,fontFamily:"'Share Tech Mono',monospace",letterSpacing:1,
                        background:lStatus===s?`${SCOL[s]}20`:"rgba(255,255,255,0.02)",
                        color:lStatus===s?SCOL[s]:"#334",
                        border:`1px solid ${lStatus===s?SCOL[s]+"50":"rgba(255,255,255,0.06)"}`}}>
                      {s.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <span style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2}}>COMPLETION</span>
                  <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:12,fontWeight:700,color:SYS}}>{lProg}%</span>
                </div>
                <input type="range" min="0" max="100" value={lProg} onChange={e=>setLProg(e.target.value)}
                  style={{width:"100%",accentColor:SYS,cursor:"pointer",marginBottom:10}}/>
                <textarea className="field" rows={2} placeholder="Additional notes..." value={lNote}
                  onChange={e=>setLNote(e.target.value)} style={{resize:"none",marginBottom:16,fontSize:13}}/>
                <button className="btn sys-btn-primary" onClick={submitLog} style={{width:"100%",padding:"13px",fontSize:12}}>
                  [ SUBMIT REPORT — {task.title.toUpperCase()} ]
                </button>
              </div>

              {/* Report history */}
              {task.logs.length>0&&(
                <div style={{marginBottom:8}}>
                  <div className="sys-label" style={{marginBottom:10}}>[ REPORT HISTORY ]</div>
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    {task.logs.map(log=>{
                      const isEdit=editId===log.id;
                      const lm=log.metric||task.metric;
                      return(
                        <div key={log.id} className="log-entry"
                          style={{background:"rgba(56,189,248,0.03)",border:`1px solid ${SYS_BORDER}`,borderRadius:9,padding:"10px 12px"}}>
                          {isEdit?(
                            <div>
                              <div style={{marginBottom:8}}><MetricInput metric={task.metric} customUnit={task.customUnit} value={eVal} onChange={setEVal} compact/></div>
                              <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:8}}>
                                {STATUSES.map(s=>(
                                  <button key={s} className="btn" onClick={()=>setEStatus(s)}
                                    style={{padding:"4px 8px",fontSize:10,fontFamily:"monospace",
                                      background:eStatus===s?`${SCOL[s]}20`:"rgba(255,255,255,0.02)",
                                      color:eStatus===s?SCOL[s]:"#334",
                                      border:`1px solid ${eStatus===s?SCOL[s]+"50":"rgba(255,255,255,0.06)"}`}}>
                                    {s.toUpperCase()}
                                  </button>
                                ))}
                              </div>
                              <div style={{display:"flex",justifyContent:"space-between",fontFamily:"monospace",fontSize:10,color:"#334",marginBottom:3}}>
                                <span>COMPLETION</span><span style={{color:SYS,fontWeight:700}}>{eProg}%</span>
                              </div>
                              <input type="range" min="0" max="100" value={eProg} onChange={e=>setEProg(e.target.value)}
                                style={{width:"100%",accentColor:SYS,marginBottom:8}}/>
                              <textarea className="field" rows={2} value={eNote} onChange={e=>setENote(e.target.value)} style={{resize:"none",fontSize:13,marginBottom:8}}/>
                              <div style={{display:"flex",gap:7}}>
                                <button className="btn sys-btn-primary" onClick={saveEdit} style={{flex:1,padding:"8px",fontSize:11}}>[ SAVE ]</button>
                                <button className="btn" onClick={()=>setEditId(null)} style={{padding:"8px 12px",background:"rgba(255,255,255,0.03)",color:"#334",border:"1px solid rgba(255,255,255,0.06)",fontSize:11}}>CANCEL</button>
                              </div>
                            </div>
                          ):(
                            <>
                              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:log.note?5:0}}>
                                <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                                  <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:12,color:SYS,fontWeight:600}}>
                                    {METRICS[lm]?.icon} {lm==="time"?fmtMins(log.value?.totalMins||0):fmtAmount(log.value?.amount||0,lm,task.customUnit)}
                                  </span>
                                  <span style={{fontFamily:"monospace",fontSize:9,letterSpacing:1,
                                    color:SCOL[log.status],background:`${SCOL[log.status]}15`,
                                    padding:"2px 7px",borderRadius:4,border:`1px solid ${SCOL[log.status]}30`}}>
                                    {log.status.toUpperCase()}
                                  </span>
                                  <span style={{fontFamily:"monospace",fontSize:10,color:"#445"}}>{log.progress}%</span>
                                </div>
                                <div style={{display:"flex",gap:5,alignItems:"center",flexShrink:0}}>
                                  <span style={{fontSize:9,color:"#223",fontFamily:"monospace"}}>{fmtDate(log.date)}</span>
                                  <button onClick={()=>startEdit(log)} style={{background:"none",border:"none",color:"#334",cursor:"pointer",fontSize:12,padding:"2px"}}>✏️</button>
                                  <button onClick={()=>deleteLog(log.id)} style={{background:"none",border:"none",color:"#334",cursor:"pointer",fontSize:12,padding:"2px"}}>🗑</button>
                                </div>
                              </div>
                              {log.note&&<p style={{fontSize:11,color:"#334",lineHeight:1.4,marginTop:3,fontFamily:"monospace"}}>{log.note}</p>}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── New Target Sheet ── */}
      {showAdd&&(
        <div className="overlay" onClick={e=>e.target===e.currentTarget&&setShowAdd(false)}>
          <div className="sheet">
            <div style={{padding:"24px 18px 0"}}>
              <div style={{height:2,background:`linear-gradient(90deg,${SYS},transparent)`,borderRadius:2,marginBottom:14}}/>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
                <div>
                  <div className="sys-label" style={{marginBottom:4}}>[ REGISTER NEW TARGET ]</div>
                </div>
                <button onClick={()=>setShowAdd(false)} className="sys-close" style={{fontSize:18}}>✕</button>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:12}}>
                <div>
                  <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:6}}>TARGET NAME *</div>
                  <input className="field" placeholder="Enter target name..." value={nTitle} onChange={e=>setNTitle(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addTask()}/>
                </div>
                <div>
                  <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:6}}>DESCRIPTION</div>
                  <textarea className="field" rows={2} placeholder="Objective details..." value={nDesc} onChange={e=>setNDesc(e.target.value)} style={{resize:"none"}}/>
                </div>
                <div>
                  <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:8}}>CATEGORY</div>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                    {Object.entries(CAT).map(([id,c])=>(
                      <button key={id} className="btn" onClick={()=>setNCat(id)}
                        style={{padding:"6px 11px",fontSize:11,fontFamily:"'Share Tech Mono',monospace",letterSpacing:1,
                          background:nCat===id?`${c.color}18`:"rgba(255,255,255,0.02)",
                          color:nCat===id?c.color:"#334",
                          border:`1px solid ${nCat===id?c.color+"44":"rgba(255,255,255,0.06)"}`}}>
                        {c.icon} {c.label.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:8}}>TRACKING METRIC</div>
                  <MetricPicker value={nMetric} customUnit={nCustomUnit} onChangeMetric={setNMetric} onChangeUnit={setNCustomUnit}/>
                </div>
                <div>
                  <div style={{fontFamily:"monospace",fontSize:10,color:"#334",letterSpacing:2,marginBottom:8}}>TARGET PARAMETERS (optional)</div>
                  <div style={{display:"flex",flexDirection:"column",gap:7}}>
                    {PERIODS.map(p=>{
                      const g=nGoals[p];
                      const active=!!g&&(nMetric==="time"?(parseInt(g.h||0)+parseInt(g.m||0))>0:parseFloat(g.amount||0)>0);
                      const previewTask={metric:nMetric,customUnit:nCustomUnit,goals:nGoals,logs:[]};
                      const derived=active?0:getEffectiveGoalAmt(previewTask,p);
                      const src=getGoalSource(previewTask,p);
                      return(
                        <div key={p} className={active?"sys-row-active":"sys-row"}>
                          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:active?8:0}}>
                            <div style={{display:"flex",alignItems:"center",gap:6}}>
                              <span style={{fontFamily:"'Share Tech Mono',monospace",fontSize:11,letterSpacing:2,color:active?SYS:"#334",textTransform:"uppercase"}}>{p}</span>
                              {!active&&derived>0&&<span style={{fontSize:10,color:"#334",fontFamily:"monospace"}}>→ {fmtAmount(derived,nMetric,nCustomUnit)} from {src}</span>}
                              {active&&<span className="sys-tag">SET</span>}
                            </div>
                            {!active
                              ?<button className="btn sys-btn-sm" onClick={()=>setNGoals(prev=>({...prev,[p]:nMetric==="time"?{h:"",m:""}:{amount:""}}))}>+ Set</button>
                              :<button className="btn sys-btn-sm warn" onClick={()=>setNGoals(prev=>{const n={...prev};delete n[p];return n;})}>Remove</button>
                            }
                          </div>
                          {g!==undefined&&<MetricInput metric={nMetric} customUnit={nCustomUnit} value={g||{}} onChange={v=>setNGoals(prev=>({...prev,[p]:v}))} compact/>}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <button className="btn sys-btn-primary" onClick={addTask} style={{padding:"13px",fontSize:12,marginTop:2}}>
                  [ REGISTER TARGET ]
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
