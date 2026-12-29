require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const express = require("express");
const session = require("express-session");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { db, saveCar } = require("./database");
const SessionStore = require("./session-store");

const app = express();
const production = process.env.NODE_ENV === "production";
const secret = process.env.SESSION_SECRET || "";

if (!secret || (production && secret.length < 32)) {
  console.error("Set SESSION_SECRET in .env to at least 32 random characters. See README.md.");
  process.exit(1);
}

// How many proxies sit in front of the site. Needed for HTTPS logins and for
// telling visitors apart in the rate limits. Leave at 0 when there are none.
app.set("trust proxy", Number(process.env.TRUST_PROXY) || 0);

const UPLOADS = path.join(__dirname, "public", "uploads");
const CAR_PAGE = path.join(__dirname, "views", "car.html");

const STATUSES = ["available", "reserved", "sold"];
const INQUIRY_TYPES = ["question", "test-drive", "trade-in"];
const PHOTO_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

fs.mkdirSync(UPLOADS, { recursive: true });

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      "img-src": ["'self'", "https:", "data:", "blob:"],
      "style-src": ["'self'", "https://fonts.googleapis.com"],
      "font-src": ["'self'", "https://fonts.gstatic.com"],
      "upgrade-insecure-requests": production ? [] : null
    }
  }
}));

app.use(express.json({ limit: "50kb" }));

// Express 5 leaves req.body undefined when a request has no body
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

app.use(session({
  store: new SessionStore(db),
  secret,
  resave: false,
  saveUninitialized: false,
  rolling: true, // the 4 hours restart with every request
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    maxAge: 1000 * 60 * 60 * 4
  }
}));

// "extensions" makes /admin serve admin.html
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { error: "Too many attempts. Try again in 15 minutes." }
});

const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { error: "Too many messages sent. Try again in 15 minutes." }
});

function requireAdmin(req, res, next) {
  if (!req.session.admin) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

/* ---------- Cars ---------- */

const selectCar = db.prepare("SELECT * FROM cars WHERE id = ? AND deleted_at IS NULL");

function toPublicCar({ image, gallery, equipment, deleted_at, ...car }) {
  return {
    ...car,
    featured: Boolean(car.featured),
    photos: [image, ...JSON.parse(gallery)].filter(Boolean),
    equipment: JSON.parse(equipment)
  };
}

const text = (value, max) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

// Empty means "not given" (null); anything that is not a number in range is NaN
function number(value, min, max) {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  return n >= min && n <= max ? n : NaN;
}

const isPhoto = url =>
  typeof url === "string" && url.length <= 1000 &&
  (/^https:\/\/\S+$/i.test(url) || /^\/uploads\/[\w-]+\.(jpg|png|webp)$/.test(url));

// Turns a request body into a database row, or returns { error }
function parseCar(body) {
  const photos = Array.isArray(body.photos) ? body.photos : [];
  const equipment = (Array.isArray(body.equipment) ? body.equipment : [])
    .map(item => text(item, 80)).filter(Boolean).slice(0, 60);

  const car = {
    brand: text(body.brand, 60),
    model: text(body.model, 80),
    year: number(body.year, 1900, 2100),
    price: number(body.price, 0, 1e8),
    mileage: number(body.mileage, 0, 1e7) ?? 0,
    power: number(body.power, 1, 5000),
    acceleration: number(body.acceleration, 0.1, 100),
    fuel: text(body.fuel, 30),
    transmission: text(body.transmission, 30),
    body: text(body.body, 30),
    color: text(body.color, 40),
    drivetrain: text(body.drivetrain, 40),
    engine: text(body.engine, 80),
    description: text(body.description, 4000),
    image: photos[0],
    gallery: JSON.stringify(photos.slice(1)),
    equipment: JSON.stringify(equipment),
    status: body.status ?? "available",
    featured: body.featured === true ? 1 : 0
  };

  if (!car.brand || !car.model) return { error: "Enter a brand and model." };
  if (!Number.isInteger(car.year)) return { error: "Enter a year between 1900 and 2100." };
  if (car.price === null || Number.isNaN(car.price)) return { error: "Enter a valid price." };
  if (!Number.isInteger(car.mileage)) return { error: "Enter mileage as a whole number." };
  if (car.power !== null && !Number.isInteger(car.power)) return { error: "Enter power as a whole number." };
  if (Number.isNaN(car.acceleration)) return { error: "Enter a valid 0–100 km/h time." };
  if (!STATUSES.includes(car.status)) return { error: "Choose a valid status." };
  if (!photos.length) return { error: "Add at least one photo." };
  if (photos.length > 30 || !photos.every(isPhoto)) {
    return { error: "Use up to 30 photos, each uploaded or an https:// link." };
  }

  return { car };
}

// Public: all cars, sold ones last
app.get("/api/cars", (req, res) => {
  const cars = db.prepare(`
    SELECT * FROM cars WHERE deleted_at IS NULL
    ORDER BY status = 'sold', id DESC
  `).all();

  res.json(cars.map(toPublicCar));
});

// Public: one car
app.get("/api/cars/:id", (req, res) => {
  const car = selectCar.get(req.params.id);
  if (!car) return res.status(404).json({ error: "Car not found" });
  res.json(toPublicCar(car));
});

const escapeHTML = value => String(value).replace(
  /[&<>"']/g,
  char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]
);

// Public: a car's own page. The title and preview tags are filled in here so
// that links shared in chats and on social media show the car.
app.get("/cars/:id", (req, res) => {
  const car = selectCar.get(req.params.id);
  const title = car
    ? `${car.year} ${car.brand} ${car.model} | Elite Motors`
    : "Car not found | Elite Motors";

  const image = car?.image?.startsWith("https://")
    ? car.image
    : car?.image && `${req.protocol}://${req.get("host")}${car.image}`;

  const head = [
    `<title>${escapeHTML(title)}</title>`,
    `<meta property="og:title" content="${escapeHTML(title)}">`,
    car?.description && `<meta name="description" content="${escapeHTML(car.description.slice(0, 160))}">`,
    car?.description && `<meta property="og:description" content="${escapeHTML(car.description.slice(0, 160))}">`,
    image && `<meta property="og:image" content="${escapeHTML(image)}">`
  ].filter(Boolean).join("\n  ");

  const page = fs.readFileSync(CAR_PAGE, "utf8").replace("<!-- car-head -->", () => head);
  res.status(car ? 200 : 404).type("html").send(page);
});

/* ---------- Inquiries ---------- */

const todayLocal = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD

app.post("/api/inquiries", inquiryLimiter, (req, res) => {
  const name = text(req.body.name, 100);
  const email = text(req.body.email, 254);
  const phone = text(req.body.phone, 40);
  const message = text(req.body.message, 2000);
  const type = req.body.type ?? "question";
  const date = req.body.preferred_date || null;
  const carId = req.body.car_id || null;

  if (!name) return res.status(400).json({ error: "Enter your name." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (!INQUIRY_TYPES.includes(type)) {
    return res.status(400).json({ error: "Choose what your message is about." });
  }
  if (type !== "test-drive" && !message) {
    return res.status(400).json({ error: "Write a short message." });
  }
  if (carId !== null && !(Number.isInteger(carId) && selectCar.get(carId))) {
    return res.status(400).json({ error: "This car is no longer listed." });
  }
  if (type === "test-drive") {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayLocal()) {
      return res.status(400).json({ error: "Choose a date from today onwards." });
    }
  }

  db.prepare(`
    INSERT INTO inquiries (name, email, phone, message, car_id, type, preferred_date)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(name, email, phone, message, carId, type, type === "test-drive" ? date : null);

  res.status(201).json({ success: true });
});

/* ---------- Admin ---------- */

app.post("/api/admin/login", loginLimiter, (req, res, next) => {
  if (!process.env.ADMIN_PASSWORD) {
    return res.status(503).json({ error: "Admin login not configured" });
  }

  if (req.body.password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Incorrect password" });
  }

  // A new session id on login stops an attacker reusing one they planted
  req.session.regenerate(error => {
    if (error) return next(error);
    req.session.admin = true;
    res.json({ success: true });
  });
});

// Also succeeds when the session has already expired
app.post("/api/admin/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

app.get("/api/admin/check", requireAdmin, (req, res) => {
  res.json({ authenticated: true });
});

// Upload one photo: the request body is the image file itself
app.post(
  "/api/admin/photos",
  requireAdmin,
  express.raw({ type: Object.keys(PHOTO_TYPES), limit: "8mb" }),
  (req, res) => {
    const extension = PHOTO_TYPES[req.get("content-type")];
    if (!extension || !Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({ error: "Upload a JPG, PNG or WebP photo." });
    }

    const name = `${crypto.randomUUID()}.${extension}`;
    fs.writeFileSync(path.join(UPLOADS, name), req.body);
    res.status(201).json({ url: `/uploads/${name}` });
  }
);

app.post("/api/admin/cars", requireAdmin, (req, res) => {
  const { car, error } = parseCar(req.body);
  if (error) return res.status(400).json({ error });
  res.status(201).json({ success: true, id: saveCar(car) });
});

app.put("/api/admin/cars/:id", requireAdmin, (req, res) => {
  const { car, error } = parseCar(req.body);
  if (error) return res.status(400).json({ error });
  if (saveCar(car, req.params.id) === null) {
    return res.status(404).json({ error: "Car not found" });
  }
  res.json({ success: true });
});

// Hidden rather than erased, so its inquiries keep their vehicle
app.delete("/api/admin/cars/:id", requireAdmin, (req, res) => {
  const result = db.prepare(`
    UPDATE cars SET deleted_at = CURRENT_TIMESTAMP, featured = 0
    WHERE id = ? AND deleted_at IS NULL
  `).run(req.params.id);

  if (!result.changes) return res.status(404).json({ error: "Car not found" });
  res.json({ success: true });
});

app.get("/api/admin/inquiries", requireAdmin, (req, res) => {
  res.json(db.prepare(`
    SELECT inquiries.*, cars.brand, cars.model
    FROM inquiries
    LEFT JOIN cars ON inquiries.car_id = cars.id
    ORDER BY inquiries.id DESC
  `).all());
});

/* ---------- Errors ---------- */

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use((error, req, res, next) => {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  if (res.headersSent) return next(error);
  res.status(status).json({
    error: status === 413 ? "That file is too large." : "Something went wrong. Please try again."
  });
});

const port = process.env.PORT || 3000;
app.listen(port, error => {
  if (error) throw error;
  console.log(`Car salon running on http://localhost:${port}`);
});
