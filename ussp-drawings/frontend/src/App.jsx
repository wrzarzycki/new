import { useState, useEffect, useRef } from "react";

const API = import.meta.env.VITE_API_URL || "";

const getToken   = ()  => localStorage.getItem("ussp_token");
const setToken   = (t) => localStorage.setItem("ussp_token", t);
const clearToken = ()  => localStorage.removeItem("ussp_token");

async function apiFetch(path, opts = {}) {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    ...opts,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.headers || {}) },
  });
  if (res.status === 401) { clearToken(); window.location.reload(); }
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.detail || res.statusText); }
  if (res.status === 204) return null;
  return res.json();
}

const CAT_COLORS = {
  "Floor Plan": "#2563eb", "Electrical": "#d97706",
  "Equipment Layout": "#059669", "Process Flow": "#7c3aed",
  "Civil / Site": "#0891b2", "Other": "#64748b",
};
const CATEGORIES = ["Floor Plan","Electrical","Equipment Layout","Process Flow","Civil / Site","Other"];
const fmt = {
  date: (s) => new Date(s).toLocaleDateString("en-US", { month:"short", day:"numeric", year:"numeric" }),
  size: (b) => b > 1048576 ? `${(b/1048576).toFixed(1)} MB` : `${(b/1024).toFixed(0)} KB`,
};

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [pass, setPass]   = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy]   = useState(false);

  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const fd = new FormData();
      fd.append("email", email); fd.append("password", pass);
      const r = await fetch(`${API}/auth/login`, { method: "POST", body: fd });
      if (!r.ok) throw new Error((await r.json()).detail || "Login failed");
      const data = await r.json();
      setToken(data.access_token);
      onLogin(data.user);
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:"#0f172a"}}>
      <div style={{background:"white",borderRadius:14,padding:"40px 36px 32px",width:360,boxShadow:"0 25px 60px rgba(0,0,0,0.35)"}}>
        <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6,marginBottom:28}}>
          <span style={{fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:22,letterSpacing:"0.12em",color:"white",background:"#1d4ed8",padding:"3px 10px",borderRadius:3}}>USSP</span>
          <span style={{fontSize:13,color:"#64748b",fontWeight:600}}>Drawings Portal</span>
        </div>
        <form onSubmit={submit} style={{display:"flex",flexDirection:"column",gap:12}}>
          <input style={S.input} type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} required autoFocus />
          <input style={S.input} type="password" placeholder="Password" value={pass} onChange={e=>setPass(e.target.value)} required />
          {error && <div style={S.errMsg}>{error}</div>}
          <button style={{...S.btn,opacity:busy?0.6:1}} disabled={busy}>{busy?"Signing in…":"Sign In"}</button>
        </form>
        <div style={{textAlign:"center",fontSize:11,color:"#94a3b8",marginTop:20}}>US Specialty Plastics · Dallas TX</div>
      </div>
    </div>
  );
}

function UploadModal({ onClose, onUploaded }) {
  const [file, setFile]   = useState(null);
  const [name, setName]   = useState("");
  const [desc, setDesc]   = useState("");
  const [cat, setCat]     = useState("Floor Plan");
  const [error, setError] = useState("");
  const [busy, setBusy]   = useState(false);

  function pickFile(f) { setFile(f); if (!name) setName(f.name.replace(/\.[^.]+$/,"").replace(/[-_]/g," ")); }

  async function upload() {
    if (!file || !name.trim()) { setError("Name and file required"); return; }
    setBusy(true); setError("");
    const fd = new FormData();
    fd.append("file",file); fd.append("name",name); fd.append("description",desc); fd.append("category",cat);
    try {
      const d = await apiFetch("/drawings", { method:"POST", body:fd });
      onUploaded(d); onClose();
    } catch(e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div style={S.overlay} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{background:"white",borderRadius:12,width:"100%",maxWidth:460,padding:"24px 28px",boxShadow:"0 20px 60px rgba(0,0,0,0.3)"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <span style={{fontSize:16,fontWeight:700,color:"#0f172a"}}>Upload Drawing</span>
          <button style={S.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div style={{border:"2px dashed #cbd5e1",borderRadius:8,padding:"24px 16px",display:"flex",flexDirection:"column",alignItems:"center",gap:6,cursor:"pointer",marginBottom:16,background:file?"#eff6ff":"#f8fafc",borderColor:file?"#1d4ed8":"#cbd5e1"}}
          onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)pickFile(f);}}
          onClick={()=>document.getElementById("fi").click()}>
          <span style={{fontSize:28}}>{file?"📄":"⬆"}</span>
          <span style={{fontSize:13,color:"#64748b"}}>{file?file.name:"Drop PDF or image, or click to browse"}</span>
          {file && <span style={{fontSize:11,color:"#94a3b8"}}>{fmt.size(file.size)}</span>}
          <input id="fi" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.svg" style={{display:"none"}} onChange={e=>e.target.files[0]&&pickFile(e.target.files[0])} />
        </div>
        <div style={{marginBottom:10}}>
          <label style={S.label}>Drawing Name *</label>
          <input style={S.input} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Equipment Layout Phase 1" />
        </div>
        <div style={{marginBottom:10}}>
          <label style={S.label}>Category</label>
          <select style={S.select} value={cat} onChange={e=>setCat(e.target.value)}>
            {CATEGORIES.map(c=><option key={c}>{c}</option>)}
          </select>
        </div>
        <div style={{marginBottom:10}}>
          <label style={S.label}>Description</label>
          <textarea style={{...S.input,resize:"vertical"}} value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Optional notes…" rows={2} />
        </div>
        {error && <div style={S.errMsg}>{error}</div>}
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,marginTop:16}}>
          <button style={S.btnGhost} onClick={onClose}>Cancel</button>
          <button style={{...S.btn,opacity:busy?0.6:1}} onClick={upload} disabled={busy}>{busy?"Uploading…":"Upload"}</button>
        </div>
      </div>
    </div>
  );
}

function Viewer({ drawing, onClose }) {
  const isPDF = drawing.content_type === "application/pdf";
  return (
    <div style={S.overlay} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{background:"white",borderRadius:12,width:"100%",maxWidth:1100,height:"90vh",display:"flex",flexDirection:"column",boxShadow:"0 20px 60px rgba(0,0,0,0.35)",overflow:"hidden"}}>
        <div style={{background:"#0f172a",color:"white",padding:"12px 20px",display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontWeight:700,fontSize:15}}>{drawing.name}</span>
            <span style={{fontSize:10,fontWeight:600,color:"white",background:CAT_COLORS[drawing.category]||"#64748b",padding:"2px 8px",borderRadius:10}}>{drawing.category}</span>
          </div>
          <div style={{display:"flex",gap:8}}>
            <a href={drawing.signed_url} download={drawing.filename} style={{...S.btnGhost,textDecoration:"none",fontSize:12}} target="_blank" rel="noreferrer">⬇ Download</a>
            <button style={S.closeBtn} onClick={onClose}>✕</button>
          </div>
        </div>
        <div style={{flex:1,overflow:"hidden",background:"#1e293b",display:"flex",alignItems:"center",justifyContent:"center"}}>
          {isPDF
            ? <iframe src={`${drawing.signed_url}#toolbar=1`} style={{width:"100%",height:"100%",border:"none"}} title={drawing.name} />
            : <img src={drawing.signed_url} alt={drawing.name} style={{maxWidth:"100%",maxHeight:"100%",objectFit:"contain"}} />
          }
        </div>
        {drawing.description && <div style={{padding:"10px 20px",background:"#f8fafc",fontSize:12,color:"#64748b",borderTop:"1px solid #e2e8f0"}}>{drawing.description}</div>}
      </div>
    </div>
  );
}

function Card({ d, onOpen, onDelete }) {
  const [confirm, setConfirm] = useState(false);
  const color = CAT_COLORS[d.category] || "#64748b";
  return (
    <div style={{background:"white",borderRadius:10,border:"1px solid #e2e8f0",overflow:"hidden",cursor:"pointer",position:"relative",boxShadow:"0 1px 3px rgba(0,0,0,0.06)",display:"flex",flexDirection:"column"}}
      onClick={()=>onOpen(d)}>
      <div style={{height:80,display:"flex",alignItems:"center",justifyContent:"center",background:color+"18",borderBottom:"1px solid #f1f5f9"}}>
        <span style={{fontSize:32,opacity:0.7}}>{d.content_type==="application/pdf"?"📐":"🖼"}</span>
      </div>
      <div style={{padding:"12px 14px",flex:1}}>
        <div style={{fontWeight:600,fontSize:13.5,color:"#0f172a",marginBottom:6,lineHeight:1.3}}>{d.name}</div>
        <div style={{display:"flex",gap:6,alignItems:"center",marginBottom:4}}>
          <span style={{fontSize:10,fontWeight:600,color:"white",background:color,padding:"2px 7px",borderRadius:10}}>{d.category}</span>
          <span style={{fontSize:11,color:"#94a3b8"}}>{fmt.size(d.size_bytes)}</span>
        </div>
        <div style={{fontSize:11,color:"#94a3b8"}}>{fmt.date(d.uploaded_at)}</div>
        {d.description && <div style={{fontSize:11.5,color:"#64748b",marginTop:5,lineHeight:1.4,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical"}}>{d.description}</div>}
      </div>
      <button style={{position:"absolute",top:8,right:8,background:"rgba(255,255,255,0.85)",border:"1px solid #e2e8f0",borderRadius:4,width:22,height:22,cursor:"pointer",fontSize:10,color:"#94a3b8"}}
        onClick={e=>{e.stopPropagation();setConfirm(true);}}>✕</button>
      {confirm && (
        <div style={{position:"absolute",inset:0,background:"rgba(255,255,255,0.96)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,borderRadius:10,zIndex:10}}
          onClick={e=>e.stopPropagation()}>
          <span style={{fontSize:13,color:"#334155"}}>Delete this drawing?</span>
          <div style={{display:"flex",gap:6}}>
            <button style={{padding:"6px 12px",background:"#dc2626",color:"white",border:"none",borderRadius:5,fontSize:12,fontWeight:600,cursor:"pointer"}} onClick={()=>onDelete(d.id)}>Delete</button>
            <button style={S.btnGhost} onClick={()=>setConfirm(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [user,      setUser]      = useState(getToken() ? {} : null);
  const [drawings,  setDrawings]  = useState([]);
  const [filter,    setFilter]    = useState("All");
  const [search,    setSearch]    = useState("");
  const [viewing,   setViewing]   = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");

  useEffect(() => { if (user) load(); }, [user]);

  async function load() {
    setLoading(true);
    try { setDrawings(await apiFetch("/drawings")); }
    catch(e) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function del(id) {
    try { await apiFetch(`/drawings/${id}`,{method:"DELETE"}); setDrawings(d=>d.filter(x=>x.id!==id)); }
    catch(e) { setError(e.message); }
  }

  if (!user) return <Login onLogin={u=>setUser(u)} />;

  const cats = ["All", ...CATEGORIES];
  const visible = drawings.filter(d =>
    (filter==="All" || d.category===filter) &&
    (!search || d.name.toLowerCase().includes(search.toLowerCase()) || (d.description||"").toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div style={{minHeight:"100vh",background:"#f1f5f9",fontFamily:"'Sora',sans-serif"}}>
      <header style={{background:"#0f172a",color:"white",display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 28px",height:58,position:"sticky",top:0,zIndex:50}}>
        <div style={{display:"flex",alignItems:"center",gap:14}}>
          <span style={{fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:20,letterSpacing:"0.12em",color:"white",background:"#1d4ed8",padding:"3px 8px",borderRadius:3}}>USSP</span>
          <span style={{fontSize:14,fontWeight:600,color:"#94a3b8",letterSpacing:"0.04em"}}>Drawings Portal</span>
        </div>
        <div style={{display:"flex",gap:10}}>
          <button style={S.btn} onClick={()=>setUploading(true)}>⬆ Upload</button>
          <button style={S.btnGhost} onClick={()=>{clearToken();setUser(null);}}>Sign Out</button>
        </div>
      </header>
      <div style={{background:"white",borderBottom:"1px solid #e2e8f0",padding:"12px 28px",display:"flex",gap:16,alignItems:"center",flexWrap:"wrap"}}>
        <input style={{...S.input,flex:"0 0 260px",background:"#f8fafc"}} placeholder="Search drawings…" value={search} onChange={e=>setSearch(e.target.value)} />
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {cats.map(cat=>(
            <button key={cat} style={{padding:"5px 12px",fontSize:12,fontWeight:500,borderRadius:20,border:"1px solid #e2e8f0",background:filter===cat?"#0f172a":"white",color:filter===cat?"white":"#475569",cursor:"pointer",fontFamily:"inherit"}}
              onClick={()=>setFilter(cat)}>{cat}</button>
          ))}
        </div>
      </div>
      <main style={{padding:"24px 28px",maxWidth:1400,margin:"0 auto"}}>
        {error && <div style={{...S.errMsg,marginBottom:16,display:"flex",justifyContent:"space-between"}}>{error}<button style={{background:"none",border:"none",cursor:"pointer",color:"#b91c1c"}} onClick={()=>setError("")}>✕</button></div>}
        {loading && <div style={{textAlign:"center",padding:"60px 0",color:"#94a3b8"}}>Loading…</div>}
        {!loading && visible.length===0 && <div style={{textAlign:"center",padding:"60px 0",color:"#94a3b8"}}>{search||filter!=="All"?"No drawings match your filter.":"No drawings yet — upload your first."}</div>}
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:16}}>
          {visible.map(d=><Card key={d.id} d={d} onOpen={setViewing} onDelete={del} />)}
        </div>
      </main>
      {uploading && <UploadModal onClose={()=>setUploading(false)} onUploaded={d=>setDrawings(p=>[d,...p])} />}
      {viewing && <Viewer drawing={viewing} onClose={()=>setViewing(null)} />}
    </div>
  );
}

const S = {
  input:    { padding:"9px 13px",border:"1px solid #cbd5e1",borderRadius:7,fontSize:13,fontFamily:"inherit",width:"100%" },
  select:   { padding:"9px 13px",border:"1px solid #cbd5e1",borderRadius:7,fontSize:13,fontFamily:"inherit",width:"100%",background:"#f8fafc" },
  btn:      { padding:"8px 16px",background:"#1d4ed8",color:"white",border:"none",borderRadius:6,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit" },
  btnGhost: { padding:"7px 14px",background:"transparent",color:"#475569",border:"1px solid #cbd5e1",borderRadius:6,fontSize:13,cursor:"pointer",fontFamily:"inherit" },
  label:    { fontSize:12,fontWeight:600,color:"#475569",marginBottom:4,display:"block" },
  overlay:  { position:"fixed",inset:0,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100,padding:16 },
  closeBtn: { background:"none",border:"none",fontSize:16,cursor:"pointer",color:"#94a3b8",padding:4 },
  errMsg:   { fontSize:12,color:"#dc2626",background:"#fef2f2",padding:"8px 12px",borderRadius:5,border:"1px solid #fecaca" },
};
