const els = {
  dropzone: document.getElementById('dropzone'),
  fileInput: document.getElementById('file-input'),
  status: document.getElementById('status'),
  demo: document.getElementById('demo-button'),
  heroDemo: document.getElementById('hero-demo'),
  results: document.getElementById('results'),
  chatTitle: document.getElementById('chat-title'),
  story: document.getElementById('story-slide'),
  progress: document.getElementById('story-progress'),
  prev: document.getElementById('prev-slide'),
  next: document.getElementById('next-slide'),
  count: document.getElementById('slide-count'),
  grid: document.getElementById('insight-grid'),
  copy: document.getElementById('copy-summary'),
  share: document.getElementById('share-button'),
  download: document.getElementById('download-card'),
  canvas: document.getElementById('share-canvas')
};

const STOPWORDS = new Set(('the,and,for,are,but,not,you,your,yours,all,can,her,his,has,had,was,were,with,that,this,from,have,they,them,then,than,what,when,where,who,why,how,will,would,could,should,there,here,just,like,know,dont,didnt,its,im,me,my,we,our,us,he,she,it,is,am,be,been,do,does,did,yes,yeah,ok,okay,haha,hahaha,и,в,во,не,что,он,на,я,с,со,как,а,то,все,она,так,его,но,да,ты,к,у,же,вы,за,бы,по,только,ее,мне,было,вот,от,меня,еще,нет,о,из,ему,теперь,когда,даже,ну,вдруг,ли,если,уже,или,ни,быть,был,него,до,вас,нибудь,опять,уж,вам,сказал,ведь,там,потом,себя,ничего,ей,может,они,тут,где,есть,надо,ней,для,мы,тебя,их,чем,была,сам,чтоб,без,будто,чего,раз,тоже,себе,под,будет,ж,тогда,кто,этот,того,потому,этого,какой,совсем,ним,здесь,этом,один,почти,мой,тем,чтобы,нее,сейчас,были,куда,зачем,всех,никогда,можно,при,наконец,два,об,другой,хоть,после,над,больше,тот,через,эти,нас,про,всего,них,какая,много,разве,три,эту,моя,впрочем,хорошо,свою,этой,перед,иногда,лучше,чуть,том,нельзя,такой,им,более,всегда,конечно,всю,между,el,la,de,que,y,en,a,los,del,se,las,por,un,para,con,no,una,su,al,lo,como,más,pero,sus,le,ya,o,este,sí,porque,esta,entre,cuando,muy,sin,sobre,también,me,hasta,hay,donde,quien,desde,todo,nos,durante,todos,uno,les,ni,contra,otros,ese,eso,ante,ellos,e,esto,mí,antes,algunos,qué,unos,yo,otro,otras,otra,él,tanto,esa,estos,mucho,quienes,nada,muchos,cual,poco,ella,estar,estas,algunas,algo,nosotros,mi,mis,tú,te,ti,tu,tus,ellas,nosotras,vosostros,vosostras,os,mío,mía,míos,mías,tuyo,tuya,tuyos,tuyas,suyo,suya,suyos,suyas,nuestro,nuestra,nuestros,nuestras').split(','));

let analysis = null;
let slideIndex = 0;

function track(eventName) {
  try {
    const key = `chatrewind_2026_${eventName}`;
    fetch(`https://countapi.mileshilliard.com/api/v1/hit/${key}`, { mode: 'no-cors', keepalive: true }).catch(() => {});
  } catch (_) {}
}

track('view');

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch]));
}

function formatNumber(n) {
  return new Intl.NumberFormat('en').format(Math.round(n || 0));
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function monthName(date) {
  return date.toLocaleString('en', { month: 'long' });
}

function inferOrder(samples) {
  let dayEvidence = 0;
  let monthEvidence = 0;
  for (const s of samples.slice(0, 80)) {
    const parts = s.split(/[./-]/).map(Number);
    if (parts[0] > 12) dayEvidence += 2;
    if (parts[1] > 12) monthEvidence += 2;
  }
  if (dayEvidence || monthEvidence) return dayEvidence >= monthEvidence;
  return !/^en-US/i.test(navigator.language || '');
}

function parseDateTime(datePart, timePart, meridiem, dayFirst) {
  const ds = datePart.split(/[./-]/).map(Number);
  let year, month, day;
  if (datePart.length >= 8 && ds[0] > 31) {
    [year, month, day] = ds;
  } else if (dayFirst) {
    [day, month, year] = ds;
  } else {
    [month, day, year] = ds;
  }
  if (year < 100) year += 2000;
  const ts = timePart.split(':').map(Number);
  let hour = ts[0];
  const minute = ts[1] || 0;
  const second = ts[2] || 0;
  if (meridiem) {
    const upper = meridiem.toUpperCase();
    if (upper === 'PM' && hour !== 12) hour += 12;
    if (upper === 'AM' && hour === 12) hour = 0;
  }
  const date = new Date(year, month - 1, day, hour, minute, second);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseChat(text) {
  const normalized = text
    .replace(/^\uFEFF/, '')
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const dateSamples = [];
  const linePattern = /^\[?(\d{1,4}[./-]\d{1,2}[./-]\d{1,4})[,]?\s+(\d{1,2}:\d{2}(?::\d{2})?)(?:\s*([AP]M|[ap]m))?\]?\s*[-–—]?\s*([^:\n]{1,90}):\s?(.*)$/;
  for (const line of lines.slice(0, 250)) {
    const m = line.match(linePattern);
    if (m) dateSamples.push(m[1]);
  }
  const dayFirst = inferOrder(dateSamples);
  const messages = [];
  let current = null;
  for (const raw of lines) {
    const line = raw.trimEnd();
    const m = line.match(linePattern);
    if (m) {
      const date = parseDateTime(m[1], m[2], m[3], dayFirst);
      const sender = m[4].trim();
      const body = (m[5] || '').trim();
      const systemish = /end-to-end encrypted|created group|changed the subject|left|joined using|security code changed|messages and calls/i.test(body) && !body.includes('?');
      if (date && sender && body && !systemish) {
        current = { date, sender, text: body };
        messages.push(current);
        continue;
      }
    }
    if (current && line.trim()) {
      current.text += `\n${line.trim()}`;
    }
  }
  messages.sort((a, b) => a.date - b.date);
  return messages;
}

function countEmoji(text) {
  const matches = text.match(/\p{Extended_Pictographic}️?/gu) || [];
  return matches.filter(ch => !/[0-9#*]/.test(ch));
}

function wordTokens(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}']{3,}/gu) || [])
    .filter(w => !STOPWORDS.has(w) && !/^\d+$/.test(w) && !/http|www/.test(w));
}

function participantStats(messages) {
  const people = new Map();
  const ensure = name => {
    if (!people.has(name)) {
      people.set(name, {
        name, count: 0, words: 0, chars: 0, questions: 0, media: 0,
        emoji: new Map(), emojiCount: 0, wordMap: new Map(), night: 0,
        firstTexts: 0, responses: [], doubleTexts: 0, hourly: Array(24).fill(0)
      });
    }
    return people.get(name);
  };

  const activeDays = new Set();
  const dayCounts = new Map();
  const hourCounts = Array(24).fill(0);
  const monthCounts = new Map();
  const firstByDay = new Map();

  messages.forEach((msg, i) => {
    const p = ensure(msg.sender);
    const words = wordTokens(msg.text);
    const emojis = countEmoji(msg.text);
    p.count += 1;
    p.words += words.length;
    p.chars += msg.text.length;
    p.questions += msg.text.includes('?') ? 1 : 0;
    p.media += /<media omitted>|image omitted|video omitted|audio omitted|document omitted|sticker omitted/i.test(msg.text) ? 1 : 0;
    p.emojiCount += emojis.length;
    emojis.forEach(e => p.emoji.set(e, (p.emoji.get(e) || 0) + 1));
    words.forEach(w => p.wordMap.set(w, (p.wordMap.get(w) || 0) + 1));
    const hour = msg.date.getHours();
    p.hourly[hour] += 1;
    hourCounts[hour] += 1;
    if (hour < 5) p.night += 1;

    const key = dateKey(msg.date);
    activeDays.add(key);
    dayCounts.set(key, (dayCounts.get(key) || 0) + 1);
    const month = `${msg.date.getFullYear()}-${msg.date.getMonth()}`;
    monthCounts.set(month, (monthCounts.get(month) || 0) + 1);
    if (!firstByDay.has(key)) firstByDay.set(key, msg.sender);

    if (i > 0) {
      const prev = messages[i - 1];
      if (prev.sender === msg.sender) p.doubleTexts += 1;
      else {
        const diffMin = (msg.date - prev.date) / 60000;
        if (diffMin >= 0 && diffMin <= 720) ensure(msg.sender).responses.push(diffMin);
      }
    }
  });

  firstByDay.forEach(sender => ensure(sender).firstTexts += 1);

  let longestSilence = { hours: 0, from: null, to: null };
  for (let i = 1; i < messages.length; i++) {
    const diff = (messages[i].date - messages[i - 1].date) / 3600000;
    if (diff > longestSilence.hours) longestSilence = { hours: diff, from: messages[i - 1].date, to: messages[i].date };
  }

  const sortedDays = [...activeDays].sort();
  let longestStreak = sortedDays.length ? 1 : 0;
  let run = sortedDays.length ? 1 : 0;
  for (let i = 1; i < sortedDays.length; i++) {
    const prev = new Date(`${sortedDays[i - 1]}T00:00:00`);
    const cur = new Date(`${sortedDays[i]}T00:00:00`);
    const diffDays = Math.round((cur - prev) / 86400000);
    run = diffDays === 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
  }

  const busiestDayEntry = [...dayCounts.entries()].sort((a, b) => b[1] - a[1])[0] || ['—', 0];
  const busiestMonthEntry = [...monthCounts.entries()].sort((a, b) => b[1] - a[1])[0] || ['—', 0];
  const peakHour = hourCounts.indexOf(Math.max(...hourCounts));
  const peopleList = [...people.values()].sort((a, b) => b.count - a.count);
  peopleList.forEach(p => {
    p.avgLength = p.count ? p.chars / p.count : 0;
    p.medianReply = median(p.responses);
    p.questionRate = p.count ? p.questions / p.count : 0;
    p.emojiRate = p.chars ? p.emojiCount / Math.max(1, p.chars / 30) : 0;
    p.nightRate = p.count ? p.night / p.count : 0;
    p.doubleRate = p.count ? p.doubleTexts / p.count : 0;
    p.topWords = [...p.wordMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    p.topEmoji = [...p.emoji.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  });

  return {
    people: peopleList,
    activeDays: activeDays.size,
    dayCounts,
    longestStreak,
    longestSilence,
    busiestDay: busiestDayEntry,
    busiestMonth: busiestMonthEntry,
    peakHour,
    firstByDay,
    hourCounts
  };
}

function assignRoles(stats) {
  const people = stats.people;
  if (!people.length) return [];
  const maxInitiator = [...people].sort((a, b) => b.firstTexts - a.firstTexts)[0];
  const fastest = [...people].filter(p => p.medianReply !== null).sort((a, b) => a.medianReply - b.medianReply)[0];
  const chattiest = [...people].sort((a, b) => b.avgLength - a.avgLength)[0];
  const emojiBoss = [...people].sort((a, b) => b.emojiCount - a.emojiCount)[0];
  const nightOwl = [...people].sort((a, b) => b.nightRate - a.nightRate)[0];
  const interviewer = [...people].sort((a, b) => b.questionRate - a.questionRate)[0];
  const doubleTexter = [...people].sort((a, b) => b.doubleRate - a.doubleRate)[0];
  const used = new Set();
  return people.map(p => {
    let role = 'The Steady Presence';
    let reason = 'keeps the chat alive without making a big deal of it';
    const candidates = [
      [nightOwl === p && p.nightRate > 0.12, 'The Night Owl', `${Math.round(p.nightRate * 100)}% of their messages land before 5 AM`],
      [fastest === p && p.medianReply !== null && p.medianReply <= 8, 'The Rapid-Fire Texter', `median reply time: ${formatDuration(p.medianReply)}`],
      [maxInitiator === p && p.firstTexts > 1, 'The First Move', `starts more chat days than anyone else`],
      [chattiest === p && p.avgLength > 55, 'The Essay Writer', `averages ${Math.round(p.avgLength)} characters per message`],
      [emojiBoss === p && p.emojiCount > 8, 'The Emoji CEO', `${formatNumber(p.emojiCount)} emoji deployed`],
      [interviewer === p && p.questionRate > 0.12, 'The Interviewer', `${Math.round(p.questionRate * 100)}% of messages are questions`],
      [doubleTexter === p && p.doubleRate > 0.22, 'The Double Texter', `follows up before the room can answer`]
    ];
    for (const c of candidates) {
      if (c[0] && !used.has(c[1])) {
        role = c[1]; reason = c[2]; used.add(role); break;
      }
    }
    return { ...p, role, reason };
  });
}

function analyze(messages) {
  const stats = participantStats(messages);
  const totalWords = stats.people.reduce((sum, p) => sum + p.words, 0);
  const first = messages[0]?.date;
  const last = messages[messages.length - 1]?.date;
  const participants = assignRoles(stats);
  const allEmoji = new Map();
  const allWords = new Map();
  participants.forEach(p => {
    p.topEmoji.forEach(([k, v]) => allEmoji.set(k, (allEmoji.get(k) || 0) + v));
    p.topWords.forEach(([k, v]) => allWords.set(k, (allWords.get(k) || 0) + v));
  });
  return {
    messages,
    stats,
    people: participants,
    total: messages.length,
    totalWords,
    first,
    last,
    topEmoji: [...allEmoji.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
    topWords: [...allWords.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  };
}

function formatDuration(minutes) {
  if (minutes === null || minutes === undefined) return 'no data';
  if (minutes < 1) return 'under a minute';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = minutes / 60;
  if (hours < 24) return `${hours.toFixed(hours < 10 ? 1 : 0)} hr`;
  return `${(hours / 24).toFixed(1)} days`;
}

function hourLabel(hour) {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

function podiumRows(people, metric, formatter) {
  const values = people.map(metric);
  const max = Math.max(...values, 1);
  return people.slice(0, 6).map((p, i) => {
    const value = metric(p);
    return `<div class="podium-row"><label>${i + 1}. ${escapeHtml(p.name)}</label><div class="podium-track"><div class="podium-fill" style="width:${Math.max(4, value / max * 100)}%"></div></div><strong>${formatter(value, p)}</strong></div>`;
  }).join('');
}

function statTile(value, label) {
  return `<div class="slide-stat"><strong>${value}</strong><span>${label}</span></div>`;
}

function buildSlides(a) {
  const names = a.people.map(p => escapeHtml(p.name)).join(' × ');
  const range = a.first && a.last ? `${a.first.toLocaleDateString('en', { month: 'short', year: 'numeric' })} — ${a.last.toLocaleDateString('en', { month: 'short', year: 'numeric' })}` : 'unknown range';
  const lead = a.people[0];
  const firstLeader = [...a.people].sort((x, y) => y.firstTexts - x.firstTexts)[0];
  const fastest = [...a.people].filter(p => p.medianReply !== null).sort((x, y) => x.medianReply - y.medianReply)[0];
  const busiestDate = a.stats.busiestDay[0] !== '—' ? new Date(`${a.stats.busiestDay[0]}T00:00:00`) : null;
  const busiestMonthDate = a.stats.busiestMonth[0] !== '—' ? new Date(`${a.stats.busiestMonth[0]}-01T00:00:00`) : null;
  const topWords = a.topWords.length ? a.topWords.map(([w, n]) => `${escapeHtml(w)} (${formatNumber(n)})`).join(' · ') : 'not enough repeated words';
  const topEmoji = a.topEmoji.length ? a.topEmoji.map(([e, n]) => `${escapeHtml(e)} ${formatNumber(n)}`).join('   ') : 'surprisingly few emoji';
  return [
    {
      kicker: `Chat Rewind · ${range}`,
      title: `${formatNumber(a.total)} messages. That is not a chat. That is a shared universe.`,
      body: `${names} produced ${formatNumber(a.totalWords)} words across ${formatNumber(a.stats.activeDays)} active days. Every number below is calculated locally from your export.`,
      stats: [statTile(formatNumber(a.people.length), 'participants'), statTile(formatNumber(a.stats.activeDays), 'active days'), statTile(formatNumber(a.totalWords), 'words')]
    },
    {
      kicker: 'Message share',
      title: `${escapeHtml(lead.name)} carried the keyboard.`,
      body: 'The raw count does not measure love, effort or emotional labor. But it does expose who cannot stop typing.',
      custom: podiumRows(a.people, p => p.count, v => formatNumber(v))
    },
    {
      kicker: 'First move',
      title: `${escapeHtml(firstLeader.name)} is usually the one who says “hey”.`,
      body: 'We counted the first message on every active day. Some people wait for the plot. Some people create it.',
      custom: podiumRows(a.people, p => p.firstTexts, v => `${formatNumber(v)} days`)
    },
    {
      kicker: 'Reply speed',
      title: fastest ? `${escapeHtml(fastest.name)} replies before the notification finishes vibrating.` : 'Reply speed is a mystery wrapped in an enigma.',
      body: 'Median response time when the conversation changes hands. Lower means faster; life, sleep and work are valid excuses.',
      custom: podiumRows(a.people.filter(p => p.medianReply !== null), p => Math.max(1, 720 - p.medianReply), (v, p) => formatDuration(p.medianReply))
    },
    {
      kicker: 'Peak chaos',
      title: `${hourLabel(a.stats.peakHour)} is when this chat becomes unserious.`,
      body: `The loudest hour in the export is ${hourLabel(a.stats.peakHour)}. The most nocturnal participant is ${escapeHtml([...a.people].sort((x, y) => y.nightRate - x.nightRate)[0].name)}.`,
      stats: a.people.slice(0, 4).map(p => statTile(`${Math.round(p.nightRate * 100)}%`, `${escapeHtml(p.name)} after midnight`))
    },
    {
      kicker: 'Records',
      title: `${formatNumber(a.stats.longestStreak)} days in a row. No one touched grass.`,
      body: `Your longest silence lasted ${formatDuration(a.stats.longestSilence.hours * 60)}. The busiest single day was ${busiestDate ? busiestDate.toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' }) : 'unknown'} with ${formatNumber(a.stats.busiestDay[1])} messages.`,
      stats: [statTile(formatNumber(a.stats.longestStreak), 'day streak'), statTile(formatDuration(a.stats.longestSilence.hours * 60), 'longest silence'), statTile(formatNumber(a.stats.busiestDay[1]), 'busiest day messages')]
    },
    {
      kicker: 'Vocabulary',
      title: `The chat runs on “${a.topWords[0] ? escapeHtml(a.topWords[0][0]) : 'vibes'}”.`,
      body: `Top repeated words: ${topWords}. Emoji podium: ${topEmoji}.`,
      stats: [statTile(a.topEmoji[0] ? escapeHtml(a.topEmoji[0][0]) : '—', 'top emoji'), statTile(a.topWords[0] ? escapeHtml(a.topWords[0][0]) : '—', 'top word'), statTile(busiestMonthDate ? monthName(busiestMonthDate) : '—', 'busiest month')]
    },
    {
      kicker: 'Awards night',
      title: 'Everyone earned a role. Nobody is emotionally prepared.',
      body: a.people.slice(0, 8).map(p => `<strong>${escapeHtml(p.name)} — ${escapeHtml(p.role)}:</strong> ${escapeHtml(p.reason)}`).join('<br>'),
      stats: [statTile('Save the card', 'post it to the chat'), statTile('Free', 'no paywall'), statTile('Local', 'nothing uploaded')]
    }
  ];
}

function renderStory() {
  if (!analysis) return;
  const slides = buildSlides(analysis);
  slideIndex = Math.max(0, Math.min(slideIndex, slides.length - 1));
  const slide = slides[slideIndex];
  els.story.innerHTML = `
    <div class="slide-kicker">${slide.kicker}</div>
    <div class="slide-title">${slide.title}</div>
    <div class="slide-body">${slide.body}</div>
    ${slide.custom || ''}
    ${slide.stats ? `<div class="slide-stat-row">${slide.stats.join('')}</div>` : ''}
  `;
  els.progress.innerHTML = slides.map((_, i) => `<i class="${i === slideIndex ? 'active' : ''}"></i>`).join('');
  els.count.textContent = `${slideIndex + 1} / ${slides.length}`;
  els.prev.disabled = slideIndex === 0;
  els.next.disabled = slideIndex === slides.length - 1;
}

function renderInsights(a) {
  const firstLeader = [...a.people].sort((x, y) => y.firstTexts - x.firstTexts)[0];
  const fastest = [...a.people].filter(p => p.medianReply !== null).sort((x, y) => x.medianReply - y.medianReply)[0];
  const cards = [
    ['Messages', formatNumber(a.total), `${formatNumber(a.totalWords)} words in total`],
    ['Longest streak', formatNumber(a.stats.longestStreak), 'consecutive active days'],
    ['First move', escapeHtml(firstLeader.name), `${formatNumber(firstLeader.firstTexts)} conversation starts`],
    ['Fastest replies', fastest ? escapeHtml(fastest.name) : '—', fastest ? formatDuration(fastest.medianReply) : 'not enough data'],
    ['Peak hour', hourLabel(a.stats.peakHour), 'maximum collective chaos'],
    ['Active days', formatNumber(a.stats.activeDays), 'days with at least one message'],
    ['Top emoji', a.topEmoji[0] ? escapeHtml(a.topEmoji[0][0]) : '—', a.topEmoji[0] ? `${formatNumber(a.topEmoji[0][1])} uses` : 'emoji scarcity'],
    ['Top word', a.topWords[0] ? escapeHtml(a.topWords[0][0]) : '—', a.topWords[0] ? `${formatNumber(a.topWords[0][1])} repeats` : 'no repeated words']
  ];
  els.grid.innerHTML = cards.map(([label, value, text]) => `<div class="insight-card"><span>${label}</span><strong>${value}</strong><p>${text}</p></div>`).join('');
}

function setStatus(message, isError = false) {
  els.status.textContent = message || '';
  els.status.style.color = isError ? '#ff9d8a' : '';
}

async function readChatFile(file) {
  if (!file) return '';
  if (/\.zip$/i.test(file.name) || file.type.includes('zip')) {
    if (!window.JSZip) throw new Error('ZIP support is still loading. Try again in a second.');
    const zip = await JSZip.loadAsync(file);
    const txt = Object.values(zip.files)
      .filter(entry => !entry.dir && /\.txt$/i.test(entry.name))
      .sort((a, b) => (b._data?.uncompressedSize || 0) - (a._data?.uncompressedSize || 0))[0];
    if (!txt) throw new Error('No .txt chat file found inside that ZIP.');
    return txt.async('string');
  }
  return file.text();
}

async function handleFile(file) {
  try {
    setStatus('Reading locally…');
    const text = await readChatFile(file);
    const messages = parseChat(text);
    if (messages.length < 5) throw new Error('Only a few messages were recognized. Export the chat without media and try the original .txt or .zip file.');
    analysis = analyze(messages);
    slideIndex = 0;
    els.chatTitle.textContent = `${formatNumber(analysis.total)} messages across ${formatNumber(analysis.stats.activeDays)} days`;
    els.results.classList.remove('hidden');
    renderStory();
    renderInsights(analysis);
    track('analyze');
    setStatus('Done — your chat never left this device.');
    els.results.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    console.error(error);
    setStatus(error.message || 'Could not parse that file.', true);
  }
}

function seeded(seed) {
  let x = seed;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

function makeDemoChat() {
  const rand = seeded(20261204);
  const names = ['Maya', 'Alex'];
  const openers = ['good morning', 'you will not believe this', 'quick question', 'look at this', 'are you awake', 'today was ridiculous'];
  const fillers = ['I am crying 😂', 'no way', 'that is exactly what I said', 'we need a plan', 'coffee first', 'this is so us', 'I hate it here', 'wait what', 'please be serious', 'okay but listen', 'you always do this', 'I saw the funniest thing', 'deal', 'tomorrow then', 'absolutely not', 'why are you like this'];
  const lines = [];
  const start = new Date(2026, 0, 3, 8, 0);
  let cursor = new Date(start);
  for (let i = 0; i < 1500; i++) {
    if (rand() < 0.18) cursor = new Date(cursor.getTime() + (12 + rand() * 48) * 3600000);
    else cursor = new Date(cursor.getTime() + (2 + rand() * 180) * 60000);
    if (cursor > new Date(2026, 10, 30, 23, 55)) break;
    const sender = names[rand() < 0.54 ? 0 : 1];
    const textPool = rand() < 0.22 ? openers : fillers;
    let text = textPool[Math.floor(rand() * textPool.length)];
    if (rand() < 0.1) text += '?';
    if (rand() < 0.08) text += ' 😂';
    if (rand() < 0.03) text = '<Media omitted>';
    const d = `${cursor.getDate()}/${cursor.getMonth() + 1}/${String(cursor.getFullYear()).slice(2)}`;
    const hour12 = cursor.getHours() % 12 || 12;
    const ampm = cursor.getHours() >= 12 ? 'PM' : 'AM';
    lines.push(`${d}, ${hour12}:${String(cursor.getMinutes()).padStart(2, '0')} ${ampm} - ${sender}: ${text}`);
  }
  return lines.join('\n');
}

function useDemo() {
  setStatus('Generating demo locally…');
  const messages = parseChat(makeDemoChat());
  analysis = analyze(messages);
  slideIndex = 0;
  els.chatTitle.textContent = 'Demo: Maya × Alex';
  els.results.classList.remove('hidden');
  renderStory();
  renderInsights(analysis);
  track('demo');
  setStatus('Demo loaded. Now try it with your own export.');
  els.results.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function summaryText() {
  if (!analysis) return '';
  const firstLeader = [...analysis.people].sort((a, b) => b.firstTexts - a.firstTexts)[0];
  const fastest = [...analysis.people].filter(p => p.medianReply !== null).sort((a, b) => a.medianReply - b.medianReply)[0];
  return `My Chat Rewind: ${formatNumber(analysis.total)} messages, ${formatNumber(analysis.stats.activeDays)} active days, ${formatNumber(analysis.stats.longestStreak)}-day streak. ${firstLeader.name} texts first most often${fastest ? `, and ${fastest.name} replies fastest (${formatDuration(fastest.medianReply)})` : ''}. Make yours free at ${location.href}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawShareCard() {
  if (!analysis) return null;
  const canvas = els.canvas;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#07130d';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#69f0a2';
  ctx.beginPath();
  ctx.arc(930, 120, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6fff8';
  roundRect(ctx, 70, 80, W - 140, H - 160, 54);
  ctx.fill();

  ctx.fillStyle = '#102015';
  ctx.font = '800 42px system-ui, sans-serif';
  ctx.fillText('CHAT REWIND', 130, 165);
  ctx.font = '900 96px system-ui, sans-serif';
  wrapCanvasText(ctx, `${formatNumber(analysis.total)} messages`, 130, 285, 820, 96, 2);
  ctx.font = '500 42px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(16,32,21,0.68)';
  wrapCanvasText(ctx, `${formatNumber(analysis.stats.activeDays)} active days · ${formatNumber(analysis.totalWords)} words`, 130, 430, 820, 52, 2);

  const firstLeader = [...analysis.people].sort((a, b) => b.firstTexts - a.firstTexts)[0];
  const fastest = [...analysis.people].filter(p => p.medianReply !== null).sort((a, b) => a.medianReply - b.medianReply)[0];
  const topRole = analysis.people[0];
  const rows = [
    ['Longest streak', `${formatNumber(analysis.stats.longestStreak)} days`],
    ['Peak chaos', hourLabel(analysis.stats.peakHour)],
    ['First move', firstLeader.name],
    ['Fastest replies', fastest ? `${fastest.name} · ${formatDuration(fastest.medianReply)}` : '—'],
    ['Main character', `${topRole.name} · ${topRole.role}`]
  ];
  let y = 720;
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = i % 2 ? 'rgba(16,32,21,0.055)' : 'rgba(105,240,162,0.22)';
    roundRect(ctx, 120, y - 48, 840, 96, 26);
    ctx.fill();
    ctx.fillStyle = 'rgba(16,32,21,0.58)';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText(label.toUpperCase(), 155, y + 8);
    ctx.fillStyle = '#102015';
    ctx.font = '850 35px system-ui, sans-serif';
    fitCanvasText(ctx, value, 470, y + 10, 470);
    y += 125;
  });

  ctx.fillStyle = '#102015';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(analysis.topEmoji.length ? analysis.topEmoji.slice(0, 4).map(x => x[0]).join(' ') : '↺', 130, 1500);
  ctx.fillStyle = 'rgba(16,32,21,0.62)';
  ctx.font = '600 30px system-ui, sans-serif';
  ctx.fillText('Make yours free · private by design', 130, 1615);
  ctx.fillStyle = '#063d20';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('chat-rewind.deed.page', 130, 1670);
  return canvas;
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text).split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      lines += 1;
      line = word;
      if (lines >= maxLines - 1) break;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
}

function fitCanvasText(ctx, text, x, y, maxWidth) {
  let out = String(text);
  while (out.length > 3 && ctx.measureText(out).width > maxWidth) out = `${out.slice(0, -4)}…`;
  ctx.fillText(out, x, y);
}

els.dropzone.addEventListener('click', () => els.fileInput.click());
els.dropzone.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') els.fileInput.click();
});
els.fileInput.addEventListener('change', event => handleFile(event.target.files[0]));
['dragenter', 'dragover'].forEach(type => els.dropzone.addEventListener(type, event => {
  event.preventDefault();
  els.dropzone.classList.add('dragging');
}));
['dragleave', 'drop'].forEach(type => els.dropzone.addEventListener(type, event => {
  event.preventDefault();
  els.dropzone.classList.remove('dragging');
}));
els.dropzone.addEventListener('drop', event => handleFile(event.dataTransfer.files[0]));
els.demo.addEventListener('click', useDemo);
els.heroDemo.addEventListener('click', useDemo);
els.prev.addEventListener('click', () => { slideIndex -= 1; renderStory(); });
els.next.addEventListener('click', () => { slideIndex += 1; renderStory(); });
document.addEventListener('keydown', event => {
  if (!analysis || els.results.classList.contains('hidden')) return;
  if (event.key === 'ArrowRight') { slideIndex += 1; renderStory(); }
  if (event.key === 'ArrowLeft') { slideIndex -= 1; renderStory(); }
});
els.copy.addEventListener('click', async () => {
  await navigator.clipboard.writeText(summaryText());
  track('copy');
  els.copy.textContent = 'Copied';
  setTimeout(() => { els.copy.textContent = 'Copy summary'; }, 1400);
});
els.share.addEventListener('click', async () => {
  const text = summaryText();
  track('share');
  if (navigator.share) {
    try {
      const canvas = drawShareCard();
      const blob = canvas ? await new Promise(resolve => canvas.toBlob(resolve, 'image/png')) : null;
      const file = blob ? new File([blob], 'chat-rewind-card.png', { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Chat Rewind', text });
      } else {
        await navigator.share({ title: 'Chat Rewind', text, url: location.origin + location.pathname });
      }
      return;
    } catch (_) {}
  }
  await navigator.clipboard.writeText(text);
  els.share.textContent = 'Copied link';
  setTimeout(() => { els.share.textContent = 'Share'; }, 1400);
});
els.download.addEventListener('click', () => {
  const canvas = drawShareCard();
  if (!canvas) return;
  track('download');
  const link = document.createElement('a');
  link.download = 'chat-rewind-card.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
});

if (new URLSearchParams(location.search).has('demo')) {
  window.addEventListener('load', () => setTimeout(useDemo, 80));
}
