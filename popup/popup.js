const $=id=>document.getElementById(id);
const fields={evaluated:'Evaluated',unsupported:'Unsupported',detected:'Detected',repaired:'Repaired',excluded:'Excluded',left:'Unresolved'};
const toggles=['enabled','site','protect'];
let busy=false;
async function update(action='state',value){
 if(busy) return;
 busy=true;
 try{
   const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
   const s=await chrome.tabs.sendMessage(tab.id,{action,value});
   if(s.error) throw Error(s.error);
   $('domain').textContent=s.domain;
   $('status').textContent=s.status;
   document.body.style.setProperty('--a',s.status.includes('Reverted')?'#ff8889':
     /Repaired|Partially/.test(s.status)?'#ffc36a':s.status==='Disabled'?'#b1b8c6':'#78e5be');
   for(const k of toggles) $(k).checked=!!s[k];
   for(const k of ['original','current']) $(k).textContent=s[k]??'–';
   $('value').textContent=s.current??s.original??'–';
   $('ring').style.setProperty('--pct',(s.current??s.original??0)+'%');
   $('metrics').replaceChildren();
   for(const [k,label] of Object.entries(fields)){
     const item=document.createElement('div'),n=document.createElement('strong');
     n.textContent=s[k]??'–';
     item.append(label,n);
     $('metrics').append(item);
   }
   $('note').textContent=(s.remembered?'Last failed check on this site. ':'')+(s.message||'')+
     (s.protect===false?' Automatic repair and rollback are off.':'');
 }catch(err){
   console.warn(err);
   $('status').textContent='Disabled';
   $('note').textContent='Open a regular webpage and refresh it. For local files, enable file URL access.';
   document.querySelectorAll('input,button').forEach(e=>e.disabled=true);
   clearInterval(poll);
 }finally{busy=false}
}
for(const k of toggles) $(k).onchange=()=>update(k,$(k).checked);
$('retry').onclick=()=>update('retry');
$('restore').onclick=()=>update('site',false);
const poll=setInterval(()=>update(),900);
update();
