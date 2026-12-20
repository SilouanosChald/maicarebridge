import { useEffect, useState } from 'react';
import { api, formatTime, downloadCsv, ROLE_NAMES } from '../api.js';

const SPECIALTIES = ['Γενική Ιατρική', 'Καρδιολογία', 'Γαστρεντερολογία', 'Πνευμονολογία', 'Νευρολογία', 'Ορθοπαιδική', 'Δερματολογία'];


const EMPTY_FORM = { name: '', username: '', email: '', role: 'patient', password: '', specialty: 'Γενική Ιατρική', sex: 'Γυναίκα', birthDate: '' };


export default function Users() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);    
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [passwordFor, setPasswordFor] = useState(null); 
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function load() {
    api.get('/api/users').then(function (list) {
      setUsers(list);
    });
  }

  useEffect(function () {
    load();
  }, []);

  function showMessage(text) {
    setMessage(text);
    setError('');
  }

  function changeField(name, value) {
    const updated = { ...form };
    updated[name] = value;
    setForm(updated);
  }

  async function createUser(e) {
    e.preventDefault();
    try {
      const user = await api.post('/api/users', form);
      showMessage('Ο χρήστης ' + user.username + ' δημιουργήθηκε (' + user.email + ')');
      setForm(EMPTY_FORM);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleActive(user) {
    try {
      await api.put('/api/users/' + user.id, { active: !user.active });
      if (user.active) {
        showMessage('Ο χρήστης ' + user.username + ' απενεργοποιήθηκε');
      } else {
        showMessage('Ο χρήστης ' + user.username + ' ενεργοποιήθηκε');
      }
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(user) {
    setEditing(user.id);
    setEditName(user.name);
    setEditEmail(user.email || '');
    setPasswordFor(null);
  }

  async function saveEdit(user) {
    try {
      await api.put('/api/users/' + user.id, { name: editName, email: editEmail });
      setEditing(null);
      showMessage('Τα στοιχεία αποθηκεύτηκαν');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function savePassword(user) {
    try {
      await api.post('/api/users/' + user.id + '/password', { password: newPassword });
      setPasswordFor(null);
      setNewPassword('');
      showMessage('Ο κωδικός του ' + user.username + ' άλλαξε');
    } catch (err) {
      setError(err.message);
    }
  }

  
  const shown = [];
  const text = search.toLowerCase();
  for (const u of users) {
    if (roleFilter && u.role !== roleFilter) {
      continue;
    }
    if (text && !u.name.toLowerCase().includes(text) && !(u.email || '').includes(text) && !u.username.includes(text)) {
      continue;
    }
    shown.push(u);
  }

  function exportCsv() {
    const rows = [['Όνομα', 'Username', 'Email', 'Ρόλος', 'Ενεργός', 'Τελευταία σύνδεση']];
    for (const u of shown) {
      rows.push([u.name, u.username, u.email, ROLE_NAMES[u.role], u.active ? 'Ναι' : 'Όχι', u.lastLogin || '']);
    }
    downloadCsv('xristes.csv', rows);
  }

  return (
    <div>
      <h1>Χρήστες</h1>
      <p className="gray">Όλοι οι λογαριασμοί. Κάθε αλλαγή γράφεται στο ιστορικό πρόσβασης.</p>
      {message && <div className="success">{message}</div>}
      {error && <div className="error">{error}</div>}

      <div className="card toolbar">
        <input placeholder="Αναζήτηση με όνομα ή email" value={search} onChange={function (e) { setSearch(e.target.value); }} />
        <select value={roleFilter} onChange={function (e) { setRoleFilter(e.target.value); }}>
          <option value="">Όλοι οι ρόλοι</option>
          <option value="patient">Ασθενείς</option>
          <option value="doctor">Γιατροί</option>
          <option value="clinic">Γραμματεία</option>
          <option value="admin">Διαχειριστές</option>
        </select>
        <button className="btn" onClick={function () { setShowForm(!showForm); }}>+ Νέος χρήστης</button>
        <button className="btn white" onClick={exportCsv}>⬇ CSV</button>
      </div>

      {showForm && (
        <form className="card" onSubmit={createUser}>
          <h2>Νέος χρήστης</h2>
          <div className="form-grid">
            <div>
              <label>Ρόλος</label>
              <select value={form.role} onChange={function (e) { changeField('role', e.target.value); }}>
                <option value="patient">Ασθενής</option>
                <option value="doctor">Γιατρός</option>
                <option value="clinic">Γραμματεία</option>
                <option value="admin">Διαχειριστής</option>
              </select>
            </div>
            <div>
              <label>Ονοματεπώνυμο</label>
              <input value={form.name} onChange={function (e) { changeField('name', e.target.value); }} />
            </div>
            <div>
              <label>Όνομα χρήστη</label>
              <input value={form.username} onChange={function (e) { changeField('username', e.target.value); }} />
            </div>
            <div>
              <label>Email (κενό = username@maicarebridge.cy)</label>
              <input value={form.email} onChange={function (e) { changeField('email', e.target.value); }} />
            </div>
            <div>
              <label>Κωδικός (τουλάχιστον 8)</label>
              <input type="password" value={form.password} onChange={function (e) { changeField('password', e.target.value); }} />
            </div>
            {form.role === 'doctor' && (
              <div>
                <label>Ειδικότητα</label>
                <select value={form.specialty} onChange={function (e) { changeField('specialty', e.target.value); }}>
                  {SPECIALTIES.map(function (s) {
                    return <option key={s}>{s}</option>;
                  })}
                </select>
              </div>
            )}
            {form.role === 'patient' && (
              <div>
                <label>Φύλο</label>
                <select value={form.sex} onChange={function (e) { changeField('sex', e.target.value); }}>
                  <option>Γυναίκα</option>
                  <option>Άνδρας</option>
                </select>
              </div>
            )}
            {form.role === 'patient' && (
              <div>
                <label>Ημερομηνία γέννησης</label>
                <input type="date" value={form.birthDate} onChange={function (e) { changeField('birthDate', e.target.value); }} />
              </div>
            )}
          </div>
          <br />
          <button className="btn">Δημιουργία</button>
        </form>
      )}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr><th>Όνομα</th><th>Email</th><th>Ρόλος</th><th>Κατάσταση</th><th>Τελευταία σύνδεση</th><th></th></tr>
          </thead>
          <tbody>
            {shown.map(function (u) {
              let lastLogin = 'Ποτέ';
              if (u.lastLogin) {
                lastLogin = formatTime(u.lastLogin);
              }
              return (
                <tr key={u.id}>
                  <td>
                    {editing === u.id && <input value={editName} onChange={function (e) { setEditName(e.target.value); }} />}
                    {editing !== u.id && <><b>{u.name}</b><div className="small gray">{u.username}</div></>}
                  </td>
                  <td>
                    {editing === u.id && <input value={editEmail} onChange={function (e) { setEditEmail(e.target.value); }} />}
                    {editing !== u.id && u.email}
                  </td>
                  <td>{ROLE_NAMES[u.role]}</td>
                  <td>
                    {u.active && <span className="badge green">Ενεργός</span>}
                    {!u.active && <span className="badge red">Ανενεργός</span>}
                  </td>
                  <td className="small">{lastLogin}</td>
                  <td>
                    <div className="row nowrap">
                      {editing === u.id && <button className="btn small" onClick={function () { saveEdit(u); }}>Αποθήκευση</button>}
                      {editing === u.id && <button className="btn white small" onClick={function () { setEditing(null); }}>Άκυρο</button>}
                      {editing !== u.id && <button className="btn white small" onClick={function () { startEdit(u); }}>Αλλαγή</button>}
                      {editing !== u.id && <button className="btn white small" onClick={function () { setPasswordFor(u.id); setEditing(null); }}>Κωδικός</button>}
                      {editing !== u.id && u.active && <button className="btn white small" onClick={function () { toggleActive(u); }}>Απενεργοποίηση</button>}
                      {editing !== u.id && !u.active && <button className="btn small" onClick={function () { toggleActive(u); }}>Ενεργοποίηση</button>}
                    </div>
                    {passwordFor === u.id && (
                      <div className="row nowrap" style={{ marginTop: 6 }}>
                        <input type="password" placeholder="Νέος κωδικός" value={newPassword} onChange={function (e) { setNewPassword(e.target.value); }} />
                        <button className="btn small" onClick={function () { savePassword(u); }}>OK</button>
                        <button className="btn white small" onClick={function () { setPasswordFor(null); }}>Άκυρο</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="small gray">{shown.length} από {users.length} χρήστες</p>
      </div>
    </div>
  );
}
