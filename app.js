// TMS v2 — multi-event, multi-category, competition formats, public microsite.
// Configure Supabase credentials below. Never expose service_role key in browser.
const SUPABASE_URL="https://lrkdjwhlcbkqtfxipkur.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_eE1NLEKY2QcxcCZaFkU_PA_yct8k3KC";
const $=s=>document.querySelector(s), uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random());
const STORE="tms-v2-data";
const state={page:"dashboard",events:[],activeEventId:null,client:null,user:null,mode:"demo",publicMode:false,publicTab:"schedule",publicCategoryId:"",headerLogo:""};
const defaultData=()=>({events:[{id:"event-demo",name:"Festival Sepak Bola Desa",slug:"festival-sepak-bola-desa",date:"",venue:"Lapangan Desa",is_public:true,format:"group_knockout",field_count:2,start_time:"07:30",match_minutes:30,break_minutes:0,categories:[{id:"cat-u10",name:"U10",age_label:"Maksimal 10 tahun",team_limit:8,format:"group_knockout"},{id:"cat-u12",name:"U12",age_label:"Maksimal 12 tahun",team_limit:8,format:"group_knockout"}],teams:[{id:"t1",name:"Garuda Muda",manager:"Panitia A",phone:"",category_id:"cat-u10",group_name:"A",paid:false},{id:"t2",name:"Satria FC",manager:"Panitia B",phone:"",category_id:"cat-u10",group_name:"A",paid:true},{id:"t3",name:"Tunas Jaya",manager:"Panitia C",phone:"",category_id:"cat-u10",group_name:"B",paid:false},{id:"t4",name:"Bintang Timur",manager:"Panitia D",phone:"",category_id:"cat-u10",group_name:"B",paid:true}],matches:[],groups:["A","B"].map(name=>({id:uid(),name}))}],players:[],payments:[]});
function load(){try{const d=JSON.parse(localStorage.getItem(STORE));if(d&&d.events)state.events=d.events;else state.events=defaultData().events;if(d?.headerLogo)state.headerLogo=d.headerLogo;}catch(e){state.events=defaultData().events;}if(!state.activeEventId||!state.events.some(e=>e.id===state.activeEventId))state.activeEventId=state.events[0]?.id||null;}
let cloudSaveQueue=Promise.resolve();
function publicProjection(e){
 return {is_public:true,header_logo:state.headerLogo||"",event:{id:e.id,name:e.name,slug:e.slug,date:e.date||"",end_date:e.end_date||e.date||"",venue:e.venue||"",is_public:true,format:e.format,field_count:e.field_count,categories:(e.categories||[]).map(c=>({id:c.id,name:c.name,age_label:c.age_label||"",format:c.format||e.format})),teams:(e.teams||[]).map(t=>({id:t.id,name:t.name,logo_url:t.logo_url||"",category_id:t.category_id,group_name:t.group_name||""})),groups:e.groups||[],referees:(e.referees||[]).filter(r=>r.active!==false).map(r=>({id:r.id,name:r.name})),matches:(e.matches||[]).map(m=>({id:m.id,category_id:m.category_id,home_team_id:m.home_team_id,away_team_id:m.away_team_id,date:m.date||"",time:m.time||"",field:m.field||"",stage:m.stage||"",group_name:m.group_name||"",status:m.status||"scheduled",home_score:m.home_score,away_score:m.away_score,referee_main:m.referee_main||"",referee_as1:m.referee_as1||"",referee_as2:m.referee_as2||"",referee_reserve:m.referee_reserve||"",events:m.events||[]}))}};
}
async function persistCloud(){
 if(!state.client||!state.user)return;
 const workspace={events:state.events,headerLogo:state.headerLogo};
 const {error}=await state.client.from("tms_workspaces").upsert({owner_id:state.user.id,data:workspace,updated_at:new Date().toISOString()},{onConflict:"owner_id"});
 if(error)throw error;
 const pages=state.events.filter(e=>e.is_public&&e.slug).map(e=>({slug:e.slug,owner_id:state.user.id,is_public:true,data:publicProjection(e),updated_at:new Date().toISOString()}));
 const del=await state.client.from("tms_public_pages").delete().eq("owner_id",state.user.id);
 if(del.error)throw del.error;
 if(pages.length){const up=await state.client.from("tms_public_pages").upsert(pages,{onConflict:"slug"});if(up.error)throw up.error;}
}

const FINANCE_CATEGORIES={income:["Biaya pendaftaran tim","Sponsor","Donasi","Penjualan tiket","Pemasukan lain-lain"],expense:["Honor wasit","Sewa lapangan","Perlengkapan","Konsumsi","Medis / P3K","Transportasi","Dokumentasi","Keamanan","Administrasi","Pengeluaran lain-lain"]};
const DEFAULT_FINANCE_ACCOUNTS=[{code:"1-100",name:"Kas",type:"Aset"},{code:"1-110",name:"Bank",type:"Aset"},{code:"3-100",name:"Saldo dana",type:"Ekuitas"},{code:"4-100",name:"Pendapatan pendaftaran",type:"Pendapatan"},{code:"4-200",name:"Sponsor dan donasi",type:"Pendapatan"},{code:"4-300",name:"Pendapatan lain-lain",type:"Pendapatan"},{code:"5-100",name:"Beban operasional",type:"Beban"},{code:"5-200",name:"Beban honor wasit",type:"Beban"},{code:"5-300",name:"Beban perlengkapan dan lapangan",type:"Beban"}];
function financeData(e=event()){if(!e)return {transactions:[],journalEntries:[],accounts:[]};e.finance=e.finance||{};e.finance.transactions=Array.isArray(e.finance.transactions)?e.finance.transactions:[];e.finance.journalEntries=Array.isArray(e.finance.journalEntries)?e.finance.journalEntries:[];e.finance.accounts=Array.isArray(e.finance.accounts)&&e.finance.accounts.length?e.finance.accounts:DEFAULT_FINANCE_ACCOUNTS.map(x=>({...x}));DEFAULT_FINANCE_ACCOUNTS.forEach(a=>{if(!e.finance.accounts.some(x=>x.code===a.code))e.finance.accounts.push({...a})});return e.finance;}
function financeMoney(v){return "Rp "+Number(v||0).toLocaleString("id-ID")}
function financeAccountFor(t){const c=String(t.category||"").toLowerCase();if(t.type==="Masuk"){if(c.includes("pendaftaran"))return "4-100";if(c.includes("sponsor")||c.includes("donasi"))return "4-200";return "4-300";}if(c.includes("wasit")||c.includes("honor"))return "5-200";if(c.includes("perlengkapan")||c.includes("lapangan"))return "5-300";return "5-100";}
function postFinanceTransaction(t){const f=financeData();if(!t||!t.id||f.journalEntries.some(j=>j.sourceTransactionId===t.id)||!(Number(t.amount)>0))return;const incoming=t.type==="Masuk",account=financeAccountFor(t);f.journalEntries.push({id:"j-"+t.id,date:t.date,number:t.receiptNo,note:t.note||t.category,debitCode:incoming?"1-100":account,creditCode:incoming?account:"1-100",amount:Number(t.amount),sourceTransactionId:t.id,createdAt:t.createdAt||new Date().toISOString()});}
function addFinanceTransaction(data){const f=financeData(),id=uid(),date=data.date||new Date().toISOString().slice(0,10);const t={id,...data,date,amount:Number(data.amount),receiptNo:data.receiptNo||`${data.type==="Masuk"?"KM":"KK"}-${date.replaceAll("-","")}-${String(Date.now()).slice(-5)}`,createdAt:new Date().toISOString()};f.transactions.push(t);postFinanceTransaction(t);return t;}
function financeReceipt(id){const t=financeData().transactions.find(x=>x.id===id);if(!t)return;const w=window.open("","_blank");if(!w){toast("Izinkan jendela cetak untuk membuat bukti transaksi.");return;}const incoming=t.type==="Masuk";w.document.write(`<!doctype html><html lang="id"><meta charset="utf-8"><title>${incoming?"Kwitansi":"Bukti Pengeluaran"}</title><style>body{font:14px Arial;padding:28px;color:#18251f}.paper{border:2px solid #365443;padding:26px;max-width:650px;margin:auto}.center{text-align:center}.line{margin:28px 0;line-height:2}.amount{font-size:22px;font-weight:bold;border:1px dashed #888;padding:14px}.sign{text-align:right;margin-top:55px}</style><body><div class="paper"><div class="center"><h2>${esc(event()?.name||"Turnamen")}</h2><div>${esc(event()?.venue||"")}</div></div><h2 class="center">${incoming?"KWITANSI PEMBAYARAN":"BUKTI PENGELUARAN"}</h2><p>No. ${esc(t.receiptNo)} <span style="float:right">${esc(t.date)}</span></p><div class="line">${incoming?"Telah diterima dari":"Telah dibayarkan kepada"}: <b>${esc(t.party||"—")}</b><br>Untuk keperluan: <b>${esc(t.note||t.category)}</b><br>Kategori: ${esc(t.category)}</div><div class="amount">${financeMoney(t.amount)}</div><div class="sign">Bendahara / Panitia<br><br><br><b>(_____________________)</b></div></div><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();}
function financePage(){const e=event(),f=financeData(e),tx=f.transactions;const income=tx.filter(t=>t.type==="Masuk").reduce((n,t)=>n+(+t.amount||0),0),expense=tx.filter(t=>t.type==="Keluar").reduce((n,t)=>n+(+t.amount||0),0);const unpaid=e.teams.filter(t=>!t.paid).length,fee=Number(e.registration_fee)||0;return `${pageHead("Keuangan Turnamen","Kelola biaya pendaftaran, pemasukan, pengeluaran, bukti transaksi, dan laporan keuangan.")}<div class="stats">${stat("Total pemasukan",financeMoney(income),"Seluruh pemasukan","＋")}${stat("Total pengeluaran",financeMoney(expense),"Seluruh pengeluaran","−")}${stat("Saldo kas",financeMoney(income-expense),"Pemasukan dikurangi pengeluaran","▤")}${stat("Pendaftaran belum lunas",unpaid+" tim",financeMoney(unpaid*fee)+" potensi tagihan","!")}</div><div class="panel"><div class="panel-head"><h3>Pengaturan biaya pendaftaran</h3><small>Biaya berlaku pada turnamen aktif</small></div><div class="inline-form"><label>Biaya pendaftaran per tim (Rp)<input id="registrationFee" type="number" min="0" step="1000" value="${fee}"></label><button class="btn btn-primary" data-act="save-registration-fee">Simpan biaya</button></div><p class="muted">Menandai tim sebagai lunas pada menu Data Tim akan otomatis mencatat pemasukan biaya pendaftaran sesuai nominal ini.</p></div><div class="panel"><div class="panel-head"><h3>Catat transaksi</h3><small>Catatan keuangan turnamen aktif</small></div><form id="financeForm" class="team-form"><div class="form-grid"><label>Tanggal<input name="date" type="date" value="${new Date().toISOString().slice(0,10)}" required></label><label>Jenis transaksi<select name="type"><option value="Masuk">Pemasukan</option><option value="Keluar">Pengeluaran</option></select></label><label>Kategori<select name="category">${[...FINANCE_CATEGORIES.income,...FINANCE_CATEGORIES.expense].map(c=>`<option>${esc(c)}</option>`).join("")}</select></label><label>Nominal (Rp)<input name="amount" type="number" min="1" step="1" required placeholder="Contoh: 500000"></label><label>Nama penyetor / penerima<input name="party" maxlength="100" placeholder="Nama tim / sponsor / penerima"></label><label>Keterangan<input name="note" maxlength="180" required placeholder="Keterangan transaksi"></label></div><div class="button-row team-form-actions"><button class="btn btn-primary" type="submit">＋ Simpan transaksi</button></div></form></div><div class="panel"><div class="panel-head"><h3>Buku kas</h3><small>${tx.length} transaksi tercatat</small></div><div class="filters"><input id="financeSearch" placeholder="Cari keterangan / pihak / nomor bukti"><select id="financeType"><option value="">Semua transaksi</option><option value="Masuk">Pemasukan</option><option value="Keluar">Pengeluaran</option></select></div><div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>No. Bukti</th><th>Jenis</th><th>Kategori</th><th>Keterangan / pihak</th><th>Nominal</th><th>Aksi</th></tr></thead><tbody id="financeRows">${financeRows(tx)}</tbody></table></div></div><div class="panel"><div class="panel-head"><h3>Jurnal umum</h3><small>Jurnal debit-kredit otomatis</small></div><div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>No. Bukti</th><th>Keterangan</th><th>Akun debit</th><th>Debit</th><th>Akun kredit</th><th>Kredit</th></tr></thead><tbody>${financeJournalRows(f)}</tbody></table></div></div><div class="panel"><div class="panel-head"><h3>Neraca saldo</h3><button class="btn btn-light" data-act="print-finance">Cetak laporan</button></div>${financeTrialBalance(f)}</div><div class="panel"><div class="panel-head"><h3>Laporan arus kas & laba rugi</h3><small>Filter periode</small></div><div class="filters"><label>Dari tanggal<input type="date" id="financeStart" value="${new Date(new Date().getFullYear(),new Date().getMonth(),1).toISOString().slice(0,10)}"></label><label>Sampai tanggal<input type="date" id="financeEnd" value="${new Date().toISOString().slice(0,10)}"></label><button class="btn btn-light" data-act="refresh-finance-report">Terapkan</button></div><div id="financeReport">${financeReport()}</div></div>`;}
function financeRows(list){return list.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(t=>`<tr><td>${esc(t.date)}</td><td>${esc(t.receiptNo||"—")}</td><td><span class="pill ${t.type==="Keluar"?"orange":"paid-pill"}">${t.type==="Masuk"?"Pemasukan":"Pengeluaran"}</span></td><td>${esc(t.category)}</td><td>${esc(t.note)}<small class="payment-date">${esc(t.party||"")}</small></td><td><b>${financeMoney(t.amount)}</b></td><td><div class="team-actions"><button class="btn btn-light" data-act="finance-receipt" data-id="${t.id}">Cetak bukti</button><button class="btn btn-danger" data-act="delete-finance" data-id="${t.id}">Hapus</button></div></td></tr>`).join("")||'<tr><td colspan="7" class="empty">Belum ada transaksi keuangan.</td></tr>';}
function financeJournalRows(f){return f.journalEntries.slice().sort((a,b)=>(a.date||"").localeCompare(b.date||"")).map(j=>{const a=f.accounts.find(x=>x.code===j.debitCode),c=f.accounts.find(x=>x.code===j.creditCode);return `<tr><td>${esc(j.date)}</td><td>${esc(j.number||"—")}</td><td>${esc(j.note||"—")}</td><td>${esc(j.debitCode)} · ${esc(a?.name||"")}</td><td>${financeMoney(j.amount)}</td><td>${esc(j.creditCode)} · ${esc(c?.name||"")}</td><td>${financeMoney(j.amount)}</td></tr>`}).join("")||'<tr><td colspan="7" class="empty">Jurnal akan muncul setelah transaksi dicatat.</td></tr>';}
function financeTrialBalance(f){const rows=f.accounts.map(a=>{const d=f.journalEntries.filter(j=>j.debitCode===a.code).reduce((n,j)=>n+(+j.amount||0),0),c=f.journalEntries.filter(j=>j.creditCode===a.code).reduce((n,j)=>n+(+j.amount||0),0);return {...a,d,c,sd:Math.max(0,d-c),sc:Math.max(0,c-d)}}).filter(a=>a.d||a.c);const debit=rows.reduce((n,a)=>n+a.sd,0),credit=rows.reduce((n,a)=>n+a.sc,0);return `<div class="table-wrap"><table><thead><tr><th>Kode</th><th>Rekening</th><th>Jenis</th><th>Total debit</th><th>Total kredit</th><th>Saldo debit</th><th>Saldo kredit</th></tr></thead><tbody>${rows.map(a=>`<tr><td>${a.code}</td><td>${esc(a.name)}</td><td>${a.type}</td><td>${financeMoney(a.d)}</td><td>${financeMoney(a.c)}</td><td>${financeMoney(a.sd)}</td><td>${financeMoney(a.sc)}</td></tr>`).join("")||'<tr><td colspan="7" class="empty">Belum ada jurnal.</td></tr>'}</tbody><tfoot><tr><th colspan="5">Total saldo</th><th>${financeMoney(debit)}</th><th>${financeMoney(credit)}</th></tr></tfoot></table></div><p class="muted">${debit===credit?'<b style="color:#16804a">Neraca saldo seimbang</b>':'<b style="color:#b42318">Neraca saldo belum seimbang</b>'}</p>`;}
function financeReport(){const f=financeData(),start=$("#financeStart")?.value||"0000-01-01",end=$("#financeEnd")?.value||"9999-12-31";const tx=f.transactions.filter(t=>t.date>=start&&t.date<=end).sort((a,b)=>a.date.localeCompare(b.date));const before=f.transactions.filter(t=>t.date<start).reduce((n,t)=>n+(t.type==="Masuk"?1:-1)*(+t.amount||0),0);const income=tx.filter(t=>t.type==="Masuk").reduce((n,t)=>n+(+t.amount||0),0),expense=tx.filter(t=>t.type==="Keluar").reduce((n,t)=>n+(+t.amount||0),0);let balance=before;const rows=tx.map(t=>{balance+=(t.type==="Masuk"?1:-1)*(+t.amount||0);return `<tr><td>${esc(t.date)}</td><td>${esc(t.category)}</td><td>${esc(t.note)}</td><td>${t.type==="Masuk"?financeMoney(t.amount):"—"}</td><td>${t.type==="Keluar"?financeMoney(t.amount):"—"}</td><td><b>${financeMoney(balance)}</b></td></tr>`}).join("");const groups=type=>[...new Set(tx.filter(t=>t.type===type).map(t=>t.category))].map(c=>({c,total:tx.filter(t=>t.type===type&&t.category===c).reduce((n,t)=>n+(+t.amount||0),0)}));return `<div class="stats">${stat("Saldo awal",financeMoney(before),"Sebelum periode","▤")}${stat("Kas masuk",financeMoney(income),"Periode terpilih","＋")}${stat("Kas keluar",financeMoney(expense),"Periode terpilih","−")}${stat("Saldo akhir",financeMoney(before+income-expense),"Saldo berjalan","✓")}</div><div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th>Masuk</th><th>Keluar</th><th>Saldo</th></tr></thead><tbody>${rows||'<tr><td colspan="6" class="empty">Tidak ada transaksi dalam periode ini.</td></tr>'}</tbody></table></div><div class="group-grid"><div><h3>Rincian pemasukan</h3>${groups("Masuk").map(x=>`<p>${esc(x.c)} <b style="float:right">${financeMoney(x.total)}</b></p>`).join("")||"—"}<b>Total: ${financeMoney(income)}</b></div><div><h3>Rincian pengeluaran</h3>${groups("Keluar").map(x=>`<p>${esc(x.c)} <b style="float:right">${financeMoney(x.total)}</b></p>`).join("")||"—"}<b>Total: ${financeMoney(expense)}</b><hr><b>${income>=expense?"Surplus":"Defisit"}: ${financeMoney(Math.abs(income-expense))}</b></div></div><p class="muted">Laporan berbasis kas. Tagihan pendaftaran yang belum lunas tidak dihitung sebagai pemasukan.</p>`;}
function bindFinancePage(){const form=$("#financeForm");if(form)form.onsubmit=ev=>{ev.preventDefault();const d=Object.fromEntries(new FormData(form));d.amount=Number(d.amount);if(!d.amount||d.amount<1){toast("Nominal harus lebih dari nol.");return;}addFinanceTransaction(d);save();render();toast("Transaksi keuangan tersimpan.");};const search=$("#financeSearch"),type=$("#financeType"),filter=()=>{const q=(search?.value||"").toLowerCase(),v=type?.value||"";$("#financeRows").innerHTML=financeRows(financeData().transactions.filter(t=>(!v||t.type===v)&&`${t.note} ${t.party} ${t.receiptNo} ${t.category}`.toLowerCase().includes(q)));};if(search)search.oninput=filter;if(type)type.onchange=filter;}


function save(){
 localStorage.setItem(STORE,JSON.stringify({events:state.events,headerLogo:state.headerLogo}));
 if(state.client&&state.user){
  cloudSaveQueue=cloudSaveQueue.then(()=>persistCloud()).then(()=>{state.cloudError=null;connection();}).catch(err=>{state.cloudError=err.message||String(err);connection();console.error("TMS cloud save:",err);});
 }
}
async function restoreCloudWorkspace(){
 if(!state.client||!state.user)return;
 const {data,error}=await state.client.from("tms_workspaces").select("data").eq("owner_id",state.user.id).maybeSingle();
 if(error)throw error;
 if(data?.data?.events){state.events=data.data.events;state.headerLogo=data.data.headerLogo||state.headerLogo;localStorage.setItem(STORE,JSON.stringify({events:state.events,headerLogo:state.headerLogo}));}
 else await persistCloud();
 if(!state.activeEventId||!state.events.some(e=>e.id===state.activeEventId))state.activeEventId=state.events[0]?.id||null;
}
async function loadPublicCloud(slug){
 if(!slug){await loadPublicIndex();return;}
 const {data,error}=await state.client.from('tms_public_pages').select('data').eq('slug',slug).eq('is_public',true).maybeSingle();
 if(error)throw error;state.events=data?.data?.event?[{...data.data.event,header_logo:data.data.header_logo||''}]:[];state.headerLogo=data?.data?.header_logo||state.headerLogo;renderPublic(slug);
}
const event=()=>state.events.find(e=>e.id===state.activeEventId);
const cat=()=>event()?.categories.find(c=>c.id===selectedCategory())||event()?.categories[0];
let categoryFilter="";
function selectedCategory(){return categoryFilter||event()?.categories[0]?.id||""}
function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2500)}
function fmtDate(d){return d?new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric"}).format(new Date(d+"T00:00:00")):"Tanggal belum ditentukan"}
function categoryName(id){return event()?.categories.find(c=>c.id===id)?.name||"Tanpa kategori"}
function team(id){return event()?.teams.find(t=>t.id===id)?.name||"TBD"}
function refereeName(id){return (event()?.referees||[]).find(r=>r.id===id)?.name||"—"}
function refereeSelect(m,role,label){const refs=(event()?.referees||[]).filter(r=>r.active!==false);return `<label class="schedule-ref-select"><span>${label}</span><select data-ref-assign="1" data-match-id="${m.id}" data-role="${role}" aria-label="${label} ${esc(team(m.home_team_id))} vs ${esc(team(m.away_team_id))}"><option value="">Belum dipilih</option>${refs.map(r=>`<option value="${r.id}" ${m["referee_"+role]===r.id?"selected":""}>${esc(r.name)}</option>`).join("")}</select></label>`}
function matchRefereeSummary(m){const names=[m.referee_main&&`Utama: ${refereeName(m.referee_main)}`,m.referee_as1&&`Asisten 1: ${refereeName(m.referee_as1)}`,m.referee_as2&&`Asisten 2: ${refereeName(m.referee_as2)}`,m.referee_reserve&&`Cadangan: ${refereeName(m.referee_reserve)}`].filter(Boolean);return names.length?names.map(esc).join(" · "):"Belum ditugaskan"}
function matchDateTime(m){return `${m.date||event()?.date||""} ${m.time||""}`.trim()}
function pageHead(title,desc,button=""){return `<div class="page-head"><div><h1>${title}</h1><p>${desc}</p></div>${button}</div>`}
function stat(label,value,foot,icon){return `<div class="stat-card"><div class="stat-icon">${icon}</div><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></div>`}
function categoryOptions(value=selectedCategory(),all=false){return `${all?'<option value="">Semua kategori</option>':""}${(event()?.categories||[]).map(c=>`<option value="${c.id}" ${c.id===value?"selected":""}>${esc(c.name)}</option>`).join("")}`}
function categorySelect(id="categoryFilter",value=selectedCategory(),all=false){return `<select id="${id}">${categoryOptions(value,all)}</select>`}
function init(){
 const params=new URLSearchParams(location.search);load();
 if(SUPABASE_URL&&SUPABASE_ANON_KEY&&window.supabase)state.client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
 if(params.has('admin')){
  state.publicMode=false;$('#adminApp').classList.add('hidden');$('#publicApp').classList.remove('hidden');renderAdminLogin();
  if(state.client)state.client.auth.getSession().then(async({data})=>{state.user=data.session?.user||null;if(state.user){try{await restoreCloudWorkspace();state.mode='online';showAdmin();}catch(err){showAdminLogin(err.message||String(err));}}});return;
 }
 state.publicMode=true;$('#adminApp').classList.add('hidden');$('#publicApp').classList.remove('hidden');
 if(params.has('public')){if(state.client)loadPublicCloud(params.get('public')).catch(err=>renderPublicIndex([],err.message||'Turnamen tidak dapat dimuat.'));else renderPublicIndex([],'Halaman publik memerlukan koneksi Supabase.');return;}
 if(state.client)loadPublicIndex().catch(err=>{console.error(err);renderPublicIndex([],'Tidak dapat memuat informasi turnamen. Periksa koneksi atau konfigurasi Supabase.');});
 else renderPublicIndex([],'Halaman publik memerlukan koneksi Supabase.');
}
function renderAdminLogin(message=''){
 const p=$('#publicApp');p.classList.remove('hidden');$('#adminApp').classList.add('hidden');
 p.innerHTML=`<main class="admin-login-screen"><section class="admin-login-card"><div class="eyebrow">AREA TERBATAS</div><h1>Login Administrator</h1><p>Masuk untuk mengelola turnamen, peserta, pembagian grup, jadwal, dan hasil pertandingan.</p><form id="publicAdminLogin"><label>Email administrator<input id="publicAdminEmail" type="email" autocomplete="username" required placeholder="admin@email.com"></label><label>Password<input id="publicAdminPassword" type="password" autocomplete="current-password" required placeholder="Masukkan password"></label><button class="btn btn-primary btn-full" type="submit">Masuk ke Panel Admin</button></form><div class="form-note" id="publicLoginMessage">${esc(message)}</div><a class="public-back-link" href="${location.pathname}">← Kembali ke informasi turnamen</a></section></main>`;
 $('#publicAdminLogin').onsubmit=async ev=>{ev.preventDefault();const msg=$('#publicLoginMessage');if(!state.client){msg.textContent='Layanan login belum dikonfigurasi. Hubungi administrator sistem.';return;}msg.textContent='Memeriksa akun...';const {data,error}=await state.client.auth.signInWithPassword({email:$('#publicAdminEmail').value.trim(),password:$('#publicAdminPassword').value});if(error){msg.textContent='Login gagal: '+error.message;return;}state.user=data.user;try{await restoreCloudWorkspace();state.mode='online';history.replaceState(null,'',location.pathname+'?admin=1');showAdmin();}catch(err){await state.client.auth.signOut();state.user=null;msg.textContent='Login berhasil, tetapi data admin gagal dimuat: '+(err.message||String(err));}};
}
function showAdmin(){state.publicMode=false;$('#publicApp').classList.add('hidden');$('#adminApp').classList.remove('hidden');$('#todayLabel').textContent=new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'short',year:'numeric'}).format(new Date());$('#year').textContent=new Date().getFullYear();bindNav();connection();render();}
function loadPublicIndex(){return state.client.from('tms_public_pages').select('slug,data').eq('is_public',true).order('updated_at',{ascending:false}).then(({data,error})=>{if(error)throw error;const pages=(data||[]).map(row=>row.data?.event?{...row.data.event,header_logo:row.data.header_logo||'',slug:row.slug}:null).filter(Boolean);state.events=pages;state.headerLogo=pages[0]?.header_logo||'';if(pages.length)renderPublic(pages[0].slug,true);else renderPublicIndex([],'Belum ada turnamen yang dipublikasikan.');});}
function renderPublicIndex(events,message=''){
 const p=$('#publicApp');p.classList.remove('hidden');$('#adminApp').classList.add('hidden');
 p.innerHTML=`<header class="public-header"><div class="eyebrow">INFORMASI RESMI TURNAMEN</div><h1>Informasi Turnamen</h1><p>Jadwal pertandingan, hasil, klasemen, dan daftar peserta.</p></header><main class="public-wrap"><div class="panel public-index-panel">${message?`<div class="empty">${esc(message)}</div>`:events.map(e=>`<a class="public-event-link" href="?public=${encodeURIComponent(e.slug)}"><b>${esc(e.name)}</b><span>${esc(e.venue||'Lokasi belum diumumkan')} · ${fmtDate(e.date)}${e.end_date&&e.end_date!==e.date?" – "+fmtDate(e.end_date):""}</span><small>${(e.categories||[]).length} kategori · ${(e.teams||[]).length} tim · ${(e.matches||[]).length} pertandingan</small></a>`).join('')}</div></main><footer class="public-footer">Informasi resmi penyelenggara · Tournament Management System <a href="?admin=1" class="admin-entry-link">Login Administrator</a></footer>`;
}
function connection(){
 const label=state.cloudError?"Gagal sinkronisasi":state.mode==="online"?"Supabase · Tersinkron":"Mode Demo · Browser";
 $("#connectionText").textContent=label;
 $("#connectionDot").parentElement.classList.toggle("online",state.mode==="online"&&!state.cloudError);
 $("#authButton").textContent=state.user?"Keluar":"Koneksi Supabase";
 const active=$("#activeEventLabel");if(active)active.textContent=event()?.name||"Belum ada turnamen";
}
function bindNav(){document.querySelectorAll(".nav-link").forEach(b=>b.onclick=()=>go(b.dataset.page));$("#mobileMenu").onclick=()=>$("#sidebar").classList.toggle("open");$("#authButton").onclick=authClick;$("#loginBtn").onclick=()=>auth("login");$("#signupBtn").onclick=()=>auth("signup");}
function go(p){state.page=p;document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===p));$("#pageTitle").textContent=({dashboard:"Dashboard",tournaments:"Daftar Turnamen",categories:"Kategori",teams:"Data Tim",groups:"Pembagian Grup",schedule:"Jadwal & Hasil",standings:"Klasemen",referees:"Manajemen Wasit",finance:"Keuangan",reports:"Laporan",settings:"Pengaturan"})[p];$("#sidebar").classList.remove("open");render();}
function render(){if(!event()&&state.page!=="tournaments"){state.page="tournaments"}const c=$("#pageContent");const pages={dashboard:dashboardPage,tournaments:tournamentsPage,categories:categoriesPage,teams:teamsPage,groups:groupsPage,schedule:schedulePage,standings:standingsPage,referees:refereesPage,finance:financePage,reports:reportsPage,settings:settingsPage};c.innerHTML=pages[state.page]();connection();bindPage();if(state.page==="finance")bindFinancePage();}
function dashboardPage(){const e=event();if(!e)return tournamentsPage();const ms=e.matches||[],done=ms.filter(m=>m.status==="finished").length,live=ms.filter(m=>m.status==="live").length;return `${pageHead("Dashboard turnamen","Ringkasan operasional dan aktivitas kompetisi.",'<button class="btn btn-primary" data-goto="tournaments">＋ Buat turnamen</button>')}<div class="stats">${stat("Kategori",e.categories.length,"Kategori aktif","▦")}${stat("Tim peserta",e.teams.length,"Seluruh kategori","♧")}${stat("Pertandingan",ms.length,"Semua babak","⚽")}${stat("Selesai / Live",done+" / "+live,"Hasil pertandingan","✓")}</div><div class="dashboard-grid"><div class="panel"><div class="panel-head"><h3>Informasi turnamen aktif</h3><span class="pill">${e.is_public?"Publik":"Privat"}</span></div><h2 style="font:800 19px Manrope;margin:0 0 8px">${esc(e.name)}</h2><p class="muted">${esc(e.venue||"Venue belum diatur")} · ${fmtDate(e.date)}</p><p class="muted">Format default: ${formatLabel(e.format)} · ${e.field_count} lapangan</p><button class="btn btn-light" data-goto="settings">Pengaturan turnamen</button></div><div class="panel"><div class="panel-head"><h3>Akses cepat</h3></div><div class="quick-grid"><button class="quick" data-goto="teams"><b>＋ Daftarkan tim</b><span>Peserta dan official</span></button><button class="quick" data-goto="groups"><b>⚄ Undian grup</b><span>Kelola pembagian grup</span></button><button class="quick" data-goto="schedule"><b>◷ Buat jadwal</b><span>Generate pertandingan</span></button><button class="quick" data-goto="reports"><b>▧ Laporan</b><span>Rekap dan cetak</span></button></div></div></div><div class="panel"><div class="panel-head"><h3>Aktivitas pertandingan terbaru</h3><button class="btn btn-light" data-goto="schedule">Semua pertandingan</button></div>${ms.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,6).map(matchCard).join("")||'<div class="empty">Belum ada jadwal. Buat jadwal pada menu Jadwal & Hasil.</div>'}</div>`}
function formatLabel(f){return ({group_knockout:"Grup + Gugur",round_robin:"Setengah Kompetisi",knockout:"Sistem Gugur"})[f]||"Pilih format"}
function tournamentsPage(){return `${pageHead("Daftar Turnamen","Satu akun dapat mengelola banyak event dan setiap event memiliki kategori serta data terpisah.",'<button class="btn btn-primary" data-act="create-event">＋ Buat turnamen</button>')}<div id="eventFormHost"></div><div class="group-grid">${state.events.map(e=>`<div class="panel"><div class="panel-head"><span class="pill">${e.is_public?"Publik":"Privat"}</span><span class="muted">${fmtDate(e.date)}${e.end_date&&e.end_date!==e.date?" – "+fmtDate(e.end_date):""}</span></div><h3 style="font:800 16px Manrope">${esc(e.name)}</h3><p class="muted">${esc(e.venue||"Lokasi belum diatur")}</p><p class="muted">${e.categories.length} kategori · ${e.teams.length} tim · ${e.matches.length} pertandingan</p><div class="button-row"><button class="btn ${e.id===state.activeEventId?"btn-primary":"btn-light"}" data-act="activate-event" data-id="${e.id}">${e.id===state.activeEventId?"Turnamen aktif":"Kelola turnamen"}</button><button class="btn btn-light" data-act="public-link" data-id="${e.id}">Lihat publik</button><button class="btn btn-danger" data-act="delete-event" data-id="${e.id}">Hapus</button></div></div>`).join("")||'<div class="empty">Belum ada turnamen.</div>'}</div>`}
function categoriesPage(){const e=event();return `${pageHead("Kategori Peserta","Kelola kategori usia, senior, putri, dan kelas kompetisi langsung di halaman ini.",'<button class="btn btn-primary" data-act="new-category-form">＋ Formulir kategori baru</button>')}
<div class="panel team-form-panel" id="categoryFormPanel">
 <div class="panel-head"><div><h3 id="categoryFormTitle">Formulir Kategori Peserta</h3><small>Semua kolom diisi langsung di halaman, tanpa popup browser.</small></div><span class="pill">Formulir halaman</span></div>
 <form id="categoryForm" class="team-form">
  <input type="hidden" id="categoryEditId">
  <div class="form-grid">
   <label>Nama kategori *<input id="categoryName" required maxlength="80" placeholder="Contoh: U10 / Senior Putri"></label>
   <label>Keterangan usia / kelas<input id="categoryAge" maxlength="120" placeholder="Contoh: Maksimal 10 tahun"></label>
   <label>Batas jumlah tim<input id="categoryLimit" type="number" min="0" value="0"><small class="muted">Isi 0 jika tidak dibatasi.</small></label>
   <label>Format kompetisi<select id="categoryFormat">${formatOptions(e.format)}</select></label>
  </div>
  <div class="button-row team-form-actions">
   <button class="btn btn-primary" type="submit" id="categorySaveButton">Simpan kategori</button>
   <button class="btn btn-light" type="button" id="categoryCancelButton">Kosongkan formulir</button>
  </div>
 </form>
</div>
<div class="panel"><div class="panel-head"><h3>Daftar Kategori</h3><small>${e.categories.length} kategori</small></div><div class="table-wrap"><table><thead><tr><th>Kategori</th><th>Keterangan usia/kelas</th><th>Batas tim</th><th>Format kompetisi</th><th>Jumlah tim</th><th>Aksi</th></tr></thead><tbody>${e.categories.map(c=>`<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.age_label||"-")}</td><td>${c.team_limit||"—"}</td><td>${formatLabel(c.format||e.format)}</td><td>${e.teams.filter(t=>t.category_id===c.id).length}</td><td><button class="btn btn-light" data-act="edit-category" data-id="${c.id}">Edit</button> <button class="btn btn-danger" data-act="delete-category" data-id="${c.id}">Hapus</button></td></tr>`).join("")||'<tr><td colspan="6" class="empty">Tambahkan kategori terlebih dahulu.</td></tr>'}</tbody></table></div></div>`}
function teamsPage(){const e=event();return `${pageHead("Data Tim","Pendaftaran peserta per kategori, informasi official, dan status administrasi.",'<button class="btn btn-primary" data-act="add-team">＋ Formulir tim baru</button>')}
<div class="panel team-form-panel" id="teamFormPanel">
 <div class="panel-head"><div><h3 id="teamFormTitle">Formulir Pendaftaran Tim</h3><small>Isi data tim langsung pada halaman ini, tanpa popup.</small></div><span class="pill">Formulir halaman</span></div>
 <form id="teamForm" class="team-form">
  <input type="hidden" id="teamEditId">
  <div class="form-grid">
   <label>Nama tim *<input id="teamName" required maxlength="100" placeholder="Contoh: Garuda Muda"></label>
   <label>Kategori peserta *<select id="teamCategorySelect" required>${categoryOptions(e.categories[0]?.id||"",false)}</select></label>
   <label>Manager / Official<input id="teamManager" maxlength="100" placeholder="Nama manager atau official"></label>
   <label>Nomor kontak<input id="teamPhone" maxlength="40" placeholder="Nomor WhatsApp / telepon"></label>
   <label class="team-logo-field">Logo tim
    <input id="teamLogoInput" type="file" accept="image/png,image/jpeg,image/webp">
    <small class="muted">PNG, JPG, atau WebP · maksimal 2 MB. Logo akan disimpan bersama data tim.</small>
    <span class="team-logo-preview-wrap"><img id="teamLogoPreview" class="team-logo-preview hidden" alt="Pratinjau logo tim"><span id="teamLogoEmpty" class="team-logo-empty">Belum ada logo</span></span>
    <button class="btn btn-light" type="button" id="removeTeamLogo">Hapus logo</button>
   </label>
  </div>
  <div class="form-note" id="teamCategoryNote">Pilih nama kategori. ID kategori akan dihubungkan otomatis oleh sistem.</div>
  <div class="button-row team-form-actions">
   <button class="btn btn-primary" type="submit" id="teamSaveButton">Simpan tim</button>
   <button class="btn btn-light" type="button" id="teamCancelButton">Kosongkan formulir</button>
  </div>
 </form>
</div>
<div class="panel"><div class="panel-head"><h3>Daftar Tim Terdaftar</h3><small>${e.teams.length} tim</small></div><div class="payment-summary"><div class="payment-stat"><span>Total Tim</span><b>${e.teams.length}</b></div><div class="payment-stat paid"><span>Sudah Lunas</span><b>${e.teams.filter(t=>t.paid===true).length}</b></div><div class="payment-stat unpaid"><span>Belum Lunas</span><b>${e.teams.filter(t=>t.paid!==true).length}</b></div></div><div class="filters"><input id="teamSearch" placeholder="Cari nama tim"><select id="teamCategory">${categoryOptions("",true)}</select><select id="teamPayment"><option value="">Semua status biaya</option><option value="paid">Lunas</option><option value="unpaid">Belum Lunas</option></select></div><div class="table-wrap"><table><thead><tr><th>No</th><th>Logo</th><th>Nama Tim</th><th>Kategori</th><th>Grup</th><th>Manager / Official</th><th>Kontak</th><th>Biaya</th><th>Aksi</th></tr></thead><tbody id="teamRows">${teamRows(e.teams)}</tbody></table></div></div>`}
function teamRows(arr){return arr.map((t,i)=>`<tr><td>${i+1}</td><td>${t.logo_url?`<img class="team-table-logo" src="${esc(t.logo_url)}" alt="Logo ${esc(t.name)}">`:'<span class="team-table-logo-placeholder">—</span>'}</td><td><b>${esc(t.name)}</b></td><td>${esc(categoryName(t.category_id))}</td><td>${esc(t.group_name||"Belum diundi")}</td><td>${esc(t.manager||"-")}</td><td>${esc(t.phone||"-")}</td><td><span class="pill ${t.paid===true?"paid-pill":"orange"}">${t.paid===true?"Lunas":"Belum Lunas"}</span>${t.paid_at?`<small class="payment-date"> ${esc(new Date(t.paid_at).toLocaleDateString("id-ID"))}</small>`:""}</td><td><div class="team-actions"><button class="btn btn-light" data-act="edit-team" data-id="${t.id}">Edit</button><button class="btn ${t.paid===true?"btn-unpaid":"btn-paid"}" data-act="${t.paid===true?"mark-unpaid":"mark-paid"}" data-id="${t.id}">${t.paid===true?"Batalkan Lunas":"Tandai Lunas"}</button><button class="btn btn-danger" data-act="delete-team" data-id="${t.id}">Hapus</button></div></td></tr>`).join("")||'<tr><td colspan="9" class="empty">Belum ada tim terdaftar.</td></tr>'}
function groupsPage(){const e=event(),c=cat(),cid=selectedCategory(),teams=e.teams.filter(t=>t.category_id===cid);const names=[...new Set([...(e.groups||[]).map(g=>g.name),...teams.map(t=>t.group_name).filter(Boolean)])];return `${pageHead("Pembagian Grup","Undi otomatis atau tentukan grup setiap tim secara manual.",'<button class="btn btn-primary" data-act="draw-groups">⚄ Undi kategori</button>')}<div class="panel"><div class="filters"><label class="muted">Pilih kategori</label>${categorySelect()}</div><div class="notice">Anda dapat mengundi tim secara otomatis atau memilih grup secara manual untuk setiap tim.</div><div class="group-grid">${names.map(name=>{const members=teams.filter(t=>t.group_name===name);return `<div class="group-card"><div class="group-title">GRUP ${esc(name)}</div>${members.map(t=>`<div class="group-team"><span>${esc(t.name)}</span><small>${esc(t.manager||"")}</small></div>`).join("")||'<div class="empty">Belum ada tim di grup ini</div>'}</div>`}).join("")||'<div class="empty">Belum ada grup untuk kategori ini.</div>'}</div></div><div class="panel"><div class="panel-head"><h3>Input pembagian grup manual</h3><small>${c?esc(c.name):"Pilih kategori"}</small></div><div class="inline-form"><label>Nama grup baru <input id="manualGroupName" maxlength="24" placeholder="Contoh: A atau Grup 1"></label><button class="btn btn-light" data-act="add-manual-group">＋ Tambah grup</button></div><div class="table-wrap"><table><thead><tr><th>Nama Tim</th><th>Grup saat ini</th><th>Atur grup</th></tr></thead><tbody>${teams.map(t=>`<tr><td><b>${esc(t.name)}</b></td><td>${esc(t.group_name||"Belum ditentukan")}</td><td><select class="manual-team-group" data-team-id="${t.id}"><option value="">Belum ditentukan</option>${names.map(n=>`<option value="${esc(n)}" ${t.group_name===n?"selected":""}>Grup ${esc(n)}</option>`).join("")}</select></td></tr>`).join("")||'<tr><td colspan="3" class="empty">Belum ada tim pada kategori ini.</td></tr>'}</tbody></table></div><div class="inline-form"><label>Jumlah grup untuk undian otomatis <input id="groupCount" type="number" min="1" max="16" value="${Math.max(1,Math.ceil(teams.length/4))}" style="width:110px"></label><button class="btn btn-light" data-act="make-groups">Buat struktur grup</button></div></div>`}
function schedulePage(){const e=event();return `${pageHead("Jadwal & Hasil","Generator fixture, penjadwalan lapangan, penugasan wasit langsung, input skor, dan status pertandingan. Jika daftar wasit kosong, tambahkan dahulu melalui menu Manajemen Wasit.",'<div class="button-row"><button class="btn btn-light" data-act="download-schedule">⬇ Download jadwal PDF</button><button class="btn btn-primary" data-act="generate-schedule">⚡ Generate jadwal</button></div>')}<div id="matchFormHost"></div><div id="scoreFormHost"></div><div class="panel"><div class="filters"><label class="muted">Kategori</label>${categorySelect("scheduleCategory","",true)}<select id="scheduleStage"><option value="">Semua babak</option><option>Penyisihan</option><option>Perempat Final</option><option>Semifinal</option><option>Perebutan Juara 3</option><option>Final</option><option>Semifinal</option><option>Perempat Final</option><option>Babak 2</option><option>Babak 4</option><option>Babak 8</option><option>Babak 16</option><option>Setengah Kompetisi</option></select><select id="scheduleStatus"><option value="">Semua status</option><option value="scheduled">Terjadwal</option><option value="live">Live</option><option value="finished">Selesai</option></select><button class="btn btn-light" data-act="add-match">＋ Manual</button></div><div class="table-wrap"><table><thead><tr><th>Tanggal / Jam</th><th>Kategori</th><th>Lapangan</th><th>Babak</th><th>Pertandingan</th><th>Perangkat Wasit</th><th>Skor</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="matchRows">${matchRows(e.matches)}</tbody></table></div></div>`}
function filteredMatchesForSchedule(){const e=event(),c=$("#scheduleCategory")?.value||"",st=$("#scheduleStage")?.value||"",status=$("#scheduleStatus")?.value||"";return e.matches.filter(m=>(!c||m.category_id===c)&&(!st||m.stage===st)&&(!status||m.status===status));}
function matchRows(arr){return arr.map(m=>`<tr><td><b>${esc(m.date||"-")}</b><br>${esc(m.time||"-")}</td><td>${esc(categoryName(m.category_id))}</td><td>${esc(m.field||"-")}</td><td>${esc(m.stage||"-")}</td><td><b>${esc(team(m.home_team_id))}</b> vs <b>${esc(team(m.away_team_id))}</b></td><td class="schedule-ref-cell">${refereeSelect(m,"main","Utama")}${refereeSelect(m,"as1","Asisten 1")}${refereeSelect(m,"as2","Asisten 2")}${refereeSelect(m,"reserve","Cadangan")}</td><td>${m.home_score??"-"} : ${m.away_score??"-"}</td><td><span class="pill ${m.status==="finished"?"":"orange"}">${m.status==="finished"?"Selesai":m.status==="live"?"Live":m.status==="bye"?"Bye":m.status==="pending"?"Menunggu":"Terjadwal"}</span></td><td>${m.status==="pending"||m.status==="bye"?"<span class=\"muted\">Belum dapat dimainkan</span>":`<button class="btn btn-light" data-act="score-match" data-id="${m.id}">Skor & Statistik</button>`} <button class="btn btn-danger" data-act="delete-match" data-id="${m.id}">Hapus</button></td></tr>`).join("")||'<tr><td colspan="9" class="empty">Belum ada jadwal pertandingan.</td></tr>'}
function matchCard(m){return `<div class="match-card"><div class="match-time">${esc(m.time||"TBA")}<br>${esc(m.field||"Lapangan")}</div><div><div class="match-teams">${esc(team(m.home_team_id))} <span class="muted">vs</span> ${esc(team(m.away_team_id))}</div><div class="match-meta">${esc(categoryName(m.category_id))} · ${esc(m.stage)}</div></div><div class="score">${m.status==="finished"?`${m.home_score} - ${m.away_score}`:"—"}</div></div>`}
function refereesPage(){
 const e=event();e.referees=e.referees||[];const refs=e.referees;
 const assigned=(e.matches||[]).filter(m=>m.referee_main||m.referee_as1||m.referee_as2||m.referee_reserve).length;
 const paid=(e.matches||[]).filter(m=>m.referee_paid).reduce((n,m)=>n+(Number(m.referee_fee)||0),0);
 return `${pageHead("Manajemen Wasit","Database perangkat pertandingan, penugasan, honorarium, dan status pembayaran.",'<button class="btn btn-light" onclick="window.print()">Cetak rekap</button>')}
 <div class="stats">${stat("Wasit terdaftar",refs.length,"Data aktif dan nonaktif","♙")}${stat("Pertandingan",e.matches.length,"Dalam turnamen","⚽")}${stat("Sudah ditugaskan",assigned,"Memiliki perangkat wasit","✓")}${stat("Honor dibayarkan",money(paid),"Akumulasi pembayaran","Rp")}</div>
 <div class="panel team-form-panel"><div class="panel-head"><div><h3 id="refereeFormTitle">Formulir Data Wasit</h3><small>Tambahkan wasit yang dapat ditugaskan pada pertandingan.</small></div></div>
 <form id="refereeForm" class="team-form"><input type="hidden" name="id" id="refereeEditId"><div class="form-grid">
 <label>Nama lengkap *<input name="name" id="refereeName" required maxlength="100" placeholder="Nama wasit"></label>
 <label>Nomor HP<input name="phone" id="refereePhone" maxlength="40" placeholder="08xxxxxxxxxx"></label>
 <label>Asal / wilayah<input name="region" id="refereeRegion" maxlength="100" placeholder="Desa / kecamatan"></label>
 <label>Lisensi / tingkat<input name="license" id="refereeLicense" maxlength="80" placeholder="Contoh: C3 / lokal"></label>
 <label>Status<select name="active" id="refereeActive"><option value="true">Aktif</option><option value="false">Nonaktif</option></select></label>
 </div><div class="button-row team-form-actions"><button class="btn btn-primary" type="submit">Simpan wasit</button><button class="btn btn-light" type="button" data-act="reset-referee">Kosongkan</button></div></form></div>
 <div class="panel"><div class="panel-head"><h3>Daftar Wasit</h3><small>${refs.length} orang</small></div><div class="table-wrap"><table><thead><tr><th>No</th><th>Nama</th><th>Kontak</th><th>Wilayah</th><th>Lisensi</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${refs.map((r,i)=>`<tr><td>${i+1}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.phone||"-")}</td><td>${esc(r.region||"-")}</td><td>${esc(r.license||"-")}</td><td><span class="pill ${r.active===false?"orange":"paid-pill"}">${r.active===false?"Nonaktif":"Aktif"}</span></td><td><div class="team-actions"><button class="btn btn-light" data-act="edit-referee" data-id="${r.id}">Edit</button><button class="btn btn-danger" data-act="delete-referee" data-id="${r.id}">Hapus</button></div></td></tr>`).join("")||'<tr><td colspan="7" class="empty">Belum ada data wasit.</td></tr>'}</tbody></table></div></div>
 <div class="panel"><div class="panel-head"><h3>Penugasan Wasit per Pertandingan</h3><small>${e.matches.length} pertandingan</small></div><p class="muted">Pilih perangkat wasit untuk setiap pertandingan. Satu wasit tidak dapat mengisi lebih dari satu posisi dalam pertandingan yang sama.</p><div class="table-wrap"><table><thead><tr><th>Waktu / Lapangan</th><th>Pertandingan</th><th>Wasit Utama</th><th>Asisten 1</th><th>Asisten 2</th><th>Cadangan</th><th>Honor (Rp)</th><th>Pembayaran</th></tr></thead><tbody>${e.matches.slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(m=>`<tr><td>${esc(m.date||e.date||"-")}<br>${esc(m.time||"-")} · ${esc(m.field||"-")}</td><td><b>${esc(team(m.home_team_id))} vs ${esc(team(m.away_team_id))}</b><br><small>${esc(m.stage||"")} · ${esc(categoryName(m.category_id))}</small></td>${["main","as1","as2","reserve"].map(role=>`<td><select data-ref-assign="1" data-match-id="${m.id}" data-role="${role}" aria-label="${role}"><option value="">— Pilih —</option>${refs.filter(r=>r.active!==false).map(r=>`<option value="${r.id}" ${m["referee_"+role]===r.id?"selected":""}>${esc(r.name)}</option>`).join("")}</select></td>`).join("")}<td><input class="ref-honor-input" type="number" min="0" step="1000" value="${Number(m.referee_fee)||0}" data-match-id="${m.id}" aria-label="Honor"></td><td><label class="ref-paid"><input type="checkbox" data-ref-paid="${m.id}" ${m.referee_paid?"checked":""}> Lunas</label></td></tr>`).join("")||'<tr><td colspan="8" class="empty">Tambahkan pertandingan terlebih dahulu pada menu Jadwal & Hasil.</td></tr>'}</tbody></table></div><div class="button-row" style="margin-top:14px"><button class="btn btn-primary" data-act="save-referee-fees">Simpan honor & pembayaran</button></div></div>
 <div class="panel"><div class="panel-head"><h3>Rekap Honorarium</h3></div><div class="table-wrap"><table><thead><tr><th>Wasit</th><th>Jumlah penugasan</th><th>Total honor</th><th>Sudah dibayar</th><th>Belum dibayar</th></tr></thead><tbody>${refs.map(r=>{const ms=e.matches.filter(m=>[m.referee_main,m.referee_as1,m.referee_as2,m.referee_reserve].includes(r.id));const total=ms.reduce((n,m)=>n+(Number(m.referee_fee)||0),0),done=ms.filter(m=>m.referee_paid).reduce((n,m)=>n+(Number(m.referee_fee)||0),0);return `<tr><td><b>${esc(r.name)}</b></td><td>${ms.length}</td><td>${money(total)}</td><td>${money(done)}</td><td>${money(total-done)}</td></tr>`}).join("")||'<tr><td colspan="5" class="empty">Belum ada data wasit.</td></tr>'}</tbody></table></div></div>`;
}
function money(v){return "Rp "+Number(v||0).toLocaleString("id-ID")}
function saveRefereeForm(ev){ev.preventDefault();const e=event(),f=new FormData(ev.currentTarget),id=String(f.get("id")||""),data={name:String(f.get("name")||"").trim(),phone:String(f.get("phone")||"").trim(),region:String(f.get("region")||"").trim(),license:String(f.get("license")||"").trim(),active:f.get("active")==="true"};if(!data.name){toast("Nama wasit wajib diisi.");return;}e.referees=e.referees||[];const r=e.referees.find(x=>x.id===id);if(r)Object.assign(r,data);else e.referees.push({id:uid(),...data});save();render();toast(r?"Data wasit diperbarui.":"Wasit berhasil ditambahkan.");}
function bindRefereeAssignments(){document.querySelectorAll("[data-ref-assign]").forEach(sel=>sel.onchange=()=>assignMatchReferee(sel.dataset.matchId,sel.dataset.role,sel.value));}
function assignMatchReferee(matchId,role,refId){const e=event(),m=e.matches.find(x=>x.id===matchId);if(!m)return;const key="referee_"+role;if(refId&&["main","as1","as2","reserve"].some(r=>r!==role&&m["referee_"+r]===refId)){toast("Wasit yang sama tidak boleh mengisi dua posisi dalam satu pertandingan.");render();return;}m[key]=refId||"";save();toast("Penugasan wasit diperbarui dan tersimpan pada jadwal pertandingan.");}
function standingsFor(categoryId,groupName){const e=event(),category=e.categories.find(c=>c.id===categoryId),fmt=category?.format||e.format,eligible=fmt==="round_robin"?["Setengah Kompetisi","Penyisihan"]:["Penyisihan"];return e.teams.filter(t=>t.category_id===categoryId&&(!groupName||t.group_name===groupName)).map(t=>{const r={id:t.id,name:t.name,played:0,w:0,d:0,l:0,gf:0,ga:0,points:0};e.matches.filter(m=>m.category_id===categoryId&&m.status==="finished"&&eligible.includes(m.stage)&&(!groupName||m.group_name===groupName)&&(m.home_team_id===t.id||m.away_team_id===t.id)).forEach(m=>{const home=m.home_team_id===t.id,a=Number(m.home_score),b=Number(m.away_score);if(!Number.isFinite(a)||!Number.isFinite(b))return;r.played++;r.gf+=home?a:b;r.ga+=home?b:a;if(a===b){r.d++;r.points++;}else if((home&&a>b)||(!home&&b>a)){r.w++;r.points+=3;}else r.l++;});r.gd=r.gf-r.ga;return r;}).sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||b.w-a.w||a.name.localeCompare(b.name));}
function standingsPage(){const e=event();return `${pageHead("Klasemen","Perhitungan otomatis dari pertandingan selesai. Tie-break: poin, selisih gol, gol memasukkan, menang, lalu nama tim.",'<button class="btn btn-light" onclick="window.print()">Cetak klasemen</button>')}<div class="panel"><div class="filters"><label class="muted">Kategori</label>${categorySelect("standingCategory","",true)}</div><div id="standingContent">${standingsHtml($("#standingCategory")?.value||"")}</div></div>`}
function standingsHtml(filter){const e=event(),cats=filter?[e.categories.find(c=>c.id===filter)].filter(Boolean):e.categories;return cats.map(c=>{if((c.format||e.format)==="knockout")return `<h3 style="font:800 14px Manrope;margin:12px 0">${esc(c.name)}</h3><div class="panel"><p class="muted">Format sistem gugur tidak menggunakan klasemen. Posisi tim ditentukan melalui bracket dan hasil pertandingan.</p></div>`;const groups=[...new Set(e.teams.filter(t=>t.category_id===c.id).map(t=>t.group_name).filter(Boolean))];const byGroup=groups.length?groups:[null];return `<h3 style="font:800 14px Manrope;margin:12px 0">${esc(c.name)}</h3><div class="group-grid">${byGroup.map(g=>{const rows=standingsFor(c.id,g);return `<div class="panel"><div class="panel-head"><b>${g?"Grup "+esc(g):"Klasemen kategori"}</b></div><div class="table-wrap"><table><thead><tr><th>#</th><th>Tim</th><th>MP</th><th>M</th><th>S</th><th>K</th><th>GM</th><th>GK</th><th>SG</th><th>Poin</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${i+1}</td><td><b>${esc(r.name)}</b></td><td>${r.played}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td>${r.gf}</td><td>${r.ga}</td><td>${r.gd}</td><td><b>${r.points}</b></td></tr>`).join("")||'<tr><td colspan="10" class="empty">Belum ada tim.</td></tr>'}</tbody></table></div></div>`}).join("")}</div>`}).join("")||'<div class="empty">Belum ada kategori.</div>'}
function reportsPage(){const e=event();const paid=e.teams.filter(t=>t.paid).length;return `${pageHead("Laporan Turnamen","Rekap administrasi peserta, pembayaran, dan hasil pertandingan.",'<button class="btn btn-primary" onclick="window.print()">Cetak / Simpan PDF</button>')}<div class="stats">${stat("Total peserta",e.teams.length,"Tim terdaftar","♧")}${stat("Sudah lunas",paid,"Tim","✓")}${stat("Belum lunas",e.teams.length-paid,"Tim","!")}${stat("Pertandingan selesai",e.matches.filter(m=>m.status==="finished").length,"Laporan hasil","⚽")}</div><div class="panel"><div class="panel-head"><h3>Rekap peserta per kategori</h3></div><div class="table-wrap"><table><thead><tr><th>Kategori</th><th>Jumlah tim</th><th>Lunas</th><th>Belum lunas</th></tr></thead><tbody>${e.categories.map(c=>{const ts=e.teams.filter(t=>t.category_id===c.id);return `<tr><td><b>${esc(c.name)}</b></td><td>${ts.length}</td><td>${ts.filter(t=>t.paid).length}</td><td>${ts.filter(t=>!t.paid).length}</td></tr>`}).join("")}</tbody></table></div></div><div class="panel"><div class="panel-head"><h3>Rekap hasil pertandingan</h3></div><div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Kategori</th><th>Babak</th><th>Pertandingan</th><th>Skor</th></tr></thead><tbody>${e.matches.filter(m=>m.status==="finished").map(m=>`<tr><td>${esc(m.date||"-")}</td><td>${esc(categoryName(m.category_id))}</td><td>${esc(m.stage)}</td><td>${esc(team(m.home_team_id))} vs ${esc(team(m.away_team_id))}</td><td><b>${m.home_score} - ${m.away_score}</b></td></tr>`).join("")||'<tr><td colspan="5" class="empty">Belum ada hasil.</td></tr>'}</tbody></table></div></div>`}
function settingsPage(){const e=event();return `${pageHead("Pengaturan Turnamen","Atur identitas, format default, lapangan, dan akses halaman publik.")}<div class="settings-grid"><div class="panel"><div class="panel-head"><h3>Identitas event</h3></div><label>Nama turnamen<input id="evName" value="${esc(e.name)}"></label><label>Tanggal mulai<input id="evDate" type="date" value="${esc(e.date||"")}"></label><label>Tanggal selesai<input id="evEndDate" type="date" value="${esc(e.end_date||e.date||"")}"></label><label>Lokasi / venue<input id="evVenue" value="${esc(e.venue||"")}"></label><label>Format default<select id="evFormat">${formatOptions(e.format)}</select></label><button class="btn btn-primary" data-act="save-settings">Simpan identitas</button></div><div class="panel"><div class="panel-head"><h3>Teknis pertandingan</h3></div><label>Jumlah lapangan<input id="evFields" type="number" min="1" value="${e.field_count||2}"></label><label>Jam mulai harian<input id="evStart" type="time" value="${e.start_time||"07:30"}"></label><label>Batas akhir pertandingan harian<input id="evDayEnd" type="time" value="${e.day_end_time||"18:00"}"></label><label>Durasi pertandingan (menit)<input id="evMinutes" type="number" min="5" value="${e.match_minutes||30}"></label><label>Jeda antar slot (menit)<input id="evBreak" type="number" min="0" value="${e.break_minutes||0}"></label><button class="btn btn-light" data-act="save-settings">Simpan teknis</button></div></div><div class="panel"><div class="panel-head"><h3>Halaman publik</h3><span class="pill">${e.is_public?"Aktif":"Nonaktif"}</span></div><p class="muted">Halaman publik dapat menampilkan jadwal, skor, kategori, dan klasemen tanpa login. Jangan tampilkan nomor telepon pribadi atau dokumen pemain di halaman publik.</p><label><input id="evPublic" type="checkbox" ${e.is_public?"checked":""} style="width:auto"> Aktifkan halaman publik</label><label>Alamat publik / slug<input id="evSlug" value="${esc(e.slug)}"></label><div class="button-row"><button class="btn btn-primary" data-act="save-settings">Simpan publikasi</button><button class="btn btn-light" data-act="copy-public">Salin tautan publik</button></div><p class="muted" style="font-size:10px">Contoh URL: ${esc(location.origin+location.pathname)}?public=${esc(e.slug)}</p></div>`}
function handleHeaderLogo(ev){
 const file=ev.target.files?.[0];if(!file)return;
 if(!["image/png","image/jpeg"].includes(file.type)){toast("Format logo harus PNG atau JPG.");ev.target.value="";return;}
 if(file.size>2*1024*1024){toast("Ukuran logo maksimal 2 MB.");ev.target.value="";return;}
 const reader=new FileReader();reader.onload=()=>{state.headerLogo=String(reader.result||"");save();render();toast("Logo header berhasil diperbarui.");};reader.onerror=()=>toast("Logo gagal dibaca.");reader.readAsDataURL(file);
}
function formatOptions(v){return [["group_knockout","Grup dilanjutkan gugur"],["round_robin","Setengah kompetisi"],["knockout","Sistem gugur langsung"]].map(([a,b])=>`<option value="${a}" ${v===a?"selected":""}>${b}</option>`).join("")}
function bindPage(){
 const logoPreview=$("#headerLogoPreview");
 if(logoPreview){logoPreview.src=state.headerLogo||"assets/tms-logo.png";logoPreview.classList.toggle("hidden",!state.headerLogo);}
 const sidebarLogo=$("#sidebarBrandLogo");
 if(sidebarLogo)sidebarLogo.src=state.headerLogo||"assets/tms-logo.png";
 const removeLogoButton=$("#removeHeaderLogo");
 if(removeLogoButton){removeLogoButton.classList.toggle("hidden",!state.headerLogo);removeLogoButton.onclick=()=>{state.headerLogo="";save();render();toast("Logo header dihapus.");};}
 const logoInput=$("#headerLogoInput");
 if(logoInput)logoInput.onchange=handleHeaderLogo;
 const categoryForm=$("#categoryForm");if(categoryForm)categoryForm.onsubmit=saveCategoryForm;
 const categoryCancel=$("#categoryCancelButton");if(categoryCancel)categoryCancel.onclick=resetCategoryForm;
 const teamForm=$("#teamForm");if(teamForm)teamForm.onsubmit=saveTeamForm;
 const teamCancel=$("#teamCancelButton");if(teamCancel)teamCancel.onclick=resetTeamForm;
 const eventForm=$("#eventForm");if(eventForm)eventForm.onsubmit=saveEventForm;
 const matchForm=$("#matchForm");if(matchForm)matchForm.onsubmit=saveMatchForm;
 const refereeForm=$("#refereeForm");if(refereeForm)refereeForm.onsubmit=saveRefereeForm;
 bindRefereeAssignments();
 const scoreForm=$("#scoreForm");if(scoreForm)scoreForm.onsubmit=saveScoreForm;
 const matchEventForm=$("#matchEventForm");if(matchEventForm)matchEventForm.onsubmit=saveMatchEventForm;
 const eventType=$("#matchEventForm select[name="+"type"+"]");if(eventType)eventType.onchange=()=>$("#matchEventForm .sub-player-field")?.classList.toggle("hidden",eventType.value!=="substitution");
 document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>go(b.dataset.goto));
 document.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>action(b.dataset.act,b.dataset.id));
 document.querySelectorAll("[data-confirm]").forEach(b=>b.onclick=()=>action(b.dataset.confirm,b.dataset.id));
 ["teamSearch","teamCategory","teamPayment"].forEach(id=>{const el=$("#"+id);if(el)el.oninput=filterTeams});
 ["scheduleCategory","scheduleStage","scheduleStatus"].forEach(id=>{const el=$("#"+id);if(el)el.onchange=filterMatches});
 const cf=$("#categoryFilter");if(cf)cf.onchange=()=>{categoryFilter=cf.value;render()};
 document.querySelectorAll(".manual-team-group").forEach(sel=>sel.onchange=()=>assignManualGroup(sel.dataset.teamId,sel.value));
 const sc=$("#standingCategory");if(sc)sc.onchange=()=>$("#standingContent").innerHTML=standingsHtml(sc.value);
}
function assignManualGroup(teamId,groupName){const t=event().teams.find(x=>x.id===teamId);if(!t)return;t.group_name=groupName;save();render();toast(groupName?`Tim dipindahkan ke Grup ${groupName}.`:"Pembagian grup tim dikosongkan.");}
function downloadSchedule(){
 const e=event();
 if(!e||!e.matches.length){toast("Belum ada jadwal untuk diunduh.");return;}
 const category=$("#scheduleCategory")?.value||"";
 const stage=$("#scheduleStage")?.value||"";
 const status=$("#scheduleStatus")?.value||"";
 const rows=e.matches.filter(m=>(!category||m.category_id===category)&&(!stage||m.stage===stage)&&(!status||m.status===status))
  .slice().sort((a,b)=>(String(a.date||"")+String(a.time||"")).localeCompare(String(b.date||"")+String(b.time||"")));
 if(!rows.length){toast("Tidak ada jadwal sesuai filter yang dipilih.");return;}
 if(!window.jspdf?.jsPDF){
  toast("Library PDF belum termuat. Muat ulang halaman dan coba lagi.");return;
 }
 const {jsPDF}=window.jspdf;
 const doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
 const pageWidth=doc.internal.pageSize.getWidth();
 doc.setFont("helvetica","bold");doc.setFontSize(16);
 doc.text("JADWAL PERTANDINGAN",14,16);
 doc.setFont("helvetica","normal");doc.setFontSize(10);
 doc.text(String(e.name||"Turnamen"),14,23);
 const details=[e.date?`Tanggal turnamen: ${e.date}`:"",e.venue?`Lokasi: ${e.venue}`:""].filter(Boolean).join("  |  ");
 if(details)doc.text(details,14,29);
 const filterText=[category?`Kategori: ${categoryName(category)}`:"Semua kategori",stage?`Babak: ${stage}`:"Semua babak",status?`Status: ${status==="finished"?"Selesai":status==="live"?"Live":"Terjadwal"}`:"Semua status"].join("  |  ");
 doc.setFontSize(8);doc.text(filterText,14,35);
 const body=rows.map((m,i)=>[
  i+1,m.date||e.date||"-",m.time||"-",categoryName(m.category_id),m.field||"-",m.stage||"-",
  m.group_name||"-",`${team(m.home_team_id)} vs ${team(m.away_team_id)}`,
  `${m.home_score??"-"} - ${m.away_score??"-"}`,
  [m.referee_main&&`Utama: ${refereeName(m.referee_main)}`,m.referee_as1&&`Asisten 1: ${refereeName(m.referee_as1)}`,m.referee_as2&&`Asisten 2: ${refereeName(m.referee_as2)}`,m.referee_reserve&&`Cadangan: ${refereeName(m.referee_reserve)}`].filter(Boolean).join("; ")||"Belum ditugaskan",
  m.status==="finished"?"Selesai":m.status==="live"?"Live":m.status==="bye"?"Bye":m.status==="pending"?"Menunggu":"Terjadwal"
 ]);
 if(typeof doc.autoTable!=="function"){
  toast("Plugin tabel PDF belum termuat. Muat ulang halaman dan coba lagi.");return;
 }
 doc.autoTable({
  startY:40,head:[["No","Tanggal","Jam","Kategori","Lapangan","Babak","Grup","Pertandingan","Skor","Perangkat Wasit","Status"]],
  body,theme:"grid",styles:{font:"helvetica",fontSize:8,cellPadding:2,overflow:"linebreak"},
  headStyles:{fillColor:[22,75,54],textColor:255,fontStyle:"bold"},
  columnStyles:{0:{cellWidth:8},1:{cellWidth:19},2:{cellWidth:12},3:{cellWidth:22},4:{cellWidth:15},5:{cellWidth:20},6:{cellWidth:12},7:{cellWidth:48},8:{cellWidth:15},9:{cellWidth:48},10:{cellWidth:18}},
  margin:{left:14,right:14}
 });
 const pageCount=doc.internal.getNumberOfPages();
 for(let page=1;page<=pageCount;page++){
  doc.setPage(page);doc.setFontSize(8);doc.setFont("helvetica","normal");
  doc.text(`Dicetak dari Tournament Management System  |  Halaman ${page}/${pageCount}`,pageWidth-14,doc.internal.pageSize.getHeight()-7,{align:"right"});
 }
 const safeName=String(e.name||"turnamen").normalize("NFKD").replace(/[^a-z0-9-_]+/gi,"-").replace(/^-+|-+$/g,"")||"turnamen";
 doc.save(`Jadwal-${safeName}.pdf`);
 toast(`${rows.length} jadwal berhasil dibuat dalam PDF.`);
}
function filterTeams(){const q=$("#teamSearch").value.toLowerCase(),c=$("#teamCategory").value,p=$("#teamPayment")?.value||"";$("#teamRows").innerHTML=teamRows(event().teams.filter(t=>t.name.toLowerCase().includes(q)&&(!c||t.category_id===c)&&(!p||(p==="paid"?t.paid===true:t.paid!==true))))}
function filterMatches(){const c=$("#scheduleCategory").value,s=$("#scheduleStage").value,st=$("#scheduleStatus").value;$("#matchRows").innerHTML=matchRows(event().matches.filter(m=>(!c||m.category_id===c)&&(!s||m.stage===s)&&(!st||m.status===st)));bindRefereeAssignments();}
function openCategoryForm(id=""){
 const e=event(),c=e.categories.find(x=>x.id===id)||{};
 $("#categoryEditId").value=id;
 $("#categoryFormTitle").textContent=id?"Edit Kategori":"Formulir Kategori Peserta";
 $("#categoryName").value=c.name||"";
 $("#categoryAge").value=c.age_label||"";
 $("#categoryLimit").value=c.team_limit??0;
 $("#categoryFormat").value=c.format||e.format;
 $("#categoryFormPanel").scrollIntoView({behavior:"smooth",block:"start"});
 $("#categoryName").focus({preventScroll:true});
}
function resetCategoryForm(){
 $("#categoryEditId").value="";
 $("#categoryFormTitle").textContent="Formulir Kategori Peserta";
 $("#categoryName").value="";
 $("#categoryAge").value="";
 $("#categoryLimit").value=0;
 $("#categoryFormat").value=event().format;
}
function saveCategoryForm(ev){
 ev.preventDefault();
 const e=event(),id=$("#categoryEditId").value,name=$("#categoryName").value.trim();
 const limit=Number($("#categoryLimit").value);
 if(!name){toast("Nama kategori wajib diisi.");return;}
 if(!Number.isFinite(limit)||limit<0){toast("Batas jumlah tim tidak valid.");return;}
 const data={name,age_label:$("#categoryAge").value.trim(),format:$("#categoryFormat").value,team_limit:limit};
 const c=e.categories.find(x=>x.id===id);
 if(c)Object.assign(c,data);else e.categories.push({id:uid(),...data});
 save();render();toast(c?"Kategori diperbarui.":"Kategori berhasil ditambahkan.");
}
function openTeamDialog(id=""){
 const e=event(),t=e.teams.find(x=>x.id===id)||{},select=$("#teamCategorySelect");
 select.innerHTML=categoryOptions(t.category_id||e.categories[0]?.id||"",false);
 $("#teamEditId").value=id;
 $("#teamFormTitle").textContent=id?"Edit Data Tim":"Formulir Pendaftaran Tim";
 $("#teamName").value=t.name||"";
 $("#teamManager").value=t.manager||"";
 $("#teamPhone").value=t.phone||"";
 $("#teamLogoInput").value="";
 updateTeamLogoPreview(t.logo_url||"");
 const removeLogo=$("#removeTeamLogo");if(removeLogo)removeLogo.onclick=()=>{const input=$("#teamLogoInput");if(input)input.value="";updateTeamLogoPreview("");};
 const logoInput=$("#teamLogoInput");if(logoInput)logoInput.onchange=handleTeamLogoUpload;
 const hasCategories=(e.categories||[]).length>0;
 select.disabled=!hasCategories;
 $("#teamName").disabled=!hasCategories;
 $("#teamSaveButton").disabled=!hasCategories;
 $("#teamCategoryNote").textContent=hasCategories
  ?"Pilih nama kategori. ID kategori akan dihubungkan otomatis oleh sistem."
  :"Belum ada kategori. Buat kategori terlebih dahulu melalui menu Kategori Peserta.";
 $("#teamFormPanel").scrollIntoView({behavior:"smooth",block:"start"});
 if(!id)$("#teamName").focus({preventScroll:true});
}
function resetTeamForm(){
 $("#teamEditId").value="";
 $("#teamFormTitle").textContent="Formulir Pendaftaran Tim";
 $("#teamName").value="";
 $("#teamManager").value="";
 $("#teamPhone").value="";
 $("#teamLogoInput").value="";
 updateTeamLogoPreview("");
 $("#teamCategorySelect").value=event().categories[0]?.id||"";
 $("#teamSaveButton").textContent="Simpan tim";
}
function saveTeamForm(ev){
 ev.preventDefault();
 const e=event(),id=$("#teamEditId").value,name=$("#teamName").value.trim(),catId=$("#teamCategorySelect").value;
 if(!name){toast("Nama tim wajib diisi.");return;}
 if(!catId||!e.categories.some(c=>c.id===catId)){toast("Pilih kategori yang tersedia.");return;}
 const t=e.teams.find(x=>x.id===id);
 const logoInput=$("#teamLogoInput"),pendingLogo=logoInput?.dataset.pendingLogo;
 const fields={name,category_id:catId,manager:$("#teamManager").value.trim(),phone:$("#teamPhone").value.trim()};
 if(t){Object.assign(t,fields);if(pendingLogo!==undefined)t.logo_url=pendingLogo;}
 else e.teams.push({id:uid(),...fields,logo_url:pendingLogo||"",group_name:"",paid:false,paid_at:null});
 save();render();toast(t?"Data tim diperbarui.":"Tim berhasil ditambahkan.");
}
function updateTeamLogoPreview(src){
 const img=$("#teamLogoPreview"),empty=$("#teamLogoEmpty"),input=$("#teamLogoInput");
 if(img){img.src=src||"";img.classList.toggle("hidden",!src);}
 if(empty)empty.classList.toggle("hidden",!!src);
 if(input)input.dataset.pendingLogo=src||"";
}
function handleTeamLogoUpload(ev){
 const file=ev.target.files?.[0];if(!file)return;
 if(!["image/png","image/jpeg","image/webp"].includes(file.type)){toast("Format logo harus PNG, JPG, atau WebP.");ev.target.value="";return;}
 if(file.size>2*1024*1024){toast("Ukuran file logo maksimal 2 MB.");ev.target.value="";return;}
 const reader=new FileReader();reader.onload=()=>{
  const img=new Image();img.onload=()=>{
   const max=512,scale=Math.min(1,max/Math.max(img.width,img.height));
   const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
   canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
   updateTeamLogoPreview(canvas.toDataURL("image/jpeg",0.84));
  };img.onerror=()=>toast("Gambar logo tidak dapat dibaca.");img.src=String(reader.result||"");
 };reader.onerror=()=>toast("Logo gagal dibaca.");reader.readAsDataURL(file);
}
function inlineConfirm(message,yesAction,id){
 const host=$("#pageContent");let box=$("#inlineConfirm");
 if(!box){box=document.createElement("div");box.id="inlineConfirm";box.className="panel inline-confirm";host.prepend(box);}
 box.innerHTML=`<b>${esc(message)}</b><div class="button-row" style="margin-top:12px"><button class="btn btn-danger" data-confirm="${yesAction}" data-id="${id||""}">Ya, lanjutkan</button><button class="btn btn-light" data-act="cancel-confirm">Batal</button></div>`;
 bindPage();box.scrollIntoView({behavior:"smooth",block:"center"});
}
function action(a,id){
 const e=event();
 if(a==="create-event"){const host=$("#eventFormHost");host.innerHTML=`<div class="panel inline-editor"><div class="panel-head"><h3>Buat turnamen baru</h3><button class="btn btn-light" data-act="close-event-form">Tutup</button></div><form id="eventForm" class="form-grid"><label>Nama turnamen *<input name="name" required maxlength="120" placeholder="Nama turnamen"></label><label>Tanggal mulai<input name="date" type="date"></label><label>Tanggal selesai<input name="end_date" type="date"></label><label>Lokasi / venue<input name="venue" placeholder="Nama lapangan atau lokasi"></label><label>Format kompetisi<select name="format">${formatOptions("group_knockout")}</select></label><div class="button-row form-span"><button class="btn btn-primary" type="submit">Buat turnamen</button></div></form></div>`;bindPage();host.scrollIntoView({behavior:"smooth",block:"start"});}
 if(a==="close-event-form")$("#eventFormHost").innerHTML="";
 if(a==="delete-event"){const target=state.events.find(x=>x.id===id);if(!target)return;inlineConfirm(`Hapus turnamen "${target.name}" beserta seluruh kategori, tim, dan pertandingannya?`,"confirm-delete-event",id);}
 if(a==="confirm-delete-event"){state.events=state.events.filter(x=>x.id!==id);if(state.activeEventId===id)state.activeEventId=state.events[0]?.id||null;categoryFilter="";save();render();toast("Turnamen berhasil dihapus.");}
 if(a==="activate-event"){state.activeEventId=id;categoryFilter="";save();go("dashboard");}
 if(a==="public-link"){const ev=state.events.find(x=>x.id===id);if(ev){const url=location.origin+location.pathname+"?public="+encodeURIComponent(ev.slug);navigator.clipboard?.writeText(url).then(()=>toast("Tautan publik disalin.")).catch(()=>toast("Salin alamat dari bilah alamat."));}}
 if(a==="new-category-form"||a==="add-category"||a==="edit-category")openCategoryForm(id||"");
 if(a==="delete-category"){if(e.teams.some(t=>t.category_id===id)){toast("Kategori masih memiliki tim. Pindahkan/hapus tim terlebih dahulu.");return;}inlineConfirm("Hapus kategori ini?","confirm-delete-category",id);}
 if(a==="confirm-delete-category"){e.categories=e.categories.filter(c=>c.id!==id);save();render();toast("Kategori dihapus.");}
 if(a==="add-team"||a==="edit-team")openTeamDialog(id||"");
 if(a==="mark-paid"){const t=e.teams.find(x=>x.id===id);if(t){t.paid=true;t.paid_at=new Date().toISOString();const amount=Number(e.registration_fee)||0;if(amount>0&&!financeData(e).transactions.some(x=>x.teamPaymentId===t.id)){addFinanceTransaction({type:"Masuk",category:"Biaya pendaftaran tim",amount,party:t.name,note:`Biaya pendaftaran turnamen - ${t.name}`,date:new Date().toISOString().slice(0,10),teamPaymentId:t.id});}save();render();toast(`Pembayaran ${t.name} berhasil ditandai lunas${amount>0?" dan masuk ke buku kas":""}.`);}}
 if(a==="mark-unpaid"){const t=e.teams.find(x=>x.id===id);if(t){t.paid=false;t.paid_at=null;const f=financeData(e),linked=f.transactions.filter(x=>x.teamPaymentId===t.id);linked.forEach(x=>{f.transactions=f.transactions.filter(y=>y.id!==x.id);f.journalEntries=f.journalEntries.filter(j=>j.sourceTransactionId!==x.id);});save();render();toast(`Status pembayaran ${t.name} dikembalikan menjadi belum lunas; transaksi pendaftarannya dibatalkan.`);}}
 if(a==="delete-team")inlineConfirm("Hapus tim beserta jadwal pertandingan terkait?","confirm-delete-team",id);
 if(a==="confirm-delete-team"){e.teams=e.teams.filter(t=>t.id!==id);e.matches=e.matches.filter(m=>m.home_team_id!==id&&m.away_team_id!==id);save();render();toast("Tim dan pertandingan terkait dihapus.");}
 if(a==="add-manual-group"){const name=$("#manualGroupName")?.value.trim();if(!name){toast("Masukkan nama grup terlebih dahulu.");return;}e.groups=e.groups||[];if(e.groups.some(g=>g.name.toLowerCase()===name.toLowerCase())){toast("Nama grup sudah tersedia.");return;}e.groups.push({id:uid(),name});save();render();toast("Grup baru ditambahkan.");}
 if(a==="download-schedule")downloadSchedule();
 if(a==="make-groups"){const n=Math.max(1,Math.min(16,Number($("#groupCount").value)||1));e.groups=Array.from({length:n},(_,i)=>({id:uid(),name:String.fromCharCode(65+i)}));e.teams.filter(t=>t.category_id===selectedCategory()).forEach(t=>t.group_name="");save();render();toast("Struktur grup dibuat.");}
 if(a==="draw-groups"){const members=e.teams.filter(t=>t.category_id===selectedCategory());if(!members.length){toast("Belum ada tim dalam kategori ini.");return;}if(!e.groups.length){toast("Buat struktur grup terlebih dahulu.");return;}const shuffled=[...members].sort(()=>Math.random()-.5);shuffled.forEach((t,i)=>t.group_name=e.groups[i%e.groups.length].name);save();render();toast("Undian grup selesai.");}
 if(a==="generate-schedule")generateSchedule();
 if(a==="add-match"){const host=$("#matchFormHost");host.innerHTML=matchFormHtml();bindPage();host.scrollIntoView({behavior:"smooth",block:"start"});}
 if(a==="close-match-form")$("#matchFormHost").innerHTML="";
 if(a==="score-match"){const m=e.matches.find(x=>x.id===id);if(!m)return;const host=$("#scoreFormHost");host.innerHTML=`<div class="panel inline-editor"><div class="panel-head"><h3>Input hasil pertandingan</h3><button class="btn btn-light" data-act="close-score-form">Tutup</button></div><form id="scoreForm" class="form-grid"><input type="hidden" name="id" value="${m.id}"><label>${esc(team(m.home_team_id))} — Skor<input name="home" type="number" min="0" required value="${m.home_score??0}"></label><label>${esc(team(m.away_team_id))} — Skor<input name="away" type="number" min="0" required value="${m.away_score??0}"></label><label>Status pertandingan<select name="status"><option value="finished" ${m.status==="finished"?"selected":""}>Selesai</option><option value="live" ${m.status==="live"?"selected":""}>Sedang berlangsung</option><option value="scheduled" ${m.status==="scheduled"?"selected":""}>Terjadwal</option></select></label><div class="button-row form-span"><button class="btn btn-primary" type="submit">Simpan hasil</button></div></form>
 <div class="match-statistics-editor"><div class="panel-head"><h3>Catat kejadian pertandingan</h3><small>${(m.events||[]).length} kejadian tercatat</small></div>
 <form id="matchEventForm" class="form-grid">
 <input type="hidden" name="match_id" value="${m.id}">
 <label>Jenis kejadian<select name="type" required><option value="goal">Gol</option><option value="own_goal">Gol bunuh diri</option><option value="yellow">Kartu kuning</option><option value="red">Kartu merah</option><option value="substitution">Pergantian pemain</option></select></label>
 <label>Tim<select name="team_id" required><option value="${m.home_team_id}">${esc(team(m.home_team_id))}</option><option value="${m.away_team_id}">${esc(team(m.away_team_id))}</option></select></label>
 <label>Nama pemain<input name="player" required maxlength="100" placeholder="Nama pemain"></label>
 <label>Nomor punggung<input name="jersey" type="number" min="1" max="99" placeholder="Nomor"></label>
 <label>Menit kejadian<input name="minute" type="number" min="0" max="150" placeholder="Contoh: 23"></label>
 <label class="sub-player-field hidden">Pemain pengganti<input name="player_in" maxlength="100" placeholder="Nama pemain masuk"></label>
 <label>Keterangan<input name="note" maxlength="180" placeholder="Keterangan tambahan (opsional)"></label>
 <div class="button-row form-span"><button class="btn btn-primary" type="submit">＋ Simpan kejadian</button></div></form>
 <div class="table-wrap"><table><thead><tr><th>Menit</th><th>Kejadian</th><th>Tim</th><th>Pemain</th><th>Keterangan</th><th>Aksi</th></tr></thead><tbody>${(m.events||[]).slice().sort((a,b)=>(Number(a.minute)||0)-(Number(b.minute)||0)).map(ev=>`<tr><td>${ev.minute??"—"}'</td><td>${eventTypeLabel(ev.type)}</td><td>${esc(team(ev.team_id))}</td><td><b>${esc(ev.player||"—")}</b>${ev.jersey?` (#${esc(ev.jersey)})`:""}${ev.player_in?`<br><small>Masuk: ${esc(ev.player_in)}</small>`:""}</td><td>${esc(ev.note||"—")}</td><td><button class="btn btn-danger" data-act="delete-match-event" data-id="${ev.id}" data-match-id="${m.id}">Hapus</button></td></tr>`).join("")||'<tr><td colspan="6" class="empty">Belum ada statistik pertandingan.</td></tr>'}</tbody></table></div></div></div>`;bindPage();host.scrollIntoView({behavior:"smooth",block:"start"});}
 if(a==="close-score-form")$("#scoreFormHost").innerHTML="";
 if(a==="delete-match")inlineConfirm("Hapus pertandingan ini?","confirm-delete-match",id);
 if(a==="confirm-delete-match"){e.matches=e.matches.filter(m=>m.id!==id);save();render();toast("Pertandingan dihapus.");}
 if(a==="delete-match-event"){const m=e.matches.find(x=>x.id===(document.querySelector('[data-act="delete-match-event"][data-id="'+id+'"]')?.dataset.matchId));if(m){m.events=(m.events||[]).filter(x=>x.id!==id);save();const host=$("#scoreFormHost");const btn=document.querySelector('[data-act="score-match"][data-id="'+m.id+'"]');if(btn)action("score-match",m.id);else render();toast("Kejadian statistik dihapus.");}}
 if(a==="cancel-confirm")$("#inlineConfirm")?.remove();
 if(a==="save-registration-fee"){e.registration_fee=Math.max(0,Number($("#registrationFee")?.value)||0);save();render();toast("Biaya pendaftaran diperbarui.");}
 if(a==="finance-receipt")financeReceipt(id);
 if(a==="delete-finance"){const f=financeData(e),tx=f.transactions.find(x=>x.id===id);if(tx){if(tx.teamPaymentId){toast("Ubah status pembayaran tim melalui menu Data Tim.");return;}inlineConfirm("Hapus transaksi ini beserta jurnal otomatisnya?","confirm-delete-finance",id);}}
 if(a==="confirm-delete-finance"){const f=financeData(e);f.transactions=f.transactions.filter(x=>x.id!==id);f.journalEntries=f.journalEntries.filter(j=>j.sourceTransactionId!==id);save();render();toast("Transaksi dan jurnal terkait dihapus.");}
 if(a==="refresh-finance-report"){const host=$("#financeReport");if(host)host.innerHTML=financeReport();}
 if(a==="print-finance"){
  const f=financeData(e),tx=f.transactions.slice().sort((x,y)=>(x.date||"").localeCompare(y.date||""));
  const income=tx.filter(t=>t.type==="Masuk").reduce((n,t)=>n+(Number(t.amount)||0),0);
  const expense=tx.filter(t=>t.type==="Keluar").reduce((n,t)=>n+(Number(t.amount)||0),0);
  const accountName=code=>{const x=f.accounts.find(z=>z.code===code);return x?`${x.code} - ${x.name}`:code;};
  const transactionRows=tx.map(t=>`<tr><td>${esc(t.date||"—")}</td><td>${esc(t.receiptNo||"—")}</td><td>${t.type==="Masuk"?"Pemasukan":"Pengeluaran"}</td><td>${esc(t.category||"—")}</td><td>${esc(t.party||"—")}</td><td>${esc(t.note||"—")}</td><td class="num">${financeMoney(t.amount)}</td></tr>`).join("")||'<tr><td colspan="7">Belum ada transaksi.</td></tr>';
  const journalRows=f.journalEntries.map(j=>`<tr><td>${esc(j.date||"—")}</td><td>${esc(j.number||"—")}</td><td>${esc(j.note||"—")}</td><td>${esc(accountName(j.debitCode))}</td><td class="num">${financeMoney(j.amount)}</td><td>${esc(accountName(j.creditCode))}</td><td class="num">${financeMoney(j.amount)}</td></tr>`).join("")||'<tr><td colspan="7">Belum ada jurnal.</td></tr>';
  const tbRows=f.accounts.map(a=>{const d=f.journalEntries.filter(j=>j.debitCode===a.code).reduce((n,j)=>n+(Number(j.amount)||0),0),c=f.journalEntries.filter(j=>j.creditCode===a.code).reduce((n,j)=>n+(Number(j.amount)||0),0);return d||c?`<tr><td>${esc(a.code)}</td><td>${esc(a.name)}</td><td>${esc(a.type)}</td><td class="num">${financeMoney(d)}</td><td class="num">${financeMoney(c)}</td><td class="num">${financeMoney(Math.max(0,d-c))}</td><td class="num">${financeMoney(Math.max(0,c-d))}</td></tr>`:"";}).join("")||'<tr><td colspan="7">Belum ada saldo akun.</td></tr>';
  const w=window.open("","_blank");
  if(!w){toast("Jendela cetak diblokir browser. Izinkan pop-up untuk situs ini, lalu coba lagi.");return;}
  const html=`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Laporan Keuangan - ${esc(e.name)}</title><style>
  *{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#17231d;margin:24px}h1{font-size:21px;margin:0 0 5px}h2{font-size:15px;margin:24px 0 8px;border-bottom:1px solid #888;padding-bottom:6px}.sub{color:#555;margin:0 0 18px}.summary{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}.summary div{border:1px solid #aaa;padding:10px}.summary b{display:block;font-size:16px;margin-top:5px}table{border-collapse:collapse;width:100%;margin:8px 0 18px;page-break-inside:auto}tr{page-break-inside:avoid}th,td{border:1px solid #bbb;padding:6px;text-align:left;vertical-align:top}th{background:#edf1ee}.num{text-align:right;white-space:nowrap}.foot{margin-top:28px;text-align:right;color:#555}@media print{body{margin:12mm}.summary{break-inside:avoid}h2{break-after:avoid}}</style></head><body>
  <h1>${esc(e.name||"Turnamen")} — Laporan Keuangan</h1><p class="sub">Dicetak ${new Date().toLocaleString("id-ID")} · ${esc(e.venue||"")}</p>
  <div class="summary"><div>Total pemasukan<b>${financeMoney(income)}</b></div><div>Total pengeluaran<b>${financeMoney(expense)}</b></div><div>Saldo kas<b>${financeMoney(income-expense)}</b></div></div>
  <h2>Buku Kas / Transaksi</h2><table><thead><tr><th>Tanggal</th><th>No. Bukti</th><th>Jenis</th><th>Kategori</th><th>Pihak</th><th>Keterangan</th><th>Nominal</th></tr></thead><tbody>${transactionRows}</tbody></table>
  <h2>Jurnal Umum</h2><table><thead><tr><th>Tanggal</th><th>No. Bukti</th><th>Keterangan</th><th>Akun Debit</th><th>Debit</th><th>Akun Kredit</th><th>Kredit</th></tr></thead><tbody>${journalRows}</tbody></table>
  <h2>Neraca Saldo</h2><table><thead><tr><th>Kode</th><th>Rekening</th><th>Jenis</th><th>Total Debit</th><th>Total Kredit</th><th>Saldo Debit</th><th>Saldo Kredit</th></tr></thead><tbody>${tbRows}</tbody></table>
  <p class="foot">Dokumen dibuat dari data keuangan turnamen yang tersimpan.</p><script>window.addEventListener("load",function(){setTimeout(function(){window.focus();window.print();},300)});<\/script></body></html>`;
  w.document.open();w.document.write(html);w.document.close();
 }
 if(a==="save-settings"){e.name=$("#evName").value;e.date=$("#evDate").value;e.end_date=$("#evEndDate")?.value||e.date;if(e.date&&e.end_date&&e.end_date<e.date){toast("Tanggal selesai tidak boleh sebelum tanggal mulai.");return;}e.venue=$("#evVenue").value;e.format=$("#evFormat").value;e.field_count=Math.max(1,Number($("#evFields").value)||1);e.start_time=$("#evStart").value;e.day_end_time=$("#evDayEnd")?.value||"18:00";e.match_minutes=Math.max(5,Number($("#evMinutes").value)||30);e.break_minutes=Math.max(0,Number($("#evBreak").value)||0);e.is_public=$("#evPublic").checked;e.slug=$("#evSlug").value.trim().toLowerCase().replace(/[^a-z0-9-]/g,"-");save();render();toast("Pengaturan disimpan.");}
 if(a==="reset-referee"){const f=$("#refereeForm");if(f){f.reset();$("#refereeEditId").value="";$("#refereeFormTitle").textContent="Formulir Data Wasit";}}
 if(a==="edit-referee"){const r=(e.referees||[]).find(x=>x.id===id);if(r){$("#refereeEditId").value=r.id;$("#refereeName").value=r.name||"";$("#refereePhone").value=r.phone||"";$("#refereeRegion").value=r.region||"";$("#refereeLicense").value=r.license||"";$("#refereeActive").value=String(r.active!==false);$("#refereeFormTitle").textContent="Edit Data Wasit";$("#refereeForm").scrollIntoView({behavior:"smooth",block:"center"});}}
 if(a==="delete-referee"){inlineConfirm("Hapus data wasit ini? Penugasan pada pertandingan juga akan dikosongkan.","confirm-delete-referee",id);}
 if(a==="confirm-delete-referee"){e.referees=(e.referees||[]).filter(r=>r.id!==id);e.matches.forEach(m=>["main","as1","as2","reserve"].forEach(k=>{if(m["referee_"+k]===id)m["referee_"+k]="";}));save();render();toast("Data wasit dihapus.");}
 if(a==="save-referee-fees"){document.querySelectorAll(".ref-honor-input").forEach(inp=>{const m=e.matches.find(x=>x.id===inp.dataset.matchId);if(m)m.referee_fee=Math.max(0,Number(inp.value)||0);});document.querySelectorAll("[data-ref-paid]").forEach(inp=>{const m=e.matches.find(x=>x.id===inp.dataset.refPaid);if(!m)return;const wasPaid=!!m.referee_paid;m.referee_paid=inp.checked;if(!wasPaid&&m.referee_paid&&(Number(m.referee_fee)||0)>0){const tx=addFinanceTransaction({type:"Keluar",category:"Honor wasit",amount:Number(m.referee_fee),party:`Perangkat wasit: ${team(m.home_team_id)} vs ${team(m.away_team_id)}`,note:`Pembayaran honor wasit pertandingan ${m.id}`,date:m.date||e.date||new Date().toISOString().slice(0,10),refereeMatchId:m.id});m.referee_expense_id=tx.id;}else if(wasPaid&&!m.referee_paid&&m.referee_expense_id){const f=financeData(e);f.transactions=f.transactions.filter(t=>t.id!==m.referee_expense_id);f.journalEntries=f.journalEntries.filter(j=>j.sourceTransactionId!==m.referee_expense_id);m.referee_expense_id=null;}});save();render();toast("Honor dan status pembayaran disimpan; pembayaran lunas dicatat di keuangan.");}
 if(a==="copy-public"){const url=location.origin+location.pathname+"?public="+encodeURIComponent(e.slug);navigator.clipboard?.writeText(url).then(()=>toast("Tautan publik disalin.")).catch(()=>toast("Salin alamat tautan dari bilah alamat."));}
}
function matchFormHtml(){const e=event();return `<div class="panel inline-editor"><div class="panel-head"><h3>Tambah pertandingan manual</h3><button class="btn btn-light" data-act="close-match-form">Tutup</button></div><form id="matchForm" class="form-grid"><label>Kategori *<select name="category" required>${categoryOptions(e.categories[0]?.id||"",false)}</select></label><label>Babak<input name="stage" required value="Penyisihan"></label><label>Tim kandang *<select name="home" required>${e.teams.map(t=>`<option value="${t.id}">${esc(t.name)} · ${esc(categoryName(t.category_id))}</option>`).join("")}</select></label><label>Tim tandang *<select name="away" required>${e.teams.map(t=>`<option value="${t.id}">${esc(t.name)} · ${esc(categoryName(t.category_id))}</option>`).join("")}</select></label><label>Tanggal<input name="date" type="date" value="${e.date||""}"></label><label>Jam<input name="time" type="time" value="08:00"></label><label>Lapangan<input name="field" value="Lapangan A"></label><div class="button-row form-span"><button class="btn btn-primary" type="submit">Simpan pertandingan</button></div></form></div>`;}
function saveEventForm(ev){
 ev.preventDefault();const f=new FormData(ev.currentTarget),name=String(f.get("name")||"").trim(),date=f.get("date")||"",endDate=f.get("end_date")||"";
 if(!name)return;
 if(date&&endDate&&endDate<date){toast("Tanggal selesai tidak boleh sebelum tanggal mulai.");return;}
 const slug=name.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
 const item={id:uid(),name,slug,date,end_date:endDate,venue:String(f.get("venue")||""),is_public:true,format:f.get("format")||"group_knockout",field_count:2,start_time:"07:30",day_end_time:"18:00",match_minutes:30,break_minutes:15,categories:[],teams:[],matches:[],groups:[]};
 state.events.push(item);state.activeEventId=item.id;save();go("settings");toast("Turnamen multi-hari berhasil dibuat.");
}
function saveMatchForm(ev){ev.preventDefault();const f=new FormData(ev.currentTarget),catId=f.get("category"),home=event().teams.find(t=>t.id===f.get("home")),away=event().teams.find(t=>t.id===f.get("away"));if(!home||!away||home.id===away.id){toast("Pilih dua tim yang berbeda.");return;}if(home.category_id!==catId||away.category_id!==catId){toast("Kedua tim harus berasal dari kategori yang sama.");return;}event().matches.push({id:uid(),category_id:catId,home_team_id:home.id,away_team_id:away.id,date:f.get("date")||event().date,time:f.get("time")||"08:00",field:f.get("field")||"Lapangan A",stage:f.get("stage")||"Penyisihan",group_name:home.group_name||"",status:"scheduled",home_score:null,away_score:null});save();render();toast("Pertandingan ditambahkan.");}
function eventTypeLabel(type){return ({goal:"⚽ Gol",own_goal:"🥅 Gol bunuh diri",yellow:"🟨 Kartu kuning",red:"🟥 Kartu merah",substitution:"🔄 Pergantian pemain"})[type]||"Kejadian";}
function saveMatchEventForm(ev){
 ev.preventDefault();const f=new FormData(ev.currentTarget),e=event(),m=e.matches.find(x=>x.id===f.get("match_id"));if(!m)return;
 const type=String(f.get("type")||""),player=String(f.get("player")||"").trim(),teamId=String(f.get("team_id")||"");
 if(!player||![m.home_team_id,m.away_team_id].includes(teamId)){toast("Lengkapi nama pemain dan tim yang benar.");return;}
 if(type==="substitution"&&!String(f.get("player_in")||"").trim()){toast("Isi nama pemain pengganti yang masuk.");return;}
 m.events=m.events||[];m.events.push({id:uid(),type,team_id:teamId,player,jersey:f.get("jersey")?Number(f.get("jersey")):null,minute:f.get("minute")!==""?Number(f.get("minute")):null,player_in:String(f.get("player_in")||"").trim(),note:String(f.get("note")||"").trim(),created_at:new Date().toISOString()});
 save();action("score-match",m.id);toast("Statistik pertandingan berhasil dicatat.");
}
function saveScoreForm(ev){
 ev.preventDefault();
 const f=new FormData(ev.currentTarget),e=event(),m=e.matches.find(x=>x.id===f.get("id"));
 if(!m)return;
 const home=Number(f.get("home")),away=Number(f.get("away")),nextStatus=f.get("status");
 if(!Number.isInteger(home)||!Number.isInteger(away)||home<0||away<0){toast("Skor harus berupa bilangan bulat nol atau lebih.");return;}
 if(!m.home_team_id||!m.away_team_id){toast("Pertandingan belum memiliki dua tim yang lolos.");return;}
 if(m.bracket_round!==undefined&&nextStatus==="finished"&&home===away){toast("Pertandingan sistem gugur tidak boleh berakhir seri. Tentukan pemenang melalui adu penalti.");return;}
 const previousWinner=m.winner_team_id||null;
 m.home_score=home;m.away_score=away;m.status=nextStatus;
 if(m.bracket_round!==undefined){
  if(nextStatus==="finished")m.winner_team_id=home>away?m.home_team_id:m.away_team_id;
  else delete m.winner_team_id;
  propagateBracketWinner(e,m,previousWinner);
 }
 const made=createGroupKnockoutSemifinals(e,m.category_id);
 save();render();
 toast(made?"Hasil tersimpan. Babak penyisihan lengkap; jadwal semifinal dan final berhasil dibuat.":"Hasil pertandingan disimpan dan jalur bracket diperbarui.");
}
function createGroupKnockoutSemifinals(e,categoryId){
 const category=e.categories.find(c=>c.id===categoryId),format=category?.format||e.format;
 if(format!=="group_knockout")return false;
 if(e.matches.some(m=>m.category_id===categoryId&&m.stage==="Semifinal"))return false;
 const groups=[...new Set(e.teams.filter(t=>t.category_id===categoryId).map(t=>String(t.group_name||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 if(groups.length<2)return false;
 const pool=e.matches.filter(m=>m.category_id===categoryId&&m.stage==="Penyisihan");
 if(!pool.length||pool.some(m=>m.status!=="finished"))return false;
 let qualified=[];
 if(groups.length===2){
  const a=standingsFor(categoryId,groups[0]),b=standingsFor(categoryId,groups[1]);
  if(a.length<2||b.length<2)return false;
  qualified=[a[0],b[1],b[0],a[1]];
 }else if(groups.length===4){
  const winners=groups.map(g=>standingsFor(categoryId,g)[0]).filter(Boolean);
  if(winners.length!==4)return false;
  qualified=[winners[0],winners[3],winners[1],winners[2]];
 }else{
  const all=groups.flatMap(g=>standingsFor(categoryId,g).slice(0,1));
  all.sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf||b.w-a.w||a.name.localeCompare(b.name));
  if(all.length<4)return false;
  qualified=all.slice(0,4);
 }
 const ids=[uid(),uid()],finalId=uid();
 const semi1={id:ids[0],category_id:categoryId,home_team_id:qualified[0].id,away_team_id:qualified[1].id,date:"",time:"",field:"Lapangan A",stage:"Semifinal",group_name:"",status:"scheduled",home_score:null,away_score:null,bracket_round:1,bracket_index:0};
 const semi2={id:ids[1],category_id:categoryId,home_team_id:qualified[2].id,away_team_id:qualified[3].id,date:"",time:"",field:"Lapangan B",stage:"Semifinal",group_name:"",status:"scheduled",home_score:null,away_score:null,bracket_round:1,bracket_index:1};
 const final={id:finalId,category_id:categoryId,home_team_id:null,away_team_id:null,date:"",time:"",field:"Lapangan A",stage:"Final",group_name:"",status:"pending",home_score:null,away_score:null,bracket_round:2,bracket_index:0,home_from_match_id:ids[0],away_from_match_id:ids[1]};
 e.matches.push(semi1,semi2,final);
 scheduleAfterGroupStage(e,[semi1,semi2]);
 return true;
}
function scheduleAfterGroupStage(e,matches){
 const prior=e.matches.filter(m=>m.category_id===matches[0].category_id&&m.stage==="Penyisihan"&&m.date&&m.time).sort((a,b)=>(a.date+" "+a.time).localeCompare(b.date+" "+b.time)).pop();
 const duration=Math.max(5,Number(e.match_minutes)||30),gap=Math.max(0,Number(e.break_minutes)||0);
 let base=prior?new Date(prior.date+"T"+prior.time+":00"):new Date();
 base.setMinutes(base.getMinutes()+duration+gap);
 const date=base.getFullYear()+"-"+String(base.getMonth()+1).padStart(2,"0")+"-"+String(base.getDate()).padStart(2,"0");
 const time=String(base.getHours()).padStart(2,"0")+":"+String(base.getMinutes()).padStart(2,"0");
 matches.forEach((m,i)=>{m.date=date;m.time=time;m.field="Lapangan "+String.fromCharCode(65+i);});
}
function generateSchedule(){
 const e=event(),catId=$("#scheduleCategory")?.value||selectedCategory(),c=e.categories.find(x=>x.id===catId);
 if(!c){toast("Buat kategori terlebih dahulu.");return;}
 const teams=e.teams.filter(t=>t.category_id===catId);
 if(teams.length<2){toast("Minimal dua tim diperlukan.");return;}
 if(e.matches.some(m=>m.category_id===catId&&(m.status==="live"||m.status==="finished"))){toast("Kategori ini sudah memiliki pertandingan live atau selesai. Hapus/arsipkan jadwal lama secara manual sebelum generate ulang agar hasil tidak hilang.");return;}
 const fmt=c.format||e.format,fixtures=[];let replacement=[];
 if(fmt==="round_robin"){
  roundRobinRounds(teams).forEach((round,r)=>round.forEach(x=>fixtures.push({...x,stage:"Setengah Kompetisi",group_name:"",round_index:r})));
 }else if(fmt==="knockout"){
  const size=2**Math.ceil(Math.log2(teams.length)),seeded=[...teams];while(seeded.length<size)seeded.push(null);
  const rounds=[],first=[];for(let i=0;i<size;i+=2)first.push({home:seeded[i],away:seeded[i+1],stage:bracketStage(size/2,size),bye:!seeded[i]||!seeded[i+1]});rounds.push(first);
  let matchCount=size/2;while(matchCount>1){const next=[];for(let i=0;i<matchCount/2;i++)next.push({home:null,away:null,stage:bracketStage(matchCount/2,size)});rounds.push(next);matchCount/=2;}
  const ids=rounds.map(r=>r.map(()=>uid()));
  rounds.forEach((round,ri)=>round.forEach((f,mi)=>{const m={id:ids[ri][mi],category_id:catId,home_team_id:f.home?.id||null,away_team_id:f.away?.id||null,date:null,time:null,field:"-",stage:f.stage,group_name:"",status:f.bye?"bye":(ri===0&&f.home&&f.away?"scheduled":"pending"),home_score:null,away_score:null,bracket_round:ri,bracket_index:mi,home_from_match_id:ri?ids[ri-1][mi*2]:null,away_from_match_id:ri?ids[ri-1][mi*2+1]:null};if(f.bye)m.winner_team_id=(f.home||f.away).id;replacement.push(m);}));
  const firstRound=replacement.filter(m=>m.bracket_round===0&&m.status==="scheduled"&&m.home_team_id&&m.away_team_id);
  if(!scheduleFixtures(e,firstRound)){toast("Jadwal tidak dapat dibuat dalam rentang tanggal dan slot yang tersedia. Data jadwal lama tidak diubah.");return;}
  // Keep the generated bracket together; first-round fixtures were only scheduled in memory.
  replacement=replacement.map(m=>firstRound.find(x=>x.id===m.id)||m);
  const old=e.matches;e.matches=old.filter(m=>m.category_id!==catId).concat(replacement);
  replacement.filter(m=>m.bracket_round===0&&m.status==="bye").forEach(m=>propagateBracketWinner(e,m));
  save();render();toast(`Bracket ${teams.length} tim dibuat, termasuk jalur bye dan babak lanjutan otomatis.`);return;
 }else{
  const groups=[...new Set(teams.map(t=>t.group_name).filter(Boolean))];if(!groups.length){toast("Undi tim ke grup terlebih dahulu.");return;}
  const roundsByGroup=groups.map(g=>({g,rounds:roundRobinRounds(teams.filter(t=>t.group_name===g))}));
  const maxRounds=Math.max(...roundsByGroup.map(x=>x.rounds.length));for(let r=0;r<maxRounds;r++)roundsByGroup.forEach(x=>(x.rounds[r]||[]).forEach(m=>fixtures.push({...m,stage:"Penyisihan",group_name:x.g,round_index:r})));
 }
 if(!fixtures.length){toast("Belum cukup tim untuk membuat jadwal.");return;}
 const generated=fixtures.map(f=>({id:uid(),category_id:catId,home_team_id:f.home.id,away_team_id:f.away.id,date:null,time:null,field:"",stage:f.stage,group_name:f.group_name,status:"scheduled",home_score:null,away_score:null,round_index:f.round_index}));
 if(!scheduleFixtures(e,generated)){toast("Jadwal tidak dapat dibuat dalam rentang tanggal dan slot yang tersedia. Data jadwal lama tidak diubah.");return;}
 e.matches=e.matches.filter(m=>m.category_id!==catId).concat(generated);save();render();toast(`${generated.length} pertandingan berhasil dijadwalkan tanpa benturan tim dalam slot yang sama.`);
}
function scheduleFixtures(e,matches){
 // Build the complete timetable in memory first; never partially alter fixtures.
 const fields=Math.max(1,Math.floor(Number(e.field_count)||1));
 const duration=Math.max(5,Math.floor(Number(e.match_minutes)||30));
 const gap=Math.max(0,Math.floor(Number(e.break_minutes)||0));
 const startText=e.start_time||"07:30",endText=e.day_end_time||"18:00";
 const parseTime=value=>{const m=/^(\d{2}):(\d{2})$/.exec(String(value));if(!m)return null;const h=Number(m[1]),min=Number(m[2]);return h<=23&&min<=59?h*60+min:null;};
 const start=parseTime(startText),end=parseTime(endText);
 if(start===null||end===null||end<=start){toast("Jam mulai atau batas akhir harian tidak valid.");return false;}
 const slotCount=Math.floor((end-start-duration)/(duration+gap))+1;
 if(slotCount<1){toast("Durasi pertandingan tidak muat dalam rentang jam operasional harian.");return false;}
 const today=new Date();
 const baseText=e.date||[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
 const base=new Date(baseText+"T00:00:00");
 if(Number.isNaN(base.getTime())){toast("Tanggal mulai turnamen tidak valid.");return false;}
 const endDate=e.end_date||"";
 if(endDate&&endDate<baseText){toast("Tanggal selesai turnamen tidak boleh sebelum tanggal mulai.");return false;}
 const ordered=matches.map((m,i)=>({m,i})).sort((a,b)=>(a.m.round_index??0)-(b.m.round_index??0)||a.i-b.i);
 const buckets=new Map(),lastTeamSlot=new Map(),planned=[];
 for(const {m} of ordered){
  if(!m.home_team_id||!m.away_team_id||m.home_team_id===m.away_team_id)return false;
  let placed=false;
  for(let day=0;!placed&&day<=366;day++){
   const candidate=new Date(base);candidate.setDate(candidate.getDate()+day);
   const ymd=[candidate.getFullYear(),String(candidate.getMonth()+1).padStart(2,"0"),String(candidate.getDate()).padStart(2,"0")].join("-");
   if(endDate&&ymd>endDate)return false;
   for(let slot=0;slot<slotCount;slot++){
    const absoluteSlot=day*slotCount+slot;
    const homeLast=lastTeamSlot.get(m.home_team_id),awayLast=lastTeamSlot.get(m.away_team_id);
    // Keep at least one full slot free between appearances by the same team.
    if((homeLast!==undefined&&absoluteSlot-homeLast<2)||(awayLast!==undefined&&absoluteSlot-awayLast<2))continue;
    const key=day+":"+slot;
    if(!buckets.has(key))buckets.set(key,{teams:new Set(),fields:[]});
    const bucket=buckets.get(key);
    if(bucket.fields.length>=fields||bucket.teams.has(m.home_team_id)||bucket.teams.has(m.away_team_id))continue;
    bucket.teams.add(m.home_team_id);bucket.teams.add(m.away_team_id);
    const fieldIndex=bucket.fields.length;bucket.fields.push(m.id);
    lastTeamSlot.set(m.home_team_id,absoluteSlot);lastTeamSlot.set(m.away_team_id,absoluteSlot);
    const mins=start+slot*(duration+gap);
    planned.push({id:m.id,date:ymd,time:String(Math.floor(mins/60)).padStart(2,"0")+":"+String(mins%60).padStart(2,"0"),field:"Lapangan "+String.fromCharCode(65+fieldIndex)});
    placed=true;break;
   }
  }
  if(!placed)return false;
 }
 const plannedById=new Map(planned.map(x=>[x.id,x]));
 matches.forEach(m=>Object.assign(m,plannedById.get(m.id)));
 return true;
}
function bracketStage(roundMatchCount,totalTeams){if(roundMatchCount===1)return "Final";if(roundMatchCount===2)return "Semifinal";if(roundMatchCount===4)return "Perempat Final";return `Babak ${totalTeams}`;}
function propagateBracketWinner(e,match,previousWinner=null){
 if(!match)return;
 const winner=match.status==="finished"?match.winner_team_id:null;
 const affected=e.matches.filter(n=>n.category_id===match.category_id&&(n.home_from_match_id===match.id||n.away_from_match_id===match.id));
 affected.forEach(next=>{
  const oldHome=next.home_team_id,oldAway=next.away_team_id;
  if(next.home_from_match_id===match.id)next.home_team_id=winner;
  if(next.away_from_match_id===match.id)next.away_team_id=winner;
  const participantsChanged=oldHome!==next.home_team_id||oldAway!==next.away_team_id;
  if(participantsChanged){
   const oldWinner=next.winner_team_id;
   next.status="pending";next.home_score=null;next.away_score=null;delete next.winner_team_id;
   // Invalidate all downstream slots/results that depended on this now-invalid result.
   propagateBracketWinner(e,next,oldWinner);
  }
  if(next.home_team_id&&next.away_team_id&&next.status==="pending"){
   next.status="scheduled";scheduleNextBracketMatch(e,next);
  }
 });
}
function scheduleNextBracketMatch(e,m){const prior=e.matches.filter(x=>x.category_id===m.category_id&&x.id!==m.id&&x.date&&x.time).sort((a,b)=>(a.date+" "+a.time).localeCompare(b.date+" "+b.time)).pop();const base=prior?new Date(prior.date+"T"+prior.time+":00"):new Date();base.setMinutes(base.getMinutes()+Math.max(5,Number(e.match_minutes)||30)+Math.max(0,Number(e.break_minutes)||0));m.date=base.getFullYear()+"-"+String(base.getMonth()+1).padStart(2,"0")+"-"+String(base.getDate()).padStart(2,"0");m.time=String(base.getHours()).padStart(2,"0")+":"+String(base.getMinutes()).padStart(2,"0");m.field="Lapangan A";}
function roundRobinRounds(arr){let a=[...arr];if(a.length%2)a.push(null);const n=a.length,half=n/2,out=[];for(let r=0;r<n-1;r++){const matches=[];for(let i=0;i<half;i++){const x=a[i],y=a[n-1-i];if(x&&y)matches.push({home:x,away:y,round_index:r});}out.push(matches);a=[a[0],a[n-1],...a.slice(1,n-1)];}return out;}
function roundRobin(arr){return roundRobinRounds(arr).flat();}
function knockout(arr){let a=[...arr],size=2**Math.ceil(Math.log2(a.length));while(a.length<size)a.push(null);const out=[];for(let i=0;i<size;i+=2){const home=a[i],away=a[i+1];if(home||away)out.push({home,away,stage:bracketStage(size/2,size),bye:!home||!away});}return out;}
function renderPublic(slug,showPicker=false){const e=state.events.find(x=>x.slug===slug&&x.is_public);$("#adminApp").classList.add("hidden");const p=$("#publicApp");p.classList.remove("hidden");if(!e){p.innerHTML='<div class="public-wrap"><h2>Turnamen tidak ditemukan</h2><p>Halaman publik tidak tersedia atau belum dipublikasikan.</p></div>';return;}const activeCat=state.publicCategoryId||e.categories[0]?.id||"";p.innerHTML=`<header class="public-header"><div class="eyebrow">INFORMASI RESMI TURNAMEN</div><h1>${esc(e.name)}</h1><p>${esc(e.venue||"Lokasi belum diumumkan")} · ${fmtDate(e.date)}</p>${showPicker&&state.events.length>1?`<label class="public-event-switch">Pilih turnamen <select id="publicEventSwitch">${state.events.map(x=>`<option value="${esc(x.slug)}" ${x.slug===slug?"selected":""}>${esc(x.name)}</option>`).join("")}</select></label>`:""}</header><main class="public-wrap"><div class="stats">${stat("Kategori",e.categories.length,"Kompetisi","▦")}${stat("Tim",e.teams.length,"Peserta terdaftar","♧")}${stat("Pertandingan",e.matches.length,"Seluruh babak","⚽")}${stat("Selesai",e.matches.filter(m=>m.status==="finished").length,"Hasil tersedia","✓")}</div><div class="public-tabs"><button data-ptab="schedule" class="${state.publicTab==="schedule"?"active":""}">Jadwal & Hasil</button><button data-ptab="standings" class="${state.publicTab==="standings"?"active":""}">Klasemen</button><button data-ptab="teams" class="${state.publicTab==="teams"?"active":""}">Daftar Tim</button></div><div class="panel"><div class="filters"><label class="muted">Kategori</label><select id="publicCategory">${e.categories.map(c=>`<option value="${c.id}" ${c.id===activeCat?"selected":""}>${esc(c.name)}</option>`).join("")}</select></div><div id="publicContent">${publicContent(e,activeCat)}</div></div></main><footer class="public-footer">Informasi resmi · ${esc(e.name)} · Tournament Management System <a href="?admin=1" class="admin-entry-link">Login Administrator</a>${state.events.length>1?` · <a href="${location.pathname}" class="admin-entry-link">Semua turnamen</a>`:""}</footer>`;const eventSwitch=$("#publicEventSwitch");if(eventSwitch)eventSwitch.onchange=ev=>{state.publicCategoryId="";state.publicTab="schedule";renderPublic(ev.target.value,true)};p.querySelectorAll("[data-ptab]").forEach(b=>b.onclick=()=>{state.publicTab=b.dataset.ptab;renderPublic(slug)});$("#publicCategory").onchange=ev=>{state.publicCategoryId=ev.target.value;renderPublic(slug)};}
function publicMatchReferees(e,m){const name=id=>e.referees?.find(r=>r.id===id)?.name||"";const items=[["Wasit",m.referee_main],["Asisten 1",m.referee_as1],["Asisten 2",m.referee_as2],["Cadangan",m.referee_reserve]].filter(x=>x[1]).map(x=>`${x[0]}: ${name(x[1])}`).filter(x=>!x.endsWith(": "));return items.length?esc(items.join(" · ")):"Perangkat wasit belum diumumkan";}
function publicContent(e,cid){if(state.publicTab==="teams")return `<div class="table-wrap"><table><thead><tr><th>No</th><th>Logo</th><th>Tim</th><th>Grup</th></tr></thead><tbody>${e.teams.filter(t=>t.category_id===cid).map((t,i)=>`<tr><td>${i+1}</td><td>${t.logo_url?`<img class="team-table-logo" src="${esc(t.logo_url)}" alt="Logo ${esc(t.name)}">`:'<span class="team-table-logo-placeholder">—</span>'}</td><td><b>${esc(t.name)}</b></td><td>${esc(t.group_name||"-")}</td></tr>`).join("")||'<tr><td colspan="4" class="empty">Belum ada tim.</td></tr>'}</tbody></table></div>`;if(state.publicTab==="standings"){const groups=[...new Set(e.teams.filter(t=>t.category_id===cid).map(t=>t.group_name).filter(Boolean))];return groups.map(g=>`<h3>${g===" "?"": "Grup "+esc(g)}</h3>${publicStandings(e,cid,g)}`).join("")||publicStandings(e,cid,"");}return e.matches.filter(m=>m.category_id===cid).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(m=>`<div class="match-card"><div class="match-time">${esc(m.date||"TBA")}<br>${esc(m.time||"")}</div><div><div class="match-teams">${esc(e.teams.find(t=>t.id===m.home_team_id)?.name||"TBD")} vs ${esc(e.teams.find(t=>t.id===m.away_team_id)?.name||"TBD")}</div><div class="match-meta">${esc(m.field||"")} · ${esc(m.stage||"")}</div><div class="match-referees">${publicMatchReferees(e,m)}</div></div><div class="score">${m.status==="finished"?`${m.home_score} - ${m.away_score}`:m.status==="live"?"LIVE":"—"}</div></div>`).join("")||'<div class="empty">Jadwal belum dipublikasikan.</div>'}
function publicStandings(e,cid,g){const rows=e.teams.filter(t=>t.category_id===cid&&(!g||t.group_name===g)).map(t=>{let r={name:t.name,mp:0,gf:0,ga:0,pts:0};e.matches.filter(m=>m.category_id===cid&&m.group_name===g&&m.stage==="Penyisihan"&&m.status==="finished"&&(m.home_team_id===t.id||m.away_team_id===t.id)).forEach(m=>{let h=m.home_team_id===t.id,a=+m.home_score,b=+m.away_score;r.mp++;r.gf+=h?a:b;r.ga+=h?b:a;r.pts+=a===b?1:((h&&a>b)||(!h&&b>a)?3:0)});return r}).sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga));return `<div class="table-wrap"><table><thead><tr><th>#</th><th>Tim</th><th>MP</th><th>SG</th><th>Poin</th></tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${i+1}</td><td><b>${esc(r.name)}</b></td><td>${r.mp}</td><td>${r.gf-r.ga}</td><td><b>${r.pts}</b></td></tr>`).join("")}</tbody></table></div>`}
async function authClick(){if(state.user){await state.client.auth.signOut();state.user=null;state.mode="public";history.replaceState(null,"",location.pathname);await loadPublicIndex();}}
async function auth(which){
 if(!state.client){$("#authMessage").textContent="Konfigurasi Supabase belum tersedia.";return;}
 const email=$("#authEmail").value,password=$("#authPassword").value;
 const r=which==="login"?await state.client.auth.signInWithPassword({email,password}):await state.client.auth.signUp({email,password});
 $("#authMessage").textContent=r.error?.message||(which==="signup"?"Akun dibuat. Cek email jika konfirmasi aktif.":"Berhasil masuk.");
 if(!r.error&&which==="login"){
  state.user=r.data.user;
  try{await restoreCloudWorkspace();state.mode="online";state.cloudError=null;$("#authDialog").close();connection();render();toast("Data turnamen tersambung ke Supabase.");}
  catch(err){state.mode="error";state.cloudError=err.message||String(err);connection();$("#authMessage").textContent="Login berhasil, tetapi sinkronisasi gagal: "+state.cloudError;}
 }
}
load();init();