function reportFigure(story, eager = false) {
  const figure = document.createElement('figure');
  figure.className = 'report-photo';
  const image = document.createElement('img');
  image.alt = story.image.alt || '';
  image.loading = eager ? 'eager' : 'lazy';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.addEventListener('error', () => figure.remove(), {once: true});
  const caption = document.createElement('figcaption');
  const source = document.createElement('a');
  source.textContent = 'Image via ' + story.publisher;
  source.href = story.url;
  caption.append(source);
  figure.append(image, caption);
  image.src = story.image.src;
  return figure;
}
