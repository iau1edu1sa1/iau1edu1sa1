const SESSION_KEY="iau_session_v1";
const DATA_KEY="iau_deeds_v3";
const $=id=>document.getElementById(id);

const isLoggedIn=()=>localStorage.getItem(SESSION_KEY)==="1";
const loadData=()=>{ try{return JSON.parse(localStorage.getItem(DATA_KEY)||"[]")}catch{return[]} };
const esc=(s)=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");

function initPillNav(navId){
  const nav=document.getElementById(navId);
  if(!nav) return;
  const indicator=nav.querySelector(".indicator");
  const items=[...nav.querySelectorAll("[data-pill]")];
  const active=nav.querySelector(".pill-item.active")||items[0];

  function moveTo(el){
    indicator.style.width=el.offsetWidth+"px";
    indicator.style.transform=`translateX(${el.offsetLeft}px)`;
  }
  requestAnimationFrame(()=>moveTo(active));
  items.forEach(el=>{
    el.addEventListener("mouseenter",()=>moveTo(el));
    el.addEventListener("focus",()=>moveTo(el));
  });
  nav.addEventListener("mouseleave",()=>moveTo(active));
  addEventListener("resize",()=>moveTo(active));
}

function printViaIframe(html){
  const iframe=document.createElement("iframe");
  iframe.style.position="fixed";
  iframe.style.right="0";
  iframe.style.bottom="0";
  iframe.style.width="0";
  iframe.style.height="0";
  iframe.style.border="0";
  document.body.appendChild(iframe);

  const doc=iframe.contentWindow.document;
  doc.open(); doc.write(html); doc.close();

  iframe.onload=()=>{
    setTimeout(()=>{
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(()=>document.body.removeChild(iframe),700);
    },250);
  };
}

function buildWordReportHTML(rows, title, cols){
  const ROWS_PER_PAGE=18;
  const pages=[];
  for(let i=0;i<rows.length;i+=ROWS_PER_PAGE) pages.push(rows.slice(i,i+ROWS_PER_PAGE));
  const totalPages=Math.max(1,pages.length);

  const now=new Date();
  const dt = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;

  const thead=cols.map(c=>`<th>${esc(c.title)}</th>`).join("");

  const pagesHTML=(pages.length?pages:[[]]).map((pageRows,idx)=>{
    const pageNo=idx+1;
    const tbody = pageRows.length
      ? pageRows.map(r=>{
          const tds=cols.map(c=>`<td>${esc((r[c.field] ?? "").toString())}</td>`).join("");
          return `<tr>${tds}</tr>`;
        }).join("")
      : `<tr><td colspan="${cols.length}" style="text-align:center;">لا توجد بيانات</td></tr>`;

    return `
      <section class="page">
        <header class="p-header">
          <div class="h1">جامعة الإمام عبدالرحمن بن فيصل — ${esc(title)}</div>
          <div class="h2">نظام صكوك الأراضي</div>
          <div class="meta">
            <div>تاريخ الطباعة: ${esc(dt)}</div>
            <div>عدد السجلات: ${rows.length}</div>
          </div>
        </header>

        <table class="word">
          <thead><tr>${thead}</tr></thead>
          <tbody>${tbody}</tbody>
        </table>

        <footer class="p-footer">
          <div>Page ${pageNo} of ${totalPages}</div>
        </footer>
      </section>`;
  }).join("");

  return `
<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body{ font-family:"Segoe UI",Tahoma,Arial,sans-serif; color:#000; background:#fff; direction:rtl; }
  .page{ min-height: 257mm; display:flex; flex-direction:column; page-break-after: always; }
  .page:last-child{ page-break-after: auto; }
  .p-header{ margin-bottom: 8px; }
  .p-header .h1{ text-align:center; font-size: 16pt; font-weight:800; margin:0; }
  .p-header .h2{ text-align:center; font-size: 10pt; color:#333; margin-top:6px; }
  .p-header .meta{ display:flex; justify-content:space-between; font-size:10pt; color:#333; margin-top:10px; }
  table.word{ width:100%; border-collapse:collapse; table-layout:fixed; font-size:10pt; }
  table.word th, table.word td{ border:1px solid #000; padding:6px; vertical-align:top; word-wrap:break-word; }
  table.word th{ background:#c8f7c5; font-weight:800; text-align:center; }
  .p-footer{ margin-top:auto; padding-top:10px; font-size:10pt; color:#111; display:flex; justify-content:center; }
</style>
</head>
<body>
  ${pagesHTML}
  <script>window.onload=()=>window.print();</script>
</body>
</html>`;
}

/* ===== Columns (Checkbox chooser) ===== */
const ALL_COLS = [
  { field:"deedNo", title:"رقم الصك" },
  { field:"deedDate", title:"تاريخ الصك" },
  { field:"plotNo", title:"رقم القطعة" },
  { field:"planNo", title:"رقم المخطط" },
  { field:"area", title:"المساحة" },
  { field:"lat", title:"الاحداثيات (Lat)" },
  { field:"lng", title:"الاحداثيات (Lng)" },
  { field:"region", title:"المنطقة" },
  { field:"city", title:"المدينة" },
  { field:"district", title:"الحي" },
];

const COL_PREF_KEY = "iau_report_cols_v1";

function loadColPref(){
  try{
    const x=JSON.parse(localStorage.getItem(COL_PREF_KEY) || "null");
    if(!x) return ALL_COLS.map(c=>c.field); // default all
    return x;
  }catch{
    return ALL_COLS.map(c=>c.field);
  }
}
function saveColPref(fields){
  localStorage.setItem(COL_PREF_KEY, JSON.stringify(fields));
}

let table;

function buildChooser(){
  const box=$("colChooser");
  const selected=new Set(loadColPref());

  box.innerHTML = ALL_COLS.map(c=>{
    const checked = selected.has(c.field) ? "checked" : "";
    return `
      <label class="glass" style="padding:10px;border-radius:16px;display:flex;gap:10px;align-items:center;">
        <input type="checkbox" data-col="${esc(c.field)}" ${checked} style="width:18px;height:18px;">
        <span style="font-weight:950;">${esc(c.title)}</span>
      </label>`;
  }).join("");

  box.querySelectorAll("input[type=checkbox][data-col]").forEach(chk=>{
    chk.addEventListener("change",()=>{
      const fields = [...box.querySelectorAll("input[data-col]:checked")].map(x=>x.getAttribute("data-col"));
      if(fields.length===0){
        chk.checked=true;
        return alert("لا يمكن إخفاء كل الأعمدة. اختر عمودًا واحدًا على الأقل.");
      }
      saveColPref(fields);
      applyColumnVisibility(fields);
    });
  });

  applyColumnVisibility([...selected]);
}

function applyColumnVisibility(visibleFields){
  const set=new Set(visibleFields);
  ALL_COLS.forEach(c=>{
    const col = table.getColumn(c.field);
    if(!col) return;
    if(set.has(c.field)) col.show(); else col.hide();
  });
  $("rMsg").textContent = `الأعمدة الظاهرة: ${visibleFields.length}`;
}

function initTable(){
  const rows=loadData();
  table=new Tabulator("#reportsTable",{
    data: rows,
    layout:"fitColumns",
    height:"520px",
    responsiveLayout:"collapse",
    pagination:true,
    paginationSize:10,
    placeholder:"لا توجد بيانات.",
    columns: ALL_COLS.map(c=>({
      title:c.title,
      field:c.field,
      headerFilter:"input",
    }))
  });
}

(function boot(){
  $("year").textContent=new Date().getFullYear();
  initPillNav("rNav");

  if(!isLoggedIn()){
    location.href="index.html";
    return;
  }

  initTable();
  buildChooser();

  $("exportCSVBtn").addEventListener("click",()=>{
    table.download("csv","IAU_Report.csv");
  });

  $("printReportBtn").addEventListener("click",()=>{
    const visibleFields = loadColPref();
    const cols = ALL_COLS.filter(c=>visibleFields.includes(c.field)).map(c=>({field:c.field,title:c.title}));

    const activeRows = table.getData("active"); // respects filters
    const html = buildWordReportHTML(activeRows, "تقرير صكوك الأراضي", cols);
    printViaIframe(html);
  });
})();
