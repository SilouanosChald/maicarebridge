

const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'data', 'maicarebridge.db');
if (fs.existsSync(file)) {
  fs.unlinkSync(file);
  console.log('Η βάση σβήστηκε. Τρέξτε npm start για να ξαναφτιαχτεί (και npm run import για τους ασθενείς του MIMIC).');
} else {
  console.log('Δεν υπάρχει βάση για σβήσιμο.');
}
