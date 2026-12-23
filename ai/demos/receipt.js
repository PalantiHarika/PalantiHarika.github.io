/* Browser version of app/scanner.py and app/database.py */
const $=id=>document.getElementById(id);
const say=(t,bad)=>{$('status').textContent=t;$('status').classList.toggle('err',!!bad)};

/* ---------- Step 1: clean the photo ---------- */
function gray(ctx,w,h){const d=ctx.getImageData(0,0,w,h).data,g=new Uint8Array(w*h);for(let i=0;i<g.length;i++)g[i]=(d[i*4]*299+d[i*4+1]*587+d[i*4+2]*114)/1000;return g}
function draw(img,w,h,angle=0){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#777';x.fillRect(0,0,w,h);x.imageSmoothingQuality='high';x.translate(w/2,h/2);x.rotate(angle*Math.PI/180);x.drawImage(img,-w/2,-h/2,w,h);return[c,x]}
/* Level text makes rows either mostly ink or mostly blank, so row totals jump the most. */
function tilt(img){const s=600/Math.max(img.width,img.height),w=Math.round(img.width*s),h=Math.round(img.height*s),[,x]=draw(img,w,h),g=gray(x,w,h);
 const I=new Float64Array((w+1)*(h+1));for(let y=0;y<h;y++){let r=0;for(let i=0;i<w;i++){r+=g[y*w+i];I[(y+1)*(w+1)+i+1]=I[y*(w+1)+i+1]+r}}
 const ink=[];for(let y=0;y<h;y++)for(let i=0;i<w;i++){const a=Math.max(0,i-12),b=Math.min(w,i+13),c=Math.max(0,y-12),d=Math.min(h,y+13),m=(I[d*(w+1)+b]-I[c*(w+1)+b]-I[d*(w+1)+a]+I[c*(w+1)+a])/((b-a)*(d-c));if(g[y*w+i]<m-15)ink.push(i-w/2,y-h/2)}
 let best=0,top=-1;for(let a=-8;a<=8;a+=.5){const sn=Math.sin(a*Math.PI/180),cs=Math.cos(a*Math.PI/180),rows=new Float64Array(h+4);for(let k=0;k<ink.length;k+=2){const y=ink[k]*sn+ink[k+1]*cs+h/2,f=Math.floor(y),t=y-f;if(f>=0&&f<h){rows[f]+=1-t;rows[f+1]+=t}}let sc=0;for(let y=1;y<h;y++)sc+=(rows[y]-rows[y-1])**2;if(sc>top){top=sc;best=a}}
 return best}
function median3(g,w,h){const o=g.slice(),b=new Uint8Array(9);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){let n=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const v=g[(y+j)*w+x+i];let k=n++;while(k>0&&b[k-1]>v){b[k]=b[k-1];k--}b[k]=v}o[y*w+x]=b[4]}return o}
/* Paper brightness: brightest pixel in each block, smoothed with a median, then stretched back. */
function paper(g,w,h){const B=16,W=Math.ceil(w/B),H=Math.ceil(h/B),m=new Uint8Array(W*H);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y/B|0)*W+(x/B|0);if(g[y*w+x]>m[k])m[k]=g[y*w+x]}
 const s=new Uint8Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=[];for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const Y=y+j,X=x+i;if(Y>=0&&Y<H&&X>=0&&X<W)v.push(m[Y*W+X])}v.sort((a,b)=>a-b);s[y*W+x]=v[v.length>>1]}
 return(x,y)=>{const u=Math.min(W-1,Math.max(0,x/B-.5)),v=Math.min(H-1,Math.max(0,y/B-.5)),a=u|0,b=v|0,c=Math.min(W-1,a+1),d=Math.min(H-1,b+1),p=u-a,q=v-b;return(s[b*W+a]*(1-p)+s[b*W+c]*p)*(1-q)+(s[d*W+a]*(1-p)+s[d*W+c]*p)*q}}
/* Keep only the paper, so a dark table behind the receipt is not read as text. */
function trim(img){const s=300/Math.max(img.width,img.height),w=Math.round(img.width*s),h=Math.round(img.height*s),[,x]=draw(img,w,h),g=gray(x,w,h),t=otsu(g);
 const cols=new Float64Array(w),rows=new Float64Array(h);let lit=0;for(let y=0;y<h;y++)for(let i=0;i<w;i++)if(g[y*w+i]>t){cols[i]++;rows[y]++;lit++}
 const span=(a,n)=>{let p=0,q=a.length-1;while(p<q&&a[p]<n*.35)p++;while(q>p&&a[q]<n*.35)q--;return[p,q+1]},[x0,x1]=span(cols,Math.max(...cols)),[y0,y1]=span(rows,Math.max(...rows));
 if(lit>w*h*.93||(x1-x0)*(y1-y0)<w*h*.12)return img;const c=document.createElement('canvas');c.width=(x1-x0)/s;c.height=(y1-y0)/s;c.getContext('2d').drawImage(img,-x0/s,-y0/s);return c}
function otsu(g){const H=new Float64Array(256);for(const v of g)H[v]++;let sum=0;for(let i=0;i<256;i++)sum+=i*H[i];let wb=0,sb=0,best=0,t=127;for(let i=0;i<256;i++){wb+=H[i];if(!wb)continue;const wf=g.length-wb;if(!wf)break;sb+=i*H[i];const v=wb*wf*(sb/wb-(sum-sb)/wf)**2;if(v>best){best=v;t=i}}return t}
function clean(photo){const a=tilt(trim(photo)),level=draw(photo,photo.width,photo.height,a)[0],img=trim(level),w=1200,h=Math.min(5000,Math.round(img.height*1200/img.width)),[,x]=draw(img,w,h);let g=median3(gray(x,w,h),w,h);const p=paper(g,w,h);for(let y=0;y<h;y++)for(let i=0;i<w;i++){const k=y*w+i;g[k]=Math.min(255,g[k]*255/Math.max(1,p(i,y)))}
 const t=otsu(g),c=$('clean');c.width=w;c.height=h;const o=c.getContext('2d'),d=o.createImageData(w,h);for(let i=0;i<g.length;i++){d.data[i*4]=d.data[i*4+1]=d.data[i*4+2]=g[i]>t?255:0;d.data[i*4+3]=255}o.putImageData(d,0,0);return a}

/* ---------- Step 3: pick out the details ---------- */
const AMOUNT=/\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?/g;
const TOTAL_WORDS=[/grand\s*total/i,/(net|total)\s*(amount|payable|amt)/i,/amount\s*(payable|due|paid)/i,/bill\s*(amount|total)/i,/\btotal\b/i];
const NOT_TOTAL=/sub\s*-?\s*total|total\s*(qty|quantity|items?|savings?|discount|tax|gst)|saved/i;
const amounts=l=>(l.replace(/(\d)\s*\.\s*(?=\d{2}\b)/g,'$1.').match(AMOUNT)||[]).map(a=>+a.replace(/,/g,''));
function findTotal(text){const L=text.split('\n').filter(l=>l.trim());for(const w of TOTAL_WORDS)for(let i=L.length-1;i>=0;i--)if(w.test(L[i])&&!NOT_TOTAL.test(L[i])){let f=amounts(L[i]);if(!f.length&&L[i+1])f=amounts(L[i+1]);if(f.length)return f[f.length-1]}return null}
const MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const today=()=>{const d=new Date();return[d.getFullYear(),d.getMonth()+1,d.getDate()].map((x,i)=>String(x).padStart(i?2:4,'0')).join('-')};
function iso(y,m,d){y=+y;m=+m;d=+d;if(y<100)y+=y<69?2000:1900;const t=new Date(Date.UTC(y,m-1,d));if(t.getUTCMonth()!==m-1||t.getUTCDate()!==d)return null;const s=t.toISOString().slice(0,10);return s>='2000-01-01'&&s<=today()?s:null}
function findDate(text){for(const m of text.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)){const r=iso(m[1],m[2],m[3]);if(r)return r}
 for(const m of text.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g)){const r=iso(m[3],m[2],m[1]);if(r)return r}
 for(const m of text.matchAll(/\b(\d{1,2})[-\s/]*([A-Za-z]{3})[a-z]*[-\s/,]*(\d{4}|\d{2})\b/g)){const k=MON.indexOf(m[2].toLowerCase());const r=k>=0&&iso(m[3],k+1,m[1]);if(r)return r}return null}
const NOT_SHOP=/invoice|receipt|\bbill\b|gst|phone|\btel\b|mobile|welcome|date|www|\.com/i;
function findShop(text){for(const l of text.split('\n').slice(0,8)){const n=l.replace(/[^A-Za-z0-9&'. -]/g,'').replace(/^[ .'-]+|[ .'-]+$/g,'');if((n.match(/[A-Za-z]/g)||[]).length>=4&&!NOT_SHOP.test(n))return n.toLowerCase().replace(/(^|[^a-z])([a-z])/g,(m,a,b)=>a+b.toUpperCase())}return null}
const CATEGORIES={Food:'restaurant cafe hotel biryani pizza bakery tiffin mandi coffee dosa meals',Groceries:'mart supermarket grocery kirana fresh rice milk dal vegetables atta',Health:'pharmacy medical medicals hospital clinic tablet chemist',Travel:'petrol diesel fuel cab taxi railway bus parking toll',Shopping:'fashion clothing garments footwear shirt electronics jeans'};
function findCategory(text){const w=text.toLowerCase().match(/[a-z]+/g)||[];let best='Other',top=0;for(const[k,c]of Object.entries(CATEGORIES)){const s=c.split(' ').reduce((n,x)=>n+w.filter(y=>y===x).length,0);if(s>top){top=s;best=k}}return best}

/* ---------- Step 2: read the text ---------- */
let worker,busy=false,ticket=0;
const base=new URL('lib/tess/',location.href).href;
function reader(){return worker??=Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base,gzip:true,logger:m=>{if(!busy)return;const p=m.progress||0;$('bar').firstChild.style.width=(m.status==='recognizing text'?40+p*60:p*35)+'%';say(m.status==='recognizing text'?'Reading the text…':'Loading the reader. The first scan takes a little longer.')}}).then(async w=>{await w.setParameters({tessedit_pageseg_mode:'6'});return w}).catch(e=>{worker=null;throw e})}
async function scan(src){if(busy)return;busy=true;$('save').disabled=true;$('pics').hidden=false;$('bar').hidden=false;$('bar').firstChild.style.width='5%';say('Cleaning the photo…');
 try{const img=new Image();img.src=src;await img.decode().catch(()=>{throw Error('This file is not a photo we can read. Use a JPG or PNG.')});$('orig').src=src;await new Promise(r=>setTimeout(r,60));
  const a=clean(img);$('cap').textContent=a?`After cleaning, straightened by ${Math.abs(a)}°`:'After cleaning';const w=await reader(),t0=performance.now(),{data}=await w.recognize($('clean')),t=data.text;
  $('text').textContent=t.trim()||'No text found.';$('shop').value=findShop(t)||'';$('date').value=findDate(t)||'';$('total').value=findTotal(t)?.toFixed(2)||'';$('cat').value=findCategory(t);
  const miss=['shop','date','total'].filter(k=>!$(k).value);$('save').disabled=false;
  say(miss.length?'Finished, but I couldn’t find the '+miss.map(k=>k==='shop'?'merchant':k).join(' or ')+'. Please type it in.':`Read in ${((performance.now()-t0)/1000).toFixed(1)} seconds. Check the details below, then save.`,miss.length)}
 catch(e){say(e.message||'The reader could not start. Check your connection and try again.',1)}
 busy=false;$('bar').hidden=true}

/* ---------- Step 4: save and report with SQL ---------- */
const BY_MONTH=`SELECT SUBSTR(CAST(bought_on AS TEXT), 1, 7) AS name,
       SUM(total) AS total, COUNT(*) AS receipts
FROM expenses GROUP BY 1 ORDER BY 1 DESC`,BY_CAT=`SELECT category AS name, SUM(total) AS total, COUNT(*) AS receipts
FROM expenses GROUP BY category ORDER BY 2 DESC`;
let db;const KEY='receipt-demo',rows=(q,v)=>{const s=db.prepare(q,v),o=[];while(s.step())o.push(s.getAsObject());s.free();return o};
const rs=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
function chart(id,data){const b=$(id);b.replaceChildren();const m=Math.max(...data.map(d=>d.total),1);if(!data.length)b.append(el('p','Save an expense to see this report.'));for(const d of data){const r=el('div'),w=el('span'),i=el('i');i.style.width=Math.max(2,d.total/m*100)+'%';w.append(i);r.append(el('span',d.name),w,el('span',rs(d.total)));b.append(r)}}
function show(){const all=rows('SELECT id, shop, bought_on, total, category FROM expenses ORDER BY bought_on DESC, id DESC');$('count').textContent=all.length?`${all.length} saved on this device.`:'Nothing saved yet.';
 const l=$('list');l.replaceChildren();if(all.length){const t=el('table'),h=el('tr');h.append(el('th','Merchant'),el('th','Date'),el('th','Total','n'));t.append(h);for(const e of all){const r=el('tr'),c=el('td',e.shop);c.append(el('br'),Object.assign(el('small',e.category),{style:'color:var(--mute)'}));r.append(c,el('td',e.bought_on),el('td',rs(e.total),'n'));t.append(r)}l.append(t)}
 $('clear').disabled=!all.length;chart('month',rows(BY_MONTH));chart('bycat',rows(BY_CAT));try{localStorage.setItem(KEY,JSON.stringify(all))}catch{}}
const add=e=>db.run('INSERT INTO expenses (shop, bought_on, total, category) VALUES (?, ?, ?, ?)',[e.shop,e.bought_on,+e.total,e.category]);
initSqlJs({locateFile:f=>'lib/sql/'+f}).then(S=>{db=new S.Database();db.run('CREATE TABLE expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, shop TEXT NOT NULL, bought_on DATE NOT NULL, total NUMERIC(10, 2) NOT NULL CHECK (total > 0), category TEXT NOT NULL)');try{(JSON.parse(localStorage.getItem(KEY))||[]).reverse().forEach(add)}catch{}show()}).catch(()=>say('Reports could not load. Refresh the page to try again.',1));
$('sqlm').textContent=BY_MONTH;$('sqlc').textContent=BY_CAT;
$('cat').append(...[...Object.keys(CATEGORIES),'Other'].map(c=>new Option(c)));
$('form').onsubmit=e=>{e.preventDefault();if(!db)return;add({shop:$('shop').value.trim(),bought_on:$('date').value,total:$('total').value,category:$('cat').value});show();$('save').disabled=true;say('Saved. The reports below are up to date.')};
$('form').addEventListener('input',()=>{$('save').disabled=false});
$('clear').onclick=()=>{db.run('DELETE FROM expenses');show()};
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;if(f.size>10485760){say('This photo is over 10 MB. Try a smaller one.',1);return}document.querySelectorAll('.thumbs button').forEach(b=>b.setAttribute('aria-pressed',false));scan(URL.createObjectURL(f));e.target.value=''};
[['receipt1','Grocery'],['receipt2','Cafe'],['receipt3','Pharmacy']].forEach(([f,n])=>{const b=el('button');b.type='button';b.setAttribute('aria-pressed',false);const i=el('img');i.src=`samples/${f}.jpg`;i.alt='';b.append(i,`${n} sample`);b.onclick=()=>{if(busy)return;document.querySelectorAll('.thumbs button').forEach(x=>x.setAttribute('aria-pressed',x===b));scan(i.src)};$('samples').append(b)});
