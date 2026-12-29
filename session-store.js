const { Store } = require("express-session");

// Keeps logins in the site's database, so they survive a restart
module.exports = class SessionStore extends Store {
  constructor(db) {
    super();

    db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        expires INTEGER NOT NULL
      )
    `);

    this.select = db.prepare("SELECT data FROM sessions WHERE id = ? AND expires > ?");
    this.save = db.prepare("INSERT OR REPLACE INTO sessions (id, data, expires) VALUES (?, ?, ?)");
    this.extend = db.prepare("UPDATE sessions SET expires = ? WHERE id = ?");
    this.remove = db.prepare("DELETE FROM sessions WHERE id = ?");

    const removeExpired = db.prepare("DELETE FROM sessions WHERE expires <= ?");
    removeExpired.run(Date.now());
    setInterval(() => removeExpired.run(Date.now()), 60 * 60 * 1000).unref();
  }

  get(id, callback) {
    this.attempt(callback, () => {
      const row = this.select.get(id, Date.now());
      return row ? JSON.parse(row.data) : null;
    });
  }

  set(id, session, callback) {
    this.attempt(callback, () => {
      this.save.run(id, JSON.stringify(session), new Date(session.cookie.expires).getTime());
    });
  }

  touch(id, session, callback) {
    this.attempt(callback, () => {
      this.extend.run(new Date(session.cookie.expires).getTime(), id);
    });
  }

  destroy(id, callback) {
    this.attempt(callback, () => {
      this.remove.run(id);
    });
  }

  // Passes the result, or the error, to express-session's callback
  attempt(callback = () => {}, action) {
    let result;
    try {
      result = action();
    } catch (error) {
      return callback(error);
    }
    callback(null, result);
  }
};
