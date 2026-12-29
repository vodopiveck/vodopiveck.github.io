# Elite Motors

Car dealership website with a public showroom and a staff area. Built with Node.js, Express and SQLite.

## Run it on your computer

You need Node.js 20 or newer.

1. Install the dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill it in.
3. Start the site: `npm start`

The site is at http://localhost:3000 and the staff area at http://localhost:3000/admin.

Use `npm run dev` while editing the code. It restarts the server when a file changes.

A new database starts with demo cars. Delete them in the staff area and add your own.

## Settings

| Setting in `.env` | What it does |
|---|---|
| `PORT` | Port the site runs on. Default 3000. |
| `NODE_ENV` | `production` on the live site. Staff login then works only over HTTPS. |
| `ADMIN_PASSWORD` | Password for the staff area. |
| `SESSION_SECRET` | Protects logins. In production it must have at least 32 characters. |
| `TRUST_PROXY` | Number of proxies in front of the site. Usually 1 when hosted, 0 on your computer. |

Restart the site after changing `.env`. Changing `SESSION_SECRET` logs everyone out. Changing only
`ADMIN_PASSWORD` does not, so change both if someone should lose access.

Contact details, opening hours and the payment calculator's starting values are in `public/dealership.js`.

## Going live

- [ ] New `ADMIN_PASSWORD` and `SESSION_SECRET`
- [ ] `NODE_ENV=production`
- [ ] `TRUST_PROXY` set to match the host
- [ ] HTTPS turned on
- [ ] Contact details filled in, demo cars replaced
- [ ] A privacy notice, because the forms collect names, emails and phone numbers
- [ ] Regular backups set up

The host must keep files between restarts and deployments. Otherwise the cars, messages and uploaded
photos are lost. Look for a "persistent disk" or "volume", or use a virtual server.

If staff login accepts the password but returns to the login form, check that the site uses HTTPS and
that `TRUST_PROXY` is right.

## Demo on GitHub Pages

GitHub Pages cannot run the server, so it shows a demo with the sample cars only: no staff area, messages
or bookings. The demo is `index.html`, `demo.js` and the `cars/` folder. They are made by
`npm run build-demo`, so do not edit them by hand. Run it again after changing `demo-cars.js`,
`public/index.html` or `views/car.html`, then upload the result.

## Backups

Stop the site, then copy these two folders together:

- `database/` has the cars, customer messages and logins
- `public/uploads/` has the uploaded photos

To restore, stop the site and put both folders back.

## Where things are

| File | Purpose |
|---|---|
| `server.js` | Pages, API and security |
| `database.js` | Database tables and saving cars |
| `session-store.js` | Keeps staff logged in across restarts |
| `demo-cars.js` | Sample cars for a new database |
| `views/car.html`, `public/car.js` | Page for one car |
| `public/index.html`, `public/home.js` | Homepage and filters |
| `public/admin.html`, `public/admin.js` | Staff area |
| `public/common.js` | Shared parts: car cards, forms, photos, saved cars |
| `public/style.css` | Design |
