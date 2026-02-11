const SESSION_KEY="iau_session_v1";
const DATA_KEY="iau_deeds_v3";
const $=id=>document.getElementById(id);

const isLoggedIn=()=>localStorage.getItem(SESSION_KEY)==="1";
const loadData=()=>{ try{return JSON.parse(localStorage.getItem(DATA_KEY)||"[]")}catch{return[]} };
const esc=(s)=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");

function getParam(name){
  const u=new URL(location.href);
  return u.searchParams.get(name);
}
function earthUrl(lat,lng){ return `https://earth.google.com/web/search/${encodeURIComponent(lat)},${encodeURIComponent(lng)}`; }
function mapsUrl(lat,lng){ return `https://www.google.com/maps?q=${encodeURIComponent(lat)},${encodeURIComponent(lng)}`; }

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

const isImage=(att)=> (att?.type||"").startsWith("image/");
const isPdf=(att)=> (att?.type||"").toLowerCase()==="application/pdf";

function renderList(rows, activeId){
  const box=$("qList");
  if(!rows.length){
    box.innerHTML=`<div class="empty-box">لا توجد بيانات.</div>`;
    return;
  }
  box.innerHTML=rows.map(r=>{
    const cls=String(r.id)===String(activeId)?"q-item active":"q-item";
    return `<button class="${cls}" data-id="${esc(r.id)}" type="button">${esc(r.deedNo||"—")} — ${esc(r.city||"")} ${esc(r.district||"")}</button>`;
  }).join("");

  box.querySelectorAll("button[data-id]").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const id=btn.getAttribute("data-id");
      const u=new URL(location.href);
      u.searchParams.set("id",id);
      location.href=u.toString();
    });
  });
}

function renderDetails(r){
  $("qMeta").textContent = `رقم الصك: ${r.deedNo||"—"} | عدد المرفقات: ${(r.attachments?.length||0)}`;
  const info=[
    ["رقم الصك", r.deedNo],
    ["تاريخ الصك", r.deedDate],
    ["رقم القطعة", r.plotNo],
    ["رقم المخطط", r.planNo],
    ["المساحة", r.area],
    ["الموقع", r.location],
    ["المنطقة", r.region],
    ["المدينة", r.city],
    ["الحي", r.district],
    ["Latitude", r.lat],
    ["Longitude", r.lng],
    ["جهة الإصدار", r.issuer],
    ["المالك/الجهة", r.owner],
    ["ملاحظات", r.notes],
  ];

  $("qDetails").innerHTML = info.map(([k,v])=>`
    <div class="info-item">
      <div class="k">${esc(k)}</div>
      <div class="v">${esc(v ?? "—")}</div>
    </div>
  `).join("");

  $("openMaps").onclick=()=>{
    if(!r.lat||!r.lng) return alert("لا توجد إحداثيات.");
    open(mapsUrl(r.lat,r.lng),"_blank","noopener");
  };
  $("openEarth").onclick=()=>{
    if(!r.lat||!r.lng) return alert("لا توجد إحداثيات.");
    open(earthUrl(r.lat,r.lng),"_blank","noopener");
  };
}

function renderAttachments(r){
  const box=$("qAtts");
  const atts=r.attachments||[];
  if(!atts.length){
    box.innerHTML=`<div class="empty-box">لا توجد مرفقات لهذا السجل.</div>`;
    return;
  }

  box.innerHTML = atts.map(att=>{
    const label=esc(att.label||"مرفق");
    const name=esc(att.name||"");
    const type=esc(att.type||"");

    if(isImage(att)){
      return `
        <div class="att-card">
          <div class="att-title">${label}</div>
          <img class="att-img" src="${att.dataUrl}" alt="${label}">
          <div class="att-meta">${name}</div>
          <div class="row"><a class="btn info glow-btn" href="${att.dataUrl}" target="_blank" rel="noopener">فتح</a></div>
        </div>`;
    }

    if(isPdf(att)){
      return `
        <div class="att-card">
          <div class="att-title">${label}</div>
          <div class="att-meta">${name} — PDF</div>
          <iframe src="${att.dataUrl}" style="width:100%;height:360px;border-radius:14px;border:1px solid rgba(255,255,255,.18);background:#fff;"></iframe>
          <div class="row" style="margin-top:10px;">
            <a class="btn info glow-btn" href="${att.dataUrl}" target="_blank" rel="noopener">فتح PDF</a>
          </div>
        </div>`;
    }

    return `
      <div class="att-card">
        <div class="att-title">${label}</div>
        <div class="att-meta">${name} — ${type}</div>
        ${att.dataUrl ? `<div class="row"><a class="btn info glow-btn" href="${att.dataUrl}" target="_blank" rel="noopener">فتح</a></div>` : ""}
      </div>`;
  }).join("");
}

(function boot(){
  $("year").textContent=new Date().getFullYear();
  initPillNav("qNav");

  if(!isLoggedIn()){
    location.href="index.html";
    return;
  }

  const all=loadData();
  const q=$("qSearch");
  const clear=$("qClear");

  const idFromUrl=getParam("id");
  let active = idFromUrl ? all.find(x=>String(x.id)===String(idFromUrl)) : all[0];

  function applyFilter(){
    const term=(q.value||"").trim().toLowerCase();
    const filtered = !term ? all : all.filter(r=>{
      const blob=[r.deedNo,r.city,r.district,r.region,r.location,r.plotNo,r.planNo,r.issuer,r.owner,r.notes].join(" ").toLowerCase();
      return blob.includes(term);
    });

    if(active && !filtered.some(x=>String(x.id)===String(active.id))){
      active=filtered[0];
      if(active){
        const u=new URL(location.href);
        u.searchParams.set("id",active.id);
        history.replaceState(null,"",u.toString());
      }
    }

    renderList(filtered, active?.id);

    if(active){
      renderDetails(active);
      renderAttachments(active);
    }else{
      $("qMeta").textContent="لا يوجد سجل مطابق.";
      $("qDetails").innerHTML=`<div class="empty-box">لا يوجد بيانات.</div>`;
      $("qAtts").innerHTML=`<div class="empty-box">لا يوجد مرفقات.</div>`;
    }
  }

  q.addEventListener("input",applyFilter);
  clear.addEventListener("click",()=>{ q.value=""; applyFilter(); });

  applyFilter();
})();
