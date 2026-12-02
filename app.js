const $=id=>document.getElementById(id);
const PHOTO='photo',VIDEO='video';
const copy={photo:{noun:'foto',accept:'image/png,image/jpeg,image/webp',formats:'PNG · JPG · WEBP',limits:'Maks. 90 MB · Resolusi input hingga 4 MP',title:'Bawa rendermu ke level berikutnya.',description:'Tarik foto ke sini, atau pilih dari perangkatmu.',tip:'Mulai dari gambar aslinya.',tipText:'Gunakan file render asli, bukan screenshot. Detail yang lebih bersih memberi bahan yang lebih baik untuk upscale.'},video:{noun:'video',accept:'video/mp4,video/quicktime,video/webm',formats:'MP4 · MOV · WEBM',limits:'Maks. 90 MB · 30 detik · Input hingga 1080p',title:'Bikin setiap frame lebih tajam.',description:'Tarik video ke sini, atau pilih dari perangkatmu.',tip:'PC bekerja, kamu bisa lanjut berkarya.',tipText:'Setelah upload selesai, proses tetap berjalan walaupun halaman ditutup. PC harus tetap menyala dan tidak sleep.'}};
let mode=localStorage.getItem('clipready-tool')===VIDEO?VIDEO:PHOTO,photoScale=4,available=false,busy=false,uploading=false,reading=false,jobs=[],photoScales=[2,4],refreshing=false;
let selectionVersion=0,toastTimer,previewURL=null,previewJob=null;
const drafts={photo:null,video:null};
const linkedPC=new URLSearchParams(location.hash.slice(1)).get('pc');
const validLinkedPC=linkedPC&&/^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/?$/.test(linkedPC)?linkedPC:'';
$('endpoint').value=validLinkedPC||(location.hostname==='127.0.0.1'?location.origin:'')||localStorage.getItem('clipready-endpoint')||window.CLIPREADY_API||'';
let base='',session='';
try{base=validBase($('endpoint').value);const auth=JSON.parse(localStorage.getItem('clipready-auth')||sessionStorage.getItem('clipready-auth')||'null');if(auth?.endpoint===base&&auth.expires>Date.now())session=auth.session;}catch{}
function validBase(value){const u=new URL(value);if(u.username||u.password||(u.protocol!=='https:'&&!['127.0.0.1','localhost'].includes(u.hostname)))throw Error('Gunakan alamat HTTPS dari Koneksi-PC.txt.');return u.origin;}
function clearAuth(){session='';localStorage.removeItem('clipready-auth');sessionStorage.removeItem('clipready-auth');sessionStorage.removeItem('clipready-session');}
function notify(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,6000);}
function errorBox(id,message){$(id).textContent=message;$(id).hidden=!message;}
function icon(name){const el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.classList.add('icon');const use=document.createElementNS(el.namespaceURI,'use');use.setAttribute('href','#i-'+name);el.append(use);return el;}
async function api(route,opts={}){const requestBase=base,requestSession=session;const r=await fetch(requestBase+route,{...opts,headers:{'X-ClipReady':'1',...(requestSession?{Authorization:'Bearer '+requestSession}:{}),...opts.headers},signal:AbortSignal.timeout(20000)});let data;try{data=await r.json();}catch{throw Error('Koneksi PC belum tersedia. Jalankan launcher dan periksa alamat koneksinya.');}if(!r.ok){if(r.status===401&&base===requestBase&&session===requestSession){clearAuth();available=false;setConnection('PIN diperlukan','offline','Masukkan PIN untuk menghubungkan perangkat ini.');}throw Error(data.error||'Permintaan gagal.');}return data;}
function scale(){return mode===PHOTO?photoScale:2;}
function setConnection(label,state,message=''){$('status-text').textContent=label;$('status-dot').className='status-dot '+state;$('connection-banner').hidden=available&&!busy;$('connection-copy').textContent=message;$('banner-connect').hidden=available&&busy;}
function updateControls(){const draft=drafts[mode],s=scale();const modelReady=mode===VIDEO||photoScales.includes(s);$('start').disabled=!draft||reading||uploading||busy||(available&&!modelReady);$('start-label').textContent=uploading?'Mengirim file…':reading?'Membaca file…':busy?'PC sedang memproses…':!draft?`Pilih ${copy[mode].noun} untuk mulai`:!available?'Hubungkan PC untuk mulai':!modelReady?'Model belum siap':`Upscale ${copy[mode].noun} ${s}×`;$('action-hint').textContent=busy?'Tunggu proses yang sedang berjalan selesai.':mode===PHOTO?'Hasil berupa PNG, diproses oleh GPU PC kamu.':'Hasil berupa MP4. Audio sumber ikut disertakan.';$('file').disabled=uploading;$('remove-file').disabled=uploading;document.querySelectorAll('[data-tool],input[name=scale]').forEach(e=>e.disabled=uploading);}
function updateOutput(){const draft=drafts[mode],s=scale();$('input-size').textContent=draft?`${draft.width} × ${draft.height}`:'Belum ada file';$('output-size').textContent=draft?`${draft.width*s} × ${draft.height*s}`:`Pilih ${copy[mode].noun} dulu`;$('output-format').textContent=mode===PHOTO?'PNG':'MP4';$('model-label').textContent=`Real-ESRGAN ${s}×`;$('model-description').textContent=mode===PHOTO?`RealESRGAN_x${s}plus untuk render dan gambar umum. Model tidak otomatis memulihkan semua detail yang hilang. PNG transparan belum dijamin mempertahankan transparansinya.`:'RealESRGAN_x2plus memperbesar setiap frame. Video disimpan sebagai MP4 H.264 dengan audio AAC. Video dengan FPS bervariasi dinormalisasi ke FPS rata-rata.';$('scale-note').textContent=s===4?'4× lebar dan tinggi, 16× jumlah piksel. Proses lebih lama dari 2×.':'2× lebar dan tinggi, 4× jumlah piksel. Lebih ringan untuk GPU.';updateControls();}
function renderSelection(){const draft=drafts[mode];$('dropzone').hidden=!!draft;$('selection').hidden=!draft;$('source-preview').replaceChildren();if(draft){const el=document.createElement(mode===PHOTO?'img':'video');el.src=draft.url;if(mode===PHOTO)el.alt='Preview foto yang dipilih';else{el.controls=true;el.playsInline=true;el.preload='metadata';}$('source-preview').append(el);$('file-name').textContent=draft.file.name;$('file-meta').textContent=`${(draft.file.size/1048576).toFixed(1)} MB · ${draft.width} × ${draft.height}${draft.duration?' · '+draft.duration.toFixed(1)+' detik':''}`;}$('file').value='';updateOutput();}
function setMode(next){if(uploading)return;mode=next;localStorage.setItem('clipready-tool',mode);const c=copy[mode];document.querySelectorAll('[data-tool]').forEach(b=>{b.setAttribute('aria-selected',String(b.dataset.tool===mode));b.tabIndex=b.dataset.tool===mode?0:-1;});$('tool-panel').setAttribute('aria-labelledby','tab-'+mode);$('upload-title').textContent='Pilih '+c.noun;$('input-formats').textContent=c.formats;$('limits').textContent=c.limits;$('drop-title').textContent=c.title;$('drop-copy').textContent=c.description;$('pick-label').textContent='Pilih '+c.noun;$('pick-icon').setAttribute('href','#i-'+mode);$('file-kind-icon').setAttribute('href','#i-'+mode);$('file').accept=c.accept;$('file').setAttribute('aria-label','Pilih '+c.noun);$('photo-settings').hidden=mode!==PHOTO;$('video-settings').hidden=mode!==VIDEO;$('results-title').textContent='Riwayat '+c.noun;$('tip-title').textContent=c.tip;$('tip-copy').textContent=c.tipText;errorBox('file-error','');renderSelection();renderJobs();}
document.querySelectorAll('[data-tool]').forEach(b=>{b.onclick=()=>setMode(b.dataset.tool);b.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?PHOTO:e.key==='End'?VIDEO:mode===PHOTO?VIDEO:PHOTO;setMode(next);$('tab-'+next).focus();}};});
document.querySelectorAll('input[name=scale]').forEach(e=>e.onchange=()=>{photoScale=Number(e.value);updateOutput();});
function clearDraft(kind){if(drafts[kind])URL.revokeObjectURL(drafts[kind].url);drafts[kind]=null;}
function readMedia(file,kind,url){return new Promise((resolve,reject)=>{const el=document.createElement(kind===PHOTO?'img':'video');const cleanup=()=>{clearTimeout(timer);el.onload=el.onloadedmetadata=el.onerror=null;if(kind===VIDEO){el.removeAttribute('src');el.load();}};const timer=setTimeout(()=>{cleanup();reject(Error('File terlalu lama dibaca. Pilih file lain.'));},15000);el.onerror=()=>{cleanup();reject(Error('File tidak bisa dibaca di browser ini. Coba PNG/JPG untuk foto atau MP4 H.264 untuk video.'));};const done=()=>{const result={width:kind===PHOTO?el.naturalWidth:el.videoWidth,height:kind===PHOTO?el.naturalHeight:el.videoHeight,duration:kind===VIDEO?el.duration:0};cleanup();resolve(result);};if(kind===PHOTO)el.onload=done;else{el.preload='metadata';el.onloadedmetadata=done;}el.src=url;});}
async function selectFile(file){if(!file||uploading)return;const kind=mode,version=++selectionVersion;errorBox('file-error','');clearDraft(kind);reading=true;renderSelection();let url;try{const type=kind===PHOTO?/\.(png|jpe?g|webp)$/i:/\.(mp4|mov|webm)$/i;if(!type.test(file.name))throw Error(kind===PHOTO?'Pilih PNG, JPG, atau WEBP. Untuk video, gunakan tab Upscale Video.':'Pilih MP4, MOV, atau WEBM. Untuk foto, gunakan tab Upscale Foto.');if(file.size>90*1048576)throw Error('File terlalu besar. Batas upload adalah 90 MB.');url=URL.createObjectURL(file);const meta=await readMedia(file,kind,url);if(version!==selectionVersion){URL.revokeObjectURL(url);return;}if(!meta.width||!meta.height)throw Error('Resolusi file tidak dapat dibaca.');if(meta.width*meta.height>(kind===PHOTO?4194304:2073600))throw Error(kind===PHOTO?'Resolusi foto melebihi 4 MP. Kecilkan gambar asli terlebih dahulu.':'Resolusi video melebihi 1080p. Gunakan input hingga 1920×1080 atau 1080×1920.');if(kind===VIDEO&&(!Number.isFinite(meta.duration)||meta.duration>30.05))throw Error('Video maksimal 30 detik. Potong durasinya terlebih dahulu.');drafts[kind]={file,url,...meta};}catch(e){if(url)URL.revokeObjectURL(url);if(version===selectionVersion&&mode===kind)errorBox('file-error',e.message);}finally{if(version===selectionVersion){reading=false;renderSelection();}}}
$('file').onchange=()=>void selectFile($('file').files[0]);$('remove-file').onclick=()=>{++selectionVersion;reading=false;clearDraft(mode);errorBox('file-error','');renderSelection();};
for(const event of ['dragenter','dragover'])$('dropzone').addEventListener(event,e=>{e.preventDefault();$('dropzone').classList.add('dragover');});for(const event of ['dragleave','drop'])$('dropzone').addEventListener(event,e=>{e.preventDefault();$('dropzone').classList.remove('dragover');if(event==='drop')void selectFile(e.dataTransfer.files[0]);});
async function refresh(){if(!base||!session||refreshing)return;refreshing=true;const currentBase=base,currentSession=session,revision=submittedRevision;try{const s=await api('/api/status');if(currentBase!==base||currentSession!==session)return;available=s.ready;busy=s.busy;photoScales=s.photoScales||[2];setConnection(s.ready?(s.busy?'PC bekerja':'PC siap'):'PC belum siap',s.ready?(s.busy?'working':'ready'):'offline',s.ready&&s.busy?'PC sedang mengerjakan satu file. Kamu bisa menyiapkan file berikutnya.':s.message);const list=await api('/api/jobs');if(currentBase===base&&currentSession===session&&revision===submittedRevision){jobs=list;renderJobs();}}catch(e){if(currentBase!==base)return;available=false;busy=false;setConnection(session?'PC offline':'PIN diperlukan','offline',session?'PC belum terjangkau. Pastikan launcher aktif; perbarui alamat dari Koneksi-PC.txt jika berubah.':'Hubungkan perangkat ini dengan PIN akses kamu.');}finally{refreshing=false;updateControls();renderInlineResult();}}
function openConnection(){errorBox('connection-error','');$('connection-details').open=!base;$('connected-actions').hidden=!session;$('connect').hidden=!!session&&available;document.querySelector('.connected-note').textContent=available?'Perangkat ini sudah terhubung. Tutup panel ini untuk mulai upscale.':'Sesi kamu masih dikenali, tetapi PC belum terjangkau. Periksa launcher atau perbarui alamat koneksi.';$('connect-submit').textContent=session?'Hubungkan ulang':'Hubungkan PC';if(!$('connection-dialog').open)$('connection-dialog').showModal();if(!session)$('code').focus();}
for(const id of ['connection-button','banner-connect','help-button'])$(id).onclick=openConnection;
$('close-connection').onclick=()=>$('connection-dialog').close();$('connection-dialog').addEventListener('close',()=>{$('code').value='';$('code').type='password';$('show-pin').textContent='Lihat';$('show-pin').setAttribute('aria-pressed','false');});
$('show-pin').onclick=()=>{const show=$('code').type==='password';$('code').type=show?'text':'password';$('show-pin').textContent=show?'Sembunyikan':'Lihat';$('show-pin').setAttribute('aria-pressed',String(show));};
$('endpoint').addEventListener('invalid',()=>$('connection-details').open=true);
$('connect').onsubmit=async e=>{e.preventDefault();errorBox('connection-error','');$('connect-submit').disabled=true;try{const next=validBase($('endpoint').value);if(next!==base)clearAuth();base=next;localStorage.setItem('clipready-endpoint',base);const r=await api('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:$('code').value,remember:$('remember').checked})});clearAuth();session=r.session;const auth=JSON.stringify({endpoint:base,session,expires:r.expires||Date.now()+12*3600000});($('remember').checked?localStorage:sessionStorage).setItem('clipready-auth',auth);$('connection-dialog').close();await refresh();notify(available?'Terhubung. PC siap untuk upscale.':'Terhubung. Tunggu mesin upscale selesai mulai.');}catch(e){errorBox('connection-error',e.message.includes('fetch')?'PC tidak terjangkau. Periksa launcher dan alamat koneksinya.':e.message);if(!session)available=false;updateControls();}finally{$('connect-submit').disabled=false;}};
$('logout').onclick=async()=>{try{await api('/api/logout',{method:'POST'});}catch{}clearAuth();available=false;jobs=[];busy=false;setConnection('Hubungkan PC','','Perangkat ini sudah dilupakan. Masukkan PIN untuk terhubung lagi.');$('connection-dialog').close();renderJobs();updateControls();notify('Sesi di perangkat ini sudah dihapus.');};
$('start').onclick=()=>{if(!drafts[mode]||uploading||busy||reading)return;if(!available){openConnection();return;}const kind=mode,draft=drafts[kind],s=scale();uploading=true;updateControls();errorBox('file-error','');$('upload-progress').hidden=false;$('upload-meter').value=0;$('upload-caption').textContent='Mengirim file ke PC…';const xhr=new XMLHttpRequest();xhr.open('POST',base+`/api/jobs?kind=${kind}&scale=${s}`);xhr.setRequestHeader('Authorization','Bearer '+session);xhr.setRequestHeader('X-ClipReady','1');xhr.setRequestHeader('X-File-Name',encodeURIComponent(draft.file.name));xhr.setRequestHeader('Content-Type','application/octet-stream');xhr.timeout=15*60*1000;xhr.upload.onprogress=e=>{if(e.lengthComputable){const n=Math.round(e.loaded/e.total*100);$('upload-meter').value=n;$('upload-caption').textContent=n===100?'Upload selesai. Menunggu PC menerima file…':`Mengirim ke PC… ${n}%`;}};const finish=()=>{uploading=false;$('upload-progress').hidden=true;updateControls();};xhr.onload=()=>{try{const result=JSON.parse(xhr.responseText);if(xhr.status!==202){if(xhr.status===401){clearAuth();available=false;}throw Error(result.error||'Upload gagal.');}jobs.unshift(result);sessionStorage.setItem(submittedKey(kind),result.id);submittedRevision++;busy=true;clearDraft(kind);finish();renderSelection();renderJobs();$('upload-title').scrollIntoView({block:'nearest'});void refresh();}catch(e){finish();errorBox('file-error',e.message);}};xhr.onerror=xhr.ontimeout=()=>{finish();errorBox('file-error','Upload terputus. File pilihanmu masih ada; periksa koneksi lalu coba lagi.');};xhr.send(draft.file);};
function node(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e;}
const inlineResult = { id: null, url: null, controller: null, status: null };
let submittedRevision = 0;

function submittedKey(kind) {
  return 'clipready-current-job:' + base + ':' + kind;
}

function clearInlineMedia() {
  inlineResult.controller?.abort();
  if (inlineResult.url) URL.revokeObjectURL(inlineResult.url);
  Object.assign(inlineResult, { id: null, url: null, controller: null, status: null });
  $('inline-media').replaceChildren();
  $('inline-media').hidden = true;
}

function resultMedia(job, url) {
  const media = node(job.kind === PHOTO ? 'img' : 'video');
  if (job.kind === PHOTO) media.alt = 'Hasil upscale ' + job.name;
  else {
    media.controls = true;
    media.playsInline = true;
  }
  media.src = url;
  return media;
}

async function loadInlineMedia(job) {
  const controller = new AbortController();
  inlineResult.controller = controller;
  $('inline-media').replaceChildren(node('p', 'muted', 'Memuat preview dari PC…'));
  try {
    const blob = await resultBlob(job, controller.signal);
    if (controller.signal.aborted) return;
    inlineResult.url = URL.createObjectURL(blob);
    const media = resultMedia(job, inlineResult.url);
    media.addEventListener('error', () => {
      if (controller.signal.aborted) return;
      $('inline-media').replaceChildren(node('p', 'muted', 'Preview tidak bisa diputar di browser ini. Kamu tetap bisa download hasilnya.'));
    });
    $('inline-media').replaceChildren(media);
  } catch {
    if (controller.signal.aborted) return;
    const retry = node('button', 'secondary', 'Muat ulang preview');
    retry.onclick = () => void loadInlineMedia(job);
    $('inline-media').replaceChildren(retry);
  }
}

function renderInlineResult() {
  const id = session && sessionStorage.getItem(submittedKey(mode));
  const job = id && jobs.find(item => item.id === id && item.kind === mode);
  const noun = copy[mode].noun;
  const done = job?.state === 'done';
  const failed = job?.state === 'error';
  $('inline-result').hidden = !job;
  $('editor-form').hidden = !!job;
  $('upload-title').textContent = done ? 'Hasil ' + noun : job ? 'Upscale ' + noun : 'Pilih ' + noun;
  $('input-formats').textContent = job ? (done ? (mode === PHOTO ? 'PNG' : 'MP4') : '') : copy[mode].formats;
  if (!job) {
    if (inlineResult.id) clearInlineMedia();
    return;
  }
  const status = done ? 'Upscale selesai' : job.message || 'Menunggu PC memproses file…';
  if (inlineResult.id !== id || inlineResult.status !== job.state) {
    clearInlineMedia();
    inlineResult.id = id;
    inlineResult.status = job.state;
    $('inline-name').textContent = job.name;
    $('inline-download').textContent = 'Download ' + noun;
    $('inline-next').textContent = 'Upload ' + noun + ' lain';
    $('inline-media').hidden = !done;
    if (done) void loadInlineMedia(job);
  }
  $('inline-meta').textContent = job.output ? `${job.output} · ${job.scale || 2}×` : '';
  if ($('inline-status').textContent !== status) $('inline-status').textContent = status;
  $('inline-progress').hidden = done || failed;
  $('inline-progress').value = job.progress || 0;
  $('inline-download').hidden = !done;
  $('inline-next').hidden = !done && !failed;
  $('inline-download').onclick = () => void downloadJob(job, $('inline-download'));
}

$('inline-next').onclick = () => {
  sessionStorage.removeItem(submittedKey(mode));
  renderSelection();
  renderInlineResult();
  $('file').click();
};
function renderJobs(){renderInlineResult();const list=jobs.filter(j=>j.kind===mode);$('results-count').textContent=list.length;if(!list.length){const empty=node('div','empty');const symbol=node('span','empty-icon');symbol.append(icon(mode));empty.append(symbol,node('h3','',`Hasil ${copy[mode].noun} kamu akan ada di sini.`),node('p','',session?'Mulai upscale untuk melihat progres, preview, dan hasil download.':'Hubungkan PC untuk melihat riwayat hasilmu.'));$('jobs').replaceChildren(empty);return;}const old=new Map([...$('jobs').children].map(e=>[e.dataset.id,e]));const cards=list.map(j=>{const version=String(j.updated)+j.state;let card=old.get(j.id);if(card?.dataset.version===version)return card;card=node('article','job');card.dataset.id=j.id;card.dataset.version=version;const top=node('div','job-top'),symbol=node('span','job-symbol');symbol.append(icon(j.kind));const title=node('div','job-title');title.append(node('strong','',j.name),node('small','',j.input?`${j.input} → ${j.output} · ${j.scale||2}×`:`${j.scale||2}× · ${copy[j.kind].noun}`));const status=node('span','job-state '+(j.state==='error'?'error':j.state==='done'?'':'processing'),j.state==='done'?'Selesai':j.state==='error'?'Gagal':'Diproses');top.append(symbol,title,status);card.append(top);if(j.state!=='done'){card.append(node('p','job-message',j.message));if(j.state!=='error'){const p=node('progress');p.max=100;p.value=j.progress;p.setAttribute('aria-label','Progres '+j.name);card.append(p);}}const actions=node('div','job-actions');if(j.state==='done'){const preview=node('button','outline','Lihat hasil');preview.onclick=()=>void showResult(j);const download=node('button','','Download');download.onclick=()=>void downloadJob(j,download);actions.append(preview,download);}if(['done','error'].includes(j.state)){const remove=node('button','remove','Hapus');remove.setAttribute('aria-label','Hapus hasil '+j.name);remove.onclick=async()=>{if(!confirm(`Hapus hasil "${j.name}" dari PC?`))return;remove.disabled=true;try{await api('/api/jobs/'+j.id,{method:'DELETE'});jobs=jobs.filter(x=>x.id!==j.id);renderJobs();}catch(e){notify(e.message);remove.disabled=false;}};actions.append(remove);}card.append(actions);return card;});$('jobs').replaceChildren(...cards);}
async function resultBlob(j,signal){const timeout=AbortSignal.timeout(180000);const r=await fetch(base+`/api/jobs/${j.id}/result`,{headers:{Authorization:'Bearer '+session},signal:signal?AbortSignal.any([signal,timeout]):timeout});if(!r.ok)throw Error(r.status===401?'Sesi akses berakhir. Hubungkan ulang menggunakan PIN.':'Hasil belum bisa diambil. Periksa koneksi PC.');return r.blob();}
function triggerDownload(url,j){const a=document.createElement('a');a.href=url;a.download=`${j.name.replace(/\.[^.]+$/,'')}-${j.scale||2}x.${j.kind===PHOTO?'png':'mp4'}`;document.body.append(a);a.click();a.remove();}
async function downloadJob(j,button){button.disabled=true;const label=button.textContent;button.textContent='Mengambil…';try{if(inlineResult.id===j.id&&inlineResult.url){triggerDownload(inlineResult.url,j);}else if(previewJob?.id===j.id&&previewURL){triggerDownload(previewURL,j);}else{const url=URL.createObjectURL(await resultBlob(j));triggerDownload(url,j);setTimeout(()=>URL.revokeObjectURL(url),60000);}}catch(e){notify(e.message);}finally{button.disabled=false;button.textContent=label;}}
let previewVersion=0;
async function showResult(j){const version=++previewVersion;previewJob=j;$('result-title').textContent=j.name;$('result-meta').textContent=`${j.input} → ${j.output} · ${j.scale||2}×`;$('result-media').replaceChildren(node('p','muted','Mengambil hasil dari PC…'));$('download-preview').disabled=true;$('preview-dialog').showModal();try{const blob=await resultBlob(j);if(version!==previewVersion||!$('preview-dialog').open)return;previewURL=URL.createObjectURL(blob);$('result-media').replaceChildren(resultMedia(j,previewURL));$('download-preview').disabled=false;}catch(e){$('result-media').replaceChildren(node('p','muted',e.message));}}
$('download-preview').onclick=()=>{if(previewJob&&previewURL)triggerDownload(previewURL,previewJob);};$('close-preview').onclick=()=>$('preview-dialog').close();$('preview-dialog').addEventListener('close',()=>{++previewVersion;if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;previewJob=null;$('result-media').replaceChildren();});
window.addEventListener('hashchange',()=>{const next=new URLSearchParams(location.hash.slice(1)).get('pc');if(next&&/^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/?$/.test(next)&&next!==base){clearAuth();base=validBase(next);$('endpoint').value=base;available=false;busy=false;jobs=[];setConnection('Hubungkan PC','','Alamat PC diperbarui. Masukkan PIN untuk terhubung.');renderJobs();updateControls();}});
setMode(mode);if(session)void refresh();else setConnection('Hubungkan PC','','Kamu bisa pilih file dulu. Hubungkan PC saat siap memproses.');
setInterval(()=>{if(!document.hidden)void refresh();},5000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
