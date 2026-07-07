const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.sqlite');

const sql = `
  SELECT incidents.*, 
         users.name as user_name, 
         users.phone as user_phone,
         responder.name as responder_name
  FROM incidents 
  JOIN users ON incidents.user_id = users.id 
  LEFT JOIN users responder ON incidents.responder_id = responder.id
  WHERE incidents.status = 'active'
`;

db.all(sql, [], (err, rows) => {
    if (err) {
        console.log("ERR MESSAGE:", err.message);
        console.log("ERR CODE:", err.code);
    } else {
        console.log("SUCCESS, rows:", rows.length);
    }
    db.close();
});
