require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const https = require("node:https");
const express = require("express");

const app = express();
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

const host = process.env.HOST || "0.0.0.0";
const httpsPort = Number(process.env.HTTPS_PORT || 8443);
const httpPort = Number(process.env.HTTP_PORT || 3000);
const certPath = process.env.TLS_CERT_PATH;
const keyPath = process.env.TLS_KEY_PATH;

app.disable("x-powered-by");
app.use(express.static(PUBLIC_DIR, {
  index: "index.html",
  etag: true,
  maxAge: process.env.NODE_ENV === "production" ? "1h" : 0
}));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "dsp-file-sender" });
});

function startHttp() {
  http.createServer(app).listen(httpPort, host, () => {
    console.log(`DSP File Sender HTTP: http://${host}:${httpPort}`);
  });
}

function startHttps() {
  if (!certPath || !keyPath) {
    throw new Error("TLS_CERT_PATH and TLS_KEY_PATH must both be configured.");
  }

  const resolvedCert = path.resolve(ROOT_DIR, certPath);
  const resolvedKey = path.resolve(ROOT_DIR, keyPath);

  if (!fs.existsSync(resolvedCert) || !fs.existsSync(resolvedKey)) {
    throw new Error(
      `TLS certificate or key not found. Certificate: ${resolvedCert}; key: ${resolvedKey}`
    );
  }

  const tlsOptions = {
    cert: fs.readFileSync(resolvedCert),
    key: fs.readFileSync(resolvedKey),
    minVersion: "TLSv1.2"
  };

  https.createServer(tlsOptions, app).listen(httpsPort, host, () => {
    console.log(`DSP File Sender HTTPS: https://${host}:${httpsPort}`);
  });
}

if (certPath || keyPath) {
  if (!certPath || !keyPath) {
    throw new Error("Configure both TLS_CERT_PATH and TLS_KEY_PATH.");
  }
  startHttps();
} else {
  console.warn("TLS certificate not configured; starting HTTP for local development only.");
  startHttp();
}
