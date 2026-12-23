/* Browser version of the notebook's preprocessing and app.py */
const $=id=>document.getElementById(id),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const say=(t,bad)=>{$('status').textContent=t;$('status').classList.toggle('err',!!bad)};
const N=224;let R,session,now=null,busy=false;
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('lib/ort/',location.href).href;

function pixels(img){const w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);const d=x.getImageData(0,0,w,h).data,o=new Float32Array(N*N*3);
 for(let y=0;y<N;y++)for(let i=0;i<N;i++){const k=(Math.floor((y+.5)*h/N)*w+Math.floor((i+.5)*w/N))*4,j=(y*N+i)*3;o[j]=d[k]/255;o[j+1]=d[k+1]/255;o[j+2]=d[k+2]/255}return o}
function paint(id,p){const x=$(id).getContext('2d'),d=x.createImageData(N,N);for(let i=0;i<N*N;i++){for(let c=0;c<3;c++)d.data[i*4+c]=p[i*3+c]*255;d.data[i*4+3]=255}x.putImageData(d,0,0)}
/* rotation_range=20, zoom_range=0.2, horizontal_flip=True */
function augment(){const a=(Math.random()*40-20),zx=.8+Math.random()*.4,zy=.8+Math.random()*.4,f=Math.random()<.5,s=Math.sin(a*Math.PI/180),c=Math.cos(a*Math.PI/180),o=new Float32Array(N*N*3),m=(N-1)/2;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const X0=(x-m)*zx,Y0=(y-m)*zy;let X=Math.round(c*X0-s*Y0+m),Y=Math.round(s*X0+c*Y0+m);X=Math.max(0,Math.min(N-1,X));Y=Math.max(0,Math.min(N-1,Y));if(f)X=N-1-X;const k=(Y*N+X)*3,j=(y*N+x)*3;o[j]=now[k];o[j+1]=now[k+1];o[j+2]=now[k+2]}
 paint('aug',o);$('how').textContent=`Rotated ${Math.abs(a).toFixed(0)}°, zoomed ${(100/Math.sqrt(zx*zy)).toFixed(0)}%${f?', flipped':''}`}

async function model(){if(session)return session;const r=await fetch(R.model.file);if(!r.ok)throw Error();const all=+R.model.bytes,parts=[];let got=0;const rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;$('bar').firstChild.style.width=Math.min(96,got/all*96)+'%';say(`Loading the model, ${(got/1e6).toFixed(1)} of ${(all/1e6).toFixed(1)} MB. This happens once.`)}
 const b=new Uint8Array(got);let k=0;for(const p of parts){b.set(p,k);k+=p.length}say('Starting the model…');return session=await ort.InferenceSession.create(b,{executionProviders:['wasm'],graphOptimizationLevel:'all'})}
async function run(src,truth){if(busy)return;busy=true;$('out').hidden=true;
 try{const img=new Image();img.src=src;await img.decode().catch(()=>{throw Error('This file is not an image we can read. Use a JPG or PNG.')});
  now=pixels(img);$('orig').src=src;$('size').textContent=`${img.naturalWidth} × ${img.naturalHeight} pixels`;paint('small',now);let lo=1,hi=0;for(const v of now){if(v<lo)lo=v;if(v>hi)hi=v}$('px').textContent=`224 × 224 pixels, values ${lo.toFixed(2)} to ${hi.toFixed(2)}`;$('prep').hidden=false;augment();
  $('bar').hidden=false;let s;try{s=await model()}catch(e){console.error(e);throw Error('The model could not load. Check your connection and try again.')}
  say('Looking at the X-ray…');await new Promise(r=>setTimeout(r,40));const t0=performance.now(),o=await s.run({[s.inputNames[0]]:new ort.Tensor('float32',now,[1,N,N,3])}),p=o[s.outputNames[0]].data[0];window.last=p;
  const yes=p>.5;$('label').textContent=yes?'Pneumonia':'Normal';$('truth').textContent=truth==null?'':`The label in the dataset is ${truth?'pneumonia':'normal'}, so the model is ${truth==yes?'right':'wrong'} here.`;$('mark').style.left=`calc(${p*100}% - 2px)`;$('score').textContent=`Model output score: ${p.toFixed(3)}. Above 0.5 means pneumonia. This is not a medical probability.`;$('out').hidden=false;say(`Done in ${((performance.now()-t0)/1000).toFixed(1)} seconds.`)}
 catch(e){say(e.message,1)}$('bar').hidden=true;busy=false}
$('again').onclick=()=>augment();
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;document.querySelectorAll('.thumbs button').forEach(b=>b.setAttribute('aria-pressed',false));run(URL.createObjectURL(f),null);e.target.value=''};
fetch('model/results.json').then(r=>r.json()).then(r=>{R=r;
 r.samples.forEach((s,i)=>{const b=el('button');b.type='button';b.setAttribute('aria-pressed',false);const m=el('img');m.src=s.file;m.alt='';b.append(m,`X-ray ${i+1}`);b.onclick=()=>{if(busy)return;document.querySelectorAll('.thumbs button').forEach(x=>x.setAttribute('aria-pressed',x===b));run(s.file,s.label)};$('samples').append(b)});
 const[[tn,fp],[fn,tp]]=r.confusion,n=tn+fp+fn+tp;$('acc').textContent=`This demo model got ${tn+tp} of ${n} test X-rays right, which is ${((tn+tp)/n*100).toFixed(1)}%. It caught ${tp} of the ${tp+fn} pneumonia cases and wrongly flagged ${fp} of the ${tn+fp} normal ones.`;
 [['Actual label','Said normal','Said pneumonia'],['Normal',tn,fp],['Pneumonia',fn,tp]].forEach((w,i)=>{const t=el('tr');w.forEach((x,j)=>t.append(el(i?'td':'th',x,j?'n':'')));$('cm').append(t)});$('about').textContent=r.about}).catch(()=>say('The demo could not load. Refresh the page to try again.',1));
