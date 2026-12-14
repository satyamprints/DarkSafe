const DS=(()=>{
 const limits={fraction:0.1,drop:12};
 const colorCache=new Map();
 let sampler;
 function rgb(value){
   if(!value) return null;
   if(/^rgba?\(/.test(value)){
     const channels=value.match(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)?.map(Number);
     if(channels&&(channels.length===3||channels.length===4)&&!value.includes('%')){
       const [r,g,b,a=1]=channels;
       return [r,g,b,a];
     }
   }
   if(!/^(?:rgba?|hsla?|hwb|(?:ok)?lab|(?:ok)?lch|color)\(/.test(value)) return null;
   if(colorCache.has(value)) return colorCache.get(value);
   let result=null;
   if(typeof CSS!=='undefined'&&CSS.supports('color',value)){
     if(sampler===undefined){
       const canvas=document.createElement('canvas');
       canvas.width=canvas.height=1;
       sampler=canvas.getContext('2d',{colorSpace:'srgb',willReadFrequently:true});
     }
     if(sampler){
       sampler.clearRect(0,0,1,1);
       sampler.fillStyle=value;
       sampler.fillRect(0,0,1,1);
       const [r,g,b,a]=sampler.getImageData(0,0,1,1).data;
       result=[r,g,b,a/255];
     }
   }
   if(colorCache.size>=512) colorCache.clear();
   colorCache.set(value,result);
   return result;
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
     for(const kind of ['before','after']){
       const pseudo=getComputedStyle(p,'::'+kind);
       if(pseudo.content!=='none'&&pseudo.display!=='none'&&pseudo.visibility==='visible'&&
          pseudo.backgroundImage!=='none') return null;
     }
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
 function generatedText(e,kind){
   const style=getComputedStyle(e,'::'+kind),content=style.content;
   if(kind==='marker') return getComputedStyle(e).display==='list-item'&&
     style.display!=='none'&&style.visibility==='visible';
   return content!=='none'&&content!=='normal'&&content!=='""'&&content!=="''";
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
   const text=control || Array.prototype.some.call(e.childNodes,n=>n.nodeType===3 && n.data.trim()) ||
     generatedText(e,'before') || generatedText(e,'after') || generatedText(e,'marker');
   if(!text && !icon && !own[3] && !e.matches('html,body')) return;
   for(let p=e;p;p=p.parentElement){
     const style=getComputedStyle(p);
     if(style.filter!=='none'||style.mixBlendMode!=='normal') return null;
   }
   const bg=background(e),checks={};
   if(!bg) return null;
   function check(k,color,min,base=bg,opacity=1){
     const c=rgb(color);
     if(!c) return false;
     checks[k]=ratio(over([c[0],c[1],c[2],c[3]*opacity],base),base)/min;
     return true;
   }
   const size=parseFloat(s.fontSize);
   const large=size>=24 || (size>=18.66 && parseInt(s.fontWeight)>=700);
   if(text && !check('ink',s.webkitTextFillColor||s.color,large?3:4.5)) return null;
   const hintStyle=e.matches('input[placeholder]:placeholder-shown,textarea[placeholder]:placeholder-shown')&&
     e.getAttribute('placeholder').trim()?getComputedStyle(e,'::placeholder'):null;
   let hintColor=null;
   if(hintStyle&&hintStyle.visibility==='visible'&&+hintStyle.opacity>0){
     const hintSize=parseFloat(hintStyle.fontSize);
     const largeHint=hintSize>=24||(hintSize>=18.66&&parseInt(hintStyle.fontWeight)>=700);
     hintColor=rgb(hintStyle.webkitTextFillColor||hintStyle.color);
     check('hint',hintStyle.webkitTextFillColor||hintStyle.color,largeHint?3:4.5,bg,+hintStyle.opacity);
   }
   const pseudo={};
   for(const kind of ['before','after','marker']){
     const style=getComputedStyle(e,'::'+kind);
     if(!generatedText(e,kind)||style.display==='none'||style.visibility!=='visible') continue;
     if(style.backgroundImage!=='none') continue;
     const color=rgb(style.webkitTextFillColor||style.color);
     const ownBg=rgb(style.backgroundColor);
     const pseudoBg=ownBg?over(ownBg,bg):bg;
     if(!color) continue;
     const opacity=parseFloat(style.opacity);
     const alpha=Number.isFinite(opacity)?opacity:1;
     const pseudoSize=parseFloat(style.fontSize);
     const pseudoLarge=pseudoSize>=24||(pseudoSize>=18.66&&parseInt(style.fontWeight)>=700);
     checks[kind]=ratio(over([color[0],color[1],color[2],color[3]*alpha],pseudoBg),pseudoBg)/(pseudoLarge?3:4.5);
     pseudo[kind]={color,background:pseudoBg,opacity:alpha};
   }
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
   return {checks,bg,own,control,link,interactive,border,pseudo,hint:hintColor,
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
   if(bad.some(r=>r.after.interactive && r.left.includes('edge')))
     return 'An interactive control boundary remained below the contrast target.';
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
