// Builds the showroom-only demo for GitHub Pages, which cannot run server.js.
// Run "npm run build-demo" after changing demo-cars.js, public/index.html or
// views/car.html, then upload index.html, demo.js and the cars folder.
const fs = require("fs");
const path = require("path");

const file = (...parts) => path.join(__dirname, ...parts);

const cars = require("./demo-cars").map(({ image, ...car }, index) => ({
  id: index + 1,
  status: "available",
  featured: false,
  ...car,
  photos: [image]
})).reverse(); // newest first, like the real site

const escapeHTML = value => String(value).replace(
  /[&<>"']/g,
  char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]
);

// The site's files are in /public here. Everything that needs the server is hidden.
const head = `<meta name="robots" content="noindex">
  <style>
    [href$="#sell"], [href$="#contact"], [href$="#enquire"], [href="/admin"],
    #sell, #contact, #enquire, [data-open], .mobile-bar { display: none !important; }
    .demo-note { padding: 9px var(--gutter); background: var(--ink); color: #fff; font-size: 14px; text-align: center; }
    main .hero { height: calc(100svh - var(--header) - 40px); }
    @media (max-width: 700px) { main .hero { height: auto; } }
  </style>
  <script type="importmap">
    { "imports": { "/common.js": "/public/common.js", "/dealership.js": "/public/dealership.js" } }
  </script>
  <script src="/demo.js"></script>
  <link rel="icon"`;

function toDemo(html) {
  return html
    .replace('<link rel="icon"', () => head)
    .replace(/(href|src)="\/(icon\.svg|style\.css|home\.js|car\.js)"/g, '$1="/public/$2"')
    .replace("<body>", '<body>\n<p class="demo-note">Demo site. The cars, prices and details are examples and are not for sale.</p>');
}

fs.writeFileSync(file("index.html"), toDemo(fs.readFileSync(file("public", "index.html"), "utf8")));

const carPage = toDemo(fs.readFileSync(file("views", "car.html"), "utf8"));
fs.mkdirSync(file("cars"), { recursive: true });
for (const car of cars) {
  const title = escapeHTML(`${car.year} ${car.brand} ${car.model} | Elite Motors demo`);
  fs.writeFileSync(file("cars", `${car.id}.html`), carPage.replace("<!-- car-head -->", () =>
    `<title>${title}</title>
  <meta property="og:title" content="${title}">
  <meta property="og:image" content="${escapeHTML(car.photos[0])}?w=1200&amp;q=75">`));
}

// Answers the pages' /api/cars requests in the browser
fs.writeFileSync(file("demo.js"), `// Made by build-demo.js. Do not edit.
const demoCars = ${JSON.stringify(cars, null, 2)};

const realFetch = window.fetch;
window.fetch = async (url, options) => {
  if (!String(url).startsWith("/api/")) return realFetch(url, options);
  const id = String(url).match(/^\\/api\\/cars\\/(\\d+)$/)?.[1];
  const result = url === "/api/cars" ? demoCars : demoCars.find(car => car.id === Number(id));
  return Response.json(result ?? { error: "Not available in the demo" }, { status: result ? 200 : 404 });
};
`);

console.log(`Demo built with ${cars.length} cars.`);
