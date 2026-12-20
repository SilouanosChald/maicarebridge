import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';


const EXAMPLES = {
  patient: ['Δείξε μου την τελευταία εξέταση αίματος', 'Πες μου περισσότερα για την τελευταία μαγνητική', 'Τι φάρμακα παίρνω;', 'Τι είναι η χοληστερίνη;'],
  doctor: ['Τι είναι η φερριτίνη;', 'Δείξε μου τις εξετάσεις αίματος', 'Τι φάρμακα παίρνει;', 'Πες μου περισσότερα για την τελευταία εξέταση'],
};





export default function ChatPanel(props) {
  const user = props.user;
  const context = props.context;
  const messages = props.messages;
  const setMessages = props.setMessages;

  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastRecordId, setLastRecordId] = useState(null); 
  const bottom = useRef(null);

  
  useEffect(function () {
    if (props.request) {
      send(props.request.question, props.request.recordId);
    }
  }, [props.request]);

  
  useEffect(function () {
    if (bottom.current) {
      bottom.current.scrollIntoView();
    }
  }, [messages, loading]);

  async function send(question, recordId) {
    if (!question.trim()) {
      return;
    }
    setText('');
    setLoading(true);
    setMessages(function (list) {
      return [...list, { me: true, text: question }];
    });

    try {
      const reply = await api.post('/api/assistant', {
        question: question,
        recordId: recordId || context.recordId || lastRecordId,
        patientId: context.patientId,
      });
      setMessages(function (list) {
        return [...list, reply];
      });
      
      if (reply.recordIds && reply.recordIds.length === 1) {
        setLastRecordId(reply.recordIds[0]);
      }
    } catch (err) {
      setMessages(function (list) {
        return [...list, { text: err.message }];
      });
    }
    setLoading(false);
  }

  function handleSubmit(e) {
    e.preventDefault();
    send(text);
  }

  let hint = 'Ρωτήστε για τον φάκελο ή γενικά. Δεν κάνει διάγνωση.';
  if (user.role === 'doctor' && !context.patientId) {
    hint = 'Γενικές ερωτήσεις. Ανοίξτε έναν ασθενή για ερωτήσεις για τον φάκελό του.';
  }

  let panelClass = 'chat-panel';
  if (props.open) {
    panelClass = 'chat-panel open';
  }

  return (
    <aside className={panelClass}>
      <div className="chat-header">
        <b>💬 Βοηθός</b>
        <button className="chat-close" onClick={function () { props.setOpen(false); }}>✕</button>
      </div>
      <p className="small gray">{hint}</p>

      <div className="chat-messages">
        {messages.length === 0 && EXAMPLES[user.role].map(function (example) {
          return <button key={example} className="example" onClick={function () { send(example); }}>{example}</button>;
        })}

        {messages.map(function (m, i) {
          const recordIds = m.recordIds || [];
          const isLast = i === messages.length - 1;
          let className = 'msg other';
          if (m.me) {
            className = 'msg me';
          }
          return (
            <div key={i} className={className}>
              {m.source === 'ollama' && <div className="small gray">Ollama</div>}
              {m.text.replace(/\*\*/g, '')}
              {recordIds.map(function (id) {
                return <div key={id}><a onClick={function () { props.go('record', id); }}>Άνοιγμα εγγράφου →</a></div>;
              })}
              {m.action === 'symptoms' && <div><button className="btn orange small" onClick={function () { props.go('symptoms'); }}>Έλεγχος συμπτωμάτων</button></div>}
              {m.action === 'book' && <div><button className="btn small" onClick={function () { props.go('booking'); }}>Κλείστε ραντεβού</button></div>}
              {recordIds.length === 1 && isLast && (
                <div><button className="btn white small" onClick={function () { send('Πες μου περισσότερα', recordIds[0]); }}>Πες μου περισσότερα</button></div>
              )}
            </div>
          );
        })}

        {loading && <div className="msg other gray">Σκέφτομαι...</div>}
        <div ref={bottom} />
      </div>

      <form className="chat-form" onSubmit={handleSubmit}>
        <input value={text} onChange={function (e) { setText(e.target.value); }} placeholder="Γράψτε την ερώτησή σας" />
        <button className="btn">➤</button>
      </form>
      {messages.length > 0 && <a className="small" onClick={function () { setMessages([]); }}>Νέα συζήτηση</a>}
    </aside>
  );
}
