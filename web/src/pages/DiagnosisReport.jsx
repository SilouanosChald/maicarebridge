import { useEffect, useState } from 'react';
import { api, downloadCsv, dayFromToday } from '../api.js';

const AGE_GROUPS = ['0–17', '18–39', '40–64', '65+'];



export default function DiagnosisReport() {
  const [from, setFrom] = useState(dayFromToday(-365 * 10));
  const [to, setTo] = useState(dayFromToday(0));
  const [group, setGroup] = useState('chapter');  
  const [filter, setFilter] = useState('all');    
  const [code, setCode] = useState('');           
  const [chapters, setChapters] = useState([]);
  const [report, setReport] = useState(null);

  useEffect(function () {
    api.get('/api/reports/chapters').then(function (list) {
      setChapters(list);
    });
  }, []);

  useEffect(function () {
    let url = '/api/reports/diagnoses?from=' + from + '&to=' + to + '&group=' + group;
    if (filter === 'accidents') {
      url += '&only=accidents';
    } else if (filter !== 'all') {
      url += '&chapter=' + filter;
    }
    if (code) {
      url += '&code=' + encodeURIComponent(code);
    }
    api.get(url).then(function (data) {
      setReport(data);
    });
  }, [from, to, group, filter, code]);

  
  function showAccidents() {
    setFilter('accidents');
    setGroup('code');
    setCode('');
  }

  function exportCsv() {
    const header = ['Κωδικός', 'Περιγραφή', 'Ασθενείς', 'Διαγνώσεις', 'Άνδρες', 'Γυναίκες'];
    for (const g of AGE_GROUPS) {
      header.push('Ηλικία ' + g);
    }
    const rows = [header];
    for (const r of report.rows) {
      const row = [r.key, r.title, r.patients, r.diagnoses, r.men, r.women];
      for (const g of AGE_GROUPS) {
        row.push(r.ages[g] || 0);
      }
      rows.push(row);
    }
    downloadCsv('diagnoseis-' + from + '-' + to + '.csv', rows);
  }

  let keyTitle = 'Κεφάλαιο ICD-10';
  if (group === 'code') {
    keyTitle = 'Κωδικός';
  }

  return (
    <div>
      <h1>Διαγνώσεις & ατυχήματα</h1>
      <p className="gray">Με βάση τους κωδικούς ICD-10 των διαγνώσεων. Φαίνονται μόνο αριθμοί, όχι ονόματα ασθενών.</p>

      <div className="card toolbar">
        <label>Από</label>
        <input type="date" value={from} onChange={function (e) { setFrom(e.target.value); }} />
        <label>Έως</label>
        <input type="date" value={to} onChange={function (e) { setTo(e.target.value); }} />
        <select value={group} onChange={function (e) { setGroup(e.target.value); }}>
          <option value="chapter">Ανά κεφάλαιο</option>
          <option value="code">Ανά κωδικό</option>
        </select>
        <select value={filter} onChange={function (e) { setFilter(e.target.value); }}>
          <option value="all">Όλες οι διαγνώσεις</option>
          <option value="accidents">Μόνο ατυχήματα / κακώσεις</option>
          {chapters.map(function (c) {
            return <option key={c.id} value={c.id}>{c.id}. {c.title}</option>;
          })}
        </select>
        <input placeholder="Κωδικός, π.χ. E11" value={code} onChange={function (e) { setCode(e.target.value); }} style={{ width: 150 }} />
        <button className="btn orange" onClick={showAccidents}>🚑 Ατυχήματα</button>
        {report && <button className="btn white" onClick={exportCsv}>⬇ CSV</button>}
      </div>

      {report && (
        <>
          <div className="stats">
            <div className="stat"><div className="stat-number">{report.total}</div><div className="small gray">διαγνώσεις</div></div>
            <div className="stat"><div className="stat-number">{report.patients}</div><div className="small gray">ασθενείς</div></div>
            <div className="stat"><div className="stat-number">{report.rows.length}</div><div className="small gray">{group === 'code' ? 'κωδικοί' : 'κεφάλαια'}</div></div>
          </div>

          <div className="card table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{keyTitle}</th><th>Περιγραφή</th><th className="num">Ασθενείς</th><th className="num">Διαγνώσεις</th>
                  <th className="num">Άνδρες</th><th className="num">Γυναίκες</th>
                  {AGE_GROUPS.map(function (g) {
                    return <th key={g} className="num">{g}</th>;
                  })}
                </tr>
              </thead>
              <tbody>
                {report.rows.map(function (r) {
                  return (
                    <tr key={r.key}>
                      <td><span className="badge">{r.key}</span></td>
                      <td>{r.title}</td>
                      <td className="num"><b>{r.patients}</b></td>
                      <td className="num">{r.diagnoses}</td>
                      <td className="num">{r.men}</td>
                      <td className="num">{r.women}</td>
                      {AGE_GROUPS.map(function (g) {
                        return <td key={g} className="num">{r.ages[g] || 0}</td>;
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {report.rows.length === 0 && <p className="gray">Δεν βρέθηκαν διαγνώσεις με αυτά τα φίλτρα.</p>}
            {report.uncoded > 0 && <p className="small gray">{report.uncoded} διαγνώσεις δεν έχουν κωδικό ICD και δεν μετράνε.</p>}
          </div>
        </>
      )}
    </div>
  );
}
