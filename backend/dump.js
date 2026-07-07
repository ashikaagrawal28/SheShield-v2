const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.sqlite');
const fs = require('fs');

db.all("SELECT id, name, email, role, lat, lng FROM users", (err, users) => {
    let out = "=== USERS ===\n";
    users.forEach(u => {
        out += `id: ${u.id}, name: "${u.name}", email: "${u.email}", role: "${u.role}", lat: ${u.lat}, lng: ${u.lng}\n`;
    });
    db.all("SELECT * FROM incidents", (err, incs) => {
        out += "\n=== INCIDENTS ===\n";
        incs.forEach(i => {
            out += `id: ${i.id}, user_id: ${i.user_id}, lat: ${i.lat}, lng: ${i.lng}, status: "${i.status}", responder_id: ${i.responder_id}, created_at: "${i.created_at}"\n`;
        });
        fs.writeFileSync('./dump.txt', out, 'utf-8');
        console.log("Successfully wrote dump.txt");
        db.close();
    });
});
