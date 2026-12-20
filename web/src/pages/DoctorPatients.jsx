import { useEffect, useState } from 'react';
import { api } from '../api.js';


export default function DoctorPatients(props) {
  const [search, setSearch] = useState('');
  const [patients, setPatients] = useState([]);

  
  useEffect(function () {
    api.get('/api/patients?search=' + encodeURIComponent(search)).then(function (list) {
      setPatients(list);
    });
  }, [search]);

  return (
    <div>
      <h1>Ασθενείς</h1>
      <input placeholder="Αναζήτηση με όνομα ή τηλέφωνο" value={search} onChange={function (e) { setSearch(e.target.value); }} />
      <br /><br />
      <div className="card">
        {patients.map(function (p) {
          return (
            <div key={p.id} className="list-item" onClick={function () { props.go('patient', p.id); }}>
              <span>{p.name}</span>
              <span className="gray small">{p.phone || ''} {p.source || ''}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
