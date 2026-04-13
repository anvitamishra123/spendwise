/* ── Spendwise v2 — Frontend ─────────────────────────────────────────────── */

const API = "/api";

const CAT = {
  Food:          { e:"🍔", c:"#eab308", b:"badge-food" },
  Transport:     { e:"🚗", c:"#3b82f6", b:"badge-transport" },
  Shopping:      { e:"🛍️", c:"#a855f7", b:"badge-shopping" },
  Health:        { e:"💊", c:"#22c55e", b:"badge-health" },
  Entertainment: { e:"🎬", c:"#ec4899", b:"badge-entertainment" },
  Bills:         { e:"📄", c:"#ef4444", b:"badge-bills" },
  Education:     { e:"📚", c:"#f97316", b:"badge-education" },
  Other:         { e:"📦", c:"#9ca3af", b:"badge-other" },
};

// ── State ─────────────────────────────────────────────────────────────────────
let expenses = [];
let currentUser = null;
let deleteId = null;
let budget = parseFloat(localStorage.getItem("sw_budget")) || 0;

// ── DOM helper ────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const fmt = n => "₹" + parseFloat(n).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtDate = d => new Date(d+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"});

// ── Toast ──────────────────────────────────────────────────────────────────────
let toastT;
function toast(msg, type="ok") {
  const icons = {ok:"✓",err:"✕",info:"ℹ"};
  const el = $("toast");
  el.className = `toast t-${type} show`;
  el.innerHTML = `<span>${icons[type]||"•"}</span><span>${msg}</span>`;
  clearTimeout(toastT);
  toastT = setTimeout(()=>{ el.className="toast"; }, 3000);
}

// ── API helpers ───────────────────────────────────────────────────────────────
async function api(url, opts={}) {
  const r = await fetch(url, { headers:{"Content-Type":"application/json"}, ...opts });
  const d = await r.json();
  if (!r.ok || !d.success) throw new Error(d.message || "Request failed");
  return d;
}

// ══════════════════════════════════════════════════════════════════════════════
//  AUTH
// ══════════════════════════════════════════════════════════════════════════════

function showAuthTab(tab) {
  document.querySelectorAll(".auth-tab").forEach(t => t.classList.toggle("active", t.dataset.tab===tab));
  document.querySelectorAll(".auth-form").forEach(f => f.classList.toggle("active", f.id===tab+"Form"));
  clearAuthErrors();
}

function clearAuthErrors() {
  ["loginEmailErr","loginPasswordErr","loginGlobalErr",
   "regNameErr","regEmailErr","regPasswordErr","regGlobalErr"].forEach(id => {
    const el = $(id); if(el) el.textContent="";
  });
  document.querySelectorAll(".form-control").forEach(el => el.classList.remove("err"));
}

async function doLogin() {
  clearAuthErrors();
  const email    = $("loginEmail").value.trim();
  const password = $("loginPassword").value;
  let ok = true;
  if(!email)   { $("loginEmailErr").textContent="Email required"; $("loginEmail").classList.add("err"); ok=false; }
  if(!password){ $("loginPasswordErr").textContent="Password required"; $("loginPassword").classList.add("err"); ok=false; }
  if(!ok) return;

  const btn = $("loginBtn");
  btn.textContent="Signing in…"; btn.disabled=true;
  try {
    const { user } = await api(`${API}/auth/login`, { method:"POST", body: JSON.stringify({email,password}) });
    currentUser = user;
    enterApp();
  } catch(e) {
    $("loginGlobalErr").textContent = e.message;
  } finally {
    btn.textContent="Sign In →"; btn.disabled=false;
  }
}

async function doRegister() {
  clearAuthErrors();
  const name     = $("regName").value.trim();
  const email    = $("regEmail").value.trim();
  const password = $("regPassword").value;
  let ok = true;
  if(!name)    { $("regNameErr").textContent="Name required";    $("regName").classList.add("err");     ok=false; }
  if(!email)   { $("regEmailErr").textContent="Email required";  $("regEmail").classList.add("err");    ok=false; }
  if(!password){ $("regPasswordErr").textContent="Password required"; $("regPassword").classList.add("err"); ok=false; }
  else if(password.length<6){ $("regPasswordErr").textContent="Min 6 characters"; $("regPassword").classList.add("err"); ok=false; }
  if(!ok) return;

  const btn = $("registerBtn");
  btn.textContent="Creating…"; btn.disabled=true;
  try {
    const { user } = await api(`${API}/auth/register`, { method:"POST", body: JSON.stringify({name,email,password}) });
    currentUser = user;
    enterApp();
  } catch(e) {
    $("regGlobalErr").textContent = e.message;
  } finally {
    btn.textContent="Create Account →"; btn.disabled=false;
  }
}

async function doLogout() {
  await api(`${API}/auth/logout`, { method:"POST" }).catch(()=>{});
  currentUser = null;
  expenses = [];
  $("authScreen").classList.remove("hidden");
  $("appScreen").classList.add("hidden");
  showAuthTab("login");
}

// ══════════════════════════════════════════════════════════════════════════════
//  APP ENTRY
// ══════════════════════════════════════════════════════════════════════════════

function enterApp() {
  $("authScreen").classList.add("hidden");
  $("appScreen").classList.remove("hidden");

  // Set user info in sidebar
  const name = currentUser.name;
  $("sidebarName").textContent = name;
  $("sidebarEmail").textContent = currentUser.email;
  $("userAvatar").textContent = name.charAt(0).toUpperCase();

  // Restore budget
  if(budget) $("budgetInput").value = budget;

  loadData();
  showView("dashboard");
}

// ══════════════════════════════════════════════════════════════════════════════
//  VIEW ROUTER
// ══════════════════════════════════════════════════════════════════════════════

function showView(v) {
  const titles = { dashboard:"Dashboard", expenses:"All Expenses", add:"New Expense" };
  $("viewTitle").textContent = titles[v] || v;
  document.querySelectorAll(".view").forEach(el => el.classList.remove("active"));
  document.getElementById(`view-${v}`)?.classList.add("active");
  document.querySelectorAll(".nav-item").forEach(n => n.classList.toggle("active", n.dataset.view===v));
  $("searchBox").style.display = v==="expenses" ? "flex" : "none";
  if(v==="dashboard") renderDashboard();
  if(v==="expenses")  renderTable();
}

// ══════════════════════════════════════════════════════════════════════════════
//  DATA
// ══════════════════════════════════════════════════════════════════════════════

async function loadData() {
  try {
    const { data } = await api(`${API}/expenses`);
    expenses = data;
    renderDashboard();
  } catch(e) {
    toast("Failed to load expenses","err");
  }
}

// ══════════════════════════════════════════════════════════════════════════════
//  DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════

async function renderDashboard() {
  try {
    const { data: s } = await api(`${API}/summary`);

    $("statTotal").textContent   = fmt(s.total);
    $("statCount").textContent   = `${s.count} transaction${s.count!==1?"s":""}`;
    $("statMonth").textContent   = fmt(s.monthlyTotal);
    $("statMonthLabel").textContent = new Date().toLocaleString("default",{month:"long",year:"numeric"});

    // Top category
    const cats = Object.entries(s.byCategory||{});
    if(cats.length) {
      const [top,amt] = cats.sort((a,b)=>b[1]-a[1])[0];
      const m = CAT[top]||CAT.Other;
      $("statTopCat").textContent = `${m.e} ${top}`;
      $("statTopCatAmt").textContent = fmt(amt);
    } else {
      $("statTopCat").textContent = "—";
      $("statTopCatAmt").textContent = "";
    }

    updateBudget(s.monthlyTotal);
    renderCatBreakdown(s.byCategory, s.total);
    renderRecent(expenses.slice(0,5));
  } catch(e) { console.error(e); }
}

function renderCatBreakdown(byCat, total) {
  const el = $("catBreakdown");
  if(!byCat||!Object.keys(byCat).length) { el.innerHTML=`<div class="empty">No data yet</div>`; return; }
  el.innerHTML = Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>{
    const m = CAT[cat]||CAT.Other;
    const pct = total>0?((amt/total)*100).toFixed(1):0;
    return `<div class="cat-row">
      <div class="cat-row__top">
        <span class="cat-row__name"><span class="cat-dot" style="background:${m.c}"></span>${m.e} ${cat}</span>
        <span class="cat-row__amt">${fmt(amt)}</span>
      </div>
      <div class="cat-bar"><div class="cat-bar__fill" style="width:${pct}%;background:${m.c}"></div></div>
    </div>`;
  }).join("");
}

function renderRecent(list) {
  const el = $("recentList");
  if(!list.length){ el.innerHTML=`<div class="empty">No expenses yet. Start adding!</div>`; return; }
  el.innerHTML = list.map(e=>{
    const m = CAT[e.category]||CAT.Other;
    return `<div class="txn">
      <div class="txn-ico" style="background:${m.c}22">${m.e}</div>
      <div class="txn-info">
        <div class="txn-title">${esc(e.title)}</div>
        <div class="txn-meta">${e.category} · ${fmtDate(e.date)}</div>
      </div>
      <div class="txn-amt">${fmt(e.amount)}</div>
    </div>`;
  }).join("");
}

// ══════════════════════════════════════════════════════════════════════════════
//  TABLE
// ══════════════════════════════════════════════════════════════════════════════

function renderTable() {
  let list = [...expenses];

  const search = $("searchInput").value.trim().toLowerCase();
  const cat    = $("fCat").value;
  const sort   = $("fSort").value;
  const month  = $("fMonth").value;

  if(search) list = list.filter(e => e.title.toLowerCase().includes(search) || (e.note||"").toLowerCase().includes(search));
  if(cat)    list = list.filter(e => e.category===cat);
  if(month)  list = list.filter(e => e.date.startsWith(month));

  const sortFns = {
    newest:  (a,b)=>new Date(b.date)-new Date(a.date),
    oldest:  (a,b)=>new Date(a.date)-new Date(b.date),
    highest: (a,b)=>b.amount-a.amount,
    lowest:  (a,b)=>a.amount-b.amount,
  };
  if(sortFns[sort]) list.sort(sortFns[sort]);

  const tbody = $("expTableBody");
  if(!list.length){ tbody.innerHTML=`<tr><td colspan="6" class="empty">No expenses found</td></tr>`; return; }

  tbody.innerHTML = list.map(e=>{
    const m = CAT[e.category]||CAT.Other;
    return `<tr>
      <td class="td-title">${esc(e.title)}</td>
      <td><span class="badge ${m.b}">${m.e} ${e.category}</span></td>
      <td>${fmtDate(e.date)}</td>
      <td class="td-note" title="${esc(e.note||"")}">${e.note?esc(e.note):"—"}</td>
      <td class="td-amt">${fmt(e.amount)}</td>
      <td class="td-actions">
        <button class="tbl-btn" onclick="startEdit('${e.id}')">Edit</button>
        <button class="tbl-btn tbl-btn--del" onclick="askDelete('${e.id}')">Delete</button>
      </td>
    </tr>`;
  }).join("");
}

// ══════════════════════════════════════════════════════════════════════════════
//  FORM
// ══════════════════════════════════════════════════════════════════════════════

function resetForm() {
  $("fTitle").value=""; $("fAmount").value="";
  $("fCategory").value=""; $("fDate").value=new Date().toISOString().split("T")[0];
  $("fNote").value=""; $("editId").value="";
  $("formHeading").textContent="New Expense";
  $("submitFormBtn").textContent="Save Expense";
  clearFormErrors();
}

function clearFormErrors() {
  ["eTitle","eAmount","eCategory","eDate"].forEach(id=>{ $(id).textContent=""; });
  ["fTitle","fAmount","fCategory","fDate"].forEach(id=>{ $(id).classList.remove("err"); });
}

function setErr(field,msg) {
  $(`e${field}`).textContent=msg;
  $(`f${field}`).classList.add("err");
}

function validateForm() {
  clearFormErrors();
  let ok=true;
  if(!$("fTitle").value.trim())                      { setErr("Title","Required");            ok=false; }
  const amt=parseFloat($("fAmount").value);
  if(isNaN(amt)||amt<=0)                             { setErr("Amount","Enter valid amount"); ok=false; }
  if(!$("fCategory").value)                          { setErr("Category","Select one");       ok=false; }
  if(!$("fDate").value)                              { setErr("Date","Required");             ok=false; }
  return ok;
}

async function handleSubmit() {
  if(!validateForm()) return;
  const payload = {
    title:    $("fTitle").value.trim(),
    amount:   parseFloat($("fAmount").value),
    category: $("fCategory").value,
    date:     $("fDate").value,
    note:     $("fNote").value.trim(),
  };
  const id = $("editId").value;
  const btn = $("submitFormBtn");
  btn.textContent="Saving…"; btn.disabled=true;

  try {
    if(id) {
      const { data } = await api(`${API}/expenses/${id}`,{ method:"PUT",body:JSON.stringify(payload) });
      const idx = expenses.findIndex(e=>e.id===id);
      if(idx!==-1) expenses[idx]=data;
      toast("Expense updated ✓");
    } else {
      const { data } = await api(`${API}/expenses`,{ method:"POST",body:JSON.stringify(payload) });
      expenses.unshift(data);
      toast("Expense added ✓");
    }
    resetForm();
    showView("expenses");
  } catch(e) {
    toast(e.message||"Something went wrong","err");
  } finally {
    btn.textContent = id?"Update Expense":"Save Expense";
    btn.disabled=false;
  }
}

function startEdit(id) {
  const e = expenses.find(x=>x.id===id);
  if(!e) return;
  $("fTitle").value=e.title; $("fAmount").value=e.amount;
  $("fCategory").value=e.category; $("fDate").value=e.date;
  $("fNote").value=e.note||""; $("editId").value=id;
  $("formHeading").textContent="Edit Expense";
  $("submitFormBtn").textContent="Update Expense";
  clearFormErrors();
  showView("add");
  window.scrollTo({top:0,behavior:"smooth"});
}

// ══════════════════════════════════════════════════════════════════════════════
//  DELETE
// ══════════════════════════════════════════════════════════════════════════════

function askDelete(id) {
  deleteId=id;
  $("deleteModal").classList.add("open");
}

async function doDelete() {
  if(!deleteId) return;
  $("deleteModal").classList.remove("open");
  try {
    await api(`${API}/expenses/${deleteId}`,{method:"DELETE"});
    expenses = expenses.filter(e=>e.id!==deleteId);
    toast("Expense deleted");
    renderTable();
    renderDashboard();
  } catch(e) {
    toast("Failed to delete","err");
  } finally { deleteId=null; }
}

// ══════════════════════════════════════════════════════════════════════════════
//  BUDGET
// ══════════════════════════════════════════════════════════════════════════════

function updateBudget(monthly) {
  if(!budget){ $("budgetFill").style.width="0%"; $("budgetStatus").textContent="Set a monthly budget"; return; }
  const pct = Math.min((monthly/budget)*100,100);
  $("budgetFill").style.width=`${pct}%`;
  $("budgetFill").classList.toggle("over",monthly>budget);
  const rem = budget-monthly;
  $("budgetStatus").textContent = rem>=0 ? `${fmt(rem)} remaining` : `${fmt(Math.abs(rem))} over budget!`;
  $("budgetStatus").style.color = rem<0?"var(--red)":"var(--muted)";
}

// ══════════════════════════════════════════════════════════════════════════════
//  BOOT
// ══════════════════════════════════════════════════════════════════════════════

document.addEventListener("DOMContentLoaded", async () => {

  // ── Check existing session ────────────────────────────────────────────────
  try {
    const { loggedIn, user } = await api(`${API}/auth/me`);
    if(loggedIn && user) {
      currentUser = user;
      enterApp();
    }
  } catch(e) { /* not logged in */ }

  // ── Auth tab switches ─────────────────────────────────────────────────────
  document.querySelectorAll(".auth-tab,[data-tab]").forEach(el => {
    el.addEventListener("click", e => {
      e.preventDefault();
      const tab = el.dataset.tab;
      if(tab) showAuthTab(tab);
    });
  });

  // ── Auth buttons ───────────────────────────────────────────────────────────
  $("loginBtn").addEventListener("click", doLogin);
  $("registerBtn").addEventListener("click", doRegister);
  $("logoutBtn").addEventListener("click", doLogout);

  // Enter key on auth forms
  [$("loginEmail"),$("loginPassword")].forEach(el=>el?.addEventListener("keydown",e=>{ if(e.key==="Enter") doLogin(); }));
  [$("regName"),$("regEmail"),$("regPassword")].forEach(el=>el?.addEventListener("keydown",e=>{ if(e.key==="Enter") doRegister(); }));

  // ── Password toggle ────────────────────────────────────────────────────────
  document.querySelectorAll(".pw-toggle").forEach(btn => {
    btn.addEventListener("click", () => {
      const inp = $(btn.dataset.target);
      inp.type = inp.type==="password" ? "text" : "password";
    });
  });

  // ── Nav ────────────────────────────────────────────────────────────────────
  document.querySelectorAll("[data-view]").forEach(btn => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.view;
      if(v==="add") resetForm();
      showView(v);
    });
  });

  $("topAddBtn").addEventListener("click", ()=>{ resetForm(); showView("add"); });
  $("cancelFormBtn").addEventListener("click", ()=>{ resetForm(); showView("expenses"); });
  $("submitFormBtn").addEventListener("click", handleSubmit);

  // ── Filters ────────────────────────────────────────────────────────────────
  [$("fCat"),$("fSort"),$("fMonth")].forEach(el=>el?.addEventListener("change",renderTable));
  $("searchInput").addEventListener("input", renderTable);

  // ── Delete modal ───────────────────────────────────────────────────────────
  $("confirmDel").addEventListener("click", doDelete);
  $("cancelDel").addEventListener("click", ()=>{ $("deleteModal").classList.remove("open"); deleteId=null; });
  $("deleteModal").addEventListener("click", e=>{ if(e.target===$("deleteModal")){ $("deleteModal").classList.remove("open"); deleteId=null; } });

  // ── Budget ─────────────────────────────────────────────────────────────────
  $("budgetInput").addEventListener("input", e=>{
    budget=parseFloat(e.target.value)||0;
    localStorage.setItem("sw_budget",budget);
    const now=new Date();
    const monthly=expenses.filter(ex=>{ const d=new Date(ex.date); return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear(); }).reduce((s,ex)=>s+ex.amount,0);
    updateBudget(monthly);
  });

  // ── Escape key ──────────────────────────────────────────────────────────────
  document.addEventListener("keydown",e=>{ if(e.key==="Escape") $("deleteModal").classList.remove("open"); });
});
