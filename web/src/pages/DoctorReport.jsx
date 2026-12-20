import { useEffect, useState } from 'react';
import { api, formatTime, downloadCsv, dayFromToday, STATUS_NAMES } from '../api.js';



export default function DoctorReport() {
  const [from, setFrom] = useState(dayFromToday(-365));
  const [to, setTo] = useState(dayFromToday(30));
  const [summary, setSummary] = useState(null);
  const [doctorId, setDoctorId] = useState(null);
  const [report, setReport] = useState(null);

  
  useEffect(function () {
    api.get('/api/reports/doctors?from=' + from + '&to=' + to).then(function (data) {
      setSummary(data);
    });
  }, [from, to]);

  
  useEffect(function () {
    if (doctorId) {
      api.get('/api/reports/doctors/' + doctorId + '?from=' + from + '&to=' + to).then(function (data) {
        setReport(data);
      });
    }
  }, [doctorId, from, to]);

  function exportSummary() {
    const rows = [['Γιατρός', 'Ειδικότητα', 'Ραντεβού', 'Ολοκληρώθηκαν', 'Κλεισμένα', 'Ακυρώθηκαν', 'Ασθενείς']];
    for (const d of summary.doctors) {
      rows.push(['Dr. ' + d.name, d.specialty, d.total, d.done, d.booked, d.cancelled, d.patients]);
    }
    downloadCsv('giatroi-' + from + '-' + to + '.csv', rows);
  }

  function exportDoctor() {
    const rows = [['Ημερομηνία', 'Ασθενής', 'Κατάσταση', 'Λόγος', 'Επείγον']];
    for (const a of report.appointments) {
      rows.push([formatTime(a.startsAt), a.patientName, STATUS_NAMES[a.status], a.reason, a.urgent ? 'Ναι' : '']);
    }
    downloadCsv('anafora-' + report.doctor.name + '-' + from + '-' + to + '.csv', rows);
  }

  return (
    <div>
      <h1>Αναφορές γιατρών</h1>
      <div className="card toolbar">
        <label>Από</label>
        <input type="date" value={from} onChange={function (e) { setFrom(e.target.value); }} />
        <label>Έως</label>
        <input type="date" value={to} onChange={function (e) { setTo(e.target.value); }} />
        {summary && <button className="btn white" onClick={exportSummary}>⬇ CSV όλων</button>}
      </div>

      {summary && (
        <div className="card table-wrap">
          <p className="small gray">Πατήστε έναν γιατρό για αναλυτική αναφορά.</p>
          <table>
            <thead>
              <tr><th>Γιατρός</th><th>Ειδικότητα</th><th className="num">Ραντεβού</th><th className="num">Ολοκληρώθηκαν</th><th className="num">Κλεισμένα</th><th className="num">Ακυρώθηκαν</th><th className="num">Ασθενείς</th></tr>
            </thead>
            <tbody>
              {summary.doctors.map(function (d) {
                let className = 'clickable';
                if (d.doctorId === doctorId) {
                  className = 'clickable selected-row';
                }
                return (
                  <tr key={d.doctorId} className={className} onClick={function () { setDoctorId(d.doctorId); }}>
                    <td><b>Dr. {d.name}</b></td>
                    <td>{d.specialty}</td>
                    <td className="num">{d.total}</td>
                    <td className="num">{d.done}</td>
                    <td className="num">{d.booked}</td>
                    <td className="num">{d.cancelled}</td>
                    <td className="num">{d.patients}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {report && (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2>Dr. {report.doctor.name} · {report.doctor.specialty}</h2>
            <button className="btn white" onClick={exportDoctor}>⬇ CSV</button>
          </div>
          <div className="stats">
            <div className="stat"><div className="stat-number">{report.total}</div><div className="small gray">ραντεβού</div></div>
            <div className="stat"><div className="stat-number">{report.patients}</div><div className="small gray">διαφορετικοί ασθενείς</div></div>
            <div className="stat"><div className="stat-number">{report.byStatus.done || 0}</div><div className="small gray">ολοκληρώθηκαν</div></div>
            <div className="stat"><div className="stat-number">{report.byStatus.cancelled || 0}</div><div className="small gray">ακυρώθηκαν</div></div>
            <div className="stat"><div className="stat-number">{report.urgent}</div><div className="small gray">επείγοντα</div></div>
          </div>

          <div className="cards">
            <div>
              <h2>Ανά μήνα</h2>
              <table>
                <tbody>
                  {Object.keys(report.byMonth).sort().map(function (month) {
                    return <tr key={month}><td>{month}</td><td className="num">{report.byMonth[month]}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <h2 style={{ marginTop: 16 }}>Ραντεβού</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Ημερομηνία</th><th>Ασθενής</th><th>Λόγος</th><th>Κατάσταση</th></tr></thead>
              <tbody>
                {report.appointments.map(function (a, i) {
                  return (
                    <tr key={i}>
                      <td>{formatTime(a.startsAt)}</td>
                      <td>{a.patientName}</td>
                      <td>{a.reason} {a.urgent && <span className="badge red">Επείγον</span>}</td>
                      <td><span className="badge">{STATUS_NAMES[a.status]}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {report.appointments.length === 0 && <p className="gray">Κανένα ραντεβού σε αυτό το διάστημα.</p>}
        </div>
      )}
    </div>
  );
}
