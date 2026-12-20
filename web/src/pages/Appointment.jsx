import { useEffect, useState } from 'react';
import { api, formatTime } from '../api.js';


const SUMMARY_FIELDS = [
  { key: 'complaint', label: 'Τι νιώθει' },
  { key: 'onset', label: 'Από πότε' },
  { key: 'start', label: 'Πώς ξεκίνησε' },
  { key: 'location', label: 'Πού' },
  { key: 'character', label: 'Πώς είναι' },
  { key: 'intensity', label: 'Ένταση (1–10)' },
  { key: 'course', label: 'Πορεία' },
  { key: 'triggers', label: 'Χειροτερεύει' },
  { key: 'other', label: 'Συνοδά' },
  { key: 'redflags', label: 'Σημάδια κινδύνου' },
  { key: 'before', label: 'Ξανά στο παρελθόν' },
  { key: 'medication', label: 'Φάρμακο' },
  { key: 'pregnancy', label: 'Εγκυμοσύνη' },
];


function summaryValue(value) {
  if (Array.isArray(value)) {
    return value.join(', ') || 'κανένα';
  }
  return value;
}



export default function Appointment(props) {
  const user = props.user;
  const id = props.param;

  const [appointment, setAppointment] = useState(null);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState('');
  const isDoctor = user.role === 'doctor';

  function load() {
    api.get('/api/appointments/' + id).then(function (a) {
      setAppointment(a);
      if (isDoctor) {
        props.setContext({ patientId: a.patientId }); 
      }
    });
  }

  
  useEffect(function () {
    load();
    const timer = setInterval(load, 3000);
    return function () {
      clearInterval(timer);
    };
  }, [id]);

  async function sendMessage(e) {
    e.preventDefault();
    if (!text.trim()) {
      return;
    }
    await api.post('/api/appointments/' + id + '/messages', { text: text });
    setText('');
    load();
  }

  async function finish() {
    await api.post('/api/appointments/' + id + '/status', { status: 'done' });
    load();
  }

  async function saveNote() {
    await api.post('/api/appointments/' + id + '/note', { text: note });
    setNote('');
    setSaved('Η σημείωση μπήκε στον φάκελο του ασθενή');
  }

  function goBack() {
    if (isDoctor) {
      props.go('today');
    } else {
      props.go('appointments');
    }
  }

  if (!appointment) {
    return <p>Φόρτωση...</p>;
  }

  const a = appointment;
  let other = 'Dr. ' + a.doctorName;
  if (isDoctor) {
    other = a.patientName;
  }

  
  const summaryRows = [];
  if (a.summary) {
    for (const field of SUMMARY_FIELDS) {
      const value = a.summary[field.key];
      if (value !== undefined && value !== '') {
        summaryRows.push(field);
      }
    }
  }

  return (
    <div>
      <a onClick={goBack}>← Πίσω</a>
      <h1>{other}</h1>
      <p className="gray">Συνεδρία με μηνύματα · {formatTime(a.startsAt)} · {a.reason}</p>

      <div className="cards">
        <div>
          <div className="card">
            <h2>Μηνύματα</h2>
            <div className="chat" style={{ height: 260 }}>
              {a.messages.map(function (m, i) {
                let className = 'msg other';
                if (m.sender === user.role) {
                  className = 'msg me';
                }
                return <div key={i} className={className}>{m.text}</div>;
              })}
            </div>
            {a.status === 'live' && (
              <form className="row" style={{ marginTop: 8 }} onSubmit={sendMessage}>
                <input style={{ flex: 1 }} value={text} onChange={function (e) { setText(e.target.value); }} placeholder={'Μήνυμα προς ' + other} />
                <button className="btn">Αποστολή</button>
              </form>
            )}
          </div>
        </div>

        <div>
          {a.summary && (
            <div className="card">
              <h2>Σύνοψη συμπτωμάτων</h2>
              {a.summary.urgent && <div className="error">⚠️ Πιθανό επείγον</div>}
              <table>
                <tbody>
                  {summaryRows.map(function (field) {
                    return (
                      <tr key={field.key}>
                        <td className="gray">{field.label}</td>
                        <td>{summaryValue(a.summary[field.key])}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {isDoctor && (
            <div className="card">
              <h2>Σημείωση γιατρού</h2>
              <textarea rows="4" value={note} onChange={function (e) { setNote(e.target.value); }} />
              <br /><br />
              <button className="btn" onClick={saveNote} disabled={!note.trim()}>Αποθήκευση στον φάκελο</button>
              {saved && <div className="success">{saved}</div>}
            </div>
          )}
          {a.status === 'live' && <button className="btn white" onClick={finish}>Ολοκλήρωση συνεδρίας</button>}
        </div>
      </div>
    </div>
  );
}
