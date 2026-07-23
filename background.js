const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'appendRow') {
    handleAppend(message)
      .then(sendResponse)
      .catch(err => sendResponse({ success: false, error: err.message }));
    return true; // keep channel open for async response
  }
});

async function handleAppend({ spreadsheetId, sheetName, row }) {
  let token;
  try {
    token = await getAuthToken();
  } catch (err) {
    throw new Error(`Auth failed: ${err.message}`);
  }

  const range = encodeURIComponent(`${sheetName}!A:G`);
  const url = `${SHEETS_API}/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ values: [row] })
    });
  } catch (err) {
    throw new Error(`Network error: ${err.message}`);
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = body.error?.message || `HTTP ${res.status}`;
    // Clear cached token on auth errors so next attempt re-authenticates
    if (res.status === 401 || res.status === 403) {
      chrome.identity.removeCachedAuthToken({ token }, () => {});
    }
    throw new Error(`Sheets API: ${msg}`);
  }

  return { success: true };
}

function getAuthToken() {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: true }, token => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(token);
      }
    });
  });
}
