{const $=i=>document.getElementById(i),box=$('passage'),find=$('find'),say=$('say'),found=$('found'),leaf=$('leaf'),picks=[...document.querySelectorAll('#picks button')],base=new URL('assets/books/',location.href).href;
let worker,writers,turn=0,mine='';
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const link=([title,id])=>{const a=el('a','',title);a.href='https://www.gutenberg.org/ebooks/'+id;a.target='_blank';a.rel='noopener';a.append(el('span','sr',' (opens in a new tab)'));return a};
function show(list){found.replaceChildren(...list.map(([who,books],i)=>{const li=el('li','c'+i),a=link(books[0]),cover=el('span','cover');li.style.setProperty('--i',i);li.style.setProperty('--n',Math.max(...books[0][0].split(/[ -]/).map(w=>w.length)));
 const spine=el('span','spine',books[0][0]);spine.setAttribute('aria-hidden','true');cover.append(el('b','',books[0][0]),el('i','',who));a.className='tome';a.replaceChildren(spine,cover,a.lastChild);li.append(a);
 const by=el('div','who');by.append(el('strong','',who));if(books.length>1){const more=el('p');books.slice(1,4).forEach((b,n)=>more.append(...(n?[el('br'),link(b)]:[link(b)])));by.append(more)}li.append(by);return li}))}
function best(scores){const seen=new Map();for(const i of scores.map((_,i)=>i).sort((a,b)=>scores[b]-scores[a])){const[who,books]=writers[i];if(!who)continue;if(seen.has(who))seen.get(who).push(...books);else if(seen.size<5)seen.set(who,[...books]);else break}return[...seen]}
function busy(on){leaf.classList.toggle('reading',on);found.classList.toggle('waiting',on);find.disabled=on}
function ask(text){worker??=new Worker(base+'reader.js');const id=++turn;return new Promise((ok,no)=>{worker.onerror=()=>no(new Error('worker'));worker.onmessage=({data:m})=>{if(m.id!==id)return;if(m.error)no(new Error(m.error));else if(m.scores)ok(m);else say.textContent=`Downloading the model, ${(m.loaded/1e6).toFixed(0)} of 11 MB`};worker.postMessage({id,base,text})})}
find.onclick=async()=>{const text=box.value.trim();if(text.split(/\s+/).length<20){say.textContent='Paste at least 20 words, so there is some style to read.';return box.focus()}
 busy(true);say.textContent='Reading';try{const[m]=await Promise.all([ask(text),writers||fetch(base+'authors.json').then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).then(j=>writers=j),new Promise(f=>setTimeout(f,900))]);
 show(best(m.scores));const u=m.unknown.length;say.textContent=`Read ${m.count===250?'the first 250':m.count} words${u?`, ${u===1?'one of them':u+' of them'} new to it (${m.unknown.slice(0,4).join(', ')}${u>4?' and others':''})`:''}. Closest author first.`}
 catch(e){worker?.terminate();worker=null;say.textContent='The model didn’t load. Check your connection and try again.'}busy(false)};
picks.forEach((b,i)=>b.onclick=()=>{const own=!EX[i];if(picks.at(-1).getAttribute('aria-pressed')==='true')mine=box.value;picks.forEach(p=>p.setAttribute('aria-pressed',p===b));box.value=own?mine:EX[i];if(own){say.textContent='Paste a passage, then find its authors.';box.focus()}else if(!find.disabled)find.click()});
box.oninput=()=>{if(!EX.includes(box.value))picks.forEach((p,i)=>p.setAttribute('aria-pressed',i===EX.length))};
show(FIRST)}
