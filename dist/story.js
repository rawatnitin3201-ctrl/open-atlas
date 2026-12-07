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
    $('#story-summary').textContent = summary;
    if (story?.summary || story?.detail) {
      const note = $('#story-note');
      note.textContent = !story.expandedDetail && story.summary ? 'AI brief based on the linked report.' : 'Excerpt from the linked report.';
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
    const count = related?.length || 0;
    const attribution = story?.official ? 'This is a statement from the issuing authority. ' : '';
    $('#coverage-result').textContent = !story ? 'This article is outside the available comparison.' : attribution + (count
      ? `We found similar headlines at ${count} other ${count === 1 ? 'outlet' : 'outlets'}. Compare their accounts below. They may quote the same witness, statement or news agency.`
      : 'Only the linked source was found for this report in the feeds compared. Its claims still need independent confirmation.');
    $('#coverage-scope').textContent = checkedAt
      ? `Last comparison ${new Date(checkedAt).toLocaleString()}. Recent reports were available from ${activePublishers} of ${publisherCount} monitored publishers in this edition. Matching compares headlines published within 24 hours. Individual claims and funding require separate evidence.`
      : 'Comparison data is unavailable.';
    showRelated(related);
    $('#story').hidden = false;
    status.hidden = true;
  } catch {
    status.textContent = 'This update could not be loaded. Return to the briefing and try again.';
  }
}

showStory();
