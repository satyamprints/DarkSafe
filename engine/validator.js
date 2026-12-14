const DS=(()=>{
 const limits={fraction:0.1,drop:12};
 function rgb(value){
   if(!/^rgba?\(/.test(value)) return null;
   const [r,g,b,a=1]=value.match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi).map(Number);
   return [r,g,b,a];
 }
 function lum(c){
   return c.slice(0,3).reduce((sum,v,i)=>{
     const x=v/255;
     return sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
   },0);
 }
 function ratio(a,b){
   const x=lum(a),y=lum(b);
   return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
 }
 const over=(a,b)=>a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3]));
 function background(e){
   const layers=[];
   for(let p=e;p;p=p.parentElement){
     const s=getComputedStyle(p),c=rgb(s.backgroundColor);
     if(!c || s.backgroundImage!=='none') return null;
     layers.push(c);
     if(c[3]===1) break;
   }
   return layers.reduceRight((base,c)=>over(c,base),[255,255,255]);
 }
 function visible(e){
   const r=e.getBoundingClientRect();
   return r.width && r.height && r.bottom>0 && r.right>0 && r.top<innerHeight &&
     (!e.checkVisibility || e.checkVisibility({opacityProperty:true,visibilityProperty:true})) &&
     r.left<innerWidth && getComputedStyle(e).visibility==='visible';
 }
 function read(e){
   const s=getComputedStyle(e),own=rgb(s.backgroundColor);
   const icon=e.matches('path,circle,rect,polygon,line,polyline,ellipse');
   const control=e.matches('button,input,select,textarea,[role=button]');
   const link=e.matches('a[href]');
   const interactive=!!e.closest('a[href],button,input,select,textarea,[role=button],[role=link],[role=menuitem],[role=tab],[tabindex]:not([tabindex="-1"])');
   if(e.matches('input') && ['checkbox','radio','range','color','image','file'].includes(e.type)) return null;
   if(e.ownerSVGElement){
     const rect=e.ownerSVGElement.getBoundingClientRect();
     if(rect.width>96 || rect.height>96 || e.closest('defs,mask,clipPath')) return null;
   }
   if(!own || s.backgroundImage!=='none' || e.shadowRoot ||
      e.matches('img,video,canvas,iframe,object,embed,use')) return null;
   const text=control || Array.prototype.some.call(e.childNodes,n=>n.nodeType===3 && n.data.trim());
   if(!text && !icon && !own[3] && !e.matches('html,body')) return;
   for(let p=e;p;p=p.parentElement){
     const style=getComputedStyle(p);
     if(style.opacity!=='1'||style.filter!=='none'||style.mixBlendMode!=='normal') return null;
   }
   const bg=background(e),checks={};
   if(!bg) return null;
   function check(k,color,min,base=bg){
     const c=rgb(color);
     if(!c) return false;
     checks[k]=ratio(over(c,base),base)/min;
     return true;
   }
   const size=parseFloat(s.fontSize);
   const large=size>=24 || (size>=18.66 && parseInt(s.fontWeight)>=700);
   if(text && !check('ink',s.webkitTextFillColor||s.color,large?3:4.5)) return null;
   if(icon){
     for(const k of ['fill','stroke']){
       if(s[k]!=='none' && (s[k+'Opacity']!=='1'||!check(k,s[k],3))) return null;
     }
     if(!Object.keys(checks).length) return null;
   }
   const border=parseFloat(s.borderTopWidth);
   if(control){
     const outside=background(e.parentElement);
     if(!outside || (border && !check('edge',s.borderTopColor,3,outside))) return null;
     checks.edge=Math.max(checks.edge||0,ratio(bg,outside)/3);
   }
   if(own[3] || e===document.body) checks.surface=lum(bg)>.65?0:1;
   return {checks,bg,own,control,link,interactive,border,
     borderVisible:rgb(s.borderTopColor)?.[3]>0,color:rgb(s.color)};
 }
 function issues(before,after){
   if(!after || !before) return [];
   return Object.keys(after.checks).filter(k=>{
     const a=after.checks[k],b=before.checks[k]??1;
     return a<1 && (k==='surface'||b>=1||a<b-.05);
   });
 }
 function score(rows,original=false){
   let weight=0,loss=0;
   for(const r of rows){
     const m=original?r.before:r.after;
     const w=m.interactive?2:1;
     const worst=Math.min(1,...Object.entries(m.checks).filter(([k])=>k!=='surface').map(([,v])=>v));
     weight+=w;
     if(worst<1) loss+=w*(1-.5*worst);
     if(!original && r.left.length) loss+=w*.35;
   }
   return weight?Math.max(0,Math.round(100*(1-loss/weight))):null;
 }
 function reason(rows,original,current){
   const bad=rows.filter(r=>r.left.length);
   if(bad.some(r=>r.after.interactive && r.left.some(k=>k!=='surface')))
     return 'An interactive element remained unreadable.';
   if(bad.some(r=>r.e.matches('html,body') && r.left.includes('surface')))
     return 'The page background stayed bright.';
   if(bad.length>rows.length*limits.fraction) return 'More than '+limits.fraction*100+'% of evaluated elements still have issues.';
   if(original-current>=limits.drop) return 'Readability dropped by '+(original-current)+' points.';
   return '';
 }
 return {limits,rgb,lum,ratio,background,visible,read,issues,score,reason};
})();
