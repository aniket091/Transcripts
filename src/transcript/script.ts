export const TRANSCRIPT_SCRIPT = String.raw`
(() => {
  const assets = JSON.parse(document.getElementById('transcript-assets')?.textContent || '[]');
  for (const attribute of ['src', 'href']) {
    for (const element of document.querySelectorAll('[data-asset-' + attribute + ']')) {
      const asset = assets[Number(element.getAttribute('data-asset-' + attribute))];
      if (asset) element.setAttribute(attribute, asset);
    }
  }

  const unbroken = (image) => image.replaceWith(document.createTextNode(image.alt));
  document.addEventListener('error', (event) => {
    if (event.target instanceof HTMLImageElement && event.target.matches('img.emoji, img.sticker')) unbroken(event.target);
  }, true);
  for (const image of document.querySelectorAll('img.emoji, img.sticker')) {
    if (image.complete) image.decode().catch(() => unbroken(image));
  }

  const fonts = document.createElement('link');
  fonts.rel = 'stylesheet';
  fonts.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600;700;800' +
    '&family=Source+Code+Pro:wght@400;600&display=swap';
  document.head.append(fonts);

  const time = (date, options) => date.toLocaleString(undefined, options);
  const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).valueOf();
  const relative = (date) => {
    const seconds = (date.valueOf() - Date.now()) / 1000;
    const units = [
      ['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1],
    ];
    const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
    for (const [unit, size] of units) {
      if (Math.abs(seconds) >= size || unit === 'second') return format.format(Math.round(seconds / size), unit);
    }
    return '';
  };
  const formats = {
    t: (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
    T: (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' }),
    d: (d) => d.toLocaleDateString(),
    D: (d) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }),
    f: (d) => time(d, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }),
    F: (d) => time(d, {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit',
    }),
    s: (d) => time(d, { dateStyle: 'short', timeStyle: 'short' }),
    S: (d) => time(d, { dateStyle: 'short', timeStyle: 'medium' }),
    R: relative,
    calendar: (d) => {
      const clock = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      const days = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
      if (days === 0) return 'Today at ' + clock;
      return days === 1 ? 'Yesterday at ' + clock : d.toLocaleDateString() + ' ' + clock;
    },
  };
  for (const day of document.querySelectorAll('.messages > .day')) day.remove();
  let previousDay = '';
  for (const message of document.querySelectorAll('.messages > .message, .messages > .close-card')) {
    const stamp = message.querySelector('.timestamp, .side-time, .close-card time');
    if (!stamp) continue;
    const date = new Date(stamp.getAttribute('datetime'));
    if (date.toDateString() === previousDay) continue;
    previousDay = date.toDateString();
    const line = document.createElement('div');
    line.className = 'day';
    line.innerHTML = '<span></span>';
    const label = date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
    line.firstChild.textContent = label;
    message.before(line);
  }

  for (const element of document.querySelectorAll('time[datetime][data-style]')) {
    const date = new Date(element.getAttribute('datetime'));
    const format = formats[element.dataset.style] || formats.f;
    if (!Number.isNaN(date.valueOf())) {
      element.textContent = format(date);
      element.title = date.toLocaleString();
    }
  }

  const viewer = document.createElement('div');
  viewer.className = 'static-viewer';
  viewer.hidden = true;
  viewer.innerHTML = '<img alt="">';
  document.body.append(viewer);
  viewer.addEventListener('click', () => { viewer.hidden = true; });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') viewer.hidden = true; });

  document.addEventListener('keydown', (event) => {
    const opens = '.spoiler:not(.shown), .spoiler-media:not(.shown), img[data-lightbox]';
    const key = event.key === 'Enter' || event.key === ' ';
    if (key && event.target instanceof Element && event.target.matches(opens)) {
      event.preventDefault();
      event.target.click();
    }
  });

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const spoiler = target.closest('.spoiler:not(.shown), .spoiler-media:not(.shown)');
    if (spoiler) {
      spoiler.classList.add('shown');
      spoiler.querySelector(':scope > .spoiler-label')?.remove();
      spoiler.querySelector(':scope > .spoiler-content')?.removeAttribute('inert');
      event.preventDefault();
      return;
    }
    const picture = target.closest('img[data-lightbox]');
    if (picture) {
      viewer.querySelector('img').src = picture.currentSrc || picture.src;
      viewer.hidden = false;
      return;
    }
    const play = target.closest('.voice-play');
    if (play) {
      const audio = play.closest('.voice').querySelector('audio');
      if (audio.paused) audio.play(); else audio.pause();
      return;
    }
    const copy = target.closest('.code-copy');
    if (copy) {
      const text = copy.closest('.code-block').querySelector('code').textContent;
      navigator.clipboard?.writeText(text).catch(() => undefined);
    }
  });
})();
`;
