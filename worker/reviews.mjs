const reviewSources = {
  world: [
    {name:'Full Fact', domains:['fullfact.org'], feed:'https://fullfact.org/feed/'},
    {name:'PolitiFact', domains:['politifact.com'], feed:'https://www.politifact.com/rss/factchecks/'}
  ],
  india: [{name:'Alt News', domains:['altnews.in'], feed:'https://www.altnews.in/type/fact-check/feed/'}]
};
const reviewEditions = new Map();

function extractReviews(html, url) {
  const reviews = [];
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(visit);
    if (node['@graph']) visit(node['@graph']);
    if (node['@type'] !== 'ClaimReview' || typeof node.url !== 'string') return;
    const normalize = value => value.replace(/^https?:\/\/(?:www\.)?/i,'').replace(/\/$/,'');
    if (normalize(node.url) !== normalize(url)) return;
    const claim = node.claimReviewed;
    const finding = node.reviewRating?.alternateName;
    if ([claim,finding].every(s => typeof s === 'string' && s.trim() && s.length <= 2500)) {
      reviews.push({claim:claim.trim(),finding:finding.trim()});
    }
  }
  for (const match of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { visit(JSON.parse(match[1])); } catch { continue; }
  }
  return reviews;
}

async function checkedArticle(story, source) {
  const url = articleUrl(story.url,source.domains);
  if (!url) return;
  const response = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(5000)});
  if (!response.ok) return;
  const html = await response.text();
  const reviews = extractReviews(html,url);
  if (!reviews.length) return;
  const detail = reviews.map(r=>'Claim examined: '+r.claim+' — '+source.name+'’s finding: '+r.finding).join('\n\n');
  return {...story,url,publisher:source.name,...reviewMaterial(html,source.name,url),reviews,detail,expandedDetail:detail,topics:['Fact checks']};
}

async function reviewedFeed(source) {
  const candidates = await fetchFeed(source, Date.now());
  const results = await Promise.allSettled(candidates.slice(0,12).map(story=>checkedArticle(story,source)));
  return results.flatMap(r=>r.status==='fulfilled' && r.value ? [r.value] : []);
}

async function reviewedEdition(edition) {
  const cached = reviewEditions.get(edition);
  if (cached && Date.now()-cached.time < briefingInterval) return cached.result;
  const result = (async()=>{
    const batches = await Promise.allSettled(reviewSources[edition].map(reviewedFeed));
    if (batches.every(r=>r.status==='rejected')) throw Error('Review sources unavailable');
    const stories = batches.flatMap(r=>r.status==='fulfilled'?r.value:[]).sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));
    for (const s of stories) s.household = householdContext(s);
    return {stories,checkedAt:new Date().toISOString(),topStories:topStoryUrls(stories),
      householdTop:topStoryUrls(stories.filter(s=>s.household)), hostedAI:false};
  })();
  reviewEditions.set(edition,{time:Date.now(),result});
  try { return await result; } catch(error) { reviewEditions.delete(edition); throw error; }
}

async function checkedResponse(path, params) {
  const edition = path==='/api/india-news' || params.get('edition')==='india' ? 'india' : 'world';
  try {
    const data = await reviewedEdition(edition);
    if (path==='/api/story') {
      const story = data.stories.find(s=>s.url===params.get('url'));
      if (!story) return Response.json({error:'No current published review for this link.'},{status:404});
      return Response.json({story,originalUrl:story.url,checkedAt:data.checkedAt});
    }
    if (path==='/api/news-search') {
      const q=(params.get('q')||'').trim().toLowerCase();
      if(q.length<2 || q.length>160) return Response.json({error:'Enter a search term.'},{status:400});
      const scoped = reviewSources[edition].map(s=>'site:'+s.domains[0]).join(' OR ');
      const search = await newsSearchResponse(new URLSearchParams({q:q+' ('+scoped+')',edition}));
      const online = search.ok ? await search.json() : {};
      const words=q.split(/\s+/);
      const matches=s=>words.every(w=>(s.title+' '+s.detail).toLowerCase().includes(w));
      const reports = new Map(data.stories.filter(matches).map(s=>[s.url,s]));
      const candidates=(online.reports||[]).filter(s=>reviewSources[edition].some(p=>articleUrl(s.url,p.domains))).slice(0,8);
      await Promise.allSettled(candidates.map(async s=>{
        if(reports.has(s.url)) return;
        const source=reviewSources[edition].find(p=>articleUrl(s.url,p.domains));
        const checked=await checkedArticle(s,source);
        if(checked && matches(checked)) reports.set(s.url,checked);
      }));
      return Response.json({reports:[...reports.values()],partial:!search.ok || online.partial});
    }
    return Response.json(data);
  } catch {return Response.json({error:'Review sources unavailable.'},{status:503});}
}
function reviewMaterial(html, publisher, article) {
  let body = html;
  if (publisher === 'Alt News') {
    const start = html.match(/<div\s+class=["']article-body["'][^>]*>/i);
    if (!start) return {evidence:[],references:[]};
    body = html.slice(start.index + start[0].length).split(/<(?:div|section)\b[^>]*class=["'][^"']*(?:donate-cta|related-articles|article-footer)/i)[0];
  } else if (publisher === 'PolitiFact') {
    const start = html.match(/<(?:div|section)\b[^>]*class=["'][^"']*(?:entry-content|m-textblock|article-body)[^"']*["'][^>]*>/i);
    if (!start) return {evidence:[],references:[]};
    body = html.slice(start.index + start[0].length).split(/<\/(?:article|main)>/i)[0];
  }
  const clean = value => decode(value.replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').replace(/\s+([.,!?])/g,'$1').trim();
  const result = [];
  const references = new Map();
  for (const [,attrs,inner] of body.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi)) {
    if (publisher === 'Full Fact' && !/data-block-key/i.test(attrs)) continue;
    const excerpt = clean(inner);
    if (excerpt.length < 45 || excerpt.length > 700 || /donate|subscribe|sign up|newsletter/i.test(excerpt)) continue;
    const explainsMethod = /\b(?:reverse.image search|we (?:found|compared|checked|searched|contacted|spoke|traced|examined|verified|identified|used)|told us|told (?:Alt News|PolitiFact)|watermark|official (?:records|figures)|according to (?:data|records)|visual glitches)\b/i.test(excerpt);
    const links = [];
    for (const [,href,anchor] of inner.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      try {
        const url = new URL(decode(href),article);
        if (['https:','http:'].includes(url.protocol) && !url.username && !url.password && clean(anchor)) {
          links.push({text:clean(anchor),url:url.href});
        }
      } catch {}
    }
    if (explainsMethod && result.length < 2) result.push({excerpt,links});
    for (const link of links) {
      const host = new URL(link.url).hostname.replace(/^www\./,'');
      if (host === new URL(article).hostname.replace(/^www\./,'') || references.has(link.url)) continue;
      if (/^(?:www\.)?(?:facebook\.com|instagram\.com|x\.com|tiktok\.com|twitter\.com)$/.test(host) && !explainsMethod) continue;
      if (/privacy policy|subscribe|donate|support our work/i.test(link.text)) continue;
      const sentences = excerpt.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) || [];
      const sentence = sentences.find(line=>line.includes(link.text))?.trim();
      references.set(link.url,{...link,context:sentence && sentence.length<=340 ? sentence : '',host});
    }
  }
  return {evidence:result,references:[...references.values()].sort((a,b)=>Number(/\.(gov|gov\.uk|nic\.in|gov\.in|parliament\.uk)$/.test(b.host))-Number(/\.(gov|gov\.uk|nic\.in|gov\.in|parliament\.uk)$/.test(a.host))).slice(0,5)};
}
