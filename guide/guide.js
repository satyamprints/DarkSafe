'use strict';
const byId = id => document.getElementById(id);
const toggles = [byId('enabled'), byId('protect')];
const notice = byId('notice');
const list = byId('list');
let revision = 0;

function report(message, error = false) {
  notice.classList.toggle('error', error);
  notice.textContent = message;
}

function renderSites(data) {
  const focused = document.activeElement.dataset.site;
  const keys = Object.keys(data).filter(k => k.startsWith('site:')).sort();
  const rows = keys.map(key => {
    const hostname = key.slice(5);
    const pref = data[key];
    const li = document.createElement('li');
    const name = document.createElement('span');
    const detail = document.createElement('small');
    const reset = document.createElement('button');
    name.textContent = hostname;
    detail.textContent = pref.enabled === false ? 'Disabled on this site' : 'Enabled on this site';
    if (pref.failure) detail.textContent += ' · Previous rollback';
    name.append(detail);
    reset.textContent = 'Reset';
    reset.dataset.site = key;
    reset.setAttribute('aria-label', 'Reset ' + hostname);
    reset.addEventListener('click', async () => {
      reset.disabled = true;
      try {
        await chrome.storage.local.remove(key);
        report('Reset ' + hostname + '.');
        byId('sites').focus();
      } catch (err) {
        reset.disabled = false;
        report('Could not reset this site. ' + err.message, true);
      }
    });
    li.append(name, reset);
    return li;
  });
  list.replaceChildren(...rows);
  byId('empty').hidden = rows.length > 0;
  byId('empty').textContent = 'No saved sites.';
  if (focused) {
    const next = Array.from(list.querySelectorAll('button')).find(el => el.dataset.site === focused);
    (next || byId('sites')).focus();
  }
}

async function sync() {
  const current = ++revision;
  try {
    const data = await chrome.storage.local.get(null);
    if (current !== revision) return;
    for (const input of toggles) {
      input.checked = data[input.id] !== false;
      input.disabled = false;
    }
    renderSites(data);
  } catch (err) {
    report('Could not load preferences. ' + err.message, true);
    byId('empty').textContent = 'Reload this tab and try again.';
  }
}

if (globalThis.chrome?.storage?.local) {
  byId('version').textContent = 'v' + chrome.runtime.getManifest().version;
  for (const input of toggles) {
    input.addEventListener('change', async () => {
      const value = input.checked;
      try {
        await chrome.storage.local.set({[input.id]: value});
        report('Settings saved.');
      } catch (err) {
        report('Could not save settings. ' + err.message, true);
        await sync();
      }
    });
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') sync();
  });
  sync();
} else {
  report('Open this guide from the installed DarkSafe extension to change settings.', true);
  byId('empty').hidden = true;
}
