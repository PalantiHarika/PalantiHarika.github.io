/* Browser version of reader.py, graph.py and answer.py */
import * as pdfjs from './lib/pdf/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('./lib/pdf/pdf.worker.min.mjs',import.meta.url).href;
const $=id=>document.getElementById(id),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const say=(t,bad)=>{$('status').textContent=t;$('status').classList.toggle('err',!!bad)};
let facts=[];const NO="I can't find that in your documents.";

/* ---------- Find facts. The project asks an LLM here; this uses sentence rules. ---------- */
const AUX='(?:is|are|was|were|has been|have been|had been|can be|will be)';
const PLAIN='has|have|had|won|wins|led|leads|wrote|built|made|makes|gave|gives|became|began|taught|teaches|studied|studies|uses|used|contains|contain|includes|include|provides|provide|requires|require|supports|support|causes|cause|produces|produce|creates|create|helps|help|allows|allow|means|runs|stores|owns|holds|lives|works|sits|lies|flows|joins|connects|shows|offers|needs|reads|sends|keeps|found|met|left|grew|spoke|ran|sold|bought|took|began|chose|discovered|invented';
const PREP='(?:in|at|on|by|of|from|to|for|with|as|into|after|near|between|under|over|through|during)';
const VERB=new RegExp(`\\s(${AUX}(?:\\s(?:also|now|still|often))?(?:\\s(?:born|known|made|built|found|led|written|given|used|held|set|\\w+ed))?(?:\\s${PREP})?|(?:${PLAIN}|\\w{3,}ed)(?:\\s${PREP})?)\\s`,'i');
const SKIP=/^(there|this|that|these|those|here|what|which|who|when|where|how|why|if|but|because|however|although|while|then|so|also|for example)\b/i,PRON=/^(he|she|it|they|his|her|its|their)$/i;
const tidy=s=>s.replace(/^[\s,;:–—-]+|[\s,;:.!?–—-]+$/g,'').replace(/^(the|a|an)\s+/i,'').trim();
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
export function factsIn(text){const out=[];let last='';
 const sentences=text.replace(/-\s*\n\s*/g,'-').replace(/\s+/g,' ').replace(/\b(Dr|Mr|Mrs|Ms|Prof|St|No|vs|etc|e\.g|i\.e)\./g,'$1\u2024').split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/);
 for(let s of sentences){s=s.trim();if(s.length<8||s.length>320)continue;const m=VERB.exec(' '+s+' ');if(!m)continue;
  let subject=s.slice(0,Math.max(0,m.index-1)).trim(),rel=m[1].toLowerCase(),rest=s.slice(m.index+m[0].length-1);
  subject=subject.replace(/^.*,\s+(?=\S)/,'');if(PRON.test(subject)){if(!last)continue;subject=last}else{if(SKIP.test(subject))continue;subject=tidy(subject)}
  if(!subject||subject.split(' ').length>7||!/[A-Za-z]/.test(subject))continue;
  rest=rest.split(/[;:(]|,\s*(?:which|who|where|and|but|so)\b|\s(?:which|who|because|while|although|but)\s/)[0];
  const parts=rest.split(/\s+and\s+|,\s+/).map(tidy).filter(Boolean),list=parts.length>1&&parts.length<5&&parts.every(p=>p.split(' ').length<4)?parts:[tidy(rest)];
  const name=x=>x.replace(/\u2024/g,'.');last=cap(name(subject));
  for(let o of list){let r=rel,when='';
   const link=/^((?:[a-z-]+ ){1,3}of) (.+)$/.exec(o);if(/^(is|are|was|were)$/.test(rel)&&link){r=rel+' the '+link[1];o=tidy(link[2])}
   const sign=/^(symbol|name|title|role) (.+)$/.exec(o);if(/^(has|have|had)$/.test(rel)&&sign){r=rel+' the '+sign[1];o=sign[2]}
   const year=/^(.+?) ((?:in|on|by|since|from|until) (?:[A-Z][a-z]+ )?(?:\d{1,2},? )?\d{4})$/.exec(o);if(year){o=year[1];when=year[2]}
   const n=o.split(' ').length;if(!o||o.length<2&&!/\d|[A-Z]/.test(o)||n>8||/^(not|very|also|too|it|them|her|him|this|that|be|one)$/i.test(o)||/\b(the|a|an|to|of|in|and|or|with|for)$/i.test(o)||/[“”"\[\]]/.test(last+o))continue;
   out.push([last,r,name(o),when])}}
 return[...new Map(out.map(f=>[f.join('|').toLowerCase(),f])).values()]}

/* ---------- Search: same ranking as graph.py ---------- */
const COMMON=new Set('a an and are by did do does for from how in is it of on or the to was were what when where which who whom why with'.split(' '));
const keywords=q=>[...new Set((q.toLowerCase().match(/[\p{L}\p{N}_]+/gu)||[]).filter(w=>!COMMON.has(w)&&w.length>1))];
function search(q,file){const w=keywords(q);return facts.filter(f=>!file||f.file===file).map(f=>({...f,hits:w.filter(k=>line(f).toLowerCase().includes(k)).length})).filter(f=>f.hits).sort((a,b)=>b.hits-a.hits||a.file.localeCompare(b.file)||a.page-b.page||a.s.localeCompare(b.s)).slice(0,25)}
/* ---------- Answer: every statement needs a fact number, or nothing is shown ---------- */
function answer(q,found){const w=keywords(q);if(!found.length||found[0].hits<Math.max(1,Math.ceil(w.length/2)))return null;const top=found[0].hits;return found.map((f,i)=>({f,n:i+1})).filter(x=>x.f.hits===top).slice(0,4)}
const line=f=>`${f.s} ${f.r} ${f.o}${f.t?' '+f.t:''}`;
function ask(q){q=q.trim();if(!q)return;const found=search(q,$('scope').value),a=answer(q,found),box=$('answer');box.replaceChildren();const p=el('p',null,'ans');
 if(!a)p.textContent=NO;else a.forEach(({f,n})=>{p.append(line(f)+'.',el('sup',`[${n}]`),' ')});box.append(p);
 if(a){const t=el('table'),h=el('tr');h.append(el('th','No.'),el('th','Fact'),el('th','Source'));t.append(h);found.slice(0,8).forEach((f,i)=>{const r=el('tr');r.append(el('td',`[${i+1}]`),el('td',line(f)),el('td',`${f.file}, page ${f.page}`));t.append(r)});box.append(el('p','Facts and sources'),t)}
 light(a?new Set(a.map(x=>x.f.id)):null)}

/* ---------- Graph drawing ---------- */
const NS='http://www.w3.org/2000/svg',sv=(t,a={})=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
let nodes=[],links=[],heat=0,raf=0,held=null;const short=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
function build(){const use=facts.slice(0,100),old=new Map(nodes.map(n=>[n.key,n])),W=$('svg').clientWidth,H=$('svg').clientHeight,map=new Map();
 const node=s=>{const k=s.toLowerCase();if(!map.has(k)){const i=map.size,o=old.get(k);map.set(k,o||{key:k,name:s,x:W/2+Math.cos(i*2.4)*(20+i*7),y:H/2+Math.sin(i*2.4)*(20+i*5),vx:0,vy:0})}const n=map.get(k);return n};
 links=use.map(f=>({f,a:node(f.s),b:node(f.o)}));nodes=[...map.values()];nodes.forEach(n=>n.deg=links.filter(l=>l.a===n||l.b===n).length);
 const g=$('svg');g.replaceChildren();links.forEach(l=>{l.g=sv('g');l.line=sv('line');l.text=sv('text',{class:'rel'});l.text.textContent=short(l.f.r,20);l.g.append(l.line,l.text);g.append(l.g)});
 nodes.forEach(n=>{n.g=sv('g');n.c=sv('circle',{r:Math.min(17,6+n.deg*1.7)});n.t=sv('text',{dy:-12-Math.min(9,n.deg)});n.t.textContent=short(n.name,24);const tt=sv('title');tt.textContent=n.name;n.c.append(tt);n.g.append(n.c,n.t);g.append(n.g);
  n.c.onpointerdown=e=>{held=n;n.c.setPointerCapture(e.pointerId);n.moved=false;heat=Math.max(heat,.3);go()};n.c.onpointermove=e=>{if(held!==n)return;const b=g.getBoundingClientRect();n.x=e.clientX-b.left;n.y=e.clientY-b.top;n.moved=true;heat=Math.max(heat,.3);go()};n.c.onpointerup=()=>{held=null;if(!n.moved)light(new Set(links.filter(l=>l.a===n||l.b===n).map(l=>l.f.id)))}});
 $('gn').textContent=`${nodes.length} entities and ${links.length} facts${facts.length>100?', showing the first 100':''}. Drag a dot to move it, or tap one to see its facts.`;heat=1;for(let i=0;i<400;i++)step();place();if(!matchMedia('(prefers-reduced-motion:reduce)').matches){heat=.25;go()}}
function step(){const W=$('svg').clientWidth,H=$('svg').clientHeight,L=Math.min(135,Math.max(60,Math.sqrt(W*H/Math.max(4,nodes.length))*.72));
 for(let i=0;i<nodes.length;i++){const a=nodes[i];for(let j=i+1;j<nodes.length;j++){const b=nodes[j];let dx=a.x-b.x||.1,dy=(a.y-b.y||.1)*1.25;const d2=Math.max(60,dx*dx+dy*dy),k=Math.min(1.2,L*L/d2)*heat*.05;dx*=k;dy*=k;a.vx+=dx;a.vy+=dy;b.vx-=dx;b.vy-=dy}a.vx+=(W/2-a.x)*.012*heat;a.vy+=(H/2-a.y)*.026*heat}
 for(const l of links){const dx=l.b.x-l.a.x,dy=l.b.y-l.a.y,d=Math.hypot(dx,dy)||1,k=(d-L)/d*.07*heat;l.a.vx+=dx*k;l.a.vy+=dy*k;l.b.vx-=dx*k;l.b.vy-=dy*k}
 for(const n of nodes){if(n!==held){n.x+=n.vx=Math.max(-14,Math.min(14,n.vx*.72));n.y+=n.vy=Math.max(-14,Math.min(14,n.vy*.72))}const m=Math.min(80,8+n.t.textContent.length*3.4);n.x=Math.max(m,Math.min(W-m,n.x));n.y=Math.max(34,Math.min(H-18,n.y))}heat*=.985}
function place(){for(const l of links){for(const[k,v]of[['x1',l.a.x],['y1',l.a.y],['x2',l.b.x],['y2',l.b.y]])l.line.setAttribute(k,v);l.text.setAttribute('x',(l.a.x+l.b.x)/2);l.text.setAttribute('y',(l.a.y+l.b.y)/2+4)}for(const n of nodes){n.c.setAttribute('cx',n.x);n.c.setAttribute('cy',n.y);n.t.setAttribute('x',n.x);n.t.setAttribute('y',n.y)}}
function go(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;step();place();if(heat>.02||held)go()})}
function light(ids){const on=ids&&ids.size;const near=new Set;links.forEach(l=>{const h=on&&ids.has(l.f.id);l.g.classList.toggle('dim',on&&!h);l.line.classList.toggle('hit',!!h);if(h){near.add(l.a);near.add(l.b)}});nodes.forEach(n=>n.g.classList.toggle('dim',on&&!near.has(n)))}
$('svg').addEventListener('click',e=>{if(e.target===$('svg'))light(null)});let wide=0;new ResizeObserver(()=>{const w=$('svg').clientWidth;if(nodes.length&&w&&Math.abs(w-wide)>30){wide=w;heat=.6;for(let i=0;i<80;i++)step();place()}}).observe($('svg'));

/* ---------- Page ---------- */
function show(){const has=facts.length>0;for(const k of['qa','gp','fp'])$(k).hidden=!has;if(!has)return;const v=$('scope').value,files=[...new Set(facts.map(f=>f.file))].sort();$('scope').replaceChildren(new Option('All documents',''),...files.map(f=>new Option(f,f)));$('scope').value=files.includes(v)?v:'';build();list()}
function list(){const t=el('table'),h=el('tr');['Fact','Source'].forEach(x=>h.append(el('th',x)));t.append(h);facts.filter(f=>!$('scope').value||f.file===$('scope').value).forEach(f=>{const r=el('tr');r.append(el('td',line(f)),el('td',`${f.file}, page ${f.page}`));t.append(r)});$('facts').replaceChildren(t)}
async function read(data,name){document.querySelectorAll('button,#file').forEach(b=>b.disabled=true);$('bar').hidden=false;$('bar').firstChild.style.width='4%';say('Opening the PDF…');
 try{const pdf=await pdfjs.getDocument({data}).promise,N=Math.min(40,pdf.numPages);let words=0,count=0;facts=facts.filter(f=>f.file!==name);
  for(let n=1;n<=N;n++){say(`Reading page ${n} of ${N}…`);const c=await(await pdf.getPage(n)).getTextContent();let t='',y=null,size=0;for(const i of c.items){if(!i.str&&!i.hasEOL)continue;const h=Math.hypot(i.transform[2],i.transform[3]);if(y!==null&&h&&size&&Math.abs(h-size)>1.5&&i.str.trim()&&!/[.!?]\s*$/.test(t))t+='. ';t+=i.str+(i.hasEOL?'\n':'');if(i.str.trim()){y=i.transform[5];size=h}}words+=t.trim().length;
   for(const[s,r,o,w]of factsIn(t)){facts.push({id:name+n+s+r+o+w,s,r,o,t:w,file:name,page:n});count++}$('bar').firstChild.style.width=n/N*100+'%';await new Promise(r=>setTimeout(r,40))}
  show();if(!words)say('No text found. This PDF may be a scan.',1);else if(!count)say('I read the text but found no clear facts. PDFs with short, plain sentences work best.',1);else say(`Saved ${count} facts from ${N} page${N>1?'s':''}${pdf.numPages>N?' (the first 40)':''}.`)}
 catch(e){console.error(e);say(e.name==='PasswordException'?'This PDF has a password, so it can’t be opened here.':'This PDF could not be opened. Try another one.',1)}
 $('bar').hidden=true;document.querySelectorAll('button,#file').forEach(b=>b.disabled=false)}
$('sample').onclick=async()=>{try{const r=await fetch('samples/marie-curie.pdf');if(!r.ok)throw 0;await read(new Uint8Array(await r.arrayBuffer()),'marie-curie.pdf');ideas(['Where was Marie Curie born?','Who directed the Radium Institute?','What is the symbol of radium?','Who won the football match?'])}catch{say('The sample could not load. Check your connection.',1)}};
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;e.target.value='';if(f.size>2e7){say('This PDF is over 20 MB. Try a smaller one.',1);return}await read(new Uint8Array(await f.arrayBuffer()),f.name);const own=facts.filter(x=>x.file===f.name).slice(0,3);ideas([...new Set(own.map(x=>`What about ${x.s}?`))])};
function ideas(q){$('ideas').replaceChildren(...q.map(t=>{const b=el('button',t);b.type='button';b.onclick=()=>{$('q').value=t;ask(t)};return b}))}
$('ask').onsubmit=e=>{e.preventDefault();ask($('q').value)};$('scope').onchange=()=>{list();$('answer').replaceChildren();light(null)};
$('reset').onclick=()=>{facts=[];nodes=[];links=[];$('answer').replaceChildren();$('q').value='';say('');show()};
