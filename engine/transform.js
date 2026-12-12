DS.createTheme=function(){
 const sheet=new CSSStyleSheet();
 const attr='data-ds-'+crypto.getRandomValues(new Uint32Array(2)).join('-');
 // Prevent colour transitions from reporting intermediate values during synchronous checks.
 const guard=new CSSStyleSheet();
 guard.replaceSync('['+attr+']{transition-duration:0s!important;transition-delay:0s!important}');
 function attach(style){
   if(!document.adoptedStyleSheets.includes(style)) document.adoptedStyleSheets.push(style);
 }
 function detach(style){
   const i=document.adoptedStyleSheets.indexOf(style);
   if(i>=0) document.adoptedStyleSheets.splice(i,1);
 }
 const entries=new Map();
 let next=0;
 function paint(e,props){
   let entry=entries.get(e);
   if(!entry){
     const id=++next;
     e.setAttribute(attr,id);
     const css=sheet;
     // Override ordinary author !important rules, while leaving inline
     // !important declarations to the existing repair/rollback checks.
     const selector='['+attr+'="'+id+'"]:is(*,#'+attr+'#'+attr+')';
     const index=css.insertRule(selector+'{}',css.cssRules.length);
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
   if(e.matches('html,body')){
     props['background-color']='#13161c';
     props['color-scheme']='dark';
   }
   else if(m.own[3] && DS.lum(m.own)>.16){
     const c=m.own;
     const accent=Math.max(...c.slice(0,3))-Math.min(...c.slice(0,3))>65;
     const target=accent?[36,94,102]:DS.lum(c)>.89?[36,41,50]:[27,32,41];
     props['background-color']='rgba('+target.join(',')+','+c[3]+')';
   }
   if(m.link) props.color='#82caff';
   else if(m.checks.ink!=null && m.color && DS.lum(m.color)<.18)
     props.color=DS.lum(m.color)<.055?'#f1f4fa':'#c2cada';
   if(m.border && m.borderVisible) props['border-color']=m.control?'#919eae':'#414955';
   if(Object.keys(props).length) paint(e,props);
 }
 function repair(r){
   const props={};
   const light=!r.left.includes('surface') && DS.lum(r.after.bg)>.179;
   const ink=light?'#000000':'#ffffff';
   for(const k of r.left){
     if(k==='surface') props['background-color']='#1b2028';
     else if(k==='edge'){
       props['border-color']='#b4becd';
       if(!r.after.border){
         props['background-color']='#627b95';
         props.color='#000000';
       }
     } else if(k==='ink'){
       props.color=ink;
       props['-webkit-text-fill-color']=ink;
     } else props[k]=ink;
   }
   paint(r.e,props);
 }
 function isolate(e,rows){
   for(const el of entries.keys()) if(e.contains(el)) clear(el);
   const m=rows.find(r=>r.e===e).before;
   const props={};
   if(m.own[3]<1) props['background-color']='rgb('+m.bg.join(',')+')';
   if(m.color) props.color='rgba('+m.color.join(',')+')';
   paint(e,props);
 }
 function reset(){
   if(entries.size) attach(guard);
   detach(sheet);
   // Commit the restored colours before allowing the site's transitions again.
   if(entries.size) void document.documentElement.offsetHeight;
   detach(guard);
   sheet.replaceSync('');
   next=0;
   for(const e of entries.keys()) e.removeAttribute(attr);
   entries.clear();
 }
 function pause(){
   attach(guard);
   attach(sheet);
   sheet.disabled=true;
   for(const [e,rule] of entries) if(!e.isConnected){
     e.removeAttribute(attr);
     rule.style.cssText='';
     entries.delete(e);
   }
 }
 return {transform,repair,isolate,pause,reset,resume(){sheet.disabled=false},finish(){detach(guard)},
   size:()=>next};
};
