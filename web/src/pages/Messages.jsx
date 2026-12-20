import { useEffect, useRef, useState } from 'react';
import { api, formatTime } from '../api.js';



export default function Messages(props) {
  const user = props.user;
  const [contacts, setContacts] = useState([]);
  const [selected, setSelected] = useState(props.param || null); 
  const [thread, setThread] = useState([]);
  const [text, setText] = useState('');
  const bottom = useRef(null);

  function loadContacts() {
    api.get('/api/messages').then(function (list) {
      setContacts(list);
    });
  }

  function loadThread(id) {
    api.get('/api/messages/' + id).then(function (list) {
      setThread(list);
      loadContacts(); 
    });
  }

  
  useEffect(function () {
    loadContacts();
    const timer = setInterval(function () {
      loadContacts();
      if (selected) {
        loadThread(selected);
      }
    }, 5000);
    return function () {
      clearInterval(timer);
    };
  }, [selected]);

  
  useEffect(function () {
    if (selected) {
      loadThread(selected);
    }
  }, [selected]);

  
  useEffect(function () {
    if (bottom.current) {
      bottom.current.scrollIntoView();
    }
  }, [thread]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) {
      return;
    }
    await api.post('/api/messages/' + selected, { text: text });
    setText('');
    loadThread(selected);
  }

  
  let current = null;
  for (const c of contacts) {
    if (c.id === selected) {
      current = c;
      break;
    }
  }

  let intro = 'Οι γιατροί με τους οποίους έχετε ή είχατε ραντεβού.';
  if (user.role === 'doctor') {
    intro = 'Οι ασθενείς σας (με ραντεβού ή επίσκεψη τους τελευταίους 3 μήνες).';
  }

  return (
    <div>
      <h1>Μηνύματα</h1>
      <p className="gray">{intro}</p>
      <div className="messages-page">
        <div className="card contacts">
          {contacts.length === 0 && <p className="gray">Δεν υπάρχουν ακόμα επαφές.</p>}
          {contacts.map(function (c) {
            let className = 'contact';
            if (c.id === selected) {
              className = 'contact active';
            }
            let lastText = 'Χωρίς μηνύματα';
            if (c.lastText) {
              lastText = c.lastText.slice(0, 40);
            }
            return (
              <div key={c.id} className={className} onClick={function () { setSelected(c.id); }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <b>{c.name}</b>
                  {c.unread > 0 && <span className="badge red">{c.unread}</span>}
                </div>
                <div className="small gray">{lastText}</div>
              </div>
            );
          })}
        </div>

        <div className="card thread">
          {!current && <p className="gray">Διαλέξτε μια συζήτηση.</p>}
          {current && (
            <>
              <h2>{current.name}</h2>
              <div className="chat" style={{ height: 380 }}>
                {thread.length === 0 && <p className="gray small">Γράψτε το πρώτο μήνυμα.</p>}
                {thread.map(function (m, i) {
                  let className = 'msg other';
                  if (m.sender === user.role) {
                    className = 'msg me';
                  }
                  return (
                    <div key={i} className={className}>
                      {m.text}
                      <div className="small" style={{ opacity: 0.7 }}>{formatTime(m.sentAt)}</div>
                    </div>
                  );
                })}
                <div ref={bottom} />
              </div>
              <form className="row" style={{ marginTop: 8 }} onSubmit={send}>
                <input style={{ flex: 1 }} value={text} onChange={function (e) { setText(e.target.value); }} placeholder={'Μήνυμα προς ' + current.name} />
                <button className="btn">Αποστολή</button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
