const $ = (selector) => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const edition = params.get('edition') === 'india' ? 'india' : 'world';
const editionName = edition === 'india' ? 'India briefing' : 'World briefing';
const status = $('#story-status');
const back = $('#story-back');

back.href = edition === 'india' ? '/india' : '/news';
back.textContent = `Back to ${editionName}`;
$('#copy-story').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href.split('#')[0]);
    $('#copy-status').textContent = 'Link copied.';
  } catch {
    $('#copy-status').textContent = 'Copy the link from your address bar.';
  }
});

function showRelated(reports) {
  if (!Array.isArray(reports) || reports.length === 0) return;
  const date = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium'});
  $('#story-related-list').replaceChildren(...reports.map((report) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    const time = document.createElement('time');
    link.href = report.url;
    link.textContent = report.title;
    time.dateTime = report.publishedAt;
    time.textContent = date.format(new Date(report.publishedAt));
    const source = document.createElement('span');
    source.textContent = report.publisher + ' · ';
    item.append(link, source, time);
    if (report.detail) {
      const excerpt = document.createElement('p');
      excerpt.textContent = report.detail;
      item.append(excerpt);
    }
    return item;
  }));
  $('#story-related').hidden = false;
}

async function showStory() {
  const url = params.get('url');
  if (!url) {
    status.textContent = 'Choose an update from the briefing.';
    return;
  }
  try {
    const query = new URLSearchParams({edition, url});
    const response = await fetch(`/api/story?${query}`, {signal: AbortSignal.timeout(16500)});
    if (!response.ok) throw new Error('Story unavailable');
    const {story, originalUrl, related, checkedAt, activePublishers, publisherCount} = await response.json();
    if (!originalUrl) throw new Error('Source unavailable');

    $('#story-category').textContent = [editionName, story?.topics?.[0]].filter(Boolean).join(' · ');
    $('#story-title').textContent = story?.title || 'Read the original reporting';
    document.title = `${$('#story-title').textContent} | Open Atlas`;
    if (story?.image) $('#story-title').after(reportFigure(story, true));
    if (story?.publishedAt) {
      const time = $('#story-time');
      time.dateTime = story.publishedAt;
      const published = new Intl.DateTimeFormat(undefined, {dateStyle: 'long', timeStyle: 'short'}).format(new Date(story.publishedAt));
      time.textContent = `Published ${published}`;
      time.hidden = false;
    }
    const summary = story?.expandedDetail || story?.summary || story?.detail || (story ? 'The original article has the full details.' :
      'This report is outside the current briefing. You can still open the original article.');
    const review = reviewDetails(story);
    if (review) $('#story-summary').replaceWith(review);
    else $('#story-summary').textContent = summary;
    if (story) {
      const background=readingContext(story,edition==='india');
      if (background) (review || $('#story-summary')).parentElement.after(background);
    }
    if (story?.summary || story?.detail) {
      const note = $('#story-note');
      const attribution = [story.byline,story.publisher].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' · ');
      note.textContent = (!story.expandedDetail && story.summary ? 'AI brief based on reporting by ' : 'Reporting from ') + attribution + '.';
      note.hidden = false;
    }
    const source = $('#story-source');
    source.href = originalUrl;
    if (story?.official) source.textContent = 'Read the official release';
    if (story?.publisher) {
      source.title = story.publisher;
      $('#source-publisher').textContent = story.publisher;
      $('#source-publisher-row').hidden = false;
    }
    $('#source-domain').textContent = new URL(originalUrl).hostname;
    $('#source-details').hidden = false;
    source.hidden = false;
    $('#coverage-result').textContent = 'Reviewed by '+story.publisher+'. Open the original fact-check to see its evidence and reasoning.';
    $('#coverage-scope').textContent = 'The finding applies to the specific claim quoted above.';
    showRelated(related);
    $('#story').hidden = false;
    status.hidden = true;
  } catch {
    status.textContent = 'This update could not be loaded. Return to the briefing and try again.';
  }
}

showStory();
