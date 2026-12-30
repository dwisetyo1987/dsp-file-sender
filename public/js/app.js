const CHUNK_SIZE = 400;
const $ = (selector) => document.querySelector(selector);
const modeButtons = document.querySelectorAll(".mode-button");
const sendView = $("#send-view");
const receiveView = $("#receive-view");
const fileInput = $("#file-input");
const fileSummary = $("#file-summary");
const prepareStatus = $("#prepare-status");
const readySection = $("#ready-section");
const qrImage = $("#qr-image");
const speedSlider = $("#speed-slider");
const speedValue = $("#speed-value");
const estimateValue = $("#estimate-value");
const sendButton = $("#send-button");
const stopButton = $("#stop-button");
const broadcastStatus = $("#broadcast-status");
const qrProgress = $("#qr-progress");
const currentChunkLabel = $("#current-chunk");
const senderProgress = $("#sender-progress");
const chunkSlider = $("#chunk-slider");
const scanButton = $("#scan-button");
const scanStopButton = $("#scan-stop-button");
const receiveStatus = $("#receive-status");
const receiveProgress = $("#receive-progress");
const receiveCount = $("#receive-count");
const receiveProgressBar = $("#receive-progress-bar");
const missingCount = $("#missing-count");
const receiveChunkGrid = $("#receive-chunk-grid");
const downloadResult = $("#download-result");
const resultTitle = $("#result-title");
const resultDescription = $("#result-description");
const imagePreview = $("#image-preview");
const downloadLink = $("#download-link");

let preparedTransfer = null;
let broadcastTimer = null;
let currentChunkIndex = 0;
let scanner = null;
let receivedManifest = null;
let receivedChunks = new Map();
let resultObjectUrl = null;
let scannerRunning = false;
let prepareSequence = 0;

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

function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return "—";
  if (seconds < 60) return `${seconds.toFixed(1)} detik`;
  const wholeSeconds = Math.ceil(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const remainder = wholeSeconds % 60;
  if (minutes < 60) return remainder ? `${minutes} menit ${remainder} detik` : `${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `${hours} jam ${remainingMinutes} menit` : `${hours} jam`;
}

function renderSelectedFiles() {
  const files = Array.from(fileInput.files || []);
  if (broadcastTimer) stopBroadcast();
  prepareSequence += 1;
  preparedTransfer = null;
  chunkSlider.disabled = true;
  readySection.hidden = true;
  sendButton.disabled = true;
  stopButton.disabled = true;
  prepareStatus.textContent = "";
  if (!files.length) {
    fileSummary.innerHTML = "<strong>Belum ada file dipilih</strong><span>Pilih file untuk melihat daftar dan ukuran totalnya.</span>";
    return files;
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
  return files;
}

async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes) {
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function makeQrDataUrl(value) {
  if (typeof qrcode !== "function") throw new Error("Library QR belum berhasil dimuat. Periksa koneksi internet lalu muat ulang halaman.");
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  return qr.createDataURL(6, 3);
}

function updateEstimate() {
  const interval = Number(speedSlider.value);
  speedValue.textContent = `${interval.toLocaleString("id-ID")} ms`;
  estimateValue.textContent = preparedTransfer
    ? formatDuration(preparedTransfer.chunks.length * interval / 1000)
    : "—";
  if (broadcastTimer) startBroadcastTimer();
}

async function prepareTransfer(files = Array.from(fileInput.files || [])) {
  const sequence = ++prepareSequence;
  if (!files.length) return;
  if (!window.crypto || !crypto.subtle) {
    prepareStatus.textContent = "Web Crypto memerlukan HTTPS atau localhost.";
    return;
  }
  sendButton.disabled = true;
  prepareStatus.textContent = "Menyiapkan file dan menghitung checksum…";
  readySection.hidden = true;

  try {
    let payloadBlob;
    let payloadName;
    let payloadType;
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

    if (files.length > 1) {
      if (typeof JSZip !== "function") throw new Error("Library ZIP belum berhasil dimuat. Periksa koneksi internet.");
      const zip = new JSZip();
      files.forEach((file) => zip.file(file.name, file));
      payloadBlob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 3 } });
      if (sequence !== prepareSequence) return;
      payloadName = "DSP-File-Sender.zip";
      payloadType = "application/zip";
    } else {
      payloadBlob = files[0];
      payloadName = files[0].name;
      payloadType = files[0].type || "application/octet-stream";
    }

    const payloadBytes = new Uint8Array(await payloadBlob.arrayBuffer());
    const chunks = [];
    for (let offset = 0; offset < payloadBytes.length; offset += CHUNK_SIZE) {
      chunks.push(bytesToBase64(payloadBytes.subarray(offset, Math.min(offset + CHUNK_SIZE, payloadBytes.length))));
    }
    if (!chunks.length) chunks.push("");

    const transferId = crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const payloadHash = await sha256Hex(payloadBytes.buffer);
    if (sequence !== prepareSequence) return;
    const manifest = {
      kind: "ready", protocol: "DSPFS1", transferId,
      fileCount: files.length, totalBytes, payloadName, payloadType,
      payloadSize: payloadBytes.length, totalChunks: chunks.length,
      chunkSize: CHUNK_SIZE, payloadHash
    };

    const readyDataUrl = makeQrDataUrl(JSON.stringify(manifest));
    preparedTransfer = { manifest, chunks, readyDataUrl };
    currentChunkIndex = 0;
    chunkSlider.disabled = false;
    chunkSlider.min = "0";
    chunkSlider.max = String(chunks.length - 1);
    chunkSlider.value = "0";
    $("#stat-files").textContent = `${files.length} file${files.length > 1 ? "s" : ""}`;
    $("#stat-size").textContent = formatBytes(totalBytes);
    $("#stat-chunks").textContent = `${chunks.length.toLocaleString("id-ID")} QR`;
    $("#stat-payload").textContent = formatBytes(payloadBytes.length);
    qrImage.src = readyDataUrl;
    qrImage.hidden = false;
    $("#qr-caption").textContent = "Pindai QR Ready ini dari perangkat penerima.";
    readySection.hidden = false;
    sendButton.disabled = false;
    broadcastStatus.textContent = "Siap dikirim. Minta penerima memindai QR Ready terlebih dahulu.";
    updateEstimate();
    prepareStatus.textContent = "Persiapan selesai otomatis. QR Ready berhasil dibuat.";
  } catch (error) {
    if (sequence === prepareSequence) {
      preparedTransfer = null;
      readySection.hidden = true;
      sendButton.disabled = true;
      prepareStatus.textContent = error.message || "Gagal menyiapkan file.";
    }
  }
}

function renderSenderChunk() {
  if (!preparedTransfer) return;
  const { manifest, chunks } = preparedTransfer;
  const index = currentChunkIndex;
  const packet = {
    kind: "data", protocol: "DSPFS1",
    transferId: manifest.transferId, index, total: chunks.length, data: chunks[index]
  };
  qrImage.src = makeQrDataUrl(JSON.stringify(packet));
  qrImage.hidden = false;
  $("#qr-caption").textContent = `QR Data ${index + 1} dari ${chunks.length}`;
  currentChunkLabel.textContent = `${index + 1} / ${chunks.length}`;
  senderProgress.style.width = `${((index + 1) / chunks.length) * 100}%`;
  chunkSlider.max = String(chunks.length - 1);
  chunkSlider.value = String(index);
}

function startBroadcastTimer() {
  if (broadcastTimer) clearInterval(broadcastTimer);
  broadcastTimer = setInterval(() => {
    currentChunkIndex = (currentChunkIndex + 1) % preparedTransfer.chunks.length;
    renderSenderChunk();
  }, Number(speedSlider.value));
}

function startBroadcast() {
  if (!preparedTransfer || broadcastTimer) return;
  renderSenderChunk();
  broadcastStatus.textContent = "Mengirim berulang. Geser slider kapan saja untuk memilih chunk tertentu; timer melanjutkan dari posisi tersebut.";
  qrProgress.hidden = false;
  sendButton.disabled = true;
  stopButton.disabled = false;
  startBroadcastTimer();
}

function stopBroadcast() {
  if (broadcastTimer) clearInterval(broadcastTimer);
  broadcastTimer = null;
  sendButton.disabled = !preparedTransfer;
  stopButton.disabled = true;
  if (preparedTransfer) {
    qrImage.src = preparedTransfer.readyDataUrl;
    $("#qr-caption").textContent = "Transmisi dihentikan. QR Ready ditampilkan kembali.";
  }
  broadcastStatus.textContent = "Transmisi dihentikan secara manual oleh pengirim.";
  qrProgress.hidden = true;
}

function updateReceiveProgress() {
  const total = receivedManifest.totalChunks;
  const count = receivedChunks.size;
  receiveCount.textContent = `${count.toLocaleString("id-ID")} / ${total.toLocaleString("id-ID")}`;
  receiveProgressBar.style.width = `${(count / total) * 100}%`;
  const missing = [];
  receiveChunkGrid.replaceChildren();
  const fragment = document.createDocumentFragment();
  for (let index = 0; index < total; index += 1) {
    const received = receivedChunks.has(index);
    const cell = document.createElement("span");
    cell.className = `chunk-cell ${received ? "received" : "missing"}`;
    cell.textContent = String(index + 1);
    cell.title = `Chunk ${index + 1}: ${received ? "diterima" : "belum diterima"}`;
    cell.setAttribute("aria-label", cell.title);
    fragment.append(cell);
    if (!received) missing.push(index + 1);
  }
  receiveChunkGrid.append(fragment);
  missingCount.textContent = count === total
    ? "Semua chunk diterima. Memvalidasi file…"
    : `${missing.length.toLocaleString("id-ID")} chunk belum diterima: ${missing.join(", ")}.`;
}

async function stopScanner() {
  if (scanner && scannerRunning) {
    try {
      await scanner.stop();
      scannerRunning = false;
    } catch (error) {
      console.warn("Kamera tidak dapat dihentikan dengan normal:", error);
    }
  }
  scanButton.disabled = false;
  scanStopButton.disabled = true;
}

async function completeReceive() {
  const manifest = receivedManifest;
  receiveStatus.textContent = "Semua chunk diterima. Memeriksa SHA-256…";
  await stopScanner();
  scanButton.disabled = true;

  const parts = [];
  let totalLength = 0;
  for (let index = 0; index < manifest.totalChunks; index += 1) {
    const part = receivedChunks.get(index);
    if (!part) {
      receiveStatus.textContent = "Masih ada chunk yang hilang. Arahkan kamera ke QR Data lagi.";
      return;
    }
    parts.push(part);
    totalLength += part.length;
  }

  const completeBytes = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    completeBytes.set(part, offset);
    offset += part.length;
  }

  const actualHash = await sha256Hex(completeBytes.buffer);
  if (actualHash !== manifest.payloadHash) {
    receivedChunks.clear();
    updateReceiveProgress();
    receiveStatus.textContent = "Validasi SHA-256 gagal. Data direset; mulai pindai QR Data lagi untuk mengumpulkan ulang.";
    scanButton.disabled = false;
    await startScanner();
    return;
  }

  const blob = new Blob([completeBytes], { type: manifest.payloadType || "application/octet-stream" });
  if (resultObjectUrl) URL.revokeObjectURL(resultObjectUrl);
  resultObjectUrl = URL.createObjectURL(blob);
  downloadLink.href = resultObjectUrl;
  downloadLink.download = manifest.payloadName || "hasil-transfer";
  downloadLink.textContent = manifest.fileCount > 1 ? "Download ZIP" : "Download";

  imagePreview.hidden = true;
  imagePreview.removeAttribute("src");
  if (manifest.fileCount > 1) {
    resultTitle.textContent = "File ZIP siap diunduh";
    resultDescription.textContent = `${manifest.fileCount} file berhasil diterima dan dikemas dalam satu ZIP (${formatBytes(manifest.totalBytes)} sebelum kompresi).`;
  } else {
    resultTitle.textContent = "Transfer berhasil!";
    resultDescription.textContent = `${manifest.payloadName} · ${formatBytes(manifest.payloadSize)}`;
    if ((manifest.payloadType || "").startsWith("image/")) {
      imagePreview.src = resultObjectUrl;
      imagePreview.hidden = false;
    }
  }

  downloadResult.hidden = false;
  receiveStatus.textContent = "COMPLETE — seluruh data diterima dan checksum SHA-256 cocok. Kamera dihentikan otomatis.";
  receiveProgress.hidden = false;
  missingCount.textContent = "Semua chunk lengkap dan file tervalidasi.";
}

async function handleScannedText(decodedText) {
  let packet;
  try { packet = JSON.parse(decodedText); } catch { return; }

  if (packet.kind === "ready" && packet.protocol === "DSPFS1") {
    if (!packet.transferId || !Number.isInteger(packet.totalChunks) || packet.totalChunks < 1 ||
        packet.totalChunks > 1000000 || typeof packet.payloadHash !== "string") return;
    if (receivedManifest && receivedManifest.transferId === packet.transferId) return;
    receivedManifest = packet;
    receivedChunks = new Map();
    downloadResult.hidden = true;
    receiveProgress.hidden = false;
    $("#receive-file-label").textContent = packet.fileCount > 1 ? `${packet.fileCount} file · ZIP` : packet.payloadName;
    updateReceiveProgress();
    receiveStatus.textContent = `Sesi dikenali. Menunggu ${packet.totalChunks} chunk QR Data…`;
    return;
  }

  if (packet.kind !== "data" || packet.protocol !== "DSPFS1" || !receivedManifest) return;
  if (packet.transferId !== receivedManifest.transferId || packet.total !== receivedManifest.totalChunks) return;
  if (!Number.isInteger(packet.index) || packet.index < 0 || packet.index >= packet.total) return;
  if (receivedChunks.has(packet.index)) return;

  try {
    receivedChunks.set(packet.index, base64ToBytes(packet.data));
    updateReceiveProgress();
    if (receivedChunks.size === receivedManifest.totalChunks) {
      await completeReceive();
    } else {
      receiveStatus.textContent = "Menerima QR Data. Chunk duplikat diabaikan secara otomatis.";
    }
  } catch (error) {
    console.error(error);
    receiveStatus.textContent = "QR Data tidak dapat diproses. Menunggu pengulangan berikutnya.";
  }
}

async function startScanner() {
  if (scannerRunning) return;
  if (typeof Html5Qrcode !== "function") {
    receiveStatus.textContent = "Library pemindai belum berhasil dimuat. Periksa koneksi internet.";
    return;
  }
  if (!window.isSecureContext) {
    receiveStatus.textContent = "Kamera memerlukan HTTPS atau localhost.";
    return;
  }

  scanButton.disabled = true;
  receiveStatus.textContent = "Meminta izin kamera…";
  try {
    if (!scanner) scanner = new Html5Qrcode("reader");
    await scanner.start(
      { facingMode: "environment" },
      { fps: 12, qrbox: { width: 240, height: 240 }, aspectRatio: 1 },
      handleScannedText,
      () => {}
    );
    scannerRunning = true;
    scanStopButton.disabled = false;
    receiveStatus.textContent = receivedManifest
      ? "Kamera aktif. Arahkan ke QR Data pengirim."
      : "Kamera aktif. Arahkan ke QR Ready pengirim.";
  } catch (error) {
    scanButton.disabled = false;
    scanStopButton.disabled = true;
    receiveStatus.textContent = `Kamera tidak dapat dimulai: ${error.message || error}`;
  }
}

modeButtons.forEach((button) => button.addEventListener("click", () => showView(button.dataset.view)));
fileInput.addEventListener("change", async () => {
  const files = renderSelectedFiles();
  if (files.length) await prepareTransfer(files);
});
sendButton.addEventListener("click", startBroadcast);
stopButton.addEventListener("click", stopBroadcast);
speedSlider.addEventListener("input", updateEstimate);
scanButton.addEventListener("click", startScanner);
chunkSlider.addEventListener("input", () => {
  if (!preparedTransfer) return;
  currentChunkIndex = Number(chunkSlider.value);
  renderSenderChunk();
});
scanStopButton.addEventListener("click", async () => {
  await stopScanner();
  receiveStatus.textContent = "Kamera dihentikan. Data yang sudah diterima tetap tersimpan selama halaman ini terbuka.";
});
updateEstimate();