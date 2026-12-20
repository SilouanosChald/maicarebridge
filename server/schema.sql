

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL,          
  name TEXT NOT NULL,
  patient_id TEXT,
  doctor_id TEXT,
  email TEXT,                  
  active INTEGER DEFAULT 1,    
  last_login TEXT              
);

CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  birth_date TEXT,
  sex TEXT,
  blood_type TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  emergency_contact TEXT,
  history TEXT,                
  allergies TEXT,              
  medications TEXT,            
  source TEXT
);

CREATE TABLE IF NOT EXISTS doctors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  online INTEGER DEFAULT 0,
  on_call INTEGER DEFAULT 0,
  hours TEXT,                  
  email TEXT,
  phone TEXT,
  office TEXT
);

CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  type TEXT NOT NULL,          
  category TEXT,               
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  author TEXT,
  status TEXT,
  text TEXT,
  lab_values TEXT,             
  modality TEXT,               
  body_part TEXT,
  impression TEXT,
  code TEXT,                   
  code_system TEXT,            
  source TEXT                  
);

CREATE TABLE IF NOT EXISTS images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  record_id TEXT NOT NULL,
  file TEXT NOT NULL,
  credit TEXT
);

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  doctor_id TEXT NOT NULL,
  type TEXT NOT NULL,          
  starts_at TEXT NOT NULL,
  status TEXT NOT NULL,        
  specialty TEXT,
  reason TEXT,
  summary TEXT                 
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id TEXT NOT NULL,
  sender TEXT NOT NULL,
  text TEXT NOT NULL,
  sent_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL,
  user_name TEXT,
  action TEXT,
  patient_id TEXT
);


CREATE TABLE IF NOT EXISTS direct_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_id TEXT NOT NULL,
  doctor_id TEXT NOT NULL,
  sender TEXT NOT NULL,        
  text TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  is_read INTEGER DEFAULT 0
);


CREATE TABLE IF NOT EXISTS icd_codes (
  code TEXT NOT NULL,
  version TEXT NOT NULL,       
  title TEXT NOT NULL,
  PRIMARY KEY (code, version)
);
