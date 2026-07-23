const $ = id => document.getElementById(id);

async function init() {
  const { spreadsheetId, sheetName } = await chrome.storage.sync.get(['spreadsheetId', 'sheetName']);

  if (!spreadsheetId) {
    $('setup-banner').style.display = 'block';
    $('main-form').style.display = 'none';
    $('open-settings').addEventListener('click', openSettings);
    $('settings-link').addEventListener('click', openSettings);
    return;
  }

  $('settings-link').addEventListener('click', openSettings);

  await extractPageData();

  $('save-btn').addEventListener('click', () => saveRow(spreadsheetId, sheetName || 'Sheet1'));
}

async function extractPageData() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    $('url').value = tab.url || '';

    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: scrapeBusinessInfo
    });

    if (result?.result) {
      const { name, phone, email } = result.result;
      if (name)  $('name').value  = name;
      if (phone) $('phone').value = phone;
      if (email) $('email').value = email;
    }
  } catch {
    // Page may be restricted (chrome://, file://) — URL is still set from tab
  }
}

function scrapeBusinessInfo() {
  const info = { name: '', phone: '', email: '' };

  // Business name: prefer og:site_name, then og:title, then title
  const ogSite  = document.querySelector('meta[property="og:site_name"]');
  const ogTitle = document.querySelector('meta[property="og:title"]');
  info.name = (ogSite?.content || ogTitle?.content || document.title || '').trim();

  // Phone: prefer tel: href, then schema, then regex
  const telLink = document.querySelector('a[href^="tel:"]');
  if (telLink) {
    info.phone = decodeURIComponent(telLink.href.replace('tel:', '')).trim();
  } else {
    const schemaPhone = document.querySelector('[itemprop="telephone"]');
    if (schemaPhone) {
      info.phone = (schemaPhone.content || schemaPhone.textContent || '').trim();
    } else {
      const bodyText = document.body?.innerText || '';
      const m = bodyText.match(/(\+?[\d][\d\s.\-()]{7,}[\d])/);
      if (m) {
        const digits = m[1].replace(/\D/g, '');
        if (digits.length >= 7 && digits.length <= 15) info.phone = m[1].trim();
      }
    }
  }

  // Email: prefer mailto: href, then schema, then regex
  const mailLink = document.querySelector('a[href^="mailto:"]');
  if (mailLink) {
    info.email = mailLink.href.replace('mailto:', '').split('?')[0].trim();
  } else {
    const schemaMail = document.querySelector('[itemprop="email"]');
    if (schemaMail) {
      info.email = (schemaMail.content || schemaMail.textContent || '').trim();
    } else {
      const bodyText = document.body?.innerText || '';
      const m = bodyText.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/);
      if (m) info.email = m[0];
    }
  }

  return info;
}

async function saveRow(spreadsheetId, sheetName) {
  const url       = $('url').value.trim();
  const name      = $('name').value.trim();
  const phone     = $('phone').value.trim();
  const email     = $('email').value.trim();
  const industry  = $('industry').value.trim();
  const structure = $('structure').value;
  const date      = new Date().toLocaleDateString('en-GB'); // DD/MM/YYYY

  if (!url) {
    $('url').classList.add('required-empty');
    setStatus('URL is required', 'error');
    return;
  }

  $('url').classList.remove('required-empty');
  $('save-btn').disabled = true;
  setStatus('Saving…', 'loading');

  const row = [url, name, phone, email, industry, structure, date];

  const response = await chrome.runtime.sendMessage({
    action: 'appendRow',
    spreadsheetId,
    sheetName,
    row
  });

  if (response?.success) {
    setStatus('Added to sheet!', 'success');
    $('save-btn').textContent = 'Done';
  } else {
    setStatus(response?.error || 'Something went wrong', 'error');
    $('save-btn').disabled = false;
  }
}

function setStatus(msg, type) {
  const el = $('status');
  el.textContent = msg;
  el.className = `status ${type}`;
}

function openSettings() {
  chrome.runtime.openOptionsPage();
}

document.addEventListener('DOMContentLoaded', init);
