const modeButtons = document.querySelectorAll(".mode-button");
const sendView = document.querySelector("#send-view");
const receiveView = document.querySelector("#receive-view");
const fileInput = document.querySelector("#file-input");
const fileSummary = document.querySelector("#file-summary");

function showView(view) {
  const sending = view === "send";
  sendView.hidden = !sending;
  receiveView.hidden = sending;

  modeButtons.forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(1)} ${units[unit]}`;
}

function renderSelectedFiles() {
  const files = Array.from(fileInput.files || []);
  if (files.length === 0) {
    fileSummary.innerHTML = "<strong>Belum ada file dipilih</strong><span>Pilih file untuk melihat daftar dan ukuran totalnya.</span>";
    return;
  }

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  const heading = document.createElement("strong");
  heading.textContent = `${files.length} file dipilih · ${formatBytes(totalBytes)}`;

  const list = document.createElement("div");
  list.className = "file-list";
  files.forEach((file) => {
    const item = document.createElement("div");
    item.className = "file-item";
    const name = document.createElement("span");
    name.textContent = file.name;
    const size = document.createElement("span");
    size.textContent = formatBytes(file.size);
    item.append(name, size);
    list.append(item);
  });

  fileSummary.replaceChildren(heading, list);
}

modeButtons.forEach((button) => {
  button.addEventListener("click", () => showView(button.dataset.view));
});
fileInput.addEventListener("change", renderSelectedFiles);