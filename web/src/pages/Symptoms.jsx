import { useEffect, useState } from 'react';
import { api } from '../api.js';






export default function Symptoms(props) {
  const [questions, setQuestions] = useState([]);
  const [complaint, setComplaint] = useState('');
  const [step, setStep] = useState(-1); 
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(function () {
    api.get('/api/symptoms/questions').then(function (list) {
      setQuestions(list);
    });
  }, []);

  
  async function next(updated) {
    setAnswers(updated);
    if (step < questions.length - 1) {
      setStep(step + 1);
      return;
    }
    try {
      const summary = await api.post('/api/symptoms/summary', { complaint: complaint, answers: updated });
      setResult(summary);
    } catch (err) {
      setError(err.message);
    }
  }

  
  function answer(id, value) {
    const updated = { ...answers };
    updated[id] = value;
    next(updated);
  }

  
  function toggle(id, option) {
    const list = answers[id] || [];
    let newList;
    if (list.includes(option)) {
      newList = list.filter(function (o) { return o !== option; });
    } else {
      newList = [...list, option];
    }
    const updated = { ...answers };
    updated[id] = newList;
    setAnswers(updated);
  }

  
  if (result) {
    return (
      <div>
        <h1>Η σύνοψη για τον γιατρό</h1>
        {result.summary.urgent && <div className="error">⚠️ Κάποια από τα συμπτώματα μπορεί να χρειάζονται άμεση βοήθεια. Αν είναι έντονα, καλέστε το 112.</div>}
        <div className="card">
          <p>{result.summary.brief}</p>
          <p className="gray">Προτεινόμενη ειδικότητα: {result.specialty}</p>
        </div>
        <button className="btn" onClick={function () { props.go('booking', result); }}>Βρείτε γιατρό</button>
      </div>
    );
  }

  const q = questions[step]; 
  const selected = (q && answers[q.id]) || []; 

  return (
    <div>
      <h1>Δεν νιώθω καλά</h1>
      <p className="gray">Ερώτηση {step + 2} από {questions.length + 1}</p>
      {error && <div className="error">{error}</div>}
      <div className="card">
        {step === -1 && (
          <>
            <h2>Τι νιώθετε;</h2>
            <textarea id="complaint" rows="3" value={complaint} onChange={function (e) { setComplaint(e.target.value); }} placeholder="π.χ. Πονάει το στομάχι μου από χθες" />
            <p className="small gray">Αν έχετε έντονο πόνο στο στήθος ή δυσκολία στην αναπνοή, καλέστε αμέσως το 112.</p>
            <button className="btn" disabled={!complaint.trim()} onClick={function () { setStep(0); }}>Συνέχεια</button>
          </>
        )}

        {q && (
          <>
            <h2>{q.text}</h2>
            <div className="options">
              {q.type === 'choice' && q.options.map(function (o) {
                return <button key={o} onClick={function () { answer(q.id, o); }}>{o}</button>;
              })}
              {q.type === 'scale' && [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) {
                return <button key={n} onClick={function () { answer(q.id, n); }}>{n}</button>;
              })}
              {q.type === 'multi' && q.options.map(function (o) {
                let className = '';
                if (selected.includes(o)) {
                  className = 'selected';
                }
                return <button key={o} className={className} onClick={function () { toggle(q.id, o); }}>{o}</button>;
              })}
            </div>
            {q.type === 'multi' && (
              <button className="btn" onClick={function () { answer(q.id, selected); }}>
                {selected.length > 0 ? 'Συνέχεια' : 'Κανένα από αυτά'}
              </button>
            )}
            <p><a onClick={function () { setStep(step - 1); }}>← Πίσω</a></p>
          </>
        )}
      </div>
    </div>
  );
}
