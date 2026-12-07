const $ = (selector) => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const edition = params.get('edition') === 'india' ? 'india' : 'world';
const editionName = edition === 'india' ? 'India' : 'World News';
const status = $('#story-status');
const back = $('#story-back');

back.href = edition === 'india' ? '/india' : '/news';
back.textContent = `Back to ${editionName}`;

function showRelated(reports) {
  if (!Array.isArray(reports) || reports.length === 0) return;
  const date = new Intl.DateTimeFormat(undefined, {dateStyle: 'medium'});
  $('#story-related-list').replaceChildren(...reports.map((report) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    const time = document.createElement('time');
    link.href = `/story?${new URLSearchParams({edition, url: report.url})}`;
    link.textContent = report.title;
    time.dateTime = report.publishedAt;
    time.textContent = date.format(new Date(report.publishedAt));
    item.append(link, time);
    return item;
  }));
  $('#story-related').hidden = false;
}

async function showStory() {
  const url = params.get('url');
  if (!url) {
    status.textContent = 'Choose a story from the news front page.';
    return;
  }
  try {
    const query = new URLSearchParams({edition, url});
    const response = await fetch(`/api/story?${query}`, {signal: AbortSignal.timeout(16500)});
    if (!response.ok) throw new Error('Story unavailable');
    const {story, originalUrl, related} = await response.json();
    if (!originalUrl) throw new Error('Source unavailable');

    $('#story-category').textContent = [editionName, story?.topics?.[0]].filter(Boolean).join(' · ');
    $('#story-title').textContent = story?.title || 'Read the original reporting';
    document.title = `${$('#story-title').textContent} | Open Atlas`;
    if (story?.publishedAt) {
      const time = $('#story-time');
      time.dateTime = story.publishedAt;
      const published = new Intl.DateTimeFormat(undefined, {dateStyle: 'long', timeStyle: 'short'}).format(new Date(story.publishedAt));
      time.textContent = `Published ${published}`;
      time.hidden = false;
    }
    const summary = story?.summary || story?.detail || (story ? 'The original article has the full details.' :
      'This report is outside the current briefing. You can still open the original article.');
    $('#story-summary').textContent = summary;
    if (story?.summary || story?.detail) {
      const note = $('#story-note');
      note.textContent = story.summary ? 'AI brief based on the linked report.' : 'Excerpt from the linked report.';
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
    showRelated(related);
    $('#story').hidden = false;
    status.hidden = true;
  } catch {
    status.textContent = 'This story could not be loaded. Return to the news front page and try again.';
  }
}

showStory();
