'use strict';
const $ = id => document.getElementById(id);
const fields = {
  evaluated: 'Evaluated', unsupported: 'Unsupported',
  detected: 'Detected', repaired: 'Repaired',
  excluded: 'Excluded', left: 'Unresolved'
};
const globalKeys = ['enabled', 'protect'];
const metricValues = {};
for (const [key, label] of Object.entries(fields)) {
  const row = document.createElement('div');
  metricValues[key] = document.createElement('strong');
  row.append(label, metricValues[key]);
  $('metrics').append(row);
}

function text(element, value) {
  const next = String(value ?? '–');
  if (element.textContent !== next) element.textContent = next;
}

function render(s) {
  const ready = typeof s.site === 'boolean' && !s.unavailable;
  const reverted = s.status === 'Automatically Reverted';
  const note = [];
  if (s.remembered) note.push('Showing the last failed check for this site.');
  if (s.message) note.push(s.message);
  if (s.status === 'Disabled' && !s.message) {
    note.push(s.enabled ? 'DarkSafe is off for this site.' : 'DarkSafe is off for all sites.');
  }
  if (s.protect === false) note.push('Automatic repair and rollback are off on all sites.');
  text($('note'), note.join(' '));
  text($('domain'), s.domain || 'Current site');
  $('domain').title = s.domain || '';
  text($('status'), s.status);
  const accent = reverted ? '#ff9296'
    : /Repaired|Partially/.test(s.status) ? '#ffca77'
    : !ready || s.status === 'Disabled' ? '#b7c3d5' : '#78e5be';
  document.body.style.setProperty('--accent', accent);
  for (const key of globalKeys) {
    $(key).disabled = typeof s[key] !== 'boolean';
    $(key).checked = !!s[key];
  }
  $('site').checked = !!s.site;
  $('site').disabled = !ready || !s.enabled;
  $('retry').disabled = !ready;
  $('restore').disabled = !ready || !s.enabled || !s.site;
  $('report').hidden = s.evaluated == null;
  text($('caption'), reverted ? 'Rejected dark score' : 'Readability out of 100');
  for (const key of ['original', 'current']) text($(key), s[key]);
  const score = s.current ?? s.original;
  text($('value'), score);
  $('ring').style.setProperty('--pct', (score ?? 0) + '%');
  for (const key of Object.keys(fields)) text(metricValues[key], s[key]);
}

async function request(action, value) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let result;
  try {
    result = await chrome.tabs.sendMessage(tab.id, { action, value });
  } catch (error) {
    // Browser pages and tabs opened before installation can lack a content script.
    // Global switches must still work in these tabs.
    if (globalKeys.includes(action)) await chrome.storage.local.set({ [action]: value });
    if (action !== 'state' && !globalKeys.includes(action)) console.warn(error);
    const prefs = await chrome.storage.local.get({ enabled: true, protect: true });
    return { ...prefs, unavailable: true, status: 'Page unavailable',
      message: 'Refresh a regular webpage to use site controls. Browser pages are restricted. For local files, allow file URL access.' };
  }
  if (!result || result.error) throw Error(result?.error || 'No page response');
  return result;
}

// Serialise edits and ignore superseded responses. A periodic refresh must
// never undo a switch that the user clicked while the page was analysing.
let queue = Promise.resolve();
let pending = 0;
function update(action = 'state', value) {
  if (pending && action === 'state') return;
  pending++;
  queue = queue.then(async () => {
    try {
      const result = await request(action, value);
      if (pending === 1) render(result);
    } catch (error) {
      console.error('DarkSafe popup', error);
      if (pending === 1) render({ unavailable: true, status: 'Could not update',
        message: 'Refresh this page and try again. Check extension permissions if this continues.' });
    } finally {
      pending--;
    }
  });
}

for (const key of [...globalKeys, 'site']) {
  $(key).onchange = () => update(key, $(key).checked);
}
$('retry').onclick = () => update('retry');
$('restore').onclick = () => update('site', false);
update();
setInterval(() => update(), 1000);
