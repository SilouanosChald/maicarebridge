import { useState } from 'react';
import { api } from '../api.js';


export default function Login(props) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault(); 
    try {
      const result = await api.post('/api/login', { username: username, password: password });
      props.onLogin(result);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="login">
      <div className="card">
        <img src="/logo-full.png" alt="mAICareBridge" className="login-logo" />
        <p className="gray">Ο φάκελος υγείας σας και οι γιατροί σας σε ένα μέρος.</p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="username">Email ή όνομα χρήστη</label>
          <input id="username" value={username} onChange={function (e) { setUsername(e.target.value); }} placeholder="π.χ. giorgos@maicarebridge.cy" />
          <label htmlFor="password">Κωδικός</label>
          <input id="password" type="password" value={password} onChange={function (e) { setPassword(e.target.value); }} />
          {error && <div className="error">{error}</div>}
          <br /><br />
          <button className="btn" type="submit">Σύνδεση</button>
        </form>
      </div>
    </div>
  );
}
