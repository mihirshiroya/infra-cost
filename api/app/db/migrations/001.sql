CREATE TABLE scans(id INTEGER PRIMARY KEY AUTOINCREMENT,revision INTEGER NOT NULL,rate_version INTEGER NOT NULL,simulated_date TEXT NOT NULL,created TEXT NOT NULL);
CREATE TABLE scan_attempts(id INTEGER PRIMARY KEY,scan_id INTEGER REFERENCES scans,providers TEXT NOT NULL,error TEXT);
CREATE TABLE resources(
 scan_id INTEGER REFERENCES scans NOT NULL, key TEXT NOT NULL, provider TEXT NOT NULL,
 scope TEXT NOT NULL,region TEXT NOT NULL,type TEXT NOT NULL,native_id TEXT NOT NULL,
 cost TEXT, payload TEXT NOT NULL,PRIMARY KEY(scan_id,key),
 UNIQUE(scan_id,provider,scope,region,type,native_id));
CREATE TABLE daily_usage(scan_id INTEGER,key TEXT,date TEXT,payload TEXT NOT NULL,
 PRIMARY KEY(scan_id,key,date),FOREIGN KEY(scan_id,key) REFERENCES resources);
CREATE TABLE daily_costs(scan_id INTEGER,key TEXT,date TEXT,cost TEXT,
 PRIMARY KEY(scan_id,key,date),FOREIGN KEY(scan_id,key,date) REFERENCES daily_usage);
CREATE TABLE findings(scan_id INTEGER,key TEXT,saving TEXT,payload TEXT NOT NULL,
 PRIMARY KEY(scan_id,key),FOREIGN KEY(scan_id,key) REFERENCES resources);
CREATE TABLE budgets(scope TEXT PRIMARY KEY CHECK(scope IN ('aws','azure','global')),amount TEXT NOT NULL,status TEXT);
CREATE TABLE alerts(id INTEGER PRIMARY KEY AUTOINCREMENT,scope TEXT NOT NULL REFERENCES budgets,
 month TEXT NOT NULL,status TEXT NOT NULL,acknowledged INTEGER DEFAULT 0,resolved INTEGER DEFAULT 0);
CREATE UNIQUE INDEX active_alert ON alerts(scope) WHERE resolved=0;
