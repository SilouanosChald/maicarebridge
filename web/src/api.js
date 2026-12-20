


export function getToken() {
  const token = sessionStorage.getItem('token');
  if (token) {
    return token;
  }
  return '';
}

export function setToken(token) {
  if (token) {
    sessionStorage.setItem('token', token);
  } else {
    sessionStorage.removeItem('token');
  }
}



async function request(method, url, body) {
  const options = {
    method: method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + getToken(),
    },
  };
  if (body) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(url, options);

  let data = {};
  try {
    data = await res.json();
  } catch (err) {
    data = {};
  }

  if (!res.ok) {
    throw new Error(data.error || 'Σφάλμα σύνδεσης με τον server');
  }
  return data;
}

export const api = {
  get: function (url) {
    return request('GET', url);
  },
  post: function (url, body) {
    return request('POST', url, body || {});
  },
  put: function (url, body) {
    return request('PUT', url, body);
  },
  patch: function (url, body) {
    return request('PATCH', url, body);
  },
};


export async function imageUrl(id) {
  const res = await fetch('/api/images/' + id, {
    headers: { Authorization: 'Bearer ' + getToken() },
  });
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}


export function formatDate(iso) {
  if (!iso) {
    return '';
  }
  return new Date(iso).toLocaleDateString('el-GR', { day: 'numeric', month: 'short', year: 'numeric' });
}


export function formatTime(iso) {
  return new Date(iso).toLocaleString('el-GR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}


export function minutesToTime(m) {
  let hours = String(Math.floor(m / 60));
  let minutes = String(m % 60);
  if (hours.length < 2) {
    hours = '0' + hours;
  }
  if (minutes.length < 2) {
    minutes = '0' + minutes;
  }
  return hours + ':' + minutes;
}


export function dayFromToday(days) {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().slice(0, 10);
}


export function downloadFile(filename, text, type) {
  const blob = new Blob([text], { type: type });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}



export function downloadCsv(filename, rows) {
  const lines = [];
  for (const row of rows) {
    const cells = [];
    for (const cell of row) {
      let text = '';
      if (cell !== null && cell !== undefined) {
        text = String(cell);
      }
      
      if (text.includes(',') || text.includes('"') || text.includes('\n')) {
        text = '"' + text.replace(/"/g, '""') + '"';
      }
      cells.push(text);
    }
    lines.push(cells.join(','));
  }
  downloadFile(filename, '﻿' + lines.join('\r\n'), 'text/csv;charset=utf-8');
}

export const ROLE_NAMES = { patient: 'Ασθενής', doctor: 'Γιατρός', clinic: 'Γραμματεία', admin: 'Διαχειριστής' };

export const STATUS_NAMES = { booked: 'Κλεισμένο', live: 'Τώρα', done: 'Ολοκληρώθηκε', cancelled: 'Ακυρώθηκε' };
