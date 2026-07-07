const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.sqlite');

db.all("SELECT id, name, email, role, lat, lng FROM users", (err, users) => {
    if (err) return console.error(err);
    console.log("=== USERS ===");
    console.log("Count:", users.length);
    users.forEach(u => {
        console.log(`U: id=${u.id} name="${u.name}" r=${u.role} lat=${u.lat} lng=${u.lng}`);
    });

    db.all("SELECT * FROM incidents", (err, incs) => {
        if (err) return console.error(err);
        console.log("=== INCIDENTS ===");
        console.log("Count:", incs.length);
        incs.forEach(i => {
            console.log(`I: id=${i.id} uid=${i.user_id} s=${i.status} lat=${i.lat} lng=${i.lng} resp=${i.responder_id}`);
        });
        db.close();
    });
});
