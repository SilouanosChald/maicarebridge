import { useEffect, useState } from 'react';
import { api, setToken, getToken } from './api.js';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import Records from './pages/Records.jsx';
import Record from './pages/Record.jsx';
import Health from './pages/Health.jsx';
import Symptoms from './pages/Symptoms.jsx';
import Booking from './pages/Booking.jsx';
import Appointments from './pages/Appointments.jsx';
import Appointment from './pages/Appointment.jsx';
import Profile from './pages/Profile.jsx';
import DoctorToday from './pages/DoctorToday.jsx';
import DoctorPatients from './pages/DoctorPatients.jsx';
import DoctorPatient from './pages/DoctorPatient.jsx';
import DoctorSchedule from './pages/DoctorSchedule.jsx';
import Admin from './pages/Admin.jsx';
import Messages from './pages/Messages.jsx';
import Users from './pages/Users.jsx';
import SystemReport from './pages/SystemReport.jsx';
import DoctorReport from './pages/DoctorReport.jsx';
import DiagnosisReport from './pages/DiagnosisReport.jsx';
import ChatPanel from './components/ChatPanel.jsx';


const MENUS = {
  patient: [
    { page: 'home', icon: '🏠', text: 'Αρχική' },
    { page: 'labs', icon: '🧪', text: 'Εξετάσεις' },
    { page: 'imaging', icon: '🩻', text: 'Απεικονίσεις' },
    { page: 'health', icon: '💊', text: 'Διαγνώσεις & φάρμακα' },
    { page: 'symptoms', icon: '🤒', text: 'Δεν νιώθω καλά' },
    { page: 'appointments', icon: '📅', text: 'Ραντεβού' },
    { page: 'messages', icon: '✉️', text: 'Μηνύματα' },
    { page: 'profile', icon: '👤', text: 'Τα στοιχεία μου' },
  ],
  doctor: [
    { page: 'today', icon: '📅', text: 'Σήμερα' },
    { page: 'patients', icon: '👥', text: 'Ασθενείς' },
    { page: 'messages', icon: '✉️', text: 'Μηνύματα' },
    { page: 'schedule', icon: '🕘', text: 'Ωράριο' },
    { page: 'profile', icon: '👤', text: 'Τα στοιχεία μου' },
  ],
  clinic: [
    { page: 'admin', icon: '🏥', text: 'Γιατροί & ραντεβού' },
    { page: 'doctor-reports', icon: '📊', text: 'Αναφορές γιατρών' },
    { page: 'diagnosis-reports', icon: '🩺', text: 'Διαγνώσεις & ατυχήματα' },
  ],
  admin: [
    { page: 'users', icon: '👥', text: 'Χρήστες' },
    { page: 'system-report', icon: '📈', text: 'Αναφορά συστήματος' },
    { page: 'doctor-reports', icon: '📊', text: 'Αναφορές γιατρών' },
    { page: 'diagnosis-reports', icon: '🩺', text: 'Διαγνώσεις & ατυχήματα' },
    { page: 'admin', icon: '⚙️', text: 'Ιστορικό πρόσβασης' },
  ],
};


const FIRST_PAGE = { patient: 'home', doctor: 'today', clinic: 'admin', admin: 'users' };

export default function App() {
  const [user, setUser] = useState(null);
  
  const [page, setPage] = useState({ name: '', param: null });

  
  const [context, setContext] = useState({});         
  const [chatRequest, setChatRequest] = useState(null); 
  const [messages, setMessages] = useState([]);        
  const [chatOpen, setChatOpen] = useState(false);     

  
  useEffect(function () {
    if (getToken()) {
      api.get('/api/me')
        .then(function (me) {
          setUser(me);
          setPage({ name: FIRST_PAGE[me.role] });
        })
        .catch(function () {
          setToken('');
        });
    }
  }, []);

  
  function go(name, param = null) {
    setPage({ name: name, param: param });
    setContext({});
    window.scrollTo(0, 0);
  }

  
  function ask(question, recordId) {
    setChatRequest({ question: question, recordId: recordId, time: Date.now() });
    setChatOpen(true);
  }

  function handleLogin(result) {
    setToken(result.token);
    setUser(result.user);
    go(FIRST_PAGE[result.user.role]);
  }

  function logout() {
    api.post('/api/logout').catch(function () {});
    setToken('');
    setUser(null);
    setMessages([]);
  }

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  
  function showPage(name) {
    
    
    const p = page.param;

    if (name === 'home') return <Home user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'labs') return <Records user={user} go={go} param={p} ask={ask} setContext={setContext} type="lab" />;
    if (name === 'imaging') return <Records user={user} go={go} param={p} ask={ask} setContext={setContext} type="imaging" />;
    if (name === 'record') return <Record user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'health') return <Health user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'symptoms') return <Symptoms user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'booking') return <Booking user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'appointments') return <Appointments user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'appointment') return <Appointment user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'profile') return <Profile user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'today') return <DoctorToday user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'patients') return <DoctorPatients user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'patient') return <DoctorPatient user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'schedule') return <DoctorSchedule user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'admin') return <Admin user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'messages') return <Messages user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'users') return <Users user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'system-report') return <SystemReport user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'doctor-reports') return <DoctorReport user={user} go={go} param={p} ask={ask} setContext={setContext} />;
    if (name === 'diagnosis-reports') return <DiagnosisReport user={user} go={go} param={p} ask={ask} setContext={setContext} />;

    
    return showPage(FIRST_PAGE[user.role]);
  }

  
  const hasChat = user.role === 'patient' || user.role === 'doctor';

  return (
    <div className="app">
      <nav className="menu">
        <div className="logo"><img src="/logo-icon.png" alt="" /><span className="text">mAICareBridge</span></div>
        {MENUS[user.role].map(function (item) {
          let className = '';
          if (page.name === item.page) {
            className = 'active';
          }
          return (
            <button key={item.page} className={className} onClick={function () { go(item.page); }}>
              <span className="icon">{item.icon}</span>
              <span className="text">{item.text}</span>
            </button>
          );
        })}
        <div className="user">
          <div className="text"><b>{user.name}</b><div className="small gray">{user.email}</div></div>
          <button onClick={logout}><span className="icon">🚪</span><span className="text">Αποσύνδεση</span></button>
        </div>
      </nav>

      {hasChat && (
        <ChatPanel
          user={user}
          go={go}
          context={context}
          request={chatRequest}
          messages={messages}
          setMessages={setMessages}
          open={chatOpen}
          setOpen={setChatOpen}
        />
      )}

      <main className="content">{showPage(page.name)}</main>

      {hasChat && <button className="chat-toggle" onClick={function () { setChatOpen(true); }}>💬</button>}
    </div>
  );
}
