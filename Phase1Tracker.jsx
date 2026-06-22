import { useState, useEffect, useRef, useCallback } from "react";

// ─── STORAGE KEY ───────────────────────────────────────────────────────────────
const STORAGE_KEY = "ali-p1-v4";

// ─── CONSTANTS ─────────────────────────────────────────────────────────────────
const DAYS = [
  { d:1, w:1, focus:"Kickoff + initial scan", tasks:[
    "Kickoff call with Natasha — confirm data requests, timeline, DEI 101 Basic Launch brief",
    "Send data request email immediately after call",
    "Domain audit: natashaali.ca variants, Google Search presence check",
    "Social scan: LinkedIn, Instagram, X — personal and any business profiles",
    "Pull CultureAlly and Diversipro: websites, LinkedIn, Google — first impressions"
  ]},
  { d:2, w:1, focus:"Audit + competitor deep dives", tasks:[
    "Complete digital presence audit (domain, social, SEO baseline, directories)",
    "Deep-dive CultureAlly: messaging, services, pricing signals, SEO, content cadence, LinkedIn",
    "Deep-dive Diversipro: same framework as CultureAlly",
    "Identify 3 additional competitors to research beyond the two named"
  ]},
  { d:3, w:1, focus:"Competitive analysis", tasks:[
    "Research 3 additional competitors using the full framework",
    "SEO keyword landscape for all 3 service lines (legal, DEI consulting, AI training)",
    "Review CRM data from Natasha if received — begin ICP segmentation"
  ]},
  { d:4, w:1, focus:"Competitive synthesis + ICP start", tasks:[
    "Complete competitive analysis — draft the comparison framework",
    "Segment 24 clients by industry, org type, size, buyer title, deal size, service type",
    "Identify 2–3 ICP profiles emerging from client data patterns"
  ]},
  { d:5, w:1, focus:"ICP complete + mid-point check-in", tasks:[
    "Complete Customer / ICP Profile draft (3 personas)",
    "Check in with Natasha: flag any CRM gaps, share ICP draft for verbal feedback",
    "Begin LTV model refinement with CRM actuals"
  ]},
  { d:6, w:2, focus:"LTV/CAC + CPA calculator", tasks:[
    "Complete LTV / CAC Model with actuals from CRM",
    "Build CPA Calculator on refined LTV model",
    "Validate key assumptions against available benchmarks"
  ]},
  { d:7, w:2, focus:"Positioning draft", tasks:[
    "Draft Positioning & Messaging Framework (Obviously Awesome methodology)",
    "Draft 3 core messages per buyer persona",
    "Map messaging to competitive whitespace from Day 4 synthesis"
  ]},
  { d:8, w:2, focus:"Complete all deliverables", tasks:[
    "Complete Positioning & Messaging Framework",
    "Internal consistency review across all 6 deliverables",
    "Verify ICP personas align with competitive whitespace and LTV model"
  ]},
  { d:9, w:2, focus:"Package + delivery prep", tasks:[
    "Package all 6 deliverables into final format",
    "Prepare Phase 1 delivery deck (10–12 slides, key findings + implications)",
    "Schedule Day 10 delivery call with Natasha"
  ]},
  { d:10, w:2, focus:"Delivery + Phase 2 launch", tasks:[
    "Phase 1 delivery call with Natasha",
    "Walk through: ICP, competitive whitespace, LTV/CAC implications",
    "Align on Phase 2 strategy direction",
    "Invoice 50% Phase 1 completion payment",
    "Begin Phase 2 work immediately"
  ]}
];

const COMP_IDS = ["c1","c2","c3","c4","c5"];
const COMP_DEFAULTS = { c1:"CultureAlly", c2:"Diversipro", c3:"Competitor 3", c4:"Competitor 4", c5:"Competitor 5" };

const DEFAULT_STATE = {
  sec: "overview",
  activeComp: "c1",
  tasks: {},
  nat: { crm:false, pricing:false, headshot:false, budget:"", goal:"6", refRate:"0", notes:"" },
  audit: { domain:0, social:0, seo:0, dir:0, content:0, findings:"", gaps:"", mentions:"" },
  comps: {
    c1: { name:"CultureAlly", pos:"", svcs:"", price:"mid", da:"", kw:"", li:"", gap:"" },
    c2: { name:"Diversipro",  pos:"", svcs:"", price:"mid", da:"", kw:"", li:"", gap:"" },
    c3: { name:"", pos:"", svcs:"", price:"unknown", da:"", kw:"", li:"", gap:"" },
    c4: { name:"", pos:"", svcs:"", price:"unknown", da:"", kw:"", li:"", gap:"" },
    c5: { name:"", pos:"", svcs:"", price:"unknown", da:"", kw:"", li:"", gap:"" },
  },
  ltv: { lf:"11000",ld:"12",lm:"90",lx:"50", df:"32500",dd:"3",dm:"70",dx:"35", af:"5000",ad:"1",am:"65",ax:"15", ref:"0" },
  pos: { alts:"", attrs:"", value:"", claim:"", lMsg:"", cMsg:"", aMsg:"", tone:"" },
};

// ─── PURE CALCULATION FUNCTIONS ────────────────────────────────────────────────
function calcLTV(ltv) {
  const p = v => parseFloat(v) || 0;
  const lltv = p(ltv.lf) * p(ltv.ld) * (p(ltv.lm)/100);
  const dltv = p(ltv.df) * (p(ltv.dm)/100);
  const altv = p(ltv.af) * (p(ltv.am)/100);
  const lx = p(ltv.lx)/100, dx = p(ltv.dx)/100, ax = p(ltv.ax)/100;
  const bl = lltv*lx + dltv*dx + altv*ax;
  const rm = 1 + p(ltv.ref)/100;
  const adj = bl * rm;
  return {
    lltv: Math.round(lltv), dltv: Math.round(dltv), altv: Math.round(altv),
    bl: Math.round(bl), adj: Math.round(adj),
    maxC: Math.round(adj/3), idC: Math.round(adj/5),
    mx: Math.round((lx+dx+ax)*100),
  };
}

function getTaskProgress(tasks) {
  let t=0, d=0;
  DAYS.forEach(dy => dy.tasks.forEach((_,i) => { t++; if(tasks[`d${dy.d}_${i}`]) d++; }));
  return { t, d, p: t ? Math.round(d/t*100) : 0 };
}

function getWeekProgress(tasks, week) {
  let t=0, d=0;
  DAYS.filter(dy=>dy.w===week).forEach(dy => dy.tasks.forEach((_,i) => { t++; if(tasks[`d${dy.d}_${i}`]) d++; }));
  return { t, d, p: t ? Math.round(d/t*100) : 0 };
}

function getAuditAvg(audit) {
  const vals = [audit.domain, audit.social, audit.seo, audit.dir, audit.content];
  return Math.round(vals.reduce((s,v)=>s+(+v||0),0)/vals.length * 10) / 10;
}

function getDataGaps(nat) {
  const g = [];
  if (!nat.crm) g.push({ l:"critical", m:"CRM data not yet received — blocks ICP analysis and LTV model refinement" });
  if (!nat.budget) g.push({ l:"critical", m:"Marketing budget range not confirmed — blocks Phase 2 media plan sizing" });
  if (!nat.pricing) g.push({ l:"medium", m:"DEI Pricing Matrix not received — needed to validate LTV assumptions" });
  if (!nat.headshot) g.push({ l:"low", m:"Professional headshot not received — affects Phase 3 website build timeline" });
  return g;
}

function getDeliverableStatus(state) {
  const c = calcLTV(state.ltv);
  return [
    { n:"Digital presence audit",           ok: getAuditAvg(state.audit) > 0,  hint:"Score areas in Presence Audit tab" },
    { n:"Competitive & market analysis",    ok: Object.values(state.comps).filter(x=>x.pos).length >= 2, hint:"Complete 2+ competitor profiles" },
    { n:"Customer / ICP profile",           ok: !!state.pos.attrs,              hint:"Add unique attributes in Positioning tab" },
    { n:"LTV / CAC model",                  ok: c.bl > 0,                       hint:"Enter service line data in LTV/CAC tab" },
    { n:"CPA calculator",                   ok: c.idC > 0,                      hint:"Derived from LTV model above" },
    { n:"Positioning & messaging framework",ok: !!(state.pos.claim || state.pos.value), hint:"Draft core claim in Positioning tab" },
  ];
}

// ─── COLOURS (brand palette, works on white bg) ────────────────────────────────
const C = {
  amber: "#D97A3D",
  amberBg: "#FFF3E6",
  amberDk: "#7A4000",
  amberBorder: "#FFCB99",
  border: "#E5E7EB",
  borderMd: "#D1D5DB",
  bg: "#ffffff",
  bgSurface: "#F9FAFB",
  bgSecondary: "#F3F4F6",
  text: "#111827",
  textMuted: "#6B7280",
  textLight: "#9CA3AF",
  danger: "#DC2626",
  dangerBg: "#FEF2F2",
  dangerBorder: "#FECACA",
  warning: "#D97706",
  warningBg: "#FFFBEB",
  warningBorder: "#FDE68A",
  success: "#16A34A",
  successBg: "#F0FDF4",
  successBorder: "#BBF7D0",
};

// ─── SHARED STYLE HELPERS ──────────────────────────────────────────────────────
const card = { background:C.bg, border:`0.5px solid ${C.border}`, borderRadius:12, padding:16, marginBottom:12 };
const sectionHead = { fontSize:11, fontWeight:500, color:C.textMuted, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:12, margin:"0 0 12px" };
const lbl = { fontSize:12, fontWeight:500, color:C.textMuted, display:"block", marginBottom:4 };
const inputStyle = { width:"100%", padding:"7px 10px", fontSize:13, border:`0.5px solid ${C.borderMd}`, borderRadius:8, background:C.bg, color:C.text, fontFamily:"inherit", boxSizing:"border-box" };
const taStyle = { ...inputStyle, minHeight:72, resize:"vertical" };
const metricBox = { background:C.bgSurface, borderRadius:8, padding:12 };
const progressBar = (pct, color=C.amber) => ({
  wrapper: { height:4, background:C.bgSecondary, borderRadius:2, overflow:"hidden", marginTop:5 },
  fill: { width:`${pct}%`, height:"100%", background:color, borderRadius:2, transition:"width 0.3s" }
});

// ─── ALERT COMPONENT ───────────────────────────────────────────────────────────
function Alert({ level, children }) {
  const styles = {
    critical: { bg:C.dangerBg, border:C.dangerBorder, color:C.danger },
    medium:   { bg:C.warningBg, border:C.warningBorder, color:C.warning },
    low:      { bg:C.bgSecondary, border:C.borderMd, color:C.textMuted },
    success:  { bg:C.successBg, border:C.successBorder, color:C.success },
    amber:    { bg:C.amberBg, border:C.amberBorder, color:C.amberDk },
  };
  const s = styles[level] || styles.amber;
  return (
    <div style={{ background:s.bg, borderLeft:`3px solid ${s.border}`, borderRadius:"0 8px 8px 0", padding:"9px 13px", marginBottom:8, fontSize:13, color:s.color }}>
      {children}
    </div>
  );
}

// ─── CHECKBOX ─────────────────────────────────────────────────────────────────
function Checkbox({ checked, onClick, size=16 }) {
  return (
    <div onClick={onClick} style={{ width:size, height:size, borderRadius:4, border:checked?'none':`1.5px solid ${C.borderMd}`, background:checked?C.amber:'none', display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", flexShrink:0, transition:"all 0.15s" }}>
      {checked && <svg width="10" height="10" viewBox="0 0 10 10"><polyline points="2,5 4,8 8,2" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
    </div>
  );
}

// ─── PILL BADGE ───────────────────────────────────────────────────────────────
function Pill({ level, children }) {
  const map = { critical:{bg:C.dangerBg,color:C.danger}, medium:{bg:C.warningBg,color:C.warning}, low:{bg:C.bgSecondary,color:C.textMuted}, green:{bg:C.successBg,color:C.success}, amber:{bg:C.amberBg,color:C.amberDk}, gray:{bg:C.bgSecondary,color:C.textMuted} };
  const s = map[level] || map.gray;
  return <span style={{ fontSize:11, padding:"2px 7px", borderRadius:10, fontWeight:500, background:s.bg, color:s.color }}>{children}</span>;
}

// ─── SECTION: OVERVIEW ────────────────────────────────────────────────────────
function SectionOverview({ state }) {
  const p = getTaskProgress(state.tasks);
  const w1 = getWeekProgress(state.tasks, 1);
  const w2 = getWeekProgress(state.tasks, 2);
  const c = calcLTV(state.ltv);
  const gaps = getDataGaps(state.nat);
  const delivs = getDeliverableStatus(state);

  return (
    <div>
      <h3 style={{ fontSize:18, fontWeight:500, margin:"0 0 3px", color:C.text }}>Phase 1 — Discovery & Analysis</h3>
      <p style={{ fontSize:13, color:C.textMuted, margin:"0 0 16px" }}>Weeks 1–2 · $4,500 · 6 deliverables</p>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))", gap:10, marginBottom:16 }}>
        {[
          { label:"Overall progress", value:`${p.p}%`, sub:`${p.d} / ${p.t} tasks`, bar:p.p },
          { label:"Week 1 tasks", value:`${w1.p}%`, sub:`${w1.d} / ${w1.t} done`, bar:w1.p },
          { label:"Week 2 tasks", value:`${w2.p}%`, sub:`${w2.d} / ${w2.t} done`, bar:w2.p },
          { label:"Blended LTV", value:`$${c.bl.toLocaleString()}`, sub:`Ideal CAC: $${c.idC.toLocaleString()}` },
          { label:"Presence score", value:`${getAuditAvg(state.audit)}/10`, sub:"avg across 5 areas" },
        ].map((m,i) => (
          <div key={i} style={metricBox}>
            <div style={{ fontSize:11, color:C.textMuted, marginBottom:3 }}>{m.label}</div>
            <div style={{ fontSize:22, fontWeight:500, color:C.text, lineHeight:1.1 }}>{m.value}</div>
            {m.bar !== undefined && (
              <div style={progressBar(m.bar).wrapper}><div style={progressBar(m.bar).fill}/></div>
            )}
            <div style={{ fontSize:11, color:C.textLight, marginTop:3 }}>{m.sub}</div>
          </div>
        ))}
      </div>

      {gaps.length > 0
        ? gaps.map((g,i) => <Alert key={i} level={g.l}><strong>{g.l==="critical"?"Critical":"Medium"}:</strong> {g.m}</Alert>)
        : <Alert level="success">No data gaps — all key inputs confirmed.</Alert>
      }

      <div style={{ ...card, marginTop:4 }}>
        <p style={sectionHead}>Deliverable status</p>
        {delivs.map((d,i) => (
          <div key={i} style={{ display:"flex", alignItems:"center", gap:10, padding:"8px 0", borderBottom:i<delivs.length-1?`0.5px solid ${C.border}`:"none" }}>
            <div style={{ width:18, height:18, borderRadius:"50%", background:d.ok?C.amber:C.bgSecondary, border:d.ok?"none":`1.5px solid ${C.borderMd}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              {d.ok && <svg width="10" height="10" viewBox="0 0 10 10"><polyline points="2,5 4,8 8,2" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
            </div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13, color:C.text }}>{d.n}</div>
              {!d.ok && <div style={{ fontSize:11, color:C.textLight }}>{d.hint}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── SECTION: DAY TRACKER ─────────────────────────────────────────────────────
function SectionDays({ tasks, onToggle }) {
  return (
    <div>
      <h3 style={{ fontSize:18, fontWeight:500, margin:"0 0 3px", color:C.text }}>Day tracker</h3>
      <p style={{ fontSize:13, color:C.textMuted, margin:"0 0 16px" }}>
        Click any task to mark complete · {DAYS.reduce((s,d)=>s+d.tasks.length,0)} tasks across 10 days
      </p>
      {DAYS.map(dy => {
        const done = dy.tasks.filter((_,i)=>tasks[`d${dy.d}_${i}`]).length;
        const pct = Math.round(done/dy.tasks.length*100);
        const full = pct === 100;
        return (
          <div key={dy.d} style={{ background:C.bg, border:`0.5px solid ${C.border}`, borderRadius:12, overflow:"hidden", marginBottom:12 }}>
            <div style={{ padding:"11px 16px", borderBottom:`0.5px solid ${C.border}`, display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ width:30, height:30, borderRadius:"50%", background:full?C.amber:C.bgSurface, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:500, color:full?"white":C.text, flexShrink:0, transition:"all 0.2s" }}>
                {dy.d}
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:13, fontWeight:500, color:C.text }}>Day {dy.d} — {dy.focus}</div>
                <div style={{ fontSize:11, color:C.textLight }}>Week {dy.w} · {done}/{dy.tasks.length} tasks</div>
              </div>
              <Pill level={full?"green":"gray"}>{pct}%</Pill>
            </div>
            {dy.tasks.map((task, i) => {
              const key = `d${dy.d}_${i}`;
              const isDone = !!tasks[key];
              return (
                <div key={i} onClick={() => onToggle(key)} style={{ display:"flex", alignItems:"flex-start", gap:11, padding:"8px 16px", cursor:"pointer", borderBottom:i<dy.tasks.length-1?`0.5px solid ${C.border}`:"none" }}
                  onMouseEnter={e=>e.currentTarget.style.background=C.bgSurface}
                  onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                  <Checkbox checked={isDone} />
                  <span style={{ fontSize:13, color:isDone?C.textLight:C.text, textDecoration:isDone?"line-through":"none", lineHeight:1.5 }}>{task}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// ─── SECTION: NATASHA'S DATA ──────────────────────────────────────────────────
function SectionNatasha({ nat, ltv, onChange, onLtvChange }) {
  const checkItems = [
    { key:"crm",     label:"CRM data export (complete client list 2018–present)", level:"critical" },
    { key:"pricing", label:"DEI Pricing Matrix (full package + add-on pricing)",  level:"medium" },
    { key:"headshot",label:"Professional headshot / photography",                 level:"low" },
  ];
  return (
    <div>
      <h3 style={{ fontSize:18, fontWeight:500, margin:"0 0 3px", color:C.text }}>Natasha's data</h3>
      <p style={{ fontSize:13, color:C.textMuted, margin:"0 0 16px" }}>Track received inputs and key numbers for the LTV model</p>

      <div style={card}>
        <p style={sectionHead}>Received items</p>
        {checkItems.map(item => (
          <div key={item.key} onClick={() => onChange("nat", item.key, !nat[item.key])}
            style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 0", borderBottom:`0.5px solid ${C.border}`, cursor:"pointer" }}>
            <Checkbox checked={nat[item.key]} />
            <span style={{ fontSize:13, color:C.text, flex:1 }}>{item.label}</span>
            <Pill level={item.level==="critical"?"critical":item.level==="medium"?"medium":"gray"}>{item.level}</Pill>
          </div>
        ))}
      </div>

      <div style={card}>
        <p style={sectionHead}>Key numbers</p>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          {[
            { label:"Marketing budget range", key:"budget", type:"text", placeholder:"e.g. $3,000–$5,000/month", section:"nat" },
            { label:"New client goal (per year)", key:"goal", type:"number", placeholder:"6", section:"nat" },
            { label:"Legal engagement duration (months)", key:"ld", type:"number", placeholder:"12", section:"ltv" },
            { label:"DEI project duration (months)", key:"dd", type:"number", placeholder:"3", section:"ltv" },
          ].map(f => (
            <div key={f.key}>
              <label style={lbl}>{f.label}</label>
              <input type={f.type} value={f.section==="nat"?nat[f.key]:ltv[f.key]} placeholder={f.placeholder}
                onChange={e => f.section==="nat" ? onChange("nat",f.key,e.target.value) : onLtvChange(f.key,e.target.value)}
                style={inputStyle} />
            </div>
          ))}
        </div>
      </div>

      <div style={card}>
        <label style={lbl}>Notes from CRM / kickoff call</label>
        <textarea value={nat.notes} style={taStyle}
          placeholder="Client counts, deal sizes, service mix observations, industry concentration, anything notable..."
          onChange={e => onChange("nat","notes",e.target.value)} />
      </div>
    </div>
  );
}

// ─── SECTION: PRESENCE AUDIT ──────────────────────────────────────────────────
function SectionAudit({ audit, onChange }) {
  const areas = [
    { k:"domain",  l:"Domain & website",      d:"natashaali.ca — setup, redirects, Google indexed?" },
    { k:"social",  l:"Social media",           d:"LinkedIn, Instagram, X — business vs personal, followers, activity" },
    { k:"seo",     l:"SEO baseline",           d:"Domain authority, indexed pages, keyword rankings" },
    { k:"dir",     l:"Directories & reviews",  d:"Google Business Profile, Law Society listing, Clutch, CBA" },
    { k:"content", l:"Content & mentions",     d:"Articles, speaking mentions, third-party citations online" },
  ];
  const scoreColor = v => v>=7?C.success:v>=4?C.amber:C.danger;
  const avg = getAuditAvg(audit);

  return (
    <div>
      <h3 style={{ fontSize:18, fontWeight:500, margin:"0 0 3px", color:C.text }}>Digital presence audit</h3>
      <p style={{ fontSize:13, color:C.textMuted, margin:"0 0 16px" }}>Score each area 0–10 based on what you find during research</p>

      <div style={card}>
        <p style={sectionHead}>Scorecard</p>
        {areas.map(ar => {
          const v = +audit[ar.k] || 0;
          return (
            <div key={ar.k} style={{ marginBottom:14 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:3 }}>
                <div>
                  <span style={{ fontSize:13, fontWeight:500, color:C.text }}>{ar.l}</span>
                  <span style={{ fontSize:11, color:C.textLight, marginLeft:8 }}>{ar.d}</span>
                </div>
                <span style={{ fontSize:14, fontWeight:500, color:scoreColor(v), flexShrink:0, marginLeft:8 }}>{v}/10</span>
              </div>
              <input type="range" min="0" max="10" step="1" value={v} onChange={e=>onChange("audit",ar.k,e.target.value)} style={{ width:"100%" }} />
            </div>
          );
        })}
        <div style={{ borderTop:`0.5px solid ${C.border}`, paddingTop:10, display:"flex", justifyContent:"space-between" }}>
          <span style={{ fontSize:13, color:C.textMuted }}>Average score</span>
          <span style={{ fontSize:14, fontWeight:500, color:C.text }}>{avg}/10</span>
        </div>
      </div>

      <div style={card}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:12 }}>
          <div>
            <label style={lbl}>Key findings</label>
            <textarea value={audit.findings} style={taStyle} placeholder="What you found across domain, social, SEO, directories..." onChange={e=>onChange("audit","findings",e.target.value)} />
          </div>
          <div>
            <label style={lbl}>Priority gaps (for Phase 3 build)</label>
            <textarea value={audit.gaps} style={taStyle} placeholder="What must be built first? Website, GMB profile, LinkedIn business page..." onChange={e=>onChange("audit","gaps",e.target.value)} />
          </div>
        </div>
        <label style={lbl}>Online mentions & proof points found</label>
        <textarea value={audit.mentions} style={taStyle} placeholder="Speaking pages, conference listings, third-party articles, LinkedIn tags..." onChange={e=>onChange("audit","mentions",e.target.value)} />
      </div>
    </div>
  );
}

// ─── SECTION: COMPETITORS ─────────────────────────────────────────────────────
function SectionCompetitors({ comps, activeComp, onTabChange, onChange }) {
  const c = comps[activeComp];
  const hasData = id => !!(comps[id].pos || comps[id].svcs);

  return (
    <div>
      <h3 style={{ fontSize:18, fontWeight:500, margin:"0 0 3px", color:C.text }}>Competitive analysis</h3>
      <p style={{ fontSize:13, color:C.textMuted, margin:"0 0 14px" }}>5 competitors · Apply the same framework to each</p>

      <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:16 }}>
        {COMP_IDS.map(id => (
          <button key={id} onClick={() => onTabChange(id)} style={{ padding:"5px 11px", borderRadius:8, border:`0.5px solid ${activeComp===id?C.amber:C.borderMd}`, background:activeComp===id?C.amberBg:"none", cursor:"pointer", fontSize:12, color:activeComp===id?C.amberDk:C.textMuted, fontWeight:activeComp===id?500:400, display:"flex", alignItems:"center", gap:5 }}>
            {comps[id].name || COMP_DEFAULTS[id]}
            {hasData(id) && <span style={{ width:6, height:6, borderRadius:"50%", background:C.amber, display:"inline-block" }}/>}
          </button>
        ))}
      </div>

      <div style={card}>
        <div style={{ marginBottom:14 }}>
          <label style={lbl}>Competitor name</label>
          <input value={c.name} placeholder="Company name" style={inputStyle} onChange={e=>onChange(activeComp,"name",e.target.value)} />
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          {[
            { k:"pos",  l:"Positioning headline",  ph:"How do they describe themselves? Hero headline, tagline..." },
            { k:"svcs", l:"Primary services",       ph:"Training, consulting, strategy, e-learning? Enterprise vs SMB?" },
            { k:"kw",   l:"Top SEO keywords",       ph:"From SEMrush / Ahrefs — what are they ranking for?" },
            { k:"li",   l:"LinkedIn presence",      ph:"Followers, posting frequency, engagement, content themes" },
          ].map(f => (
            <div key={f.k}>
              <label style={lbl}>{f.l}</label>
              <textarea value={c[f.k]} style={taStyle} placeholder={f.ph} onChange={e=>onChange(activeComp,f.k,e.target.value)} />
            </div>
          ))}
          <div>
            <label style={lbl}>Pricing signal</label>
            <select value={c.price} onChange={e=>onChange(activeComp,"price",e.target.value)} style={inputStyle}>
              {["unknown","low","mid","high","enterprise"].map(p=><option key={p} value={p}>{p[0].toUpperCase()+p.slice(1)}</option>)}
            </select>
          </div>
          <div>
            <label style={lbl}>Domain authority (0–100)</label>
            <input type="number" min="0" max="100" value={c.da} placeholder="e.g. 32" style={inputStyle} onChange={e=>onChange(activeComp,"da",e.target.value)} />
          </div>
        </div>
        <div style={{ marginTop:12 }}>
          <label style={lbl}>Key weakness / white space — what they're missing that Natasha has</label>
          <textarea value={c.gap} style={taStyle} placeholder="Where does their positioning fall short? What can't they offer?" onChange={e=>onChange(activeComp,"gap",e.target.value)} />
        </div>
      </div>

      {Object.values(comps).filter(x=>x.gap).length >= 2 && (
        <Alert level="amber">
          <strong>Whitespace synthesis:</strong>{" "}
          {Object.values(comps).filter(x=>x.gap).map(x=>`${x.name||"Competitor"}: ${x.gap.substring(0,80)}${x.gap.length>80?"…":""}`).join(" — ")}
        </Alert>
      )}
    </div>
  );
}

// ─── SECTION: LTV / CAC ───────────────────────────────────────────────────────
const CHANNELS = [
  { n:"Referral / network",   sp:250,  cl:0.67, cac:373 },
  { n:"Speaking engagements", sp:750,  cl:0.33, cac:2273 },
  { n:"LinkedIn organic",     sp:0,    cl:0.16, cac:0 },
  { n:"LinkedIn paid",        sp:1500, cl:0.32, cac:4688 },
  { n:"Google Search paid",   sp:1000, cl:0.28, cac:3571 },
  { n:"SEO / content",        sp:800,  cl:0.30, cac:2667 },
];

function SectionLTV({ ltv, onChange }) {
  const c = calcLTV(ltv);
  const mixOk = c.mx === 100;

  const numInput = (key, ph) => (
    <input type="number" value={ltv[key]} placeholder={ph} onChange={e=>onChange(key,e.target.value)}
      style={{ width:"100%", padding:"6px 10px", fontSize:13, border:`0.5px solid ${C.borderMd}`, borderRadius:8, background:C.bg, color:C.text, boxSizing:"border-box" }} />
  );

  const slines = [
    { label:"Legal retainer",  fk:"lf",fp:"11000", dk:"ld",dp:"12",dl:"Duration (months)", mk:"lm",mp:"90", xk:"lx",xp:"50", ltv:c.lltv },
    { label:"DEI consulting",   fk:"df",fp:"32500", dk:"dd",dp:"3", dl:"Project months",    mk:"dm",mp:"70", xk:"dx",xp:"35", ltv:c.dltv },
    { label:"AI training",      fk:"af",fp:"5000",  dk:"ad",dp:"1", dl:"Project months",    mk:"am",mp:"65", xk:"ax",xp:"15", ltv:c.altv },
  ];

  return (
    <div>
      <h3 style={{ fontSize:18, fontWeight:500, margin:"0 0 3px", color:C.text }}>LTV / CAC model</h3>
      <p style={{ fontSize:13, color:C.textMuted, margin:"0 0 14px" }}>Update with actuals from Natasha's CRM · Revenue mix must sum to 100%</p>
      {!mixOk && <Alert level="medium">Revenue mix sums to <strong>{c.mx}%</strong> — needs to equal 100% for accurate blended LTV</Alert>}

      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:12 }}>
        {slines.map(s => (
          <div key={s.label} style={{ background:C.bgSurface, borderRadius:8, padding:14 }}>
            <div style={{ fontSize:13, fontWeight:500, color:C.text, marginBottom:12 }}>{s.label}</div>
            {[{l:"Fee ($)",k:s.fk,p:s.fp},{l:s.dl,k:s.dk,p:s.dp},{l:"Gross margin (%)",k:s.mk,p:s.mp},{l:"Revenue mix (%)",k:s.xk,p:s.xp}].map(f=>(
              <div key={f.k} style={{ marginBottom:8 }}>
                <label style={{ fontSize:11, fontWeight:500, color:C.textMuted, display:"block", marginBottom:3 }}>{f.l}</label>
                {numInput(f.k,f.p)}
              </div>
            ))}
            <div style={{ borderTop:`0.5px solid ${C.border}`, paddingTop:10, marginTop:2 }}>
              <div style={{ fontSize:11, color:C.textMuted }}>Net LTV</div>
              <div style={{ fontSize:20, fontWeight:500, color:C.text }}>${s.ltv.toLocaleString()}</div>
            </div>
          </div>
        ))}
      </div>

      <div style={card}>
        <div style={{ display:"flex", alignItems:"flex-end", gap:16, flexWrap:"wrap" }}>
          <div style={{ width:180 }}>
            <label style={lbl}>Referral rate (% who refer)</label>
            {numInput("ref","0")}
            <div style={{ fontSize:11, color:C.textLight, marginTop:3 }}>Multiplier: {(1+(parseFloat(ltv.ref)||0)/100).toFixed(2)}x</div>
          </div>
          <div style={{ fontSize:13, color:C.textMuted }}>Referral-adjusted LTV: <strong style={{ color:C.text }}>${c.adj.toLocaleString()}</strong></div>
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))", gap:10, marginBottom:12 }}>
        {[
          { l:"Blended net LTV",      v:`$${c.bl.toLocaleString()}`,   style:{background:C.bgSurface,borderRadius:8,padding:14} },
          { l:"Referral-adjusted LTV",v:`$${c.adj.toLocaleString()}`,  style:{background:C.bgSurface,borderRadius:8,padding:14} },
          { l:"Max CAC (÷ 3)",        v:`$${c.maxC.toLocaleString()}`, style:{background:C.amberBg,border:`0.5px solid ${C.amberBorder}`,borderRadius:8,padding:14} },
          { l:"Ideal CAC (÷ 5)",      v:`$${c.idC.toLocaleString()}`,  style:{background:C.amberBg,border:`1.5px solid ${C.amber}`,borderRadius:8,padding:14} },
        ].map((m,i) => (
          <div key={i} style={m.style}>
            <div style={{ fontSize:11, color:i>=2?C.amberDk:C.textMuted, marginBottom:3 }}>{m.l}</div>
            <div style={{ fontSize:22, fontWeight:500, color:i>=2?C.amberDk:C.text }}>{m.v}</div>
            {i===2 && <div style={{ fontSize:11, color:C.amberDk, opacity:0.8, marginTop:2 }}>Absolute floor</div>}
            {i===3 && <div style={{ fontSize:11, color:C.amberDk, opacity:0.8, marginTop:2 }}>Target</div>}
          </div>
        ))}
      </div>

      <div style={card}>
        <p style={sectionHead}>Channel CAC guide</p>
        <div style={{ overflowX:"auto" }}>
          <table style={{ width:"100%", fontSize:12, borderCollapse:"collapse" }}>
            <thead>
              <tr style={{ borderBottom:`1.5px solid ${C.borderMd}` }}>
                {["Channel","Monthly spend","Clients/mo","CAC","vs. ideal","Priority"].map(h=>(
                  <th key={h} style={{ padding:"6px 8px", textAlign:"left", color:C.textMuted, fontWeight:500, whiteSpace:"nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CHANNELS.map((ch,i) => {
                const ok = ch.cac===0 || ch.cac < c.idC;
                const bad = ch.cac > c.maxC;
                return (
                  <tr key={i} style={{ background:i%2?C.bgSurface:"transparent" }}>
                    <td style={{ padding:"6px 8px", color:C.text }}>{ch.n}</td>
                    <td style={{ padding:"6px 8px", color:C.textMuted }}>${ch.sp}/mo</td>
                    <td style={{ padding:"6px 8px", color:C.textMuted }}>{ch.cl.toFixed(2)}</td>
                    <td style={{ padding:"6px 8px", fontWeight:500, color:C.text }}>{ch.cac===0?"$0":"$"+ch.cac.toLocaleString()}</td>
                    <td style={{ padding:"6px 8px", color:ch.cac===0?C.success:bad?C.danger:ok?C.success:C.warning }}>
                      {ch.cac===0?"Free (∞)":bad?"Over limit":ok?"✓ Ideal":"Acceptable"}
                    </td>
                    <td style={{ padding:"6px 8px" }}>
                      <Pill level={ch.cac===0?"green":ok?"amber":"gray"}>{ch.cac===0?"Priority":ok?"Activate":"Test later"}</Pill>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── SECTION: POSITIONING ─────────────────────────────────────────────────────
function SectionPositioning({ pos, onChange }) {
  const fields = [
    { k:"alts",  l:"1. Competitive alternatives — what buyers do instead", ph:"Hire a large law firm · Hire a DEI consultancy · Hire CultureAlly or Diversipro · Do nothing internally...", h:3 },
    { k:"attrs", l:"2. Unique attributes — what Ali Law has that no alternative offers", ph:"Legal + DEI integration · Fractional model · AI × Inclusion expertise · Verified enterprise credibility...", h:3 },
    { k:"value", l:"3. Value — which attributes actually change how a buyer decides", ph:"Which of the unique attributes above genuinely matter enough to switch? For which buyer?", h:3 },
    { k:"claim", l:"4. Core value proposition (draft)", ph:"For [buyer] who need [problem], Ali Law delivers [unique solution] so you can [outcome]. Unlike [alternatives]...", h:4 },
  ];
  const personas = [
    { k:"lMsg", l:"Legal buyer (CEO / COO / GC)",         ph:"Employment law exposure with DEI dimension · Risk and compliance framing · 3 key messages..." },
    { k:"cMsg", l:"Culture buyer (CHRO / CPO / Inclusion Director)", ph:"DEI mandate with legal credibility · Inclusion strategy that holds up legally · 3 key messages..." },
    { k:"aMsg", l:"AI-inclusion buyer (CHRO / L&D / Chief AI Officer)", ph:"AI governance meets DEI expertise · Bias and legal liability at the intersection · 3 key messages..." },
  ];
  return (
    <div>
      <h3 style={{ fontSize:18, fontWeight:500, margin:"0 0 3px", color:C.text }}>Positioning & messaging framework</h3>
      <p style={{ fontSize:13, color:C.textMuted, margin:"0 0 16px" }}>Based on the Obviously Awesome methodology · Becomes the brief for all Phase 3 copy and design</p>
      <div style={card}>
        <p style={sectionHead}>Foundation</p>
        {fields.map(f => (
          <div key={f.k} style={{ marginBottom:14 }}>
            <label style={lbl}>{f.l}</label>
            <textarea value={pos[f.k]} style={{ ...taStyle, minHeight:f.h*26 }} placeholder={f.ph} onChange={e=>onChange(f.k,e.target.value)} />
          </div>
        ))}
      </div>
      <div style={card}>
        <p style={sectionHead}>Messaging by persona</p>
        {personas.map(f => (
          <div key={f.k} style={{ marginBottom:14 }}>
            <label style={lbl}>{f.l}</label>
            <textarea value={pos[f.k]} style={taStyle} placeholder={f.ph} onChange={e=>onChange(f.k,e.target.value)} />
          </div>
        ))}
      </div>
      <div style={card}>
        <p style={sectionHead}>Tone & voice</p>
        <label style={lbl}>Tone guidelines</label>
        <textarea value={pos.tone} style={taStyle} placeholder="Authoritative but not stiff · Direct (no DEI buzzwords) · Human and expert · Precise · Notes on what to avoid..." onChange={e=>onChange("tone",e.target.value)} />
      </div>
      {pos.claim && (
        <Alert level="amber"><strong>Core claim preview:</strong> {pos.claim.substring(0,200)}{pos.claim.length>200?"…":""}</Alert>
      )}
    </div>
  );
}

// ─── MAIN COMPONENT ────────────────────────────────────────────────────────────
export default function Phase1Tracker() {
  const [state, setState] = useState(DEFAULT_STATE);
  const [saveStatus, setSaveStatus] = useState("");
  const saveTimer = useRef(null);

  // ── Load from localStorage on mount ──
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const v = JSON.parse(raw);
        setState({
          ...DEFAULT_STATE, ...v,
          nat:   { ...DEFAULT_STATE.nat,   ...(v.nat||{}) },
          audit: { ...DEFAULT_STATE.audit, ...(v.audit||{}) },
          ltv:   { ...DEFAULT_STATE.ltv,   ...(v.ltv||{}) },
          pos:   { ...DEFAULT_STATE.pos,   ...(v.pos||{}) },
          tasks: { ...(v.tasks||{}) },
          comps: {
            c1:{ ...DEFAULT_STATE.comps.c1, ...((v.comps||{}).c1||{}) },
            c2:{ ...DEFAULT_STATE.comps.c2, ...((v.comps||{}).c2||{}) },
            c3:{ ...DEFAULT_STATE.comps.c3, ...((v.comps||{}).c3||{}) },
            c4:{ ...DEFAULT_STATE.comps.c4, ...((v.comps||{}).c4||{}) },
            c5:{ ...DEFAULT_STATE.comps.c5, ...((v.comps||{}).c5||{}) },
          },
        });
      }
    } catch (e) {}
  }, []);

  // ── Persist to localStorage (debounced, uses updater to get fresh state) ──
  const persist = useCallback((newState) => {
    setSaveStatus("Saving…");
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
        setSaveStatus("Saved");
      } catch (e) { setSaveStatus("Save failed"); }
    }, 800);
  }, []);

  const update = useCallback((updater) => {
    setState(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      persist(next);
      return next;
    });
    setSaveStatus("Saving…");
  }, [persist]);

  // ── Export / Import JSON ──
  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type:"application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ali-law-phase1-data.json";
    a.click();
  };
  const importData = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const v = JSON.parse(ev.target.result);
        update(() => ({ ...DEFAULT_STATE, ...v, nat:{...DEFAULT_STATE.nat,...(v.nat||{})}, audit:{...DEFAULT_STATE.audit,...(v.audit||{})}, ltv:{...DEFAULT_STATE.ltv,...(v.ltv||{})}, pos:{...DEFAULT_STATE.pos,...(v.pos||{})}, tasks:{...(v.tasks||{})}, comps:{c1:{...DEFAULT_STATE.comps.c1,...((v.comps||{}).c1||{})},c2:{...DEFAULT_STATE.comps.c2,...((v.comps||{}).c2||{})},c3:{...DEFAULT_STATE.comps.c3,...((v.comps||{}).c3||{})},c4:{...DEFAULT_STATE.comps.c4,...((v.comps||{}).c4||{})},c5:{...DEFAULT_STATE.comps.c5,...((v.comps||{}).c5||{})}} }));
      } catch { alert("Invalid JSON file."); }
    };
    reader.readAsText(file);
  };

  // ── Navigation ──
  const TABS = [
    ["overview","Overview"],["days","Day tracker"],["nat","Natasha's data"],
    ["audit","Presence audit"],["comps","Competitors"],["ltvcac","LTV / CAC"],["pos","Positioning"],
  ];

  return (
    <div style={{ maxWidth:900, margin:"0 auto", padding:"0 16px 32px", fontFamily:"system-ui,-apple-system,sans-serif" }}>
      {/* Header */}
      <div style={{ padding:"20px 0 0", borderBottom:`0.5px solid ${C.border}`, marginBottom:0 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
          <div>
            <span style={{ fontSize:12, fontWeight:500, color:C.amber, textTransform:"uppercase", letterSpacing:"0.06em" }}>Ali Law and Consulting</span>
            <h1 style={{ fontSize:20, fontWeight:500, margin:"2px 0 0", color:C.text }}>Phase 1 Tracker</h1>
          </div>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            <span style={{ fontSize:11, color:C.textLight }}>{saveStatus}</span>
            <label style={{ padding:"5px 10px", borderRadius:8, border:`0.5px solid ${C.borderMd}`, fontSize:12, cursor:"pointer", color:C.textMuted }}>
              Import <input type="file" accept=".json" onChange={importData} style={{ display:"none" }} />
            </label>
            <button onClick={exportData} style={{ padding:"5px 10px", borderRadius:8, border:`0.5px solid ${C.borderMd}`, fontSize:12, cursor:"pointer", color:C.textMuted, background:"none" }}>
              Export JSON
            </button>
          </div>
        </div>
        <nav style={{ display:"flex", gap:4, flexWrap:"wrap" }}>
          {TABS.map(([id,label]) => (
            <button key={id} onClick={()=>update(p=>({...p,sec:id}))}
              style={{ padding:"6px 11px", borderRadius:8, border:`0.5px solid ${state.sec===id?C.borderMd:"transparent"}`, background:state.sec===id?C.bgSurface:"none", cursor:"pointer", fontSize:12, color:state.sec===id?C.text:C.textMuted, fontWeight:state.sec===id?500:400 }}>
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Content */}
      <div style={{ paddingTop:20 }}>
        {state.sec==="overview" && <SectionOverview state={state} />}
        {state.sec==="days" && <SectionDays tasks={state.tasks} onToggle={key=>update(p=>({...p,tasks:{...p.tasks,[key]:!p.tasks[key]}}))} />}
        {state.sec==="nat" && <SectionNatasha nat={state.nat} ltv={state.ltv} onChange={(sec,k,v)=>update(p=>({...p,[sec]:{...p[sec],[k]:v}}))} onLtvChange={(k,v)=>update(p=>({...p,ltv:{...p.ltv,[k]:v}}))} />}
        {state.sec==="audit" && <SectionAudit audit={state.audit} onChange={(sec,k,v)=>update(p=>({...p,audit:{...p.audit,[k]:v}}))} />}
        {state.sec==="comps" && <SectionCompetitors comps={state.comps} activeComp={state.activeComp} onTabChange={id=>update(p=>({...p,activeComp:id}))} onChange={(id,k,v)=>update(p=>({...p,comps:{...p.comps,[id]:{...p.comps[id],[k]:v}}}))} />}
        {state.sec==="ltvcac" && <SectionLTV ltv={state.ltv} onChange={(k,v)=>update(p=>({...p,ltv:{...p.ltv,[k]:v}}))} />}
        {state.sec==="pos" && <SectionPositioning pos={state.pos} onChange={(k,v)=>update(p=>({...p,pos:{...p.pos,[k]:v}}))} />}
      </div>
    </div>
  );
}
