const searchCache = new Map();
const pendingSearches = new Map();

function searchField(item, name) {
  const value = item.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i'))?.[1] || '';
  return decode(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

async function searchIndex(provider, query, india) {
  const google = provider === 'Google News';
  const endpoint = new URL(google ? 'https://news.google.com/rss/search' : 'https://www.bing.com/news/search');
  endpoint.search = new URLSearchParams(google
    ? {q:query, hl:india?'en-IN':'en-US', gl:india?'IN':'US', ceid:india?'IN:en':'US:en'}
    : {q:query,format:'rss',mkt:india?'en-IN':'en-US'});
  const response = await fetch(endpoint.href, {signal:AbortSignal.timeout(6500)});
  if (!response.ok) throw Error('Index unavailable');
  const xml = await response.text();
  if (!/<rss\b/i.test(xml)) throw Error('Invalid feed');
  const reports = [];
  for (const [,item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    let title = searchField(item,'title');
    const publisher = searchField(item,google?'source':'News:Source');
    const published = Date.parse(searchField(item,'pubDate'));
    if (!publisher || !title || !Number.isFinite(published) || published > Date.now()+300000) continue;
    if (google && title.endsWith(' - '+publisher)) title=title.slice(0,-publisher.length-3);
    try {
      let url = new URL(searchField(item,'link'));
      if (google && (url.hostname!=='news.google.com' || !url.pathname.startsWith('/rss/articles/'))) continue;
      if (!google && url.hostname==='www.bing.com') url=new URL(url.searchParams.get('url'));
      if (!['http:','https:'].includes(url.protocol) || url.username || url.password) continue;
      reports.push({title,publisher,url:url.href,publishedAt:new Date(published).toISOString(),
        detail:google?'':searchField(item,'description').slice(0,500)});
    } catch { continue; }
  }
  return reports;
}

async function findReports(query, india) {
  const indexes = ['Bing News','Google News'];
  const batches = await Promise.allSettled(indexes.map(index=>searchIndex(index,query,india)));
  if (batches.every(b=>b.status==='rejected')) throw Error('Search unavailable');
  const seen = new Set(), urls = new Set(), reports = [];
  for (const batch of batches) {
    if (batch.status!=='fulfilled') continue;
    for (const report of batch.value) {
      const key=report.title.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
      if (!key || seen.has(key) || urls.has(report.url)) continue;
      seen.add(key); urls.add(report.url); reports.push(report);
    }
  }
  return {reports, partial:batches.some(b=>b.status==='rejected'),checkedAt:Date.now()};
}

async function newsSearchResponse(params) {
  const query=(params.get('q')||'').trim().replace(/\s+/g,' ');
  if (query.length<2 || query.length>160) return Response.json({error:'Enter 2–160 characters.'},{status:400});
  const india=params.get('edition')==='india', key=JSON.stringify([india,query.toLowerCase()]);
  const cached=searchCache.get(key);
  if (cached && Date.now()-cached.checkedAt<600000) return Response.json(cached);
  if (!pendingSearches.has(key)) {
    if (pendingSearches.size>=20) return Response.json({error:'Search is busy.'},{status:429});
    pendingSearches.set(key,findReports(query,india).then(result=>{
      if (!result.partial) {
        if (searchCache.size>=100) searchCache.delete(searchCache.keys().next().value);
        searchCache.set(key,result);
      }
      return result;
    }).finally(()=>pendingSearches.delete(key)));
  }
  try { return Response.json(await pendingSearches.get(key)); }
  catch { return Response.json({error:'News indexes unavailable.'},{status:503}); }
}
