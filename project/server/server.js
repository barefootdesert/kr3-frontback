const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const crypto = require("crypto");
const express = require("express");
const webpush = require("web-push");
const { Server } = require("socket.io");
const { seedProducts } = require("./catalog");

loadEnvFile(path.resolve(__dirname, "..", ".env"));

const PORT = Number(process.env.PORT || 3000);
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || "mailto:admin@vintage-sound.local";
const VAPID_PUBLIC_KEY =
  process.env.VAPID_PUBLIC_KEY ||
  "BOwBFM1T6LhJ7pd4w89fhIsKGeoxtG1beNErIssDpuq8k1oqudsJjgL_lDjboLXQsqBwU0PhPQci1JzoENHdhGA";
const VAPID_PRIVATE_KEY =
  process.env.VAPID_PRIVATE_KEY || "rkPldExUU4uv7qqyAa-Ncs6Y2KX2fHNMBXq413_decU";
const SSL_CERT_PATH = process.env.SSL_CERT_PATH;
const SSL_KEY_PATH = process.env.SSL_KEY_PATH;

const projectRoot = path.resolve(__dirname, "..");
const clientRoot = path.join(projectRoot, "client");

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const app = express();
const subscriptions = new Map();
const reminders = new Map();
const products = seedProducts.map(product => ({ ...product }));

app.use(express.json());
app.use(express.static(clientRoot));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, serverTime: Date.now() });
});

app.get("/api/public-config", (_req, res) => {
  res.json({
    vapidPublicKey: VAPID_PUBLIC_KEY,
    notificationSubject: VAPID_SUBJECT
  });
});

app.get("/api/products", (_req, res) => {
  res.json({
    serverTime: Date.now(),
    items: products
  });
});

app.post("/api/subscribe", (req, res) => {
  const subscription = req.body;

  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ error: "Subscription endpoint is required." });
  }

  subscriptions.set(subscription.endpoint, subscription);
  res.status(201).json({ ok: true, totalSubscriptions: subscriptions.size });
});

app.post("/api/unsubscribe", (req, res) => {
  const endpoint = req.body && req.body.endpoint;

  if (!endpoint) {
    return res.status(400).json({ error: "Endpoint is required." });
  }

  subscriptions.delete(endpoint);
  res.json({ ok: true, totalSubscriptions: subscriptions.size });
});

app.post("/api/restock", async (req, res) => {
  const productId = String(req.body.productId || "");
  const amount = Math.max(1, Number(req.body.amount || 1));
  const product = findProduct(productId);

  if (!product) {
    return res.status(404).json({ error: "Product not found." });
  }

  product.stock += amount;
  product.badge = product.stock <= 2 ? "Last One" : "Restock";

  io.emit("stock:update", product);
  createFeedItem(
    "stock",
    `${product.artist} — ${product.name} снова на полке. Добавлено ${amount} шт.`
  );

  await sendPushToAll({
    title: "Новое поступление в Vintage Sound",
    body: `${product.artist} — ${product.name} (${product.format}) снова в каталоге.`,
    url: `/#product-${product.id}`
  });

  res.json({ ok: true, product });
});

app.post("/api/reminders", (req, res) => {
  const productId = String(req.body.productId || "");
  const scheduledFor = Number(req.body.scheduledFor);
  const product = findProduct(productId);

  if (!product) {
    return res.status(404).json({ error: "Product not found." });
  }

  if (!Number.isFinite(scheduledFor)) {
    return res.status(400).json({ error: "Valid scheduledFor timestamp is required." });
  }

  const productLabel = `${product.artist} — ${product.name}`;
  const reminder = scheduleReminder({
    productId: product.id,
    productName: productLabel,
    scheduledFor
  });

  createFeedItem(
    "reminder",
    `Напоминание для «${productLabel}» поставлено на ${new Date(scheduledFor).toLocaleString("ru-RU")}.`
  );

  res.status(201).json({
    ok: true,
    reminderId: reminder.id,
    scheduledFor: reminder.scheduledFor
  });
});

app.post("/api/snooze", (req, res) => {
  const reminderId = String(req.query.reminderId || req.body.reminderId || "");

  if (!reminderId || !reminders.has(reminderId)) {
    return res.status(404).json({ error: "Reminder not found." });
  }

  const current = reminders.get(reminderId);
  clearTimeout(current.timeoutId);

  const nextReminder = scheduleReminder({
    id: current.id,
    productId: current.productId,
    productName: current.productName,
    scheduledFor: Date.now() + 5 * 60 * 1000
  });

  createFeedItem(
    "reminder",
    `Напоминание «${current.productName}» отложено на 5 минут.`
  );

  res.json({
    ok: true,
    reminderId: nextReminder.id,
    scheduledFor: nextReminder.scheduledFor
  });
});

app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => {
  res.sendFile(path.join(clientRoot, "index.html"));
});

const serverFactory = createServerFactory();
const server = serverFactory.server;
const protocol = serverFactory.protocol;

const io = new Server(server, {
  cors: {
    origin: true
  }
});

io.on("connection", socket => {
  socket.emit("catalog:bootstrap", {
    items: products,
    serverTime: Date.now()
  });

  createFeedItem("socket", `Клиент подключен: ${socket.id}`);

  socket.on("disconnect", () => {
    createFeedItem("socket", `Клиент отключен: ${socket.id}`);
  });
});

server.listen(PORT, () => {
  console.log(`[vintage-sound] ${protocol.toUpperCase()} server started on ${protocol}://localhost:${PORT}`);
});

function createServerFactory() {
  if (
    SSL_CERT_PATH &&
    SSL_KEY_PATH &&
    fs.existsSync(SSL_CERT_PATH) &&
    fs.existsSync(SSL_KEY_PATH)
  ) {
    return {
      protocol: "https",
      server: https.createServer(
        {
          cert: fs.readFileSync(SSL_CERT_PATH),
          key: fs.readFileSync(SSL_KEY_PATH)
        },
        app
      )
    };
  }

  return {
    protocol: "http",
    server: http.createServer(app)
  };
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const source = fs.readFileSync(filePath, "utf8");

  source.split(/\r?\n/).forEach(line => {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      return;
    }

    const separatorIndex = trimmed.indexOf("=");

    if (separatorIndex === -1) {
      return;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();

    if (!process.env[key]) {
      process.env[key] = value;
    }
  });
}

function findProduct(productId) {
  return products.find(product => product.id === productId);
}

function scheduleReminder({ id, productId, productName, scheduledFor }) {
  const reminderId = id || crypto.randomUUID();
  const delay = Math.max(0, scheduledFor - Date.now());
  const timeoutId = setTimeout(async () => {
    io.emit("reminder:fired", {
      id: reminderId,
      productId,
      productName,
      scheduledFor
    });

    createFeedItem(
      "reminder",
      `Сработало напоминание для ${productName}.`
    );

    await sendPushToAll({
      title: "Напоминание о поступлении",
      body: `${productName} скоро будет доступен в Vintage Sound. Открой каталог и забронируй копию.`,
      reminderId,
      url: `/#product-${productId}`
    });

    reminders.delete(reminderId);
  }, delay);

  const reminder = {
    id: reminderId,
    productId,
    productName,
    scheduledFor,
    timeoutId
  };

  reminders.set(reminderId, reminder);
  return reminder;
}

function createFeedItem(kind, message) {
  io.emit("feed:item", {
    id: crypto.randomUUID(),
    kind,
    message,
    createdAt: Date.now()
  });
}

async function sendPushToAll(payload) {
  if (!subscriptions.size) {
    return;
  }

  const jsonPayload = JSON.stringify(payload);

  await Promise.all(
    Array.from(subscriptions.values()).map(async subscription => {
      try {
        await webpush.sendNotification(subscription, jsonPayload);
      } catch (error) {
        if (error && (error.statusCode === 404 || error.statusCode === 410)) {
          subscriptions.delete(subscription.endpoint);
        } else {
          console.error("[push]", error.message);
        }
      }
    })
  );
}

