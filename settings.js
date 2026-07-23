const $ = id => document.getElementById(id);

async function init() {
  const { spreadsheetId, sheetName } = await chrome.storage.sync.get(['spreadsheetId', 'sheetName']);
  if (spreadsheetId) $('spreadsheet-id').value = spreadsheetId;
  $('sheet-name').value = sheetName || 'Sheet1';

  $('save-btn').addEventListener('click', save);
}

async function save() {
  const raw = $('spreadsheet-id').value.trim();
  // Accept either a full URL or a bare ID
  const urlMatch = raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  const spreadsheetId = urlMatch ? urlMatch[1] : raw;
  const sheetName     = $('sheet-name').value.trim() || 'Sheet1';

  if (!spreadsheetId) {
    setStatus('Spreadsheet ID is required', 'error');
    return;
  }

  await chrome.storage.sync.set({ spreadsheetId, sheetName });
  setStatus('Saved!', 'success');
}

function setStatus(msg, type) {
  const el = $('status');
  el.textContent = msg;
  el.className = `status ${type}`;
}

document.addEventListener('DOMContentLoaded', init);
