import { dealership } from "/dealership.js";

export const $ = (selector, root = document) => root.querySelector(selector);

export const escapeHTML = value => String(value ?? "").replace(
  /[&<>"']/g,
  char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]
);

export async function api(url, options = {}) {
  const { json, ...rest } = options;
  const response = await fetch(url, json === undefined ? rest : {
    ...rest,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(json)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(
      new Error(data.error || "Something went wrong. Please try again."),
      { status: response.status }
    );
  }
  return data;
}

const euros = new Intl.NumberFormat("en-IE", {
  style: "currency", currency: "EUR", maximumFractionDigits: 0
});
const plain = new Intl.NumberFormat("en-IE");

export const money = value => euros.format(value);
export const count = value => plain.format(value);

/* ---------- Photos ---------- */

// Unsplash can resize on request; other photos are used as they are
function sized(url, width) {
  if (!url.startsWith("https://images.unsplash.com/")) return url;
  const resized = new URL(url);
  resized.search = new URLSearchParams({ w: width, q: 75, auto: "format", fit: "max" });
  return resized.href;
}

export function photo(url, { alt, sizes = "100vw", eager = false }) {
  if (!url) return "";
  const widths = [480, 800, 1200, 1800, 2400];
  const srcset = sized(url, 1) === url
    ? ""
    : `srcset="${widths.map(w => `${escapeHTML(sized(url, w))} ${w}w`).join(", ")}" sizes="${sizes}"`;

  return `<img src="${escapeHTML(sized(url, 1200))}" ${srcset} alt="${escapeHTML(alt)}"
    ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
}

// Hide photos that fail to load, leaving the plain background
document.addEventListener("error", event => {
  if (event.target.tagName === "IMG") event.target.classList.add("broken");
}, true);

/* ---------- Saved cars (kept in this browser only) ---------- */

const SAVED_KEY = "saved-cars";

export function savedCars() {
  try {
    const ids = JSON.parse(localStorage.getItem(SAVED_KEY));
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

export function saveButton(car, label = false) {
  const saved = savedCars().includes(car.id);
  return `
    <button type="button" class="${label ? "button button-quiet" : "save"}" data-save="${car.id}"
      aria-pressed="${saved}" aria-label="Save ${escapeHTML(car.brand)} ${escapeHTML(car.model)}">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M6 3.5h12v17l-6-4.6-6 4.6z"/>
      </svg>
      ${label ? `<span data-save-label>${saved ? "Saved" : "Save car"}</span>` : ""}
    </button>`;
}

function showSavedCount() {
  const total = savedCars().length;
  document.querySelectorAll("[data-saved-count]").forEach(element => {
    element.textContent = total ? ` (${total})` : "";
  });
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-save]");
  if (!button) return;

  const id = Number(button.dataset.save);
  const saved = !savedCars().includes(id);
  const ids = savedCars().filter(item => item !== id);
  if (saved) ids.push(id);

  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(ids));
  } catch {
    return; // storage is blocked, so the car cannot be saved
  }

  button.setAttribute("aria-pressed", saved);
  const label = $("[data-save-label]", button);
  if (label) label.textContent = saved ? "Saved" : "Save car";
  showSavedCount();
  document.dispatchEvent(new Event("saved-change"));
});

/* ---------- Car card ---------- */

const STATUS_LABELS = { reserved: "Reserved", sold: "Sold" };

export const statusLabel = car => STATUS_LABELS[car.status]
  ? `<span class="status">${STATUS_LABELS[car.status]}</span>`
  : "";

export function carCard(car) {
  const name = `${car.brand} ${car.model}`;
  return `
    <article class="card ${car.status === "sold" ? "is-sold" : ""}">
      <a href="/cars/${car.id}">
        <div class="card-photo">
          ${photo(car.photos[0], { alt: name, sizes: "(max-width: 700px) 100vw, (max-width: 1500px) 50vw, 33vw" })}
          ${statusLabel(car)}
        </div>
        <div class="card-title">
          <h3><span>${escapeHTML(car.brand)}</span> ${escapeHTML(car.model)}</h3>
          <p class="card-price">${car.status === "sold" ? "Sold" : money(car.price)}</p>
        </div>
        <ul class="facts">
          <li>${car.year}</li>
          <li>${count(car.mileage)} km</li>
          ${car.power ? `<li>${count(car.power)} hp</li>` : ""}
          ${car.fuel ? `<li>${escapeHTML(car.fuel)}</li>` : ""}
        </ul>
      </a>
      ${saveButton(car)}
    </article>`;
}

/* ---------- Inquiry form ---------- */

const TYPES = {
  "test-drive": { label: "Book a test drive", button: "Request test drive", hint: "Anything we should know? (optional)" },
  "question": { label: "Ask a question", button: "Send message", hint: "What would you like to know?" },
  "trade-in": { label: "Sell or trade in my car", button: "Send car details", hint: "Your car's make, model, year, mileage and condition" }
};

// Builds the form inside "container". Returns a function that switches its topic.
export function inquiryForm(container, { types, carId = null }) {
  container.innerHTML = `
    <form class="form">
      <fieldset class="choices">
        <legend>How can we help?</legend>
        ${types.map((type, index) => `
          <label>
            <input type="radio" name="type" value="${type}" ${index === 0 ? "checked" : ""}>
            <span>${TYPES[type].label}</span>
          </label>`).join("")}
      </fieldset>
      <label class="field"><span>Name</span>
        <input name="name" autocomplete="name" maxlength="100" required></label>
      <label class="field"><span>Email</span>
        <input name="email" type="email" autocomplete="email" maxlength="254" required></label>
      <label class="field"><span>Phone (optional)</span>
        <input name="phone" type="tel" autocomplete="tel" maxlength="40"></label>
      <label class="field" data-date><span>Preferred date</span>
        <input name="preferred_date" type="date" min="${new Date().toLocaleDateString("sv-SE")}"></label>
      <label class="field wide"><span data-hint></span>
        <textarea name="message" rows="4" maxlength="2000"></textarea></label>
      <button class="button wide"></button>
      <p class="form-status wide" role="status"></p>
    </form>`;

  const form = $("form", container);
  const status = $(".form-status", form);
  const button = $("button", form);

  function update() {
    const type = form.elements.type.value;
    const testDrive = type === "test-drive";
    button.textContent = TYPES[type].button;
    $("[data-hint]", form).textContent = TYPES[type].hint;
    $("[data-date]", form).hidden = !testDrive;
    form.elements.preferred_date.required = testDrive;
    form.elements.message.required = !testDrive;
  }

  form.addEventListener("change", update);
  update();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const type = form.elements.type.value;
    button.disabled = true;
    status.className = "form-status wide";
    status.textContent = "Sending…";

    try {
      await api("/api/inquiries", {
        method: "POST",
        json: { ...Object.fromEntries(new FormData(form)), car_id: carId }
      });
      form.reset();
      form.elements.type.value = type;
      status.textContent = type === "test-drive"
        ? "Request sent. We will contact you to confirm the date."
        : "Message sent. We will get back to you.";
    } catch (error) {
      status.classList.add("is-error");
      status.textContent = error.message;
    } finally {
      button.disabled = false;
      update();
    }
  });

  return type => {
    form.elements.type.value = type;
    update();
    form.scrollIntoView({ block: "center" });
    form.elements.name.focus({ preventScroll: true });
  };
}

/* ---------- Header and footer ---------- */

function contactDetails() {
  const { phone, email, address, mapUrl, hours } = dealership;
  return [
    address && (mapUrl
      ? `<a href="${escapeHTML(mapUrl)}">${escapeHTML(address)}</a>`
      : escapeHTML(address)),
    phone && `<a href="tel:${escapeHTML(phone.replace(/[^\d+]/g, ""))}">${escapeHTML(phone)}</a>`,
    email && `<a href="mailto:${escapeHTML(email)}">${escapeHTML(email)}</a>`,
    ...hours.map(escapeHTML)
  ].filter(Boolean).map(line => `<li>${line}</li>`).join("");
}

document.querySelectorAll("[data-contact-details]").forEach(list => {
  list.innerHTML = contactDetails();
  list.hidden = !list.innerHTML;
});

document.querySelectorAll("[data-year]").forEach(element => {
  element.textContent = new Date().getFullYear();
});

showSavedCount();
