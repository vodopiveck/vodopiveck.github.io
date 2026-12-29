import {
  $, api, carCard, count, escapeHTML, inquiryForm, money, photo, saveButton, statusLabel
} from "/common.js";
import { finance } from "/dealership.js";

const id = location.pathname.split("/").pop();

// Returning to the list keeps the filters the visitor had chosen
if (document.referrer.startsWith(`${location.origin}/?`)) {
  $("#back").href = `${document.referrer.split("#")[0]}#cars`;
}

function monthlyPayment(price, { depositPercent, months, annualRate }) {
  const loan = price * (1 - depositPercent / 100);
  const rate = annualRate / 100 / 12;
  return rate ? loan * rate / (1 - (1 + rate) ** -months) : loan / months;
}

const figure = (label, value) => `<div><dt>${label}</dt><dd>${escapeHTML(value)}</dd></div>`;

function render(car) {
  const name = `${car.brand} ${car.model}`;
  const sold = car.status === "sold";

  const specs = [
    ["Year", car.year],
    ["Mileage", `${count(car.mileage)} km`],
    ["Engine", car.engine],
    ["Fuel", car.fuel],
    ["Transmission", car.transmission],
    ["Drivetrain", car.drivetrain],
    ["Body", car.body],
    ["Colour", car.color]
  ].filter(([, value]) => value);

  $("#car").innerHTML = `
    <div class="gallery">
      <div class="gallery-main" id="mainPhoto"></div>
      ${car.photos.length > 1 ? `
        <div class="thumbs">
          ${car.photos.map((url, index) => `
            <button type="button" data-photo="${index}" aria-label="Photo ${index + 1}">
              ${photo(url, { alt: "", sizes: "116px" })}
            </button>`).join("")}
        </div>` : ""}
    </div>

    <div class="car-layout">
      <div class="car-main">
        <h1><span>${escapeHTML(car.brand)}</span> ${escapeHTML(car.model)}</h1>
        <dl class="figures">
          ${car.power ? figure("Power", `${count(car.power)} hp`) : ""}
          ${car.acceleration ? figure("0–100 km/h", `${car.acceleration} s`) : ""}
          ${figure("Mileage", `${count(car.mileage)} km`)}
          ${figure("Year", car.year)}
        </dl>

        ${car.description ? `
          <section><h2>About this car</h2>
            <p class="description">${escapeHTML(car.description)}</p></section>` : ""}

        <section><h2>Specifications</h2>
          <dl class="specs">${specs.map(([label, value]) => figure(label, value)).join("")}</dl></section>

        ${car.equipment.length ? `
          <section><h2>Equipment</h2>
            <ul class="equipment">${car.equipment.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul></section>` : ""}

        ${sold ? "" : `
          <section id="payments"><h2>Estimate your payments</h2>
            <form class="calculator" id="calculator">
              <div class="sliders">
                <label><span>Deposit</span><output data-out="depositPercent"></output>
                  <input type="range" name="depositPercent" min="0" max="80" step="5" value="${finance.depositPercent}"></label>
                <label><span>Length</span><output data-out="months"></output>
                  <input type="range" name="months" min="12" max="84" step="12" value="${finance.months}"></label>
                <label><span>Yearly interest rate</span><output data-out="annualRate"></output>
                  <input type="range" name="annualRate" min="0" max="15" step="0.1" value="${finance.annualRate}"></label>
              </div>
              <div class="payment">
                <span>Per month</span>
                <strong data-out="monthly"></strong>
                <dl>
                  <div><dt>Amount borrowed</dt><dd data-out="loan"></dd></div>
                  <div><dt>Total interest</dt><dd data-out="interest"></dd></div>
                </dl>
              </div>
            </form>
            <p class="note">This is an estimate to help you plan, not an offer of credit. Your rate and terms depend on the lender.</p>
          </section>`}
      </div>

      <aside class="buy" aria-label="Price and booking">
        ${statusLabel(car)}
        <p class="buy-price">${sold ? "This car is sold" : money(car.price)}</p>
        ${sold ? "" : `<p class="buy-monthly"><a href="#payments">About <span data-out="monthly"></span> per month</a></p>
          <button type="button" class="button" data-open="test-drive">Book a test drive</button>`}
        <button type="button" class="button ${sold ? "" : "button-quiet"}" data-open="question">
          ${sold ? "Ask about a similar car" : "Ask a question"}</button>
        ${saveButton(car, true)}
      </aside>
    </div>`;

  if (!sold) {
    $("#mobileBar").innerHTML = `<strong>${money(car.price)}</strong>
      <button type="button" class="button" data-open="test-drive">Book a test drive</button>`;
    $("#mobileBar").hidden = false;
    setupCalculator(car);
  }

  setupGallery(car, name);

  $("#enquire").hidden = false;
  $("#enquireTitle").textContent = sold ? "Looking for something similar?" : `Interested in this ${car.brand}?`;
  const openForm = inquiryForm($("#enquireForm"), {
    types: sold ? ["question", "trade-in"] : ["test-drive", "question", "trade-in"],
    carId: car.id
  });
  document.querySelectorAll("[data-open]").forEach(button => {
    button.addEventListener("click", () => openForm(button.dataset.open));
  });
}

function setupGallery(car, name) {
  const total = car.photos.length;
  let current = 0;

  function show(index) {
    current = (index + total) % total;
    $("#mainPhotoImage").innerHTML = photo(car.photos[current], {
      alt: total > 1 ? `${name}, photo ${current + 1} of ${total}` : name,
      eager: true
    });
    if (total < 2) return;
    $("#photoCount").textContent = `${current + 1} / ${total}`;
    document.querySelectorAll("[data-photo]").forEach((button, i) => {
      button.setAttribute("aria-current", i === current);
    });
  }

  $("#mainPhoto").innerHTML = `
    <div id="mainPhotoImage"></div>
    ${total > 1 ? `
      <div class="gallery-step">
        <button type="button" data-step="-1" aria-label="Previous photo">←</button>
        <span id="photoCount"></span>
        <button type="button" data-step="1" aria-label="Next photo">→</button>
      </div>` : ""}`;

  $(".gallery").addEventListener("click", event => {
    const step = event.target.closest("[data-step]");
    const thumb = event.target.closest("[data-photo]");
    if (step) show(current + Number(step.dataset.step));
    if (thumb) show(Number(thumb.dataset.photo));
  });

  if (total) show(0);
}

function setupCalculator(car) {
  const form = $("#calculator");
  const set = (name, value) => document.querySelectorAll(`[data-out="${name}"]`)
    .forEach(element => { element.textContent = value; });

  function update() {
    const terms = {
      depositPercent: Number(form.elements.depositPercent.value),
      months: Number(form.elements.months.value),
      annualRate: Number(form.elements.annualRate.value)
    };
    const deposit = car.price * terms.depositPercent / 100;
    const loan = car.price - deposit;
    const monthly = monthlyPayment(car.price, terms);

    set("depositPercent", `${money(deposit)} (${terms.depositPercent}%)`);
    set("months", `${terms.months} months`);
    set("annualRate", `${terms.annualRate.toFixed(1)}%`);
    set("monthly", money(monthly));
    set("loan", money(loan));
    set("interest", money(Math.max(0, monthly * terms.months - loan)));
  }

  form.addEventListener("input", update);
  form.addEventListener("submit", event => event.preventDefault());
  update();
}

async function showSimilar(car) {
  const others = (await api("/api/cars")).filter(item => item.id !== car.id && item.status !== "sold");
  // Same body style first, then the closest price
  others.sort((a, b) =>
    (b.body === car.body) - (a.body === car.body) ||
    Math.abs(a.price - car.price) - Math.abs(b.price - car.price)
  );
  if (!others.length) return;
  $("#similarGrid").innerHTML = others.slice(0, 2).map(carCard).join("");
  $("#similar").hidden = false;
}

try {
  const car = await api(`/api/cars/${encodeURIComponent(id)}`);
  render(car);
  showSimilar(car).catch(() => {}); // the page works without suggestions
} catch (error) {
  $("#car").innerHTML = error.status === 404
    ? `<div class="section"><h1>This car is no longer listed</h1>
        <p class="empty">It may have been sold. Go back to see the cars we have now.</p></div>`
    : `<div class="section"><h1>This car could not be loaded</h1>
        <p class="empty">Refresh the page to try again.</p></div>`;
}
