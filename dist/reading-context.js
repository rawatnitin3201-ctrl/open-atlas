function readingContext(story, indiaEdition) {
  const text = [story.title, story.detail].join(' ');
  const terms = [
    [/\bamicus curiae\b/i, 'Amicus curiae', 'Latin for “friend of the court.” Someone outside the dispute offers information or expertise to help the court consider a question.', 'Cornell Legal Information Institute', 'https://www.law.cornell.edu/wex/amicus_curiae'],
    [/\bvariable[- ]rate repo\b/i, 'Variable-rate repo', 'Banks bid for short-term funds from the central bank against eligible collateral. The auction determines the interest rate.', 'Reserve Bank of India', 'https://www.rbi.org.in/scriptS/PublicationsView.aspx?id=24094'],
    [/\bdelimitation\b/i, 'Electoral delimitation', 'This is the process of drawing constituency boundaries. Those boundaries determine which voters elect a representative together.', 'Election Commission of India', 'https://www.eci.gov.in/delimitation-2002'],
  ];
  for (const [pattern,title,body,source,url] of terms) {
    if (!pattern.test(text) || (title==='Electoral delimitation' && (!indiaEdition || /maritime|sea boundary/i.test(text)))) continue;
    const box = document.createElement('aside');
    box.className='reading-context';
    const heading=document.createElement('strong'), paragraph=document.createElement('p'), link=document.createElement('a');
    heading.textContent=title;
    paragraph.textContent=body;
    link.textContent=source;
    link.href=url;
    box.append(heading,paragraph,link);
    return box;
  }
}
function reviewDetails(story) {
  if (!story.reviews?.length) return;
  const list = document.createElement('dl');
  list.className = 'review-details';
  for (const review of story.reviews) {
    for (const [label, text, kind] of [
      ['Claim examined', review.claim, 'claim'],
      [story.publisher + '’s finding', review.finding, 'finding']
    ]) {
      const group = document.createElement('div');
      group.className = 'review-' + kind;
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = text;
      group.append(term, description);
      list.append(group);
    }
  }
  if (!story.evidence?.length && !story.references?.length) return list;
  const section = document.createElement('div');
  const evidence = document.createElement('details');
  evidence.className = 'review-evidence';
  evidence.open = document.body.classList.contains('story-page');
  const heading = document.createElement('summary');
  heading.textContent = 'Inside the review by '+story.publisher;
  evidence.append(heading);
  for (const passage of story.evidence || []) {
    const quote = document.createElement('blockquote');
    quote.cite = story.url;
    quote.textContent = passage.excerpt;
    evidence.append(quote);
    for (const ref of passage.links) {
      if (story.references?.some(reference => reference.url === ref.url)) continue;
      const link = document.createElement('a');
      link.href = ref.url;
      link.textContent = ref.text+' · '+new URL(ref.url).hostname;
      evidence.append(link);
    }
  }
  if (story.references?.length) {
    const heading = document.createElement('h4');
    heading.textContent = 'Sources linked in the review';
    const sources = document.createElement('ul');
    sources.className = 'review-references';
    for (const reference of story.references) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = reference.url;
      const destination = new URL(reference.url);
      const generic = /^(?:here|this|link|source|read more|click here)$/i.test(reference.text);
      const pdf = /\.pdf$/i.test(destination.pathname);
      link.textContent = generic ? (pdf ? 'Open cited PDF' : 'Open cited source') : reference.text;
      const host = document.createElement('small');
      host.className = 'reference-host';
      host.textContent = reference.host + (pdf ? ' · PDF' : '');
      item.append(host,link);
      if (reference.context && !story.evidence?.some(p=>p.excerpt.includes(reference.context))) {
        const context = document.createElement('q');
        context.textContent = reference.context;
        context.cite = story.url;
        item.append(context);
      }
      sources.append(item);
    }
    evidence.append(heading,sources);
  }
  section.append(list,evidence);
  return section;
}
