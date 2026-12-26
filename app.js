"use strict";
/* 鉄研ファイル共有サイト
   Supabase Storage REST API を直接叩く静的サイト。
   config.js が未設定の場合はデモモード（ブラウザ内メモリのみ）で動く。 */
const CFG = window.TEKKEN_CONFIG || {};
const DEMO = !CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY;
const BUCKET = CFG.BUCKET || "tekken-files";
const MAX_BYTES = (CFG.MAX_FILE_MB || 50) * 1024 * 1024;
// サイト全体の合言葉。既定は週替わり（毎週月曜00:00 JSTに自動変更）で、
// 編成名形式（例: H2-207）。枕草子BOT（bot.py の weekly_aikotoba）と
// 共通アルゴリズムで計算する。ハッシュ・種（PASSPHRASE_SEED）・上書き表が
// BOT側と一致していないとずれる。
const WEEKLY_PASSPHRASE = CFG.WEEKLY_PASSPHRASE !== false;
const PASSPHRASE_SEED = CFG.PASSPHRASE_SEED || "tekken-files";
// 固定合言葉（WEEKLY_PASSPHRASE=false のときだけ使う。旧設定も後方互換で読む）
const STATIC_PASSPHRASE = CFG.PASSPHRASE || CFG.UPLOAD_PASSPHRASE || "";
// 特定の週だけ合言葉を固定する上書き表（キーはその週の月曜日の日付）。
// 2026-12-21週はユーザー指定で H2-207。BOT側 bot.py にも同じ表がある。
const AIKOTOBA_OVERRIDES = {
  "2026-12-21": "H2-207",
};
function fnv1a32(text){  // FNV-1a 32bit。BOT側 _fnv1a32 と同一実装
  let h = 0x811c9dc5;
  for(const b of new TextEncoder().encode(text)){
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
function aikotobaWeekMonday(now){  // 日本時間で、その週の月曜日 "YYYY-MM-DD"
  const jst = new Date((now || new Date()).getTime() + 9 * 3600 * 1000);
  const monday = new Date(Date.UTC(
    jst.getUTCFullYear(), jst.getUTCMonth(),
    jst.getUTCDate() - ((jst.getUTCDay() + 6) % 7)));
  return monday.toISOString().slice(0, 10);
}
function weeklyPassphrase(now){
  const monday = aikotobaWeekMonday(now);
  if(AIKOTOBA_OVERRIDES[monday]) return AIKOTOBA_OVERRIDES[monday];
  const letter = String.fromCharCode(65 + fnv1a32(PASSPHRASE_SEED + ":" + monday + ":1") % 26);
  const digit = 1 + fnv1a32(PASSPHRASE_SEED + ":" + monday + ":2") % 9;
  const num = String(100 + fnv1a32(PASSPHRASE_SEED + ":" + monday + ":3") % 900).padStart(3, "0");
  return letter + digit + "-" + num;
}
// 現在有効な合言葉（空文字なら合言葉なし）
function currentPassphrase(){
  return WEEKLY_PASSPHRASE ? weeklyPassphrase() : STATIC_PASSPHRASE;
}
// 解除状態のキー。週が変わると前の週の解除は無効になる
function unlockToken(){
  return WEEKLY_PASSPHRASE ? "week:" + aikotobaWeekMonday() : "static";
}
const UNLOCK_KEY = "tekken-files-unlocked";
const IMAGE_EXT = ["jpg","jpeg","png","gif","webp","avif","bmp","svg","heic","heif"];
const ICONS = {pdf:"📕",doc:"📘",docx:"📘",xls:"📗",xlsx:"📗",csv:"📗",ppt:"📙",pptx:"📙",
  zip:"🗜️",txt:"📄",md:"📄",mp3:"🎵",wav:"🎵",m4a:"🎵",mp4:"🎬",mov:"🎬"};

let files = [];        // {path,name,category,size,updatedAt,url}
let demoFiles = [];    // デモモード用
let currentTab = "all";

const $ = (id) => document.getElementById(id);
const extOf = (name) => (name.split(".").pop() || "").toLowerCase();
const isImage = (name) => IMAGE_EXT.includes(extOf(name));
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function fmtSize(n){ if(n==null) return ""; if(n<1024) return n+" B";
  if(n<1048576) return (n/1024).toFixed(1)+" KB"; if(n<1073741824) return (n/1048576).toFixed(1)+" MB";
  return (n/1073741824).toFixed(2)+" GB"; }
function fmtDate(iso){ if(!iso) return ""; const d=new Date(iso);
  return d.getFullYear()+"/"+String(d.getMonth()+1).padStart(2,"0")+"/"+String(d.getDate()).padStart(2,"0"); }
// 日本語ファイル名をそのままキーにすると環境で化けることがあるため、
// 表示名は保持しつつ保存キーは日時＋安全な文字に寄せる
function safeKey(name){
  const ext = extOf(name);
  const base = name.replace(/\.[^.]*$/,"").replace(/[^\w\-ぁ-んァ-ヶ一-龠ー]/g,"_").slice(0,60) || "file";
  const stamp = new Date().toISOString().replace(/[-:T]/g,"").slice(0,14);
  return stamp + "_" + base + (ext ? "."+ext : "");
}

/* ---------- Supabase Storage REST ---------- */
function apiHeaders(extra){ return Object.assign(
  { "apikey": CFG.SUPABASE_ANON_KEY, "Authorization": "Bearer "+CFG.SUPABASE_ANON_KEY }, extra||{}); }
function publicUrl(path){
  return CFG.SUPABASE_URL.replace(/\/$/,"") + "/storage/v1/object/public/" +
    BUCKET + "/" + path.split("/").map(encodeURIComponent).join("/");
}
async function sbList(prefix){
  const res = await fetch(CFG.SUPABASE_URL.replace(/\/$/,"") +
    "/storage/v1/object/list/" + BUCKET, {
    method:"POST",
    headers: apiHeaders({"Content-Type":"application/json"}),
    body: JSON.stringify({prefix, limit:1000, offset:0,
      sortBy:{column:"created_at", order:"desc"}}),
  });
  if(!res.ok) throw new Error("一覧取得失敗 ("+res.status+")");
  return res.json();
}
async function sbUpload(path, file){
  const res = await fetch(CFG.SUPABASE_URL.replace(/\/$/,"") +
    "/storage/v1/object/" + BUCKET + "/" + path.split("/").map(encodeURIComponent).join("/"), {
    method:"POST",
    headers: apiHeaders({"Content-Type": file.type || "application/octet-stream", "x-upsert":"false"}),
    body: file,
  });
  if(!res.ok) throw new Error("アップロード失敗 ("+res.status+")");
}
async function sbDelete(path){
  const res = await fetch(CFG.SUPABASE_URL.replace(/\/$/,"") +
    "/storage/v1/object/" + BUCKET, {
    method:"DELETE",
    headers: apiHeaders({"Content-Type":"application/json"}),
    body: JSON.stringify({prefixes:[path]}),
  });
  if(!res.ok) throw new Error("削除失敗 ("+res.status+")");
}

/* ---------- 一覧 ---------- */
async function loadFiles(){
  if(!isUnlocked()) return;   // 合言葉未解除では一覧も読み込まない
  $("status").textContent = "読み込み中…";
  try{
    if(DEMO){
      files = demoFiles.slice();
    }else{
      files = [];
      for(const cat of ["photos","docs"]){
        const rows = await sbList(cat);
        for(const r of rows){
          if(!r.name || r.name === ".emptyFolderPlaceholder") continue;
          const path = cat + "/" + r.name;
          files.push({ path, name:r.name, category:cat,
            size: r.metadata ? r.metadata.size : null,
            updatedAt: r.updated_at || r.created_at,
            url: publicUrl(path) });
        }
      }
    }
    $("status").textContent = files.length + " 件" + (DEMO ? "（デモモード）" : "");
  }catch(e){
    $("status").textContent = "読み込みエラー: " + e.message +
      "（config.js・バケット名・Storageポリシーを確認してください）";
    files = [];
  }
  render();
}

function visible(){
  const q = $("search").value.trim().toLowerCase();
  let list = files.filter(f =>
    (currentTab==="all" || f.category===currentTab) &&
    (!q || f.name.toLowerCase().includes(q)));
  const sort = $("sort").value;
  list.sort((a,b)=>{
    if(sort==="name") return a.name.localeCompare(b.name,"ja");
    if(sort==="size") return (b.size||0)-(a.size||0);
    const da=new Date(a.updatedAt||0), db=new Date(b.updatedAt||0);
    return sort==="old" ? da-db : db-da;
  });
  return list;
}

function render(){
  const list = visible();
  const photos = list.filter(f=>f.category==="photos");
  const docs = list.filter(f=>f.category==="docs");
  $("gallery-title").hidden = currentTab==="docs";
  $("gallery").hidden = currentTab==="docs";
  $("gallery-empty").hidden = currentTab==="docs" || photos.length>0;
  $("docs-title").hidden = currentTab==="photos";
  $("file-list").hidden = currentTab==="photos";
  $("docs-empty").hidden = currentTab==="photos" || docs.length>0;

  $("gallery").innerHTML = photos.map(f=>`
    <div class="photo">
      <img src="${esc(f.url)}" alt="${esc(f.name)}" loading="lazy" data-preview="${esc(f.path)}">
      <div class="meta">
        <div class="name">${esc(f.name)}</div>
        <div class="sub2">${fmtDate(f.updatedAt)} ${fmtSize(f.size)}</div>
        <div class="actions">
          <a href="${esc(f.url)}" download="${esc(f.name)}">ダウンロード</a>
          <button class="del" data-delete="${esc(f.path)}">削除</button>
        </div>
      </div>
    </div>`).join("");

  $("file-list").innerHTML = docs.map(f=>`
    <li>
      <span class="file-icon">${ICONS[extOf(f.name)] || "📄"}</span>
      <div class="file-main">
        <div class="name">${esc(f.name)}</div>
        <div class="sub2">${fmtDate(f.updatedAt)} ${fmtSize(f.size)}</div>
      </div>
      <div class="actions">
        <a href="${esc(f.url)}" download="${esc(f.name)}">ダウンロード</a>
        <button class="del" data-delete="${esc(f.path)}">削除</button>
      </div>
    </li>`).join("");
}

/* ---------- アップロード ---------- */
async function handleFiles(fileList){
  if(!isUnlocked()) return;   // 合言葉未解除ではアップロード不可
  const catSel = $("category").value;
  for(const file of fileList){
    const li = document.createElement("li");
    li.innerHTML = `<span>${esc(file.name)}</span><span>アップロード中…</span>`;
    $("upload-list").prepend(li);
    const setMsg = (t, err) => { li.lastChild.textContent = t; li.classList.toggle("err", !!err); };
    try{
      if(file.size > MAX_BYTES) throw new Error("上限 "+(CFG.MAX_FILE_MB||50)+"MB 超過");
      const category = catSel !== "auto" ? catSel : (isImage(file.name) ? "photos" : "docs");
      const path = category + "/" + safeKey(file.name);
      if(DEMO){
        demoFiles.unshift({ path, name:file.name, category, size:file.size,
          updatedAt:new Date().toISOString(), url:URL.createObjectURL(file) });
      }else{
        await sbUpload(path, file);
      }
      setMsg("完了");
    }catch(e){ setMsg("失敗: " + e.message, true); }
  }
  await loadFiles();
}

/* ---------- 削除・プレビュー ---------- */
document.addEventListener("click", async (e)=>{
  const del = e.target.closest("[data-delete]");
  if(del){
    const path = del.dataset.delete;
    if(!confirm("削除しますか？\n" + path)) return;
    try{
      if(DEMO) demoFiles = demoFiles.filter(f=>f.path!==path);
      else await sbDelete(path);
      await loadFiles();
    }catch(err){ alert(err.message); }
    return;
  }
  const img = e.target.closest("[data-preview]");
  if(img){
    const f = files.find(x=>x.path===img.dataset.preview);
    if(!f) return;
    $("preview-img").src = f.url;
    $("preview-name").textContent = f.name;
    const dl = $("preview-download");
    dl.href = f.url; dl.setAttribute("download", f.name);
    $("preview").hidden = false;
  }
});
$("preview-close").addEventListener("click", ()=>{ $("preview").hidden = true; });
$("preview").addEventListener("click", (e)=>{ if(e.target.id==="preview") $("preview").hidden = true; });

/* ---------- UI配線 ---------- */
const dz = $("dropzone"), input = $("file-input");
dz.addEventListener("click", ()=>input.click());
dz.addEventListener("keydown", (e)=>{ if(e.key==="Enter"||e.key===" ") input.click(); });
input.addEventListener("change", ()=>{ handleFiles([...input.files]); input.value=""; });
["dragenter","dragover"].forEach(ev=>dz.addEventListener(ev,(e)=>{e.preventDefault();dz.classList.add("drag");}));
["dragleave","drop"].forEach(ev=>dz.addEventListener(ev,(e)=>{e.preventDefault();dz.classList.remove("drag");}));
dz.addEventListener("drop",(e)=>handleFiles([...e.dataTransfer.files]));
document.querySelectorAll(".tabs button").forEach(b=>b.addEventListener("click",()=>{
  document.querySelectorAll(".tabs button").forEach(x=>x.classList.remove("active"));
  b.classList.add("active"); currentTab = b.dataset.tab; render();
}));
$("search").addEventListener("input", render);
$("sort").addEventListener("change", render);
$("reload").addEventListener("click", loadFiles);

/* ---------- 合言葉ゲート ---------- */
// 合言葉なし設定、またはこのタブで解除済みなら入れる
function isUnlocked(){
  if(!currentPassphrase()) return true;
  try{ return sessionStorage.getItem(UNLOCK_KEY) === unlockToken(); }catch(e){ return false; }
}
function unlock(){
  try{ sessionStorage.setItem(UNLOCK_KEY, unlockToken()); }catch(e){}
  document.body.classList.remove("locked");
  $("gate").hidden = true;
  loadFiles();
}
// 合言葉が合えば true（画面遷移込み）、違えば false
function tryUnlock(value){
  const pass = currentPassphrase();
  const input = String(value).trim();
  // 週替わり合言葉（編成名形式）は大文字・小文字どちらでも可
  const ok = WEEKLY_PASSPHRASE
    ? input.toUpperCase() === pass.toUpperCase()
    : input === pass;
  if(!pass || ok){ unlock(); return true; }
  return false;
}
$("gate-form").addEventListener("submit", (e)=>{
  e.preventDefault();
  if(tryUnlock($("gate-pass").value)){
    $("gate-error").hidden = true;
  }else{
    $("gate-error").hidden = false;
    $("gate-pass").value = "";
    $("gate-pass").focus();
  }
});

if(CFG.SITE_TITLE){
  document.title = CFG.SITE_TITLE;
  $("site-title").textContent = CFG.SITE_TITLE;
  $("gate-title").textContent = CFG.SITE_TITLE;
}
if(DEMO) $("mode-badge").hidden = false;
if(isUnlocked()){
  document.body.classList.remove("locked");
  $("gate").hidden = true;
  loadFiles();
}else{
  document.body.classList.add("locked");
  $("gate").hidden = false;
  $("gate-pass").focus();
}
