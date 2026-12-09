(() => {
  const bar = document.querySelector('[data-translate-news]');
  if (!bar) return;
  const select = document.createElement('select');
  select.id = 'news-language';
  const label = document.createElement('label');
  label.htmlFor = select.id;
  label.textContent = 'Translate news';
  const note = document.createElement('small');
  note.setAttribute('role','status');
  const codes = 'af ar as az be bg bn bs ca cs cy da de el es et eu fa fi fr ga gl gu he hi hr hu hy id is it ja ka kk km kn ko lo lt lv mk ml mn mr ms mt my ne nl no or pa pl pt ro ru si sk sl sq sr sv sw ta te th tr uk ur uz vi zh-CN zh-TW'.split(' ');
  select.append(new Option('Original (English)','en'));
  const en = new Intl.DisplayNames(['en'],{type:'language'});
  const options = codes.map(code => {
    const english = en.of(code);
    const native = new Intl.DisplayNames([code],{type:'language'}).of(code);
    return new Option(native===english ? english : english+' · '+native,code);
  }).sort((a,b)=>a.text.localeCompare(b.text,'en'));
  select.append(...options);
  bar.append(label,select,note);
  try {
    const saved = localStorage.getItem('atlas-news-language');
    if (codes.includes(saved)) select.value=saved;
  } catch {}
  const selector = '.review-references q,.review-evidence h4,.review-evidence summary,.review-evidence blockquote,.review-details dt,.review-details dd,.timeline-excerpt,.reading-context p,.reading-context strong,.news-headline,.news-detail,#day-list li a,.online-list li>a,.online-list li>p,#story-title,#story-summary,#story-note,#coverage-result,#coverage-scope,#story-related-list a,#story-related-list p,.portal-method h3,.portal-method p,.brief-intro,#news-title,#day-heading,#news-recent-title,#story-summary-title,#coverage-title,#story-related-title';
  const states=new WeakMap(), cache=new Map(), queue=new Set();
  let working=0, generation=0, failed=false;
  function status() {
    note.textContent=select.value==='en' ? '' : failed ? 'Some text is shown in its original language. Translation is temporarily unavailable.' : 'Machine translation · MyMemory';
  }
  function state(node) {
    let item=states.get(node);
    if (!item || (node.textContent!==item.output && node.textContent!==item.original)) {
      item={original:node.textContent,output:null};
      states.set(node,item);
    }
    return item;
  }
  async function translate(text,target) {
    const key=target+'\n'+text;
    if (cache.has(key)) return cache.get(key);
    const job=(async()=>{
      const parts=[];
      let chunk='';
      for (const word of text.match(/\S+\s*|\s+/gu)||[]) {
        if (new TextEncoder().encode(chunk+word).length>480 && chunk.trim()) {
          parts.push(chunk.trim()); chunk='';
        }
        chunk+=word;
      }
      if (chunk.trim()) parts.push(chunk.trim());
      const result=[];
      for (const q of parts) {
        const params=new URLSearchParams({q,langpair:'en|'+target});
        const res=await fetch('https://api.mymemory.translated.net/get?'+params,{signal:AbortSignal.timeout(10000),referrerPolicy:'no-referrer'});
        if (!res.ok) throw Error('Unavailable');
        const data=await res.json();
        const translated=data.responseData?.translatedText;
        if (Number(data.responseStatus)!==200 || data.quotaFinished || !translated) throw Error('Unavailable');
        const decoded=document.createElement('textarea');
        decoded.innerHTML=translated.replace(/</g,'&lt;');
        result.push(decoded.value);
      }
      return result.join(' ');
    })();
    if (cache.size>=400) cache.delete(cache.keys().next().value);
    cache.set(key,job);
    try {return await job;} catch(e){cache.delete(key);throw e;}
  }
  function pump() {
    while (working<3 && queue.size) {
      const node=queue.values().next().value;
      queue.delete(node);
      const target=select.value, version=generation, item=state(node);
      if (target==='en' || !node.isConnected || !item.original.trim() || item.output || item.pending===version || item.failed===version) continue;
      item.pending=version;
      working++;
      translate(item.original,target).then(output=>{
        if (version!==generation || !node.isConnected || node.textContent!==item.original) return;
        item.output=output; node.textContent=output;node.lang=target;node.dir='auto';
      }).catch(()=>{if(version===generation){item.failed=version;failed=true;status();}})
        .finally(()=>{working--;pump();});
    }
  }
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) {
      if(entry.isIntersecting) queue.add(entry.target);
      else queue.delete(entry.target);
    }
    pump();
  },{rootMargin:'100px'});
  function watch(node) {
    if(node.nodeType!==1 || select.value==='en') return;
    if(node.matches(selector)) observer.observe(node);
    node.querySelectorAll(selector).forEach(n=>observer.observe(n));
  }
  new MutationObserver(records=>{
    for(const r of records) {
      if(r.target.nodeType===1 && r.target.matches(selector)) {
        const item=states.get(r.target);
        if(!item || r.target.textContent!==item.output) {
          observer.unobserve(r.target);watch(r.target);
        }
      }
      for(const n of r.addedNodes) watch(n);
    }
  }).observe(document.querySelector('main'),{childList:true,subtree:true});
  select.addEventListener('change',()=>{
    generation++;failed=false;queue.clear();observer.disconnect();
    for(const node of document.querySelectorAll(selector)) {
      const item=states.get(node);
      if(item?.output && node.textContent===item.output) {
        node.textContent=item.original;node.removeAttribute('lang');node.removeAttribute('dir');
      }
      states.delete(node);
    }
    try{localStorage.setItem('atlas-news-language',select.value);}catch{}
    status();watch(document.querySelector('main'));
  });
  status();watch(document.querySelector('main'));
})();
