/* =========================================================
   app.js (From scratch)
   - Auth admin99/001122001122
   - Leaflet click -> auto lat/lng
   - CRUD deeds + attachments as DataURL
   - Capture Earth: open Earth then upload screenshot (saved)
   - Tabulator (filters + inline edit + edit form mode)
   ========================================================= */

const ADMIN_USER = "admin99";
const ADMIN_PASS = "001122001122";

const SESSION_KEY = "iau_session_v1";
const DATA_KEY = "iau_deeds_v3"; // NEW clean key

const $ = (id) => document.getElementById(id);

/* ===== Storage ===== */
const setSession = (on) => localStorage.setItem(SESSION_KEY, on ? "1" : "0");
const isLoggedIn = () => localStorage.getItem(SESSION_KEY) === "1";
const loadData = () => {
  try { return JSON.parse(localStorage.getItem(DATA_KEY) || "[]"); }
  catch { return []; }
};
const saveData = (rows) => localStorage.setItem(DATA_KEY, JSON.stringify(rows));

/* ===== Random glow ===== */
function randHue(){ return Math.floor(Math.random()*360); }
function applyRandomGlow(el){
  const hue = randHue();
  el.style.boxShadow = `0 0 0 3px hsla(${hue},90%,60%,.25),0 10px 30px hsla(${hue},90%,55%,.25)`;
  el.style.borderColor = `hsla(${hue},90%,70%,.55)`;
}
function clearGlow(el){ el.style.boxShadow=""; el.style.borderColor=""; }
function wireGlow(){
  document.querySelectorAll(".btn,.pill-item,.glow-btn,.mini").forEach(el=>{
    el.addEventListener("mouseenter",()=>applyRandomGlow(el));
    el.addEventListener("mousemove",()=>applyRandomGlow(el));
    el.addEventListener("mouseleave",()=>clearGlow(el));
  });
}

/* ===== Pill indicator ===== */
function initPillNav(navId){
  const nav = document.getElementById(navId);
  if(!nav) return;
  const indicator = nav.querySelector(".indicator");
  const items = Array.from(nav.querySelectorAll("[data-pill]"));
  const active = nav.querySelector(".pill-item.active") || items[0];

  function moveTo(el){
    if(!el || !indicator) return;
    indicator.style.width = el.offsetWidth + "px";
    indicator.style.transform = `translateX(${el.offsetLeft}px)`;
  }

  requestAnimationFrame(()=>moveTo(active));
  items.forEach(el=>{
    el.addEventListener("mouseenter",()=>moveTo(el));
    el.addEventListener("focus",()=>moveTo(el));
  });
  nav.addEventListener("mouseleave",()=>moveTo(active));
  window.addEventListener("resize",()=>moveTo(active));
}

/* ===== Elements ===== */
const authView = $("authView");
const appView = $("appView");
const loginForm = $("loginForm");
const loginMsg = $("loginMsg");
const demoFill = $("demoFill");
const logoutBtn = $("logoutBtn");
const yearEl = $("year");

const deedForm = $("deedForm");
const formMsg = $("formMsg");
const chipsEl = $("chips");

const newDeedInfoBtn = $("newDeedInfoBtn");
const extraDeedInfo = $("extraDeedInfo");
const openEarthBtn = $("openEarthBtn");
const captureEarthBtn = $("captureEarthBtn");
const earthShotInput = $("earthShotInput");

const addExtraAttachmentBtn = $("addExtraAttachmentBtn");
const extraAttachments = $("extraAttachments");

const exportCSVBtn = $("exportCSVBtn");
const clearDataBtn = $("clearDataBtn");
const saveBtn = $("saveBtn");
const cancelEditBtn = $("cancelEditBtn");

/* ===== View ===== */
function showAuth(){ appView.classList.add("hidden"); authView.classList.remove("hidden"); }
function showApp(){ authView.classList.add("hidden"); appView.classList.remove("hidden"); yearEl.textContent = new Date().getFullYear(); }

/* ===== Map ===== */
let map, marker;
function initLeaflet(){
  const defaultLat = 26.3920, defaultLng = 50.1910;
  map = L.map("leafletMap").setView([defaultLat, defaultLng], 13);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom:19, attribution:"© OpenStreetMap" }).addTo(map);
  marker = L.marker([defaultLat, defaultLng]).addTo(map);

  map.on("click",(e)=>{
    const lat = e.latlng.lat.toFixed(6);
    const lng = e.latlng.lng.toFixed(6);
    $("lat").value = lat;
    $("lng").value = lng;
    marker.setLatLng([lat,lng]);
    map.panTo([lat,lng]);
    formMsg.textContent = `تم تحديد الإحداثيات تلقائيًا: ${lat}, ${lng}`;
  });
}
function setMapMarker(lat,lng){
  const a=Number(lat), b=Number(lng);
  if(!Number.isFinite(a)||!Number.isFinite(b)) return;
  marker.setLatLng([a,b]);
  map.setView([a,b],17);
}
function earthUrl(lat,lng){ return `https://earth.google.com/web/search/${encodeURIComponent(lat)},${encodeURIComponent(lng)}`; }

/* ===== Chips ===== */
function setChips(v){
  chipsEl.innerHTML="";
  const items = [
    ["رقم الصك", v.deedNo],
    ["تاريخ", v.deedDate],
    ["مدينة", v.city],
    ["حي", v.district],
    ["إحداثيات", (v.lat && v.lng) ? `${v.lat}, ${v.lng}` : ""],
  ].filter(x=>x[1]);

  for(const [k,val] of items){
    const d=document.createElement("div");
    d.className="chip";
    d.textContent=`${k}: ${val}`;
    chipsEl.appendChild(d);
  }
}

/* ===== Attachments ===== */
function fileToDataUrl(file){
  return new Promise((resolve,reject)=>{
    const r=new FileReader();
    r.onload=()=>resolve(String(r.result));
    r.onerror=reject;
    r.readAsDataURL(file);
  });
}

async function collectAttachments(){
  const out=[];
  const fixed=[
    {id:"fileDeed", label:"صورة/ملف الصك"},
    {id:"fileSite", label:"صورة/ملف الموقع"},
    {id:"filePlan", label:"صورة/ملف المخطط"},
  ];

  for(const f of fixed){
    const input=document.getElementById(f.id);
    const file=input?.files?.[0];
    if(!file) continue;
    out.push({
      label:f.label,
      name:file.name,
      type:file.type || "application/octet-stream",
      dataUrl: await fileToDataUrl(file),
      createdAt: Date.now(),
    });
  }

  const extras = Array.from(document.querySelectorAll('input[type="file"][data-extra="1"]'));
  for(const input of extras){
    const file=input.files?.[0];
    if(!file) continue;
    out.push({
      label: input.getAttribute("data-label") || "مرفق إضافي",
      name:file.name,
      type:file.type || "application/octet-stream",
      dataUrl: await fileToDataUrl(file),
      createdAt: Date.now(),
    });
  }

  return out;
}

function clearFiles(){
  ["fileDeed","fileSite","filePlan"].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.value="";
  });
  document.querySelectorAll('input[type="file"][data-extra="1"]').forEach(i=>i.value="");
  earthShotInput.value="";
}

/* ===== Extra attachments inputs ===== */
let extraCount=0;
function addExtraAttachment(){
  extraCount++;
  const wrap=document.createElement("div");
  wrap.className="field";
  wrap.innerHTML = `
    <label>مرفق إضافي #${extraCount}</label>
    <input type="file" accept="image/*,.pdf" data-extra="1" data-label="مرفق إضافي #${extraCount}">
  `;
  extraAttachments.appendChild(wrap);
  wireGlow();
}

/* ===== Edit mode ===== */
let editId=null;
function enterEditMode(id){
  editId=id;
  saveBtn.textContent="حفظ التعديل";
  cancelEditBtn.style.display="inline-flex";
  formMsg.textContent="وضع التعديل: عدّل البيانات ثم اضغط حفظ التعديل.";
}
function exitEditMode(){
  editId=null;
  saveBtn.textContent="إضافة للجدول";
  cancelEditBtn.style.display="none";
}
function fillForm(r){
  $("deedNo").value=r.deedNo||"";
  $("deedDate").value=r.deedDate||"";
  $("plotNo").value=r.plotNo||"";
  $("planNo").value=r.planNo||"";
  $("area").value=r.area||"";
  $("location").value=r.location||"";
  $("region").value=r.region||"";
  $("city").value=r.city||"";
  $("district").value=r.district||"";
  $("lat").value=r.lat||"";
  $("lng").value=r.lng||"";
  $("issuer").value=r.issuer||"";
  $("owner").value=r.owner||"";
  $("notes").value=r.notes||"";
  setChips(r);
  if(r.lat && r.lng) setMapMarker(r.lat,r.lng);
}

/* ===== Tabulator ===== */
let table;
function initTable(){
  table = new Tabulator("#deedsTable",{
    data: loadData(),
    index:"id",
    layout:"fitColumns",
    height:"520px",
    responsiveLayout:"collapse",
    pagination:true,
    paginationSize:10,
    placeholder:"لا توجد سجلات.",
    cellEdited: ()=> saveData(table.getData()),
    columns:[
      {title:"رقم الصك", field:"deedNo", headerFilter:"input", editor:"input"},
      {title:"تاريخ الصك", field:"deedDate", headerFilter:"input", editor:"input"},
      {title:"رقم القطعة", field:"plotNo", headerFilter:"input", editor:"input"},
      {title:"رقم المخطط", field:"planNo", headerFilter:"input", editor:"input"},
      {title:"المساحة", field:"area", headerFilter:"input", editor:"number", hozAlign:"right"},
      {title:"المنطقة", field:"region", headerFilter:"input", editor:"input"},
      {title:"المدينة", field:"city", headerFilter:"input", editor:"input"},
      {title:"الحي", field:"district", headerFilter:"input", editor:"input"},
      {title:"Latitude", field:"lat", headerFilter:"input", editor:"number", hozAlign:"right"},
      {title:"Longitude", field:"lng", headerFilter:"input", editor:"number", hozAlign:"right"},
      {
        title:"مرفقات", field:"attachments", headerSort:false,
        formatter:(cell)=>{
          const a = cell.getValue()||[];
          return a.length ? `عدد: ${a.length}` : "—";
        }
      },
      {
        title:"عرض", headerSort:false,
        formatter:()=>`<button class="mini">عرض</button>`,
        cellClick:(e,cell)=>{
          const r=cell.getRow().getData();
          window.location.href=`queries.html?id=${encodeURIComponent(r.id)}`;
        }
      },
      {
        title:"تعديل", headerSort:false,
        formatter:()=>`<button class="mini">تعديل</button>`,
        cellClick:(e,cell)=>{
          const r=cell.getRow().getData();
          fillForm(r);
          enterEditMode(r.id);
          window.scrollTo({top:0,behavior:"smooth"});
        }
      },
      {
        title:"حذف", headerSort:false,
        formatter:()=>`<button class="mini danger">حذف</button>`,
        cellClick:(e,cell)=>{
          if(!confirm("حذف هذا السجل؟")) return;
          cell.getRow().delete();
          saveData(table.getData());
          if(editId) exitEditMode();
        }
      },
    ]
  });

  // mini button CSS
  const s=document.createElement("style");
  s.textContent = `
    .mini{padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.10);color:#fff;cursor:pointer;font-weight:900}
    .mini.danger{background:linear-gradient(135deg,#fb7185,#f97316);border-color:transparent;color:#07101f}
  `;
  document.head.appendChild(s);
}

/* ===== Capture Earth logic ===== */
let pendingEarthShot = null;

async function earthShotToAttachment(file){
  return {
    label:"لقطة Google Earth",
    name:file.name,
    type:file.type || "image/*",
    dataUrl: await fileToDataUrl(file),
    createdAt: Date.now(),
  };
}

/* ===== Events ===== */
demoFill.addEventListener("click",()=>{
  $("username").value = ADMIN_USER;
  $("password").value = ADMIN_PASS;
  loginMsg.textContent="تمت تعبئة بيانات المسؤول.";
});

loginForm.addEventListener("submit",(e)=>{
  e.preventDefault();
  const u=$("username").value.trim();
  const p=$("password").value;
  if(u===ADMIN_USER && p===ADMIN_PASS){
    setSession(true);
    loginMsg.textContent="";
    showApp();
    initPillNav("mainNav");
    initLeaflet();
    initTable();
    wireGlow();
  }else{
    loginMsg.textContent="بيانات الدخول غير صحيحة.";
  }
});

logoutBtn.addEventListener("click",()=>{
  setSession(false);
  location.href="index.html";
});

newDeedInfoBtn.addEventListener("click",()=>{
  extraDeedInfo.style.display = (extraDeedInfo.style.display==="none" || !extraDeedInfo.style.display) ? "block" : "none";
});

openEarthBtn.addEventListener("click",()=>{
  const lat=$("lat").value, lng=$("lng").value;
  if(!lat || !lng) return alert("حدد الإحداثيات من الخريطة أولاً.");
  window.open(earthUrl(lat,lng), "_blank", "noopener");
});

captureEarthBtn.addEventListener("click",()=>{
  const lat=$("lat").value, lng=$("lng").value;
  if(!lat || !lng) return alert("حدد الإحداثيات من الخريطة أولاً.");
  window.open(earthUrl(lat,lng), "_blank", "noopener");
  setTimeout(()=>{
    alert("خذ لقطة شاشة من Google Earth ثم اختر الصورة لرفعها كمرفق.");
    earthShotInput.click();
  },150);
});

earthShotInput.addEventListener("change", async ()=>{
  const file=earthShotInput.files?.[0];
  if(!file) return;

  const att = await earthShotToAttachment(file);

  // إذا تعديل: تضاف مباشرة للسجل
  if(editId && table){
    const row = table.getRow(editId);
    if(!row) return;
    const data=row.getData();
    const merged=[...(data.attachments||[]), att];
    await row.update({attachments: merged});
    saveData(table.getData());
    alert("تمت إضافة لقطة Google Earth لمرفقات السجل.");
    earthShotInput.value="";
    return;
  }

  // إذا إضافة: تُحفظ مؤقتاً
  pendingEarthShot = att;
  alert("تم تجهيز لقطة Google Earth. عند حفظ الصك ستضاف للمرفقات.");
  earthShotInput.value="";
});

addExtraAttachmentBtn.addEventListener("click", addExtraAttachment);

cancelEditBtn.addEventListener("click",()=>{
  deedForm.reset();
  clearFiles();
  pendingEarthShot=null;
  exitEditMode();
  formMsg.textContent="";
});

exportCSVBtn.addEventListener("click",()=>{
  table?.download("csv","IAU_Land_Deeds.csv");
});

clearDataBtn.addEventListener("click",()=>{
  if(!confirm("حذف جميع السجلات؟")) return;
  saveData([]);
  table?.replaceData([]);
  pendingEarthShot=null;
  exitEditMode();
  formMsg.textContent="تم حذف جميع السجلات.";
});

deedForm.addEventListener("submit", async (e)=>{
  e.preventDefault();

  const values = {
    deedNo: $("deedNo").value.trim(),
    deedDate: $("deedDate").value,
    plotNo: $("plotNo").value.trim(),
    planNo: $("planNo").value.trim(),
    area: $("area").value,
    location: $("location").value.trim(),
    region: $("region").value.trim(),
    city: $("city").value.trim(),
    district: $("district").value.trim(),
    lat: $("lat").value ? Number($("lat").value) : "",
    lng: $("lng").value ? Number($("lng").value) : "",
    issuer: $("issuer").value.trim(),
    owner: $("owner").value.trim(),
    notes: $("notes").value.trim(),
  };

  if(!values.deedNo || !values.deedDate){
    formMsg.textContent="رقم الصك وتاريخ الصك إلزامي.";
    return;
  }

  let atts=[];
  try{ atts = await collectAttachments(); }
  catch{
    formMsg.textContent="تعذر قراءة أحد المرفقات. جرّب مرة أخرى.";
    return;
  }

  if(!editId && pendingEarthShot){
    atts.push(pendingEarthShot);
    pendingEarthShot=null;
  }

  // UPDATE
  if(editId){
    const row = table.getRow(editId);
    if(!row){
      formMsg.textContent="السجل غير موجود.";
      exitEditMode();
      return;
    }
    const old=row.getData();
    const merged=[...(old.attachments||[]), ...atts];
    const updated={...old, ...values, id: old.id, attachments: merged, updatedAt: Date.now()};
    await row.update(updated);
    saveData(table.getData());
    formMsg.textContent="تم حفظ التعديل.";
    setChips(updated);
    deedForm.reset(); clearFiles(); exitEditMode();
    return;
  }

  // ADD
  const rowData={
    id: Date.now(),
    ...values,
    attachments: atts,
    createdAt: Date.now(),
  };
  table.addData([rowData], true);
  saveData(table.getData());
  formMsg.textContent="تمت إضافة السجل.";
  setChips(rowData);
  deedForm.reset(); clearFiles();
});

/* ===== Boot ===== */
(function boot(){
  wireGlow();
  cancelEditBtn.style.display="none";

  if(isLoggedIn()){
    showApp();
    initPillNav("mainNav");
    initLeaflet();
    initTable();
  }else{
    showAuth();
  }
})();
