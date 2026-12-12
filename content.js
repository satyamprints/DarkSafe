(()=>{
 const domain=location.hostname||'Local files',key='site:'+domain;
 const theme=DS.createTheme();
 const defaults={enabled:true,protect:true,[key]:{enabled:true}};
 let prefs,site,state={domain,status:'Analysing'},timer;
 const dirty=new Set();
 const observer=new MutationObserver(records=>{
   for(const r of records){
     if(r.type==='childList'){
       for(const n of r.addedNodes) if(n.nodeType===1) dirty.add(n);
       dirty.add(r.target);
     }else dirty.add(r.target.parentElement||r.target);
     if(dirty.size>=80) break;
   }
   schedule();
 });
 function schedule(){
   if(!timer) timer=setTimeout(()=>{timer=null;run(false)},200);
 }
 function stop(){
   observer.disconnect();
   clearTimeout(timer);
   timer=null;
   dirty.clear();
   removeEventListener('scroll',schedule);
   removeEventListener('resize',schedule);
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
   for(const root of dirty) walk(root,45);
   dirty.clear();
   for(let y=30;y<innerHeight;y+=150){
     for(let p=document.elementFromPoint(innerWidth/2,y);p;p=p.parentElement) add(p);
   }
   walk(document.body,2400);
   return list;
 }
 function validate(rows){
   for(const r of rows){
     r.after=DS.read(r.e);
     r.left=DS.issues(r.before,r.after);
   }
 }
 function run(fresh=true){
   observer.disconnect();
   try{
     if(fresh){
       stop();
       theme.reset();
       state={domain,enabled:prefs.enabled,protect:prefs.protect,site:site.enabled,status:'Disabled'};
       if(!prefs.enabled || !site.enabled) return;
       if(site.failure && prefs.protect){
         Object.assign(state,site.failure,{remembered:true});
         return;
       }
     }
     if(theme.size()>4500) theme.reset();
     theme.pause();
     const all=collect().map(e=>({e,before:DS.read(e)}));
     const rows=all.filter(r=>r.before);
     const bg=DS.background(document.body);
     const text=rows.filter(r=>r.before.checks.ink);
     if(bg && DS.lum(bg)<.15 && (!text.length ||
       text.filter(r=>DS.lum(r.before.bg)<.18).length>=text.length*.6)){
       theme.reset();
       Object.assign(state,{status:'Native Dark Mode Detected',original:DS.score(rows,true),
         current:null,evaluated:rows.length,unsupported:all.filter(r=>r.before===null).length,
         detected:null,repaired:null,excluded:null,left:null});
       watch();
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
     const valid=rows.filter(r=>r.after);
     const original=DS.score(valid,true),current=DS.score(valid);
     const left=valid.filter(r=>r.left.length).length;
     const why=prefs.protect && DS.reason(valid,original,current);
     const report={original,current,evaluated:valid.length,
       unsupported:all.filter(r=>r.before===null).length+rows.length-valid.length,
       detected:problems.length,repaired,excluded:excluded.length,left,
       status:why?'Automatically Reverted':left||excluded.length||!valid.length?'Partially Protected':
         repaired?'Automatically Repaired':'Dark Mode Active',
       message:why?'Original page restored. '+why:''};
     Object.assign(state,report);
     if(why){
       stop();
       theme.reset();
       site={...site,failure:report};
       chrome.storage.local.set({[key]:site}).catch(console.error);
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
   watch();
 }
 function watch(){
   observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,
     attributes:true,attributeFilter:['class','style','hidden','open','fill','stroke']});
   addEventListener('scroll',schedule,{passive:true});
   addEventListener('resize',schedule);
 }
 async function load(){
   prefs=await chrome.storage.local.get(defaults);
   site=prefs[key];
   run();
 }
 chrome.storage.onChanged.addListener((changes,area)=>{
   if(area==='local' && (changes.enabled||changes.protect||changes[key])){
     if(changes[key]?.newValue?.failure && state.status==='Automatically Reverted' &&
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
     await load();
     reply(state);
   })().catch(err=>{console.error(err);reply({error:err.message})});
   return true;
 });
 load().catch(console.error);
})();
