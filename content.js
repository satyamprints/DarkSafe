(()=>{
 const domain=location.hostname||'Local files',key='site:'+domain;
 let routeHash=2166136261,routeHash2=5381;
 for(const char of location.pathname){
   routeHash=Math.imul(routeHash^char.charCodeAt(0),16777619);
   routeHash2=Math.imul(routeHash2,33)^char.charCodeAt(0);
 }
 routeHash=(routeHash>>>0).toString(16).padStart(8,'0')+(routeHash2>>>0).toString(16).padStart(8,'0');
 const theme=DS.createTheme();
 const defaults={enabled:true,protect:true,[key]:{enabled:true}};
 let prefs,site,state={domain,status:'Analysing'},timer,auditTimer,watched=[];
 let nativeAtTop=false;
 const dirty=new Set();
 const observer=new MutationObserver(records=>{
   for(const r of records){
     if(r.type==='childList'){
       for(const n of r.addedNodes) if(n.nodeType===1) dirty.add(n);
       dirty.add(r.target);
     }else dirty.add(r.type==='attributes'?r.target:r.target.parentElement);
     if(dirty.size>=80) break;
   }
   schedule();
 });
 function schedule(){
   if(!timer) timer=setTimeout(()=>{timer=null;run(false)},180);
 }
 function checkEmptyField(event){
   const e=event.target;
   if(e?.matches?.('input[placeholder]:placeholder-shown,textarea[placeholder]:placeholder-shown')){
     dirty.add(e);
     schedule();
   }
 }
 function stop(){
   observer.disconnect();
   clearTimeout(timer);
   clearInterval(auditTimer);
   timer=null;
   auditTimer=null;
   watched=[];
   dirty.clear();
   removeEventListener('scroll',schedule,true);
   removeEventListener('resize',schedule);
   removeEventListener('pointerover',schedule,true);
   removeEventListener('pointerout',schedule,true);
   removeEventListener('focusin',schedule,true);
   removeEventListener('focusout',schedule,true);
   removeEventListener('animationstart',schedule,true);
   removeEventListener('animationiteration',schedule,true);
   removeEventListener('animationend',schedule,true);
   removeEventListener('transitionrun',schedule,true);
   removeEventListener('transitionend',schedule,true);
   removeEventListener('input',checkEmptyField,true);
   removeEventListener('reset',schedule,true);
 }
 function collect(){
   const seen=new Set(),list=[];
   function add(e){
     if(!e || seen.has(e) || list.length>=650 || !e.isConnected) return;
     seen.add(e);
     if(DS.visible(e)) list.push(e);
   }
   add(document.documentElement);
   add(document.body);
   function walk(root,max){
     if(!root) return;
     const tree=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT);
     add(root);
     for(let i=0;i<max && list.length<650;i++){
       const e=tree.nextNode();
       if(!e) break;
       add(e);
     }
   }
   // Hit testing reaches scrolled content even deep in long or virtualised lists.
   const hits=new Set();
   for(let y=12;y<innerHeight;y+=Math.max(60,innerHeight/20)){
     for(const x of [.14,.5,.86]){
       const hit=document.elementFromPoint(innerWidth*x,y);
       if(!hit || hits.has(hit)) continue;
       hits.add(hit);
       for(let p=hit;p && !seen.has(p);p=p.parentElement) add(p);
     }
   }
   for(const root of dirty) walk(root,45);
   dirty.clear();
   for(const hit of hits){
     if(hit.matches('html,body')) continue;
     walk(hit,20);
     let prev=hit.previousElementSibling,next=hit.nextElementSibling;
     for(let i=0;i<4;i++){
       if(prev){walk(prev,10);prev=prev.previousElementSibling}
       if(next){walk(next,10);next=next.nextElementSibling}
     }
   }
   walk(document.body,2400);
   return list;
 }
 function nativeDark(rows){
   const nearTop=window.scrollY<=32;
   if(nearTop) nativeAtTop=false;
   if(!nearTop&&nativeAtTop) return true;
   const text=rows.filter(r=>r.before.checks.ink!=null);
   if(text.length && text.filter(r=>DS.lum(r.before.bg)<.18).length<text.length*.6) return false;
   const bg=DS.background(document.body);
   const darkBody=bg&&DS.lum(bg)<.15;
   if(darkBody&&nearTop){
     nativeAtTop=true;
     return true;
   }
   const needAnchor=!nearTop&&!nativeAtTop;
   const anchors=new Map();
   function hasDarkAnchor(e){
     for(let p=e;p&&p!==document.body&&p!==document.documentElement;p=p.parentElement){
       if(!anchors.has(p)){
         const box=p.getBoundingClientRect();
         const broad=box.width>=innerWidth*.6&&box.top+window.scrollY<=32&&box.bottom>0;
         const background=broad&&DS.background(p);
         anchors.set(p,!!background&&DS.lum(background)<.15);
       }
       if(anchors.get(p)) return true;
     }
     return false;
   }
   let dark=0;
   for(const x of [.2,.5,.8]) for(const y of [.2,.5,.8]){
     const e=document.elementFromPoint(innerWidth*x,innerHeight*y);
     const surface=e && DS.background(e);
     if(surface&&DS.lum(surface)<.15&&(!needAnchor||hasDarkAnchor(e))) dark++;
   }
   if(nearTop) nativeAtTop=dark>=6;
   return dark>=6;
 }
 function validate(rows){
   for(const r of rows){
     r.after=DS.read(r.e);
     r.left=DS.issues(r.before,r.after);
   }
 }
 function run(fresh=true){
   observer.disconnect();
   let all=[];
   try{
     if(fresh){
       stop();
       theme.reset();
       state={domain,enabled:prefs.enabled,protect:prefs.protect,site:site.enabled,status:'Disabled'};
       if(!prefs.enabled || !site.enabled) return;
       if(site.failure?.routeHash===routeHash && prefs.protect){
         Object.assign(state,site.failure.report,{remembered:true});
         return;
       }
     }
     if(!chrome.runtime.id || !document.body || !(document.body instanceof HTMLBodyElement)){
       stop();
       theme.reset();
       state.status='Disabled';
       return;
     }
     if(theme.size()>4500) theme.reset();
     theme.pause();
     all=collect().map(e=>({e,before:DS.read(e)}));
     const rows=all.filter(r=>r.before);
     if(nativeDark(rows)){
       theme.reset();
       Object.assign(state,{status:'Native Dark Mode Detected',original:DS.score(rows,true),
         current:null,evaluated:rows.length,unsupported:all.filter(r=>r.before===null).length,
         detected:null,repaired:null,excluded:null,left:null,message:''});
       watch(all);
       return;
     }
     if(!rows.some(r=>Object.keys(r.before.checks).some(k=>k!=='surface'))){
       theme.reset();
       Object.assign(state,{status:'Partially Protected',original:null,current:null,evaluated:0,
         unsupported:all.filter(r=>r.before===null).length,detected:null,repaired:null,excluded:null,left:null,
         message:'No measurable text or icons yet. Original colours retained.'});
       watch(all);
       return;
     }
     for(const r of all) theme.transform(r.e,r.before);
     theme.resume();
     validate(rows);
     const problems=rows.filter(r=>r.left.length);
     const excluded=[];
     let repaired=0;
     if(prefs.protect && problems.length){
       problems.forEach(theme.repair);
       validate(rows);
       repaired=problems.filter(r=>r.after && !r.left.length).length;
       for(const r of rows){
         if(!r.left.length || excluded.some(e=>e.contains(r.e))) continue;
         const e=r.e.closest('button,a,input,textarea,select,[role=button],article,section')||r.e;
         const root=rows.some(x=>x.e===e)?e:r.e;
         if(root.matches('html,body')) continue;
         theme.isolate(root,rows);
         excluded.push(root);
       }
       validate(rows);
       // An intentionally restored light island is allowed if its contrast is intact.
       for(const r of rows) if(excluded.some(e=>e.contains(r.e)))
         r.left=r.left.filter(k=>k!=='surface');
     }
     theme.finish();
     const valid=rows.filter(r=>r.after);
     const original=DS.score(valid,true),current=DS.score(valid);
     const left=valid.filter(r=>r.left.length).length;
     const why=prefs.protect && (rows.some(r=>r.before.interactive && !r.after)
       ?'An interactive element could no longer be checked.':DS.reason(valid,original,current));
     const unsupported=all.filter(r=>r.before===null).length+rows.length-valid.length;
     const report={original,current,evaluated:valid.length,
       unsupported,
       detected:problems.length,repaired,excluded:excluded.length,left,
       status:why?'Automatically Reverted':left||excluded.length||unsupported||!valid.length?'Partially Protected':
         repaired?'Automatically Repaired':'Dark Mode Active',
       message:why?'Original page restored. '+why:''};
     Object.assign(state,report);
     if(why){
       stop();
       theme.reset();
       site={...site,failure:{routeHash,report}};
       prefs[key]=site;
       chrome.storage.local.set({[key]:site}).catch(error=>{
         console.error('DarkSafe could not remember this site',error);
         state.message+=' This setting could not be saved.';
       });
       return;
     }
   }catch(error){
     stop();
     theme.reset();
     console.error('DarkSafe',error);
     state.status='Disabled';
     state.message='Analysis failed. Original page restored. '+error.message;
     return;
   }
   watch(all);
 }
 function watch(rows){
   observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,
     attributes:true});
   addEventListener('scroll',schedule,{passive:true,capture:true});
   addEventListener('resize',schedule);
   addEventListener('pointerover',schedule,true);
   addEventListener('pointerout',schedule,true);
   addEventListener('focusin',schedule,true);
   addEventListener('focusout',schedule,true);
   addEventListener('animationstart',schedule,true);
   addEventListener('animationiteration',schedule,true);
   addEventListener('animationend',schedule,true);
   addEventListener('transitionrun',schedule,true);
   addEventListener('transitionend',schedule,true);
   addEventListener('input',checkEmptyField,true);
   addEventListener('reset',schedule,true);
   watched=rows;
   clearInterval(auditTimer);
   auditTimer=setInterval(()=>{
     if(document.hidden) return;
     for(const row of watched){
       if(row.before&&!Object.keys(row.before.checks).some(k=>k!=='surface')) continue;
       if(!row.e.isConnected) continue;
       const rect=row.e.getBoundingClientRect();
       if(rect.bottom<=0||rect.top>=innerHeight||rect.right<=0||rect.left>=innerWidth) continue;
       const current=DS.read(row.e);
       if((row.before&&(!current||DS.issues(row.before,current).length))||(!row.before&&current)){
         schedule();
         break;
       }
     }
   },2000);
 }
 let generation=0;
 async function load(force=false){
   const ticket=++generation;
   const next=await chrome.storage.local.get(defaults);
   if(ticket!==generation) return;
   if(!force && JSON.stringify(prefs)===JSON.stringify(next)) return;
   prefs=next;
   site=prefs[key];
   run();
 }
 chrome.storage.onChanged.addListener((changes,area)=>{
   if(area==='local' && (changes.enabled||changes.protect||changes[key])){
     if(changes[key]?.newValue?.failure && state.status==='Automatically Reverted' && !state.remembered &&
        !changes.enabled && !changes.protect) return;
     load().catch(console.error);
   }
 });
 chrome.runtime.onMessage.addListener((request,sender,reply)=>{
   if(request.action==='state'){reply(state);return;}
   (async()=>{
     const action=request.action;
     if(action==='retry') await chrome.storage.local.set({enabled:true,[key]:{enabled:true}});
     else if(action==='site') await chrome.storage.local.set({[key]:{...site,enabled:request.value}});
     else if(['enabled','protect'].includes(action)) await chrome.storage.local.set({[action]:request.value});
     await load(action==='retry');
     reply(state);
   })().catch(err=>{console.error(err);reply({error:err.message})});
   return true;
 });
 addEventListener('pageshow',event=>{
   if(event.persisted) load(true).catch(console.error);
 });
 load().catch(error=>{
   console.error('DarkSafe preferences unavailable',error);
   state.status='Disabled';
   state.message='Preferences unavailable. Refresh this tab to try again.';
 });
})();
