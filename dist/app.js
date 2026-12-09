const $ = (selector) => document.querySelector(selector);

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

function sourceLink(label, url, className) {
  const link = element('a', className, label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}

async function readJson(url, signal) {
  const response = await fetch(url, {signal});
  if (!response.ok) throw new Error('Source unavailable');
  return response.json();
}

let onlineRequest;
let onlineTimer;
function clearOnlineNews() {
  clearTimeout(onlineTimer);
  onlineRequest?.abort();
  onlineRequest = undefined;
  const panel = $('#online-news');
  if (panel) { panel.replaceChildren(); panel.hidden = true; }
}

async function searchOnlineNews(query, area = 'world') {
  clearOnlineNews();
  const panel = $('#online-news');
  if (!panel || query.length < 2) return;
  const request = new AbortController();
  onlineRequest = request;
  panel.hidden = false;
  const heading = element('h3','',`Fact-checks on “${query}”`);
  const status = element('p','muted','Searching news sources…');
  status.setAttribute('role','status');
  panel.append(heading,status);
  try {
    const params = new URLSearchParams({q:query,edition:area});
    const {reports,partial} = await readJson('/api/news-search?'+params,request.signal);
    if (onlineRequest !== request) return;
    status.textContent = reports.length
      ? `${reports.length} matching fact-checks. Dates are publication dates.`
      : 'No published fact-check matching this search was found in the sources checked.';
    if (partial) status.textContent += ' One news index was unavailable.';
    const list = element('ol','online-list');
    const more = element('button','text-btn','Show more related reports');
    more.type='button';
    let offset=0;
    function appendReports() {
      for (const report of reports.slice(offset,offset+6)) {
        const row=element('li');
        row.append(sourceLink(report.title,report.url));
        const date=element('time','',new Date(report.publishedAt).toLocaleDateString(undefined,{dateStyle:'medium'}));
        date.dateTime=report.publishedAt;
        const attribution=element('small','',report.publisher+' · ');
        attribution.append(date);
        row.append(attribution);
        if (report.reviews?.length) row.append(reviewDetails(report));
        else if (report.detail) row.append(element('p','',report.detail));
        list.append(row);
      }
      offset+=6;
      more.hidden=offset>=reports.length;
    }
    more.addEventListener('click',appendReports);
    appendReports();
    panel.append(list,more);
  } catch {
    if (onlineRequest===request) status.textContent='Online news search is temporarily unavailable. Please try again.';
  }
}

function initializeExplorer() {
  const topics = [
    ['Science', 'From atoms to galaxies', '⚛', '#dcebea', '#285763'],
    ['History', 'People and turning points', '◷', '#f0e3cf', '#80542b'],
    ['Art & Culture', 'Ideas, rituals, and expression', '✿', '#f0dfe0', '#834954'],
    ['Nature', 'Life and the living planet', '❧', '#e2ebd7', '#4b6343'],
    ['Technology', 'Tools that shape our lives', '⚙', '#dde4f0', '#475d83'],
    ['Geography', 'Places and landscapes', '◎', '#dcebe7', '#32665c'],
    ['Society', 'How people live together', '☷', '#eee5d4', '#745f3c'],
    ['Philosophy', 'Big questions and ideas', '✦', '#eae2f0', '#694c80'],
  ];

  const atlas = [
    ['Africa', 'History', 'Timbuktu', 'A city in Mali with a long history of trade, scholarship, and manuscript collections.'],
    ['Africa', 'Art & Culture', 'Great Zimbabwe', 'Stone ruins in southern Africa preserve the remains of a medieval trading capital.'],
    ['Africa', 'Nature', 'Serengeti', 'A savanna ecosystem known for the migration of wildebeest and other grazing animals.'],
    ['Asia', 'History', 'Silk Road', 'Overland and maritime routes that carried goods and ideas across Eurasia and beyond.'],
    ['Asia', 'Society', 'Panchayati raj', 'A system of local self-government in rural India.'],
    ['Asia', 'Philosophy', 'Confucianism', 'An East Asian tradition concerned with ethics, learning, family, and public life.'],
    ['Europe', 'Science', 'Marie Curie', 'A physicist and chemist who helped establish the study of radioactivity.'],
    ['Europe', 'Technology', 'Printing press', 'Printing machines transformed how texts could be reproduced and circulated.'],
    ['Europe', 'Art & Culture', 'Alhambra', 'A palace and fortress complex in Granada with courtyards, gardens, and intricate tilework.'],
    ['North America', 'History', 'Cahokia', 'The archaeological remains of a major Indigenous city in the Mississippi River valley.'],
    ['North America', 'Geography', 'Great Lakes', 'Five connected freshwater lakes shared by Canada and the United States.'],
    ['North America', 'Technology', 'ARPANET', 'An early packet-switching network that helped pave the way for the internet.'],
    ['South America', 'History', 'Inca Empire', 'An Andean state connected by extensive roads and administered from Cusco.'],
    ['South America', 'Nature', 'Amazon rainforest', 'A vast tropical forest spanning multiple countries in the Amazon basin.'],
    ['South America', 'Art & Culture', 'Andean textiles', 'Weaving traditions from the Andes with varied materials, techniques, and designs.', 'Andean_textiles'],
    ['Oceania', 'Technology', 'Polynesian navigation', 'Wayfinders used stars, ocean swells, winds, and other cues to travel across the Pacific.'],
    ['Oceania', 'Nature', 'Great Barrier Reef', 'A vast coral reef system off the coast of Queensland, Australia.'],
    ['Oceania', 'Society', 'Māori culture', 'The customs, language, arts, and social traditions of the Māori people of Aotearoa New Zealand.'],
    ['Antarctica', 'Geography', 'Antarctica', 'Earth’s southernmost continent contains most of the planet’s land ice.'],
    ['Antarctica', 'Science', 'Ice core', 'Cylinders of ice preserve clues about past temperatures, snowfall, and atmospheric gases.'],
    ['Antarctica', 'Society', 'Antarctic Treaty System', 'International agreements guide scientific cooperation and environmental protection in Antarctica.'],
    ['Worldwide', 'Science', 'Black hole', 'A region of spacetime with a boundary beyond which light cannot escape.'],
    ['Worldwide', 'Nature', 'Coral reef', 'A marine ecosystem formed by reef-building corals and the organisms they support.'],
    ['Worldwide', 'History', 'History of writing', 'Writing systems emerged independently in several parts of the world.'],
    ['Worldwide', 'Philosophy', 'Ethics', 'The branch of philosophy that studies moral questions about conduct and values.'],
  ].map(([region, topic, title, description, slug]) => ({
    region, topic, title, description, source: 'Wikipedia',
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(slug || title.replaceAll(' ', '_'))}`,
  }));

  const language = $('#language');
  const queryInput = $('#query');
  const resultSection = $('#results');
  const resultTitle = $('#results-title');
  const resultList = $('#result-list');
  const searchStatus = $('#search-status');
  const externalLinks = $('#external-links');
  const dialog = $('#saved-dialog');
  const heroImage = $('#hero-image');
  const storageKey = 'open-atlas-reading-v1';
  let activeSearch;
  let activeRegion = 'Africa';
  let saved = [];

  function showHeroImage() {
    heroImage.hidden = false;
    heroImage.parentElement.classList.add('has-image');
  }
  if (heroImage.complete && heroImage.naturalWidth) showHeroImage();
  else heroImage.addEventListener('load', showHeroImage, {once: true});

  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(stored)) {
      saved = stored.filter((item) => item && typeof item.title === 'string' &&
        typeof item.url === 'string' && /^https:\/\/([a-z0-9-]+\.wikipedia\.org\/wiki\/|openlibrary\.org\/works\/)/.test(item.url));
    }
  } catch { /* Local storage may be unavailable in private browsing. */ }

  function updateBookmark(button, item) {
    const marked = saved.some(({url}) => url === item.url);
    button.textContent = marked ? '★' : '☆';
    button.setAttribute('aria-pressed', String(marked));
    button.setAttribute('aria-label', `${marked ? 'Remove from saved reading' : 'Save to reading list'}: ${item.title}`);
    button.dataset.bookmark = item.url;
  }

  function setSavedCount() {
    $('#saved-count').hidden = saved.length === 0;
    $('#saved-count').textContent = saved.length;
  }

  function card(item) {
    const article = element('article', 'result');
    const bookmark = element('button', 'icon-btn');
    bookmark.type = 'button';
    updateBookmark(bookmark, item);
    bookmark.addEventListener('click', () => {
      const marked = saved.some(({url}) => url === item.url);
      saved = marked ? saved.filter(({url}) => url !== item.url) : [...saved, item];
      try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch { /* Keep the in-session list. */ }
      setSavedCount();
      for (const button of document.querySelectorAll('[data-bookmark]')) {
        if (button.dataset.bookmark === item.url) updateBookmark(button, item);
      }
      if (dialog.open) {
        showSaved();
        ($('#saved-list button') || dialog.querySelector('form button')).focus();
      }
    });
    article.append(element('span', 'kind', [item.source, item.topic || item.locale].filter(Boolean).join(' · ')),
      bookmark, element('h3', '', item.title));
    article.dir = 'auto';
    if (item.locale) article.lang = item.locale.toLowerCase();
    if (item.description) article.append(element('p', '', item.description));
    article.append(sourceLink(item.source === 'Open Library' ? 'View book record' : 'Read article', item.url, 'read'));
    return article;
  }

  function display(container, items) {
    container.replaceChildren(...items.map(card));
  }

  function showSaved() {
    $('#saved-empty').hidden = saved.length > 0;
    display($('#saved-list'), saved);
  }

  async function wikipedia(query, lang, signal) {
    const params = new URLSearchParams({action: 'query', format: 'json', formatversion: '2', origin: '*',
      generator: 'search', gsrsearch: query, gsrnamespace: '0', gsrlimit: '9',
      prop: 'extracts', exintro: '1', explaintext: '1', exsentences: '2', exlimit: '9'});
    const origin = `https://${lang}.wikipedia.org`;
    const data = await readJson(`${origin}/w/api.php?${params}`, signal);
    if (data.error) throw new Error('Wikipedia returned an error');
    return (data.query?.pages || []).sort((a, b) => a.index - b.index).map((entry) => ({
      title: entry.title, description: entry.extract?.trim(), source: 'Wikipedia', locale: lang.toUpperCase(),
      url: `${origin}/wiki/${encodeURIComponent(entry.title.replaceAll(' ', '_'))}`,
    }));
  }

  async function books(query, signal) {
    const params = new URLSearchParams({q: query, limit: '3', fields: 'key,title,author_name,first_publish_year'});
    const data = await readJson(`https://openlibrary.org/search.json?${params}`, signal);
    return (data.docs || []).flatMap((book) => {
      const key = book.key?.match(/^(?:\/works\/)?(OL\d+W)$/)?.[1];
      if (!key || !book.title) return [];
      return [{title: book.title, source: 'Open Library', url: `https://openlibrary.org/works/${key}`,
        description: [book.author_name?.slice(0, 3).join(', '), book.first_publish_year].filter(Boolean).join(' · ')}];
    });
  }

  function reveal(title) {
    clearOnlineNews();
    activeSearch?.abort();
    resultTitle.textContent = title;
    resultSection.hidden = false;
    resultTitle.focus({preventScroll: true});
    resultSection.scrollIntoView({block: 'start'});
    resultList.replaceChildren();
    externalLinks.replaceChildren();
  }

  async function search(rawQuery) {
    const query = rawQuery.trim();
    if (!query) { queryInput.focus(); return; }
    queryInput.value = query;
    const lang = language.value || chosenLanguage;
    reveal(`Results for “${query}”`);
    searchOnlineNews(query);
    const controller = new AbortController();
    activeSearch = controller;
    const signal = controller.signal;
    const local = lang === 'en' ? atlas.filter((entry) =>
      [entry.title, entry.description, entry.region, entry.topic].some((value) => value.toLowerCase().includes(query.toLowerCase()))) : [];
    display(resultList, local);
    searchStatus.textContent = 'Searching Wikipedia and Open Library…';
    const encoded = encodeURIComponent(query);
    externalLinks.append(
      sourceLink('Search Wikipedia directly', `https://${lang}.wikipedia.org/w/index.php?search=${encoded}`),
      sourceLink('Search Open Library directly', `https://openlibrary.org/search?q=${encoded}`),
      sourceLink('Find images and media', `https://commons.wikimedia.org/w/index.php?search=${encoded}&title=Special:MediaSearch&type=image`),
    );
    const timeout = setTimeout(() => controller.abort(), 9000);
    const providers = await Promise.allSettled([wikipedia(query, lang, signal), books(query, signal)]);
    clearTimeout(timeout);
    if (activeSearch !== controller || resultSection.hidden) return;
    const remote = providers.flatMap((provider) => provider.status === 'fulfilled' ? provider.value : []);
    const entries = [...new Map([...local, ...remote].map((item) => [item.url, item])).values()];
    display(resultList, entries);
    const count = entries.length ? `${entries.length} ${entries.length === 1 ? 'result' : 'results'}.` : 'No results found.';
    const unavailable = providers.flatMap((provider, index) => provider.status === 'rejected' ? [['Wikipedia', 'Open Library'][index]] : []);
    searchStatus.textContent = unavailable.length ? `${count} Could not reach ${unavailable.join(' or ')}. Try the direct source links below.` : count;
  }

  function browseTopic(topic) {
    reveal(topic);
    activeSearch = undefined;
    const entries = atlas.filter((item) => item.topic === topic);
    display(resultList, entries);
    searchStatus.textContent = 'Selected articles to get you started.';
    const explore = element('button', 'text-btn', `Search for more about ${topic}`);
    explore.type = 'button';
    explore.addEventListener('click', () => search(topic));
    externalLinks.append(explore);
  }

  for (const [topic, detail, symbol, chip, ink] of topics) {
    const button = element('button', 'topic');
    button.type = 'button';
    button.style.setProperty('--chip', chip);
    button.style.setProperty('--icon', ink);
    const icon = element('span', 'topic-icon', symbol);
    icon.setAttribute('aria-hidden', 'true');
    const label = element('span');
    label.append(element('strong', '', topic), element('small', '', detail));
    button.append(icon, label);
    button.addEventListener('click', () => browseTopic(topic));
    $('#topic-grid').append(button);
  }

  function showRegion() {
    for (const button of $('#region-options').children) {
      button.setAttribute('aria-pressed', String(button.textContent === activeRegion));
    }
    display($('#region-list'), atlas.filter((item) => item.region === activeRegion));
  }

  for (const region of new Set(atlas.map((item) => item.region))) {
    const button = element('button', '', region);
    button.type = 'button';
    button.addEventListener('click', () => { activeRegion = region; showRegion(); });
    $('#region-options').append(button);
  }

  $('#search-form').addEventListener('submit', (event) => { event.preventDefault(); search(queryInput.value); });
  let chosenLanguage = 'en';
  const findLanguage = $('#find-language');
  function languageResources(item) {
    const box = $('#language-resources');
    const links = [sourceLink('Read in '+item.name,'https://'+item.edition+'.wikipedia.org'),
      sourceLink('About the '+item.name+' language','https://en.wikipedia.org/w/index.php?'+new URLSearchParams({search:item.name+' language'}))];
    links.push(sourceLink('Find books about '+item.name,'https://openlibrary.org/search?'+new URLSearchParams({q:item.name+' language'})));
    if (item.dict) links.push(sourceLink(item.name+' dictionary',item.dict));
    box.replaceChildren(...links);
  }
  async function setupLanguages() {
    const rows = await readJson('/study-languages.json',AbortSignal.timeout(8000));
    try {
      const remembered = localStorage.getItem('atlas-study-language');
      if (rows.some(row=>row.edition===remembered)) chosenLanguage=remembered;
    } catch {}
    function showLanguages() {
      const needle=findLanguage.value.trim().toLocaleLowerCase();
      const matches=rows.filter(row=>[row.name,row.native,row.code,row.edition].some(v=>v.toLocaleLowerCase().includes(needle)));
      language.replaceChildren(...matches.map(row=>{
        const option=new Option(row.name===row.native?row.name:row.name+' · '+row.native,row.edition);
        option.dir='auto';
        return option;
      }));
      if (!matches.some(row=>row.edition===chosenLanguage) && matches.length) {
        language.prepend(new Option('Choose a language',''));
        language.value='';
      } else language.value=chosenLanguage;
      language.disabled=matches.length===0;
      $('#language-catalog').hidden=matches.length!==0;
      $('#language-catalog').href='https://glottolog.org/glottolog/language?'+new URLSearchParams({q:findLanguage.value.trim()});
      $('#language-resources').hidden=!!needle;
      $('#language-count').textContent=needle ? (matches.length ? matches.length+' matching editions. Choose one above.' : 'No matching Wikipedia edition. You can still look up this language.') : rows.length+' Wikipedia language editions available.';
    }
    language.addEventListener('change',()=>{
      const item=rows.find(row=>row.edition===language.value);
      if (!item) return;
      chosenLanguage=item.edition;
      try { localStorage.setItem('atlas-study-language',chosenLanguage); } catch {}
      findLanguage.value='';
      showLanguages();
      languageResources(item);
      if (!resultSection.hidden && queryInput.value.trim()) search(queryInput.value);
    });
    findLanguage.addEventListener('input',showLanguages);
    showLanguages();
    languageResources(rows.find(row=>row.edition===chosenLanguage));
  }
  setupLanguages().catch(()=>{ $('#language-count').textContent='The language directory could not load.'; }).finally(()=>{
    const requestedTopic = new URLSearchParams(globalThis.location?.search).get('q');
    if (requestedTopic) search(requestedTopic.slice(0,160));
  });
  for (const button of document.querySelectorAll('[data-query]')) {
    button.addEventListener('click', () => search(button.dataset.query));
  }
  $('#clear-results').addEventListener('click', () => {
    clearOnlineNews();
    activeSearch?.abort();
    activeSearch = undefined;
    resultSection.hidden = true;
    queryInput.focus();
  });
  $('#surprise').addEventListener('click', () => {
    const item = atlas[Math.floor(Math.random() * atlas.length)];
    reveal('A surprise from the atlas');
    activeSearch = undefined;
    searchStatus.textContent = `${item.topic} · ${item.region}`;
    display(resultList, [item]);
  });
  $('#saved-open').addEventListener('click', () => { showSaved(); dialog.showModal(); });
  setSavedCount();
  showRegion();
}

if ($('#search-form')) initializeExplorer();

const newsList = $('#news-list');
const recentSection = $('#news-recent');
const recentList = $('#news-recent-list');
const filterList = $('#news-filters');
const reportCount = $('#news-report-count');
const showMore = $('#news-more');
const editionPage = $('main[data-edition]');
const edition = editionPage?.dataset.edition === 'india' ? 'india' : 'world';
const endpoint = edition === 'india' ? '/api/india-news' : '/api/world-news';
const newsStatus = $('#news-status');
const briefingQuery = $('#briefing-query');
const shuffleNews = $('#shuffle-news');
const aiOptions = $('#news-ai-options');
const aiButton = $('#enable-news-ai');
const aiStatus = $('#news-ai-status');
const newsDate = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium', timeStyle: 'short'});
const aiConfig = {type: 'tldr', format: 'plain-text', length: 'medium', outputLanguage: 'en'};
const aiBriefs = new Map();
let availableStories = [];
let shownStories = [];
let hasLeadStory = false;
let newsLoading = false;
let newsRequest;
let summarizer;
let aiChecked = false;
const pageSize = 6;
let recentFilter = '';
let recentLimit = pageSize;
let shuffledReports;
let dayStories = [];
let dayTop = new Set();
let dayLimit = 12;
function displayDay() {
  const list = $('#day-list');
  if (!list) return;
  const fmt = new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const all=$('#all-day-reports').checked;
  const timeline=all?dayStories:dayStories.filter(story=>story.household);
  $('#day-count').textContent = timeline.length
    ? `${timeline.length} ${all?'reports':'household updates'} · Newest first · Your local time`
    : 'No matching reports in these feeds in the last 24 hours.';
  list.replaceChildren(...timeline.slice(0,dayLimit).map(story => {
    const row = element('li');
    const time = element('time','',fmt.format(new Date(story.publishedAt)));
    time.dateTime = story.publishedAt;
    const detail = element('div');
    const link = element('a','',story.title);
    link.href = '/story?' + new URLSearchParams({edition,url:story.url});
    detail.append(link);
    if (story.reviews) detail.append(element('small','','Claim reviewed by '+story.publisher));
    const context = [dayTop.has(story.url) ? 'Top development' : '', story.official ? 'Official release' : '', ...(story.topics || [])].filter(Boolean);
    if (story.household) context.push(story.household.topic);
    if (context.length) detail.append(element('small','',context.join(' · ')));
    const excerpt = story.expandedDetail || story.detail || story.summary;
    if (story.reviews?.length) detail.append(reviewDetails(story));
    else if (excerpt) detail.append(element('p','timeline-excerpt',excerpt));
    const background = readingContext(story,edition==='india');
    if (background) detail.append(background);
    const source = sourceLink(story.official ? 'Open the official release' : 'Read the original report',story.url,'timeline-source');
    detail.append(source);
    row.append(time,detail);
    return row;
  }));
  $('#day-more').hidden = dayLimit >= timeline.length;
}
$('#all-day-reports')?.addEventListener('change',()=>{dayLimit=12;displayDay();});
$('#day-more')?.addEventListener('click', () => {
  const previous = dayLimit;
  dayLimit += 24;
  displayDay();
  $('#day-list').children[previous]?.querySelector('a')?.focus();
});

function chooseStories() {
  const groups = new Map();
  for (const story of availableStories) {
    if (!groups.has(story.publisher)) groups.set(story.publisher, []);
    groups.get(story.publisher).push(story);
  }
  const selected = [];
  const seen = new Set(shownStories.map(({url}) => url));
  const sources = [...groups.values()];
  while (sources.length && selected.length < 3) {
    const index = Math.floor(Math.random() * sources.length);
    const [sourceStories] = sources.splice(index, 1);
    const unseen = sourceStories.filter(({url}) => !seen.has(url));
    const pool = unseen.filter(({detail}) => detail);
    if (!pool.length) pool.push(...(unseen.length ? unseen : sourceStories));
    selected.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  if (selected.length < 3) {
    const chosen = new Set(selected.map(({url}) => url));
    const others = availableStories.filter(({url}) => !chosen.has(url));
    while (others.length && selected.length < 3) {
      const index = Math.floor(Math.random() * others.length);
      selected.push(...others.splice(index, 1));
    }
  }
  return selected;
}

async function showLocalBrief(story, detail, label) {
  if (story.reviews || !summarizer || story.summary || story.detail.length < 85) return;
  const key = `${story.url}\n${story.detail}`;
  if (!aiBriefs.has(key)) {
    if (aiBriefs.size >= 80) aiBriefs.delete(aiBriefs.keys().next().value);
    aiBriefs.set(key, summarizer.summarize(`${story.title}\n\n${story.detail}`, {
      context: 'Summarize only confirmed details in this news report. Keep dates, numbers and uncertainty accurate.',
    }).catch(() => ''));
  }
  const summary = (await aiBriefs.get(key)).trim();
  if (summary && summary.length <= 420) {
    detail.textContent = summary;
    label.textContent = story.official ? 'AI brief of official release' : 'AI brief';
  }
}

function newsCard(story, lead = false) {
  const card = element('article', 'result news-card');
  const headline = element('h3');
  const readBrief = element('a', 'news-headline', story.title);
  readBrief.href = `/story?${new URLSearchParams({edition, url: story.url})}`;
  headline.append(readBrief);
  const published = element('time', '', `Published ${newsDate.format(new Date(story.publishedAt))}`);
  published.dateTime = story.publishedAt;
  const labelText = story.reviews ? 'Claim reviewed by '+story.publisher : story.official ? (story.summary ? 'AI brief of official release' : 'Official release') :
    (story.summary ? 'AI brief' : story.detail ? 'Report excerpt' : 'Original report');
  const label = element('span', '', labelText);
  const meta = element('div', 'news-date');
  meta.append(published, label);
  if (Number.isInteger(story.otherOutlets)) {
    const count = story.otherOutlets;
    const comparison = element('a', 'coverage-link', count ? `Similar coverage · ${count} other ${count === 1 ? 'outlet' : 'outlets'}` : 'One outlet found');
    comparison.href = readBrief.href + '#coverage';
    meta.append(comparison);
  }
  const detail = element('p', 'news-detail', story.summary || story.expandedDetail || story.detail || 'The publisher supplied a headline. Follow the source link for the full account.');
  if (lead) {
    card.classList.add('news-lead');
    card.append(element('span', 'news-lead-label', 'Top story'));
  }
  const link = sourceLink(story.reviews?.length ? 'Read the original fact-check' : story.official ? 'Read the official release' : 'Read the reporting', story.url, 'read');
  link.title = story.publisher;
  if (editionPage && story.image) card.append(reportFigure(story, lead));
  card.append(meta, headline, reviewDetails(story) || detail, link);
  if(story.household) card.insertBefore(element('small','household-audience','Of interest to '+story.household.audience.toLowerCase()),headline);
  const background = readingContext(story,edition==='india');
  if (background) card.insertBefore(background,link);
  showLocalBrief(story, detail, label);
  return card;
}

function displayNews(stories, lead = false) {
  hasLeadStory = lead;
  shownStories = stories;
  if (editionPage) newsList.classList.toggle('has-lead', lead && stories.length > 1);
  newsList.replaceChildren(...stories.map((story, index) => newsCard(story, lead && index === 0)));
  displayRecentReports();
}

function displayRecentReports() {
  const displayed = new Set(shownStories.map(({url}) => url));
  const recent = (shuffledReports || availableStories).filter(({url}) => !displayed.has(url));
  recentSection.hidden = editionPage ? !availableStories.length : !recent.length;
  if (recentSection.hidden) return;

  const pool = editionPage ? availableStories : recent;
  const topics = [...new Set(pool.flatMap(({topics}) => topics || []))].sort();
  if (!topics.includes(recentFilter)) recentFilter = '';
  filterList.replaceChildren();
  for (const topic of ['', ...topics]) {
    const button = element('button', '', topic || 'All reports');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(topic === recentFilter));
    button.addEventListener('click', () => {
      recentFilter = topic;
      recentLimit = pageSize;
      displayRecentReports();
      filterList.querySelector('[aria-pressed="true"]')?.focus();
    });
    filterList.append(button);
  }
  const query = briefingQuery?.value.trim().toLowerCase() || '';
  const candidates = query || recentFilter ? pool : recent;
  const matching = candidates.filter((story) => (!recentFilter || story.topics?.includes(recentFilter)) &&
    (!query || [story.title, story.detail, ...(story.topics || [])].join(' ').toLowerCase().includes(query)));
  const explore = $('#explore-query');
  if (explore) {
    explore.hidden = !query;
    explore.textContent = 'Explore this topic in the knowledge library';
    explore.href = '/?' + new URLSearchParams({q: briefingQuery.value.trim()});
  }
  const visible = matching.slice(0, recentLimit);
  recentList.replaceChildren(...visible.map((story) => newsCard(story)));
  if (reportCount) {
    const label = matching.length === 1 ? 'report' : 'reports';
    reportCount.textContent = matching.length ? `Showing ${visible.length} of ${matching.length} ${label}` : 'No matching updates in this selection.';
  }
  showMore.hidden = matching.length <= pageSize;
  showMore.textContent = matching.length > recentLimit ? 'Show more reports' : 'Show fewer reports';
  showMore.dataset.expanded = String(matching.length <= recentLimit);
}

async function enableLocalBriefs() {
  aiButton.disabled = true;
  aiStatus.textContent = 'Preparing on-device summaries…';
  try {
    summarizer = await globalThis.Summarizer.create(aiConfig);
    aiButton.hidden = true;
    aiStatus.textContent = 'AI briefs enabled on this device.';
    displayNews(shownStories, hasLeadStory);
  } catch {
    aiButton.disabled = false;
    aiStatus.textContent = 'On-device summaries are unavailable right now.';
  }
}

async function offerLocalBriefs() {
  if (aiChecked || typeof globalThis.Summarizer?.availability !== 'function') return;
  aiChecked = true;
  try {
    const status = await globalThis.Summarizer.availability(aiConfig);
    if (status === 'unavailable') return;
    aiOptions.hidden = false;
  } catch { /* Publisher details remain available. */ }
}

function readBriefing() {
  if (!newsRequest) {
    newsRequest = readJson(endpoint, AbortSignal.timeout(16500)).finally(() => { newsRequest = undefined; });
  }
  return newsRequest;
}

async function updateNews() {
  if (newsLoading) return;
  newsLoading = true;
  try {
    const {stories, topStories, householdTop, checkedAt, stale, hostedAI} = await readBriefing();
    if (!Array.isArray(stories)) throw new Error('No current stories');
    availableStories = stories;
    if ($('#day-list')) {
      const end = Date.now();
      dayStories = stories.filter(story => {
        const published = Date.parse(story.publishedAt);
        return published >= end - 86400000 && published <= end;
      }).sort((a,b) => b.publishedAt.localeCompare(a.publishedAt));
      dayTop = new Set(householdTop || topStories);
      displayDay();
    }
    shuffledReports = undefined;
    const byUrl = new Map(stories.map((story) => [story.url, story]));
    const ranked = (householdTop || topStories || []).map((url) => byUrl.get(url)).filter(Boolean);
    displayNews(ranked,true);
    if (!ranked.length) {
      const empty = element('div','household-empty');
      empty.append(element('p','muted','No recent household claim has a published review in these feeds.'));
      if (stories.length) {
        const browse = element('a','text-btn','Browse recent fact-checks');
        browse.href = editionPage ? '#latest-reports' : '#news-recent';
        empty.append(browse);
      }
      newsList.append(empty);
    }
    if (shuffleNews) shuffleNews.disabled = stories.length <= 1;
    const checked = newsDate.format(new Date(checkedAt));
    newsStatus.textContent = stale ? `Showing earlier reports · Last successful check ${checked}` : `Fact-check feeds last read ${checked}`;
    if (!hostedAI && stories.some(s=>!s.reviews)) offerLocalBriefs();
  } catch {
    newsStatus.textContent = shownStories.length ? 'Could not reach the feeds. Showing the previous reports.' :
      'Reports are temporarily unavailable. The site will check again automatically.';
    if ($('#day-count') && !availableStories.length) $('#day-count').textContent='The feeds are temporarily unavailable.';
  } finally {
    newsLoading = false;
  }
}

shuffleNews?.addEventListener('click', () => {
  if (!editionPage) {
    displayNews(chooseStories());
    return;
  }
  if (shuffledReports) {
    shuffledReports = undefined;
  } else {
    shuffledReports = [...availableStories];
    for (let index = shuffledReports.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [shuffledReports[index], shuffledReports[other]] = [shuffledReports[other], shuffledReports[index]];
    }
  }
  shuffleNews.textContent = shuffledReports ? 'Newest first' : 'Shuffle stories';
  recentLimit = pageSize;
  displayRecentReports();
});
showMore.addEventListener('click', () => {
  const firstNewReport = recentLimit;
  const expanding = showMore.dataset.expanded !== 'true';
  recentLimit = expanding ? recentLimit + pageSize : pageSize;
  displayRecentReports();
  if (expanding) recentList.querySelectorAll('.news-headline')[firstNewReport]?.focus();
});
briefingQuery?.addEventListener('input', () => {
  recentLimit = pageSize;
  displayRecentReports();
  clearOnlineNews();
  const query=briefingQuery.value.trim();
  const inBriefing=availableStories.some(story=>[story.title,story.detail,...(story.topics||[])].join(' ').toLowerCase().includes(query.toLowerCase()));
  if (query.length>=2 && !inBriefing) onlineTimer=setTimeout(()=>searchOnlineNews(query,edition),700);
});
$('#briefing-search-form')?.addEventListener('submit',event=>{
  event.preventDefault();
  searchOnlineNews(briefingQuery.value.trim(),edition);
});
aiButton.addEventListener('click', enableLocalBriefs);
updateNews();
const updateInterval = 10 * 60 * 1000;
let lastPoll = Date.now();
let newsTimer;
function scheduleNews() {
  clearTimeout(newsTimer);
  if (document.hidden) return;
  const delay = Math.max(0, updateInterval - (Date.now() - lastPoll));
  newsTimer = setTimeout(() => {
    lastPoll = Date.now();
    if (shownStories.length) readBriefing().catch(() => {});
    else updateNews();
    scheduleNews();
  }, delay);
}
document.addEventListener('visibilitychange', scheduleNews);
scheduleNews();
