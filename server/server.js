

const express = require('express');
const fs = require('fs');
const path = require('path');
const ollama = require('./ollama');

const app = express();
app.use(express.json({ limit: '10mb' })); 


app.use('/api', require('./routes/auth'));
app.use('/api', require('./routes/patients'));
app.use('/api', require('./routes/doctors').router);
app.use('/api', require('./routes/assistant'));
app.use('/api', require('./routes/appointments').router);
app.use('/api', require('./routes/profile'));
app.use('/api', require('./routes/admin'));
app.use('/api', require('./routes/messages'));
app.use('/api', require('./routes/users'));
app.use('/api', require('./routes/reports'));
app.use('/api', require('./routes/fhir'));


const webDir = path.join(__dirname, '..', 'web', 'dist');
app.use(express.static(webDir));


app.use(function (req, res) {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'Δεν βρέθηκε' });
  }
  const index = path.join(webDir, 'index.html');
  if (fs.existsSync(index)) {
    res.sendFile(index);
  } else {
    res.send('Η σελίδα δεν έχει χτιστεί. Τρέξτε: cd web, npm install, npm run build');
  }
});


app.use(function (err, req, res, next) {
  console.error(err);
  res.status(500).json({ error: 'Κάτι πήγε στραβά στον server' });
});


if (require.main === module) {
  const PORT = process.env.PORT || 3000;

  app.listen(PORT, async function () {
    const ai = await ollama.status(); 
    console.log('mAICareBridge: http://localhost:' + PORT);
    console.log('AI: ' + ai.message);
  });
}

module.exports = app;
