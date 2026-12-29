import {
  $, api, carCard, count, escapeHTML, inquiryForm, money, photo, savedCars, statusLabel
} from "/common.js";

const filters = $("#filters");
let cars = [];

/* ---------- Featured car ---------- */

function renderHero() {
  const car = cars.find(item => item.featured && item.status !== "sold")
    || cars.find(item => item.status !== "sold");

  if (!car) {
    $("#hero").remove();
    return;
  }

  const name = `${car.brand} ${car.model}`;
  $("#hero").innerHTML = `
    <a class="hero-photo" href="/cars/${car.id}" tabindex="-1" aria-hidden="true">
      ${photo(car.photos[0], { alt: "", eager: true })}
      ${statusLabel(car)}
    </a>
    <div class="hero-bar">
      <h1><span>${escapeHTML(car.brand)}</span> ${escapeHTML(car.model)}</h1>
      <dl class="figures">
        ${car.power ? `<div><dt>Power</dt><dd>${count(car.power)} hp</dd></div>` : ""}
        ${car.acceleration ? `<div><dt>0–100 km/h</dt><dd>${car.acceleration} s</dd></div>` : ""}
        <div><dt>Price</dt><dd>${money(car.price)}</dd></div>
      </dl>
      <a class="button" href="/cars/${car.id}" aria-label="View the ${escapeHTML(name)}">View this car</a>
    </div>`;
}

/* ---------- Filters ---------- */

function fillOptions(name) {
  const values = [...new Set(cars.map(car => car[name]).filter(Boolean))].sort();
  filters.elements[name].insertAdjacentHTML(
    "beforeend",
    values.map(value => `<option>${escapeHTML(value)}</option>`).join("")
  );
}

function readAddress() {
  const params = new URLSearchParams(location.search);
  for (const element of filters.elements) {
    if (!element.name) continue;
    if (element.type === "checkbox") element.checked = params.has(element.name);
    else element.value = params.get(element.name) ?? "";
    // An unknown value in the address leaves a list blank, so show its first option
    if (element.tagName === "SELECT" && element.selectedIndex < 0) element.selectedIndex = 0;
  }
}

const SORTS = {
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
  mileage: (a, b) => a.mileage - b.mileage,
  power: (a, b) => (b.power || 0) - (a.power || 0)
};

function renderCars() {
  const active = Object.fromEntries(
    [...new FormData(filters)].filter(([, value]) => value.trim())
  );
  const query = (active.q || "").trim().toLowerCase();
  const saved = savedCars();

  const shown = cars.filter(car =>
    `${car.brand} ${car.model}`.toLowerCase().includes(query) &&
    (!active.brand || car.brand === active.brand) &&
    (!active.body || car.body === active.body) &&
    (!active.fuel || car.fuel === active.fuel) &&
    (!active.max || car.price <= Number(active.max)) &&
    (!active.saved || saved.includes(car.id))
  );

  // Sold cars stay last whatever the order
  const sort = SORTS[active.sort];
  if (sort) shown.sort((a, b) => (a.status === "sold") - (b.status === "sold") || sort(a, b));

  $("#resultCount").textContent = `${shown.length} ${shown.length === 1 ? "car" : "cars"}`;
  $("#clearFilters").hidden = !Object.keys(active).length;
  $("#carGrid").innerHTML = shown.map(carCard).join("") || `<p class="empty">${
    active.saved && !saved.length
      ? "You have not saved any cars yet. Use the bookmark on a car to keep it here."
      : cars.length
        ? "No cars match these filters. Clear them to see everything, or tell us what you are looking for."
        : "There are no cars listed right now. Tell us what you are looking for."
  }</p>`;

  // Keeps the filters when returning from a car, and makes them shareable
  const search = new URLSearchParams(active).toString();
  history.replaceState(null, "", `${location.pathname}${search ? `?${search}` : ""}${location.hash}`);
}

filters.addEventListener("input", renderCars);
filters.addEventListener("submit", event => event.preventDefault());
filters.addEventListener("reset", () => setTimeout(renderCars)); // after the fields clear
document.addEventListener("saved-change", () => {
  if (filters.elements.saved.checked) renderCars();
});

/* ---------- Start ---------- */

const openForm = inquiryForm($("#contactForm"), { types: ["question", "trade-in"] });
$("#sellButton").addEventListener("click", () => openForm("trade-in"));

try {
  cars = await api("/api/cars");
  renderHero();
  ["brand", "body", "fuel"].forEach(fillOptions);
  readAddress();
  renderCars();
  // The page grew after loading, so go to the linked section again
  if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
} catch {
  $("#hero").remove();
  $("#carGrid").innerHTML = '<p class="empty">The cars could not be loaded. Refresh the page to try again.</p>';
}
