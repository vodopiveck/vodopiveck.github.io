import { $, api, count, escapeHTML, money, photo } from "/common.js";

const editor = $("#editor");
const form = $("#carForm");

let cars = [];
let photos = [];
let editingId = null;

/* ---------- Login ---------- */

function showLogin(message = "") {
  if (editor.open) editor.close();
  $("#dashboard").hidden = true;
  $("#logout").hidden = true;
  $("#login").hidden = false;
  $("#loginStatus").textContent = message;
}

async function showDashboard() {
  $("#login").hidden = true;
  $("#dashboard").hidden = false;
  $("#logout").hidden = false;
  await Promise.all([loadCars(), loadMessages()]);
}

// Runs an admin action; an expired session goes back to the login form
async function attempt(action, onError) {
  try {
    await action();
  } catch (error) {
    if (error.status === 401) showLogin("Your session has expired. Log in again.");
    else onError(error.message);
  }
}

$("#login").addEventListener("submit", async event => {
  event.preventDefault();
  const login = event.currentTarget;
  try {
    await api("/api/admin/login", { method: "POST", json: { password: login.elements.password.value } });
  } catch (error) {
    $("#loginStatus").textContent = error.message;
    return;
  }
  login.reset();
  attempt(showDashboard, alert);
});

$("#logout").addEventListener("click", () => attempt(async () => {
  await api("/api/admin/logout", { method: "POST" });
  showLogin();
}, alert));

/* ---------- Car list ---------- */

const STATUS = { available: "Available", reserved: "Reserved", sold: "Sold" };

async function loadCars() {
  cars = await api("/api/cars");
  $("#carRows").innerHTML = cars.map(car => `
    <div class="row">
      <div class="row-photo">${photo(car.photos[0], { alt: "", sizes: "108px" })}</div>
      <div>
        <strong>${escapeHTML(car.brand)} ${escapeHTML(car.model)}</strong>
        <p>${car.year}, ${count(car.mileage)} km, ${money(car.price)}</p>
        <p>${STATUS[car.status]}${car.featured ? ", shown at the top of the homepage" : ""}</p>
      </div>
      <div class="row-actions">
        <button type="button" class="link" data-edit="${car.id}">Edit</button>
        <a class="link" href="/cars/${car.id}">View</a>
        <button type="button" class="link" data-delete="${car.id}">Delete</button>
      </div>
    </div>`).join("") || '<p class="empty">No cars yet. Add your first one.</p>';
}

$("#carRows").addEventListener("click", event => {
  const edit = event.target.closest("[data-edit]");
  const remove = event.target.closest("[data-delete]");

  if (edit) openEditor(cars.find(car => car.id === Number(edit.dataset.edit)));

  if (remove) {
    const car = cars.find(item => item.id === Number(remove.dataset.delete));
    if (!confirm(`Delete the ${car.brand} ${car.model}? It will disappear from the site.`)) return;
    attempt(async () => {
      await api(`/api/admin/cars/${car.id}`, { method: "DELETE" });
      await loadCars();
    }, alert);
  }
});

/* ---------- Editor ---------- */

function setStatus(message, isError = false) {
  $("#editorStatus").textContent = message;
  $("#editorStatus").classList.toggle("is-error", isError);
}

function openEditor(car) {
  form.reset();
  editingId = car?.id ?? null;
  photos = [...(car?.photos ?? [])];
  $("#editorTitle").textContent = car ? `Edit ${car.brand} ${car.model}` : "Add a car";

  if (car) {
    for (const element of form.elements) {
      if (!element.name) continue;
      if (element.name === "featured") element.checked = car.featured;
      else if (element.name === "equipment") element.value = car.equipment.join("\n");
      else element.value = car[element.name] ?? "";
    }
  }

  setStatus("");
  renderPhotos();
  editor.showModal();
  editor.scrollTop = 0;
}

$("#addCar").addEventListener("click", () => openEditor());
$("#closeEditor").addEventListener("click", () => editor.close());

form.addEventListener("submit", event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.photos = photos;
  data.featured = form.elements.featured.checked;
  data.equipment = data.equipment.split("\n").map(item => item.trim()).filter(Boolean);

  setStatus("Saving…");
  attempt(async () => {
    await api(editingId ? `/api/admin/cars/${editingId}` : "/api/admin/cars", {
      method: editingId ? "PUT" : "POST",
      json: data
    });
    editor.close();
    await loadCars();
  }, message => setStatus(message, true));
});

/* ---------- Photos ---------- */

function renderPhotos() {
  $("#photoList").innerHTML = photos.map((url, index) => `
    <li>
      ${photo(url, { alt: `Photo ${index + 1}`, sizes: "150px" })}
      ${index ? `<button type="button" class="link" data-main="${index}">Make main</button>` : ""}
      <button type="button" class="link" data-remove="${index}">Remove</button>
    </li>`).join("");
}

$("#photoList").addEventListener("click", event => {
  const { main, remove } = event.target.dataset;
  if (main) photos.unshift(...photos.splice(Number(main), 1));
  if (remove) photos.splice(Number(remove), 1);
  renderPhotos();
});

$("#addPhotoUrl").addEventListener("click", () => {
  const input = $("#photoUrl");
  const url = input.value.trim();
  if (!/^https:\/\/\S+$/i.test(url)) {
    setStatus("Paste a photo link that starts with https://", true);
    return;
  }
  photos.push(url);
  input.value = "";
  setStatus("");
  renderPhotos();
});

// Phone photos are far larger than the site needs, so shrink them before sending
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.85));
}

$("#photoFiles").addEventListener("change", async event => {
  const files = [...event.target.files];
  event.target.value = "";
  const save = $("#saveCar");
  save.disabled = true;

  await attempt(async () => {
    for (const [index, file] of files.entries()) {
      setStatus(`Uploading photo ${index + 1} of ${files.length}…`);
      const blob = await shrink(file).catch(() => {
        throw new Error(`"${file.name}" could not be read. Use a JPG, PNG or WebP photo.`);
      });
      const { url } = await api("/api/admin/photos", {
        method: "POST",
        headers: { "Content-Type": "image/jpeg" },
        body: blob
      });
      photos.push(url);
      renderPhotos();
    }
    setStatus("Photos added. Save the car to keep them.");
  }, message => setStatus(message, true));

  save.disabled = false;
});

/* ---------- Messages ---------- */

const TOPICS = { "test-drive": "Test drive", "question": "Question", "trade-in": "Selling or trading in a car" };

// The database stores UTC times as "YYYY-MM-DD HH:MM:SS"
const formatTime = value => new Date(`${value.replace(" ", "T")}Z`)
  .toLocaleString("en-IE", { dateStyle: "medium", timeStyle: "short" });
const formatDate = value => new Date(`${value}T12:00`)
  .toLocaleDateString("en-IE", { dateStyle: "full" });

async function loadMessages() {
  const messages = await api("/api/admin/inquiries");
  $("#messages").innerHTML = messages.map(item => `
    <article class="message">
      <div class="message-head">
        <strong>${TOPICS[item.type]}${item.brand ? `: ${escapeHTML(item.brand)} ${escapeHTML(item.model)}` : ""}</strong>
        <time>${formatTime(item.created_at)}</time>
      </div>
      ${item.preferred_date ? `<p>Preferred date: ${formatDate(item.preferred_date)}</p>` : ""}
      ${item.message ? `<p>${escapeHTML(item.message)}</p>` : ""}
      <p>${escapeHTML(item.name)}, <a href="mailto:${escapeHTML(item.email)}">${escapeHTML(item.email)}</a>${
        item.phone ? `, <a href="tel:${escapeHTML(item.phone.replace(/[^\d+]/g, ""))}">${escapeHTML(item.phone)}</a>` : ""}</p>
    </article>`).join("") || '<p class="empty">No messages yet.</p>';
}

/* ---------- Start ---------- */

try {
  await api("/api/admin/check");
  await showDashboard();
} catch (error) {
  showLogin(error.status === 401 ? "" : error.message);
}
