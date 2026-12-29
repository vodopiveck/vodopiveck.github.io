const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const folder = path.join(__dirname, "database");
fs.mkdirSync(folder, { recursive: true });

const db = new Database(path.join(folder, "cars.db"));

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS cars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    year INTEGER NOT NULL,
    price REAL NOT NULL,
    mileage INTEGER DEFAULT 0,
    fuel TEXT,
    transmission TEXT,
    image TEXT,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME
  );

  CREATE TABLE IF NOT EXISTS inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    car_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(car_id) REFERENCES cars(id)
  );
`);

// Adds columns that are missing from databases created by older versions
function addColumns(table, columns) {
  const existing = db.pragma(`table_info(${table})`).map(column => column.name);
  for (const [name, type] of Object.entries(columns)) {
    if (!existing.includes(name)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
    }
  }
}

addColumns("cars", {
  deleted_at: "DATETIME",
  gallery: "TEXT NOT NULL DEFAULT '[]'",
  equipment: "TEXT NOT NULL DEFAULT '[]'",
  body: "TEXT",
  color: "TEXT",
  drivetrain: "TEXT",
  engine: "TEXT",
  power: "INTEGER",
  acceleration: "REAL",
  status: "TEXT NOT NULL DEFAULT 'available'",
  featured: "INTEGER NOT NULL DEFAULT 0"
});

addColumns("inquiries", {
  type: "TEXT NOT NULL DEFAULT 'question'",
  preferred_date: "TEXT"
});

const CAR_COLUMNS = [
  "brand", "model", "year", "price", "mileage", "fuel", "transmission",
  "image", "gallery", "description", "equipment", "body", "color",
  "drivetrain", "engine", "power", "acceleration", "status", "featured"
];

const insertCar = db.prepare(`
  INSERT INTO cars (${CAR_COLUMNS.join(", ")})
  VALUES (${CAR_COLUMNS.map(column => `@${column}`).join(", ")})
`);

const updateCar = db.prepare(`
  UPDATE cars SET ${CAR_COLUMNS.map(column => `${column} = @${column}`).join(", ")}
  WHERE id = @id AND deleted_at IS NULL
`);

const clearFeatured = db.prepare("UPDATE cars SET featured = 0");

// Only one car can be featured on the homepage at a time.
// Returns the car's id, or null when the car to update does not exist.
const saveCar = db.transaction((car, id) => {
  if (id !== undefined) {
    const exists = db.prepare(
      "SELECT id FROM cars WHERE id = ? AND deleted_at IS NULL"
    ).get(id);
    if (!exists) return null;
  }

  if (car.featured) clearFeatured.run();

  if (id === undefined) return insertCar.run(car).lastInsertRowid;
  updateCar.run({ ...car, id });
  return id;
});

// Counts deleted cars too, so the demo cars are only added to a brand new database
if (db.prepare("SELECT COUNT(*) AS n FROM cars").get().n === 0) {
  for (const car of require("./demo-cars")) {
    saveCar({
      ...car,
      gallery: "[]",
      equipment: JSON.stringify(car.equipment),
      status: car.status || "available",
      featured: car.featured ? 1 : 0
    });
  }
}

module.exports = { db, saveCar };
