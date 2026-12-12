DS.createTheme=function(){
 const sheet=document.createElement('style');
 const attr='data-ds-'+crypto.randomUUID().slice(0,8);
 const entries=new Map();
 let next=0;
 function paint(e,props){
   let entry=entries.get(e);
   if(!entry){
     const id=++next;
     e.setAttribute(attr,id);
     const css=sheet.sheet;
     const index=css.insertRule('['+attr+'="'+id+'"]{}',css.cssRules.length);
     entry=css.cssRules[index];
     entries.set(e,entry);
   }
   for(const [k,v] of Object.entries(props)) entry.style.setProperty(k,v,'important');
 }
 function clear(e){
   const rule=entries.get(e);
   if(rule) rule.style.cssText='';
 }
 function transform(e,m){
   clear(e);
   if(!m) return;
   const props={};
   if(e.matches('html,body')) props['background-color']='#13161c';
   else if(m.own[3] && DS.lum(m.own)>.16){
     const c=m.own;
     const accent=Math.max(...c.slice(0,3))-Math.min(...c.slice(0,3))>65;
     props['background-color']=accent?'#245e66':DS.lum(c)>.89?'#242932':'#1b2029';
   }
   if(m.link) props.color='#82caff';
   else if(m.checks.ink!=null && m.color && DS.lum(m.color)<.18)
     props.color=DS.lum(m.color)<.055?'#f1f4fa':'#c2cada';
   if(m.border) props['border-color']=m.control?'#919eae':'#414955';
   if(Object.keys(props).length) paint(e,props);
 }
 function repair(r){
   const props={};
   const light=DS.lum(r.after.bg)>.179;
   const ink=light?'#08090b':'#ffffff';
   for(const k of r.left){
     if(k==='surface') props['background-color']='#1b2028';
     else if(k==='edge'){
       props['border-color']='#b4becd';
       if(!r.after.border) props['background-color']='#627b95';
     } else if(k==='ink'){
       props.color=ink;
       props['-webkit-text-fill-color']=ink;
     } else props[k]=ink;
   }
   paint(r.e,props);
 }
 function isolate(e,rows){
   for(const r of rows) if(e.contains(r.e)) clear(r.e);
   const m=rows.find(r=>r.e===e).before;
   const props={};
   if(!m.own[3]) props['background-color']='rgb('+m.bg.join(',')+')';
   if(m.color) props.color='rgba('+m.color.join(',')+')';
   paint(e,props);
 }
 function reset(){
   sheet.remove();
   next=0;
   for(const e of entries.keys()) e.removeAttribute(attr);
   entries.clear();
 }
 function pause(){
   if(!sheet.isConnected) document.documentElement.append(sheet);
   sheet.disabled=true;
   for(const [e,rule] of entries) if(!e.isConnected){
     e.removeAttribute(attr);
     rule.style.cssText='';
     entries.delete(e);
   }
 }
 return {transform,repair,isolate,pause,reset,resume(){sheet.disabled=false},
   size:()=>next};
};
