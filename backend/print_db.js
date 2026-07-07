const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) console.error(err);
});

db.all("SELECT * FROM users", [], (err, rows) => {
    console.log("=== USERS ===");
    console.log(rows);
});

db.all("SELECT * FROM incidents", [], (err, rows) => {
    console.log("=== INCIDENTS ===");
    console.log(rows);
});

db.close();
