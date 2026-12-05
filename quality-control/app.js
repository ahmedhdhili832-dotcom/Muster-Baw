(() => {
  'use strict';
  const KEY = 'muster_qc_workspace_v1';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => Array.from(root.querySelectorAll(s));
  const now = () => new Date().toISOString();
  const uid = prefix => prefix + '-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2,6).toUpperCase();
  const esc = value => String(value ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
  const blank = () => ({settings:{workspace:'Quality Control',site:'',inspector:'',line:''}, inspections:[], defects:[], capas:[], fmeas:[], controls:[], technical:[], drawings:[], audit:[]});
  function readStore(){try{return Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)||'{}'));}catch(e){return blank();}}
  let db = readStore();
  let activePdf = null, activePages = [], currentPdfPage = 1, drawingName = '', drawingImageUrl = null, currentHits = [];
  function persist(){localStorage.setItem(KEY, JSON.stringify(db));}
  function log(action, record, details){db.audit.unshift({at:now(),action,record,details});db.audit=db.audit.slice(0,250);persist();}
  function toast(message,type){const el=document.createElement('div');el.className='toast '+(type||'');el.textContent=message;$('#toastHost').appendChild(el);setTimeout(()=>el.remove(),3400);}
  function dateShort(value){if(!value)return '—';return new Date(value).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'});}
  function dayShort(value){if(!value)return '—';return new Date(value).toLocaleDateString('fr-FR');}
  function statusPill(status){const cls=status==='OK'||status==='Pass'||status==='Closed'?'ok':status==='NOK'||status==='Critical'?'bad':status==='Major'||status==='To review'||status==='Contained'?'warn':'';return '<span class="pill '+cls+'">'+esc(status)+'</span>';}
  function showPage(page){
    $$('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+page));
    $$('.nav-link').forEach(x=>x.classList.toggle('active',x.dataset.page===page));
    $('#pageCrumb').textContent=({dashboard:'Dashboard',inspections:'Inspections',drawing:'Drawing Assistant',defects:'Defect Management',ncr:'Non-Conformities',capa:'8D / CAPA',fmea:'FMEA',controlplan:'Control Plan',quality:'Quality Analytics',references:'Standards Library',reports:'Reports & Exports',settings:'Settings & Data'})[page]||page;
    $('#sidebar').classList.remove('open');
    if(page==='dashboard')renderDashboard();
    if(page==='inspections')renderInspections();
    if(page==='defects')renderDefects();
    if(page==='ncr')renderNcr();
    if(page==='capa')renderCapas();
    if(page==='fmea')renderFmea();
    if(page==='controlplan')renderControls();
    if(page==='quality')renderQuality();
    if(page==='references')renderReferences();
    if(page==='reports')renderReports();
    if(page==='settings')renderSettings();
  }
  document.addEventListener('click',e=>{
    const nav=e.target.closest('[data-page]'); if(nav){showPage(nav.dataset.page);return;}
    const go=e.target.closest('[data-go]'); if(go){showPage(go.dataset.go);return;}
    const query=e.target.closest('[data-query]'); if(query){$('#drawingQuestion').value=query.dataset.query;runDrawingSearch(query.dataset.query);}
  });
  $('#mobileMenu').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
  $('#quickSearchBtn').addEventListener('click',()=>{showPage('drawing');$('#drawingQuestion').focus();});

  const checks=[
    ['Visual condition','Damaged insulation, cuts, contamination, deformation'],
    ['Wire identity & colour','Wire number and colour against approved documentation'],
    ['Wire section','Cross-section / marking against approved specification'],
    ['Length & dimensions','Measurement against the applicable drawing / tolerance'],
    ['Connector & cavity','Correct connector, orientation, cavity and terminal'],
    ['Crimping','Crimp appearance and approved measurement / test evidence'],
    ['Routing & branches','Routing, branch position, clips and retainers'],
    ['Electrical test','Continuity, short circuit and test result where applicable']
  ];
  function buildChecklist(){
    $('#inspectionChecklist').innerHTML=checks.map((c,i)=>'<div class="check-row"><div><b>'+esc(c[0])+'</b><small>'+esc(c[1])+'</small></div><select name="check_'+i+'"><option value="Not checked">Not checked</option><option value="OK">OK</option><option value="NOK">NOK</option><option value="N/A">N/A</option></select></div>').join('');
  }
  function inspectionResult(items){
    if(items.some(x=>x.result==='NOK'))return 'NOK';
    if(items.some(x=>x.result==='Not checked'))return 'To review';
    return 'Pass';
  }
  $('#inspectionForm').addEventListener('submit',e=>{
    e.preventDefault();const f=e.currentTarget, v=Object.fromEntries(new FormData(f));
    const items=checks.map((c,i)=>({name:c[0],guide:c[1],result:v['check_'+i]||'Not checked'}));
    const record={id:uid('INSP'),createdAt:now(),product:v.product,part:v.part,lot:v.lot,line:v.line,shift:v.shift,inspector:v.inspector||db.settings.inspector,type:v.type,revision:v.revision,notes:v.notes,items,result:inspectionResult(items)};
    db.inspections.unshift(record);log('Inspection created',record.id,record.product+' · '+record.result);persist();f.reset();buildChecklist();renderInspections();renderDashboard();toast('Inspection saved: '+record.id, 'success');
  });
  function renderInspections(){
    const host=$('#inspectionHistory');
    host.innerHTML=db.inspections.length?db.inspections.slice(0,40).map(x=>'<div class="stack-item"><div><b>'+esc(x.id)+' · '+esc(x.product)+'</b><small>'+esc(x.type)+' · '+esc(x.lot||'No lot')+' · '+dateShort(x.createdAt)+'</small></div>'+statusPill(x.result)+'</div>').join(''):'<div class="empty-row">No inspection saved yet.</div>';
  }

  $('#defectForm').addEventListener('submit',e=>{
    e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));
    const id=uid('DEF'), record={id,ncrId:uid('NCR'),createdAt:now(),category:v.category,severity:v.severity,product:v.product,location:v.location,lot:v.lot,quantity:Number(v.quantity)||1,detectedAt:v.detectedAt,owner:v.owner,description:v.description,containment:v.containment,status:'Open'};
    db.defects.unshift(record);log('Defect recorded',id,record.category+' · '+record.severity);persist();e.currentTarget.reset();renderDefects();renderDashboard();toast('Defect recorded and NCR created.', 'success');
  });
  function renderDefects(){
    const filter=$('#defectFilter').value;const rows=db.defects.filter(x=>filter==='All'||x.status===filter);
    $('#defectCount').textContent=db.defects.length+' records';
    $('#defectRegister').innerHTML=rows.length?rows.map(x=>'<div class="stack-item"><div><b>'+esc(x.id)+' · '+esc(x.category)+'</b><small>'+esc(x.product)+' · '+esc(x.location||'Location not specified')+' · '+esc(x.severity)+' · '+dateShort(x.createdAt)+'</small><small>'+esc(x.description)+'</small></div><div class="stack-item-actions">'+statusPill(x.status)+'<button class="mini-btn" data-defect-action="cycle" data-id="'+esc(x.id)+'">Status</button></div></div>').join(''):'<div class="empty-row">No defect records for this filter.</div>';
  }
  $('#defectFilter').addEventListener('change',renderDefects);
  $('#defectRegister').addEventListener('click',e=>{
    const b=e.target.closest('[data-defect-action]');if(!b)return;const r=db.defects.find(x=>x.id===b.dataset.id);if(!r)return;
    r.status=r.status==='Open'?'Contained':r.status==='Contained'?'Closed':'Open';log('Defect status changed',r.id,r.status);persist();renderDefects();renderNcr();renderDashboard();
  });
  function renderNcr(){
    $('#ncrTable').innerHTML=db.defects.length?db.defects.map(x=>'<tr><td><b>'+esc(x.ncrId)+'</b></td><td>'+esc(x.category)+'</td><td>'+esc(x.product)+'</td><td>'+statusPill(x.severity)+'</td><td>'+esc(x.owner||'—')+'</td><td>'+statusPill(x.status)+'</td><td>'+dayShort(x.createdAt)+'</td></tr>').join(''):'<tr><td colspan="7" class="empty-row">No NCR yet. Create a defect to generate an NCR reference.</td></tr>';
  }
  $('#refreshNcr').addEventListener('click',renderNcr);

  function renderCapas(){
    const select=$('#capaDefect');const old=select.value;
    select.innerHTML='<option value="">Select defect / NCR (optional)</option>'+db.defects.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.ncrId+' · '+x.category+' · '+x.product)+'</option>').join('');
    if(old)select.value=old;
    $('#capaRegister').innerHTML=db.capas.length?db.capas.map(x=>'<div class="stack-item"><div><b>'+esc(x.id)+' · '+esc(x.problem.slice(0,100))+'</b><small>'+esc(x.team||'Team not set')+' · '+dateShort(x.createdAt)+'</small><small>Linked: '+esc(x.defectId||'No NCR linked')+'</small></div>'+statusPill(x.status)+'</div>').join(''):'<div class="empty-row">No 8D / CAPA records.</div>';
  }
  $('#capaForm').addEventListener('submit',e=>{
    e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));const r={id:uid('8D'),createdAt:now(),status:'Open',...v};
    db.capas.unshift(r);log('8D / CAPA created',r.id,r.problem.slice(0,120));persist();e.currentTarget.reset();renderCapas();toast('8D / CAPA saved.','success');
  });

  $('#fmeaForm').addEventListener('submit',e=>{
    e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));
    const severity=Math.min(10,Math.max(1,Number(v.severity)||1)),occurrence=Math.min(10,Math.max(1,Number(v.occurrence)||1)),detection=Math.min(10,Math.max(1,Number(v.detection)||1));
    const r={id:uid('FMEA'),createdAt:now(),...v,severity,occurrence,detection,rpn:severity*occurrence*detection};db.fmeas.unshift(r);log('FMEA item added',r.id,r.step+' · RPN '+r.rpn);persist();e.currentTarget.reset();renderFmea();toast('FMEA item added.','success');
  });
  function renderFmea(){
    $('#fmeaTable').innerHTML=db.fmeas.length?db.fmeas.map(x=>'<tr><td><b>'+esc(x.step)+'</b><small>'+esc(x.failure)+'</small></td><td>'+x.severity+'</td><td>'+x.occurrence+'</td><td>'+x.detection+'</td><td>'+statusPill(String(x.rpn))+'</td></tr>').join(''):'<tr><td colspan="5" class="empty-row">No risk item added.</td></tr>';
  }
  $('#controlForm').addEventListener('submit',e=>{
    e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));const r={id:uid('CP'),createdAt:now(),...v};db.controls.unshift(r);log('Control point added',r.id,r.process+' · '+r.characteristic);persist();e.currentTarget.reset();renderControls();toast('Control point saved.','success');
  });
  function renderControls(){
    $('#controlTable').innerHTML=db.controls.length?db.controls.map(x=>'<tr><td><b>'+esc(x.process)+'</b></td><td>'+esc(x.characteristic)+'<small>'+esc(x.spec)+'</small></td><td>'+esc(x.method)+'</td><td>'+esc(x.frequency)+'</td><td>'+esc(x.owner)+'</td></tr>').join(''):'<tr><td colspan="5" class="empty-row">No control point saved.</td></tr>';
  }

  function metrics(){
    const total=db.inspections.length, pass=db.inspections.filter(x=>x.result==='Pass').length, nok=db.inspections.filter(x=>x.result==='NOK').length, open=db.defects.filter(x=>x.status!=='Closed').length;
    const rate=total?Math.round(pass/total*100):0;
    return {total,pass,nok,open,rate};
  }
  function stat(label,value,note,icon){return '<article class="stat-card"><div class="stat-top"><span>'+label+'</span><span class="stat-icon">'+icon+'</span></div><strong class="stat-value">'+value+'</strong><small class="stat-note">'+note+'</small></article>';}
  function renderStats(target){
    const m=metrics();$(target).innerHTML=[
      stat('Total inspections',m.total,'Saved inspection records','☑'),
      stat('First pass · recorded',m.rate+'%',m.pass+' passed / '+m.total+' total','↗'),
      stat('NOK inspections',m.nok,'Require review / action','⚑'),
      stat('Open defects',m.open,db.defects.length+' defects recorded','!')].join('');
  }
  function renderDashboard(){
    renderStats('#dashboardStats');
    const rows=db.inspections.slice(0,6);
    $('#recentInspections').innerHTML=rows.length?rows.map(x=>'<tr><td><b>'+esc(x.id)+'</b><small>'+esc(x.type)+'</small></td><td>'+esc(x.product)+'</td><td>'+statusPill(x.result)+'</td><td>'+dayShort(x.createdAt)+'</td></tr>').join(''):'<tr><td colspan="4" class="empty-row">No inspection activity yet.</td></tr>';
    const defects=db.defects.filter(x=>x.status!=='Closed').slice(0,5);
    $('#priorityDefects').innerHTML=defects.length?defects.map(x=>'<div class="priority-item"><div><b><span class="priority-dot"></span>'+esc(x.category)+'</b><small>'+esc(x.product)+' · '+esc(x.location||'Location n/a')+'</small></div>'+statusPill(x.severity)+'</div>').join(''):'<div class="empty-row">No open defects. Good start.</div>';
  }
  function renderQuality(){
    renderStats('#qualityStats');
    const categories={};db.defects.forEach(x=>categories[x.category]=(categories[x.category]||0)+1);
    const outcomes={'Pass':0,'NOK':0,'To review':0};db.inspections.forEach(x=>outcomes[x.result]=(outcomes[x.result]||0)+1);
    renderBars('#defectBars',categories);renderBars('#outcomeBars',outcomes);
  }
  function renderBars(target,data){
    const entries=Object.entries(data).sort((a,b)=>b[1]-a[1]);const max=Math.max(1,...entries.map(x=>x[1]));
    $(target).innerHTML=entries.length?entries.map(([k,v])=>'<div class="bar-row"><span>'+esc(k)+'</span><div class="bar-track"><div class="bar-fill" style="width:'+Math.max(2,v/max*100)+'%"></div></div><b>'+v+'</b></div>').join(''):'<div class="empty-row">No data available.</div>';
  }
  function renderReferences(){
    const refs=[
      ['IATF 16949','Automotive quality management system requirements. Confirm applicable edition and licensed copy.'],
      ['ISO 9001','General quality management system framework.'],
      ['IPC/WHMA-A-620','Workmanship and acceptance criteria for cable and wire harness assemblies. Use licensed applicable revision.'],
      ['ISO 6722','Road vehicle cables: dimensions and test requirements within its scope.'],
      ['USCAR specifications','Automotive component and connector performance requirements. Select the exact applicable specification.'],
      ['AIAG-VDA FMEA','Failure Mode and Effects Analysis methodology and risk prioritisation.'],
      ['8D problem solving','Structured cross-functional problem solving and corrective action workflow.'],
      ['Control Plan','Defined product/process characteristics, controls, frequency and reaction plan.'],
      ['Customer / plant documents','Approved drawing, customer specification, work instruction and internal control plan are controlling sources.']
    ];
    $('#referenceGrid').innerHTML=refs.map(x=>'<article class="reference-card"><b>'+esc(x[0])+'</b><p>'+esc(x[1])+'</p><small>REFERENCE INDEX · VERIFY REVISION / SCOPE</small></article>').join('');
  }
  function renderReports(){
    $('#auditTable').innerHTML=db.audit.length?db.audit.slice(0,60).map(x=>'<tr><td>'+dateShort(x.at)+'</td><td>'+esc(x.action)+'</td><td>'+esc(x.record)+'</td><td>'+esc(x.details)+'</td></tr>').join(''):'<tr><td colspan="4" class="empty-row">No audit events.</td></tr>';
  }
  function renderSettings(){
    const f=$('#settingsForm');f.elements.workspace.value=db.settings.workspace||'';f.elements.site.value=db.settings.site||'';f.elements.inspector.value=db.settings.inspector||'';f.elements.line.value=db.settings.line||'';
  }
  $('#settingsForm').addEventListener('submit',e=>{
    e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));db.settings=v;log('Workspace settings updated','SETTINGS',v.workspace);persist();toast('Settings saved.','success');
  });

  function download(filename,content,mime){
    const blob=new Blob([content],{type:mime||'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function csv(rows){
    if(!rows.length)return '';
    const cols=Array.from(new Set(rows.flatMap(x=>Object.keys(x))));
    return '\ufeff'+[cols.join(';'),...rows.map(r=>cols.map(k=>'"'+String(typeof r[k]==='object'?JSON.stringify(r[k]):r[k]??'').replace(/"/g,'""')+'"').join(';'))].join('\r\n');
  }
  $('#exportInspections').addEventListener('click',()=>download('muster-q-inspections.csv',csv(db.inspections),'text/csv;charset=utf-8'));
  $('#exportDefects').addEventListener('click',()=>download('muster-q-defects.csv',csv(db.defects),'text/csv;charset=utf-8'));
  function backup(){download('muster-q-backup-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(db,null,2),'application/json');}
  $('#exportAll').addEventListener('click',backup);$('#settingsBackup').addEventListener('click',backup);
  $('#printReport').addEventListener('click',()=>{showPage('reports');window.print();});
  $('#restoreFile').addEventListener('change',async e=>{
    const file=e.target.files[0];if(!file)return;
    try{const parsed=JSON.parse(await file.text());if(!parsed||!Array.isArray(parsed.inspections)||!Array.isArray(parsed.defects))throw new Error('Invalid backup format');
      if(!confirm('Replace current local workspace with this backup?'))return;
      db=Object.assign(blank(),parsed);persist();refreshAll();toast('Backup restored.','success');
    }catch(err){toast('Could not restore: '+err.message,'error');}finally{e.target.value='';}
  });
  $('#clearWorkspace').addEventListener('click',()=>{
    if(!confirm('Delete all MUSTER Q data stored in this browser? Export a backup first if needed.'))return;
    db=blank();persist();refreshAll();toast('Local workspace cleared.','warn');
  });
  function refreshAll(){renderDashboard();renderInspections();renderDefects();renderNcr();renderCapas();renderFmea();renderControls();renderQuality();renderReports();renderSettings();}

  // Drawing import: PDF text extraction is local; image OCR is optional local browser processing.
  async function loadScript(src, test){
    if(test())return;
    await new Promise((resolve,reject)=>{
      const existing=$$('script').find(s=>s.src===src);
      if(existing){existing.addEventListener('load',resolve,{once:true});existing.addEventListener('error',reject,{once:true});return;}
      const script=document.createElement('script');script.src=src;script.async=true;script.onload=resolve;script.onerror=()=>reject(new Error('Could not load document-processing library'));document.head.appendChild(script);
    });
    if(!test())throw new Error('Document-processing library unavailable');
  }
  async function pdfLib(){await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',()=>!!window.pdfjsLib);window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';return window.pdfjsLib;}
  function showDrawingStatus(text){$('#drawingStatus').textContent=text;}
  function setDrawingPreviewEmpty(){const host=$('#drawingPreview');host.innerHTML='<div class="preview-placeholder">Drawing preview appears here</div>';$('#previewName').textContent='No file selected';$('#pageControls').hidden=true;$('#extractMeta').textContent='0 pages indexed';$('#extractPreview').textContent='Extracted text will appear here.';}
  async function importPdf(file){
    const pdfjs=await pdfLib();const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
    activePdf=pdf;activePages=[];
    for(let n=1;n<=pdf.numPages;n++){
      const page=await pdf.getPage(n);const tc=await page.getTextContent();const entries=tc.items.filter(x=>x.str&&x.str.trim()).map(x=>({text:x.str,x:x.transform?.[4]||0,y:x.transform?.[5]||0,w:x.width||0}));
      activePages.push({page:n,text:entries.map(x=>x.text).join(' '),entries});
    }
    currentPdfPage=1;await renderPdfPage(1);return activePages;
  }
  async function renderPdfPage(pageNo,terms){
    if(!activePdf)return;const page=await activePdf.getPage(pageNo),scale=1.2,viewport=page.getViewport({scale});
    const canvas=document.createElement('canvas');canvas.width=Math.floor(viewport.width);canvas.height=Math.floor(viewport.height);canvas.style.maxWidth='100%';canvas.style.height='auto';
    await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
    const host=$('#drawingPreview');host.innerHTML='';const stage=document.createElement('div');stage.style.position='relative';stage.style.maxWidth='100%';stage.appendChild(canvas);
    const overlay=document.createElement('div');overlay.style.position='absolute';overlay.style.inset='0';overlay.style.pointerEvents='none';
    const pageData=activePages[pageNo-1],matches=[];
    (pageData?.entries||[]).forEach(entry=>{
      if(terms&&terms.length&&terms.some(t=>entry.text.toLowerCase().includes(t.toLowerCase()))){
        const p=viewport.convertToViewportPoint(entry.x,entry.y);
        const box=document.createElement('span');box.style.position='absolute';box.style.left=Math.max(0,p[0])+'px';box.style.top=Math.max(0,p[1]-12)+'px';box.style.width=Math.max(10,entry.w*scale)+'px';box.style.height='15px';box.style.background='#ffe36b88';box.style.outline='1px solid #d59c1b';box.style.borderRadius='2px';overlay.appendChild(box);matches.push(entry.text);
      }
    });
    stage.appendChild(overlay);host.appendChild(stage);
    $('#pageControls').hidden=activePages.length<=1;$('#pdfPageLabel').textContent='Page '+pageNo+' / '+activePages.length;currentPdfPage=pageNo;
    return matches;
  }
  async function importImage(file){
    if(drawingImageUrl)URL.revokeObjectURL(drawingImageUrl);drawingImageUrl=URL.createObjectURL(file);activePdf=null;activePages=[];
    const img=document.createElement('img');img.src=drawingImageUrl;img.alt='Uploaded drawing';$('#drawingPreview').innerHTML='';$('#drawingPreview').appendChild(img);$('#pageControls').hidden=true;
    showDrawingStatus('Image loaded. Starting local OCR…');
    await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',()=>!!window.Tesseract);
    const result=await window.Tesseract.recognize(file,'eng');
    activePages=[{page:1,text:result.data.text||'',entries:[]}];return activePages;
  }
  async function loadDrawing(file){
    if(!file)return;if(file.size>30*1024*1024){toast('File exceeds 30 MB limit.','error');return;}
    drawingName=file.name;showDrawingStatus('Loading '+file.name+'…');$('#previewName').textContent=file.name;
    try{
      const pages=file.type==='application/pdf'||/\.pdf$/i.test(file.name)?await importPdf(file):await importImage(file);
      const text=pages.map(x=>x.text).join('\n');
      const record={id:uid('DRAW'),name:file.name,createdAt:now(),pages:pages.length,text:text.slice(0,250000),status:text.trim()?'Text indexed':'No readable text'};
      db.drawings.unshift(record);db.drawings=db.drawings.slice(0,30);log('Drawing imported',record.id,file.name+' · '+pages.length+' page(s)');persist();
      $('#extractMeta').textContent=pages.length+' page(s) indexed · '+text.length+' characters';
      $('#extractPreview').textContent=text.trim()?text.slice(0,6500):'No text detected. Check the scan quality or add technical values manually.';
      showDrawingStatus(text.trim()?'Document indexed locally. Search is ready; verify each result against the approved original.':'Document loaded, but OCR returned no usable text.');
      toast('Drawing loaded: '+pages.length+' page(s).','success');
    }catch(err){showDrawingStatus('Import error: '+err.message);toast(err.message,'error');}
  }
  $('#drawingFile').addEventListener('change',e=>loadDrawing(e.target.files[0]));
  $('#cameraFile').addEventListener('change',e=>loadDrawing(e.target.files[0]));
  const drop=$('#drawingDrop');
  ['dragenter','dragover'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.style.borderColor='#2864dc';}));
  ['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.style.borderColor='';}));
  drop.addEventListener('drop',e=>{const f=e.dataTransfer.files[0];if(f)loadDrawing(f);});
  $('#prevPdfPage').addEventListener('click',()=>{if(currentPdfPage>1)renderPdfPage(currentPdfPage-1);});
  $('#nextPdfPage').addEventListener('click',()=>{if(currentPdfPage<activePages.length)renderPdfPage(currentPdfPage+1);});
  $('#clearDrawing').addEventListener('click',()=>{
    activePdf=null;activePages=[];drawingName='';if(drawingImageUrl)URL.revokeObjectURL(drawingImageUrl);drawingImageUrl=null;setDrawingPreviewEmpty();showDrawingStatus('Drawing cleared from the active viewer. Previously created history entries remain.');currentHits=[];
  });
  function extractTerms(q){
    const number=(q.match(/\b\d{2,}\b/)||[])[0];
    const ref=(q.match(/\b[A-Z]{1,5}[-_]?\d{1,5}\b/i)||[])[0];
    const terms=[];if(number)terms.push(number);if(ref&&!terms.includes(ref))terms.push(ref);
    const words=q.toLowerCase().replace(/[^a-z0-9À-ÿ]+/g,' ').split(/\s+/).filter(x=>x.length>2&&!['wire','number','branch','connector','section','length','show','find','where','what','quel','quelle','combien','donne','moi','longueur','couleur','pin','cavity','cavité','mm','mm2'].includes(x));
    words.forEach(x=>{if(!terms.includes(x))terms.push(x);});
    return terms;
  }
  function runDrawingSearch(query){
    const q=(query||'').trim();if(!q){toast('Enter a wire number, branch or connector reference.','warn');return;}
    if(!activePages.length){$('#drawingAnswer').className='answer-box empty-state';$('#drawingAnswer').textContent='Load a PDF or image first. The assistant will search the extracted source text.';return;}
    const terms=extractTerms(q),hits=[];
    activePages.forEach(pg=>{
      const lines=pg.text.split(/\n|(?<=[.;])\s+/).map(x=>x.trim()).filter(Boolean);
      lines.forEach(line=>{
        const low=line.toLowerCase();const score=terms.reduce((n,t)=>n+(low.includes(t.toLowerCase())?1:0),0);
        if(score>0)hits.push({page:pg.page,line,score});
      });
    });
    hits.sort((a,b)=>b.score-a.score);currentHits=hits.slice(0,20);
    if(activePdf&&currentPdfPage){renderPdfPage(currentPdfPage,terms).catch(()=>{});}
    const kind=/branch/i.test(q)?'Branch search':/connector|pin|cavity/i.test(q)?'Connector / Pin search':/section|mm2/i.test(q)?'Section search':/length|longueur/i.test(q)?'Length search':'Drawing search';
    if(!hits.length){
      $('#drawingAnswer').className='answer-box';$('#drawingAnswer').innerHTML='<div class="answer-title">No exact source match</div><div class="answer-meta">No matching text was found in the indexed pages.</div><div class="source-hit">Try a shorter reference, check OCR quality, or inspect the drawing manually. The assistant will not invent a value.</div>';
      return;
    }
    const primary=hits[0],body=hits.slice(0,8).map(h=>'<div class="source-hit"><b>Page '+h.page+'</b> · '+esc(h.line.slice(0,360))+'</div>').join('');
    $('#drawingAnswer').className='answer-box';$('#drawingAnswer').innerHTML='<div class="answer-title">'+kind+' · '+hits.length+' text match(es)</div><div class="answer-meta">Query: '+esc(q)+' · Best match: page '+primary.page+'. Source text only; not an approved measurement.</div>'+body+'<div class="answer-meta" style="margin-top:10px">No value is treated as validated until the inspector confirms the exact drawing revision and location.</div>';
    if(activePdf&&primary.page!==currentPdfPage)renderPdfPage(primary.page,terms).catch(()=>{});
    const n=hits.length;showDrawingStatus(n+' source match(es) for “'+q+'”.');
  }
  $('#drawingSearchForm').addEventListener('submit',e=>{e.preventDefault();runDrawingSearch($('#drawingQuestion').value);});
  $('#voiceQuestion').addEventListener('click',()=>{
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast('Voice recognition is not available in this browser.','warn');return;}
    const rec=new SR();rec.lang='fr-FR';rec.interimResults=false;rec.maxAlternatives=1;rec.onresult=e=>{$('#drawingQuestion').value=e.results[0][0].transcript;runDrawingSearch(e.results[0][0].transcript);};rec.onerror=()=>toast('Voice input failed. You can type your question.','warn');rec.start();
  });
  $('#addTechnicalRecord').addEventListener('click',()=>{
    const type=prompt('Record type: Wire / Branch / Connector / Pin');if(!type)return;
    const reference=prompt('Reference / number');if(!reference)return;
    const details=prompt('Details: colour, section, length, pin, from → to…')||'';
    const r={id:uid('TECH'),type,reference,details,source:drawingName||'Manual entry',status:'Requires verification',createdAt:now()};
    db.technical.unshift(r);log('Technical record added',r.id,type+' '+reference);persist();renderTechnical();toast('Technical record added for verification.','success');
  });
  function renderTechnical(){
    $('#technicalRecords').innerHTML=db.technical.length?db.technical.slice(0,40).map(x=>'<tr><td>'+esc(x.type)+'</td><td><b>'+esc(x.reference)+'</b></td><td>'+esc(x.details)+'</td><td>'+esc(x.source)+'</td><td>'+statusPill(x.status)+'</td></tr>').join(''):'<tr><td colspan="5" class="empty-row">No structured records. Add a verified wire / branch / connector record.</td></tr>';
  }

  function bindImportSettings(){renderSettings();}
  function init(){
    buildChecklist();renderDashboard();renderInspections();renderDefects();renderNcr();renderCapas();renderFmea();renderControls();renderQuality();renderReferences();renderReports();renderSettings();renderTechnical();
    if(db.settings.inspector)$('#inspectionForm').elements.inspector.value=db.settings.inspector;
  }
  init();
})();