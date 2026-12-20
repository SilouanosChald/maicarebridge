import { useEffect, useState } from 'react';
import { api, formatDate, imageUrl } from '../api.js';


function isOut(v) {
  if (v.high === null || v.high === undefined) {
    return false;
  }
  return v.value > v.high || v.value < (v.low || 0);
}


export default function Record(props) {
  const user = props.user;
  const go = props.go;
  const [record, setRecord] = useState(null);
  const [image, setImage] = useState(null);
  const [zoom, setZoom] = useState(1);

  useEffect(function () {
    api.get('/api/records/' + props.param).then(function (r) {
      setRecord(r);

      
      let patientId = undefined;
      if (user.role === 'doctor') {
        patientId = r.patientId;
      }
      props.setContext({ recordId: r.id, patientId: patientId });

      if (r.images.length > 0) {
        imageUrl(r.images[0].id).then(function (url) {
          setImage(url);
        });
      }
    });
  }, [props.param]);

  if (!record) {
    return <p>Φόρτωση...</p>;
  }

  function goBack() {
    if (user.role === 'doctor') {
      go('patient', record.patientId);
    } else {
      go('home', record.patientId);
    }
  }

  function zoomOut() {
    setZoom(Math.max(1, zoom - 0.25));
  }

  function zoomIn() {
    setZoom(zoom + 0.25);
  }

  return (
    <div>
      <a onClick={goBack}>← Πίσω</a>
      <h1>{record.title}</h1>
      <p className="gray">
        {formatDate(record.date)} {record.bodyPart && '· ' + record.bodyPart}
        {record.code && <span className="badge" style={{ marginLeft: 8 }}>{record.codeSystem} {record.code}</span>}
        {record.source && <span className="small"> · Πηγή: {record.source}</span>}
      </p>

      {record.values && (
        <div className="card">
          <table>
            <thead><tr><th>Εξέταση</th><th>Τιμή</th><th>Όρια</th></tr></thead>
            <tbody>
              {record.values.map(function (v) {
                let valueClass = '';
                if (isOut(v)) {
                  valueClass = 'out';
                }
                let limits = '—';
                if (v.high !== null && v.high !== undefined) {
                  limits = (v.low || 0) + ' – ' + v.high;
                }
                return (
                  <tr key={v.name}>
                    <td>{v.name}</td>
                    <td className={valueClass}>{v.value} {v.unit}</td>
                    <td className="gray">{limits}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {record.type === 'imaging' && (
        <div className="card">
          {image && (
            <div className="viewer">
              <img src={image} alt={record.title} style={{ transform: 'scale(' + zoom + ')' }} />
            </div>
          )}
          {!image && <p className="gray">Δεν υπάρχει εικόνα για αυτή την εξέταση.</p>}
          {image && (
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn white small" onClick={zoomOut}>−</button>
              <span>{Math.round(zoom * 100)}%</span>
              <button className="btn white small" onClick={zoomIn}>+</button>
              <span className="small gray">Πηγή: {record.images[0].credit}</span>
            </div>
          )}
          {record.text && <><h2 style={{ marginTop: 16 }}>Ευρήματα</h2><p>{record.text}</p></>}
          {record.impression && <><h2>Συμπέρασμα</h2><p><b>{record.impression}</b></p></>}
        </div>
      )}

      {!record.values && record.type !== 'imaging' && (
        <div className="card">
          <p>{record.text}</p>
          {record.status && <span className="badge">{record.status}</span>}
        </div>
      )}

      <button className="btn white" onClick={function () { props.ask('Πες μου περισσότερα για αυτή την εξέταση', record.id); }}>
        💬 Ρωτήστε τον βοηθό γι' αυτή την εξέταση
      </button>
    </div>
  );
}
