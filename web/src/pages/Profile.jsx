import { useEffect, useState } from 'react';
import { api } from '../api.js';


export default function Profile(props) {
  const user = props.user;
  const [form, setForm] = useState(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(function () {
    api.get('/api/profile').then(function (data) {
      setForm(data);
    });
  }, []);

  async function save(e) {
    e.preventDefault();
    try {
      const updated = await api.put('/api/profile', form);
      setForm(updated);
      setMessage('Τα στοιχεία αποθηκεύτηκαν');
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    try {
      await api.put('/api/profile/password', { currentPassword: currentPassword, newPassword: newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setMessage('Ο κωδικός άλλαξε');
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  
  function changeField(name, value) {
    const updated = { ...form };
    updated[name] = value;
    setForm(updated);
  }

  if (!form) {
    return <p>Φόρτωση...</p>;
  }

  
  function field(name, label) {
    return (
      <>
        <label htmlFor={name}>{label}</label>
        <input id={name} value={form[name] || ''} onChange={function (e) { changeField(name, e.target.value); }} />
      </>
    );
  }

  return (
    <div>
      <h1>Τα στοιχεία μου</h1>
      <p className="gray">{form.name}</p>
      {message && <div className="success">{message}</div>}
      {error && <div className="error">{error}</div>}
      <div className="cards">
        <form className="card" onSubmit={save}>
          <h2>Επικοινωνία</h2>
          {field('email', 'Email')}
          {field('phone', 'Τηλέφωνο')}
          {user.role === 'patient' && field('address', 'Διεύθυνση')}
          {user.role === 'patient' && field('emergencyContact', 'Επαφή έκτακτης ανάγκης')}
          {user.role === 'doctor' && field('office', 'Ιατρείο')}
          <br /><br />
          <button className="btn">Αποθήκευση</button>
        </form>
        <form className="card" onSubmit={changePassword}>
          <h2>Κωδικός</h2>
          <label>Τρέχων κωδικός</label>
          <input type="password" value={currentPassword} onChange={function (e) { setCurrentPassword(e.target.value); }} />
          <label>Νέος κωδικός (τουλάχιστον 8 χαρακτήρες)</label>
          <input type="password" value={newPassword} onChange={function (e) { setNewPassword(e.target.value); }} />
          <br /><br />
          <button className="btn white">Αλλαγή κωδικού</button>
        </form>
      </div>
    </div>
  );
}
