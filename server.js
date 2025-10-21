import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { nanoid } from 'nanoid';

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json()); // parse JSON bodies for /api/login and /api/register
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

const ORDERS_FILE = path.join(__dirname, 'orders.json');
const USERS_FILE = path.join(__dirname, 'users.json');

// Simple token store (in-memory). For production use persistent sessions/JWT.
const tokens = new Map();

function readJson(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw || '[]');
  } catch {
    return [];
  }
}
function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function readOrders() { return readJson(ORDERS_FILE); }
function writeOrders(arr) { writeJson(ORDERS_FILE, arr); }
function readUsers() { return readJson(USERS_FILE); }
function writeUsers(arr) { writeJson(USERS_FILE, arr); }

// Menu items
const menuItems = [
  { name: "Whopper Classic", description: "Flame-grilled beef patty, lettuce, tomato, onion, pickles, mayo.", price: "₹249", image: "/images/burger1.jpg" },
  { name: "Cheesy King", description: "Double cheese, special sauce, sesame bun.", price: "₹299", image: "/images/burger3.webp" },
  { name: "Veg Supreme", description: "Crispy veg patty, lettuce, tomato, spicy mayo.", price: "₹199", image: "/images/burger2.jpg" },
  { name: "Classic Fries", description: "Crispy salted fries.", price: "₹99", image: "/images/burger6.webp" },
  { name: "Burger Cookies", description: "Creamy burger-cookies with coke", price: "₹129", image: "/images/burgercookies.jpg" },
  { name: "Whopper Deluxe", description: "Crunchy Soft Paneer Patty with Fresh Veggies", price: "₹279", image: "/images/burger7.webp" },
  { name: "Burger Taco", description: "Crunchy Burger Taco", price: "₹129", image: "/images/Burger4.jpg" },
  { name: "King Combo", description: "Burger + fries + drink combo.", price: "₹399", image: "/images/burger5.jpg" }
];

// Views
app.get('/', (req, res) => res.render('index', { menuItems }));
app.get('/menu', (req, res) => res.render('menu', { menuItems }));
app.get('/contact', (req, res) => res.render('contact'));

// API: register (demo - stores plain passwords locally)
app.post('/api/register', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });

  const users = readUsers();
  if (users.find(u => u.username === username)) {
    return res.status(409).json({ error: 'username exists' });
  }
  users.push({ username, password });
  writeUsers(users);

  const token = nanoid();
  tokens.set(token, { user: username, issuedAt: Date.now() });
  return res.json({ ok: true, token });
});

// API: login - returns token on success
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username and password required' });

  const users = readUsers();
  const user = users.find(u => u.username === username && u.password === password);
  if (!user) return res.status(401).json({ error: 'invalid credentials' });

  const token = nanoid();
  tokens.set(token, { user: username, issuedAt: Date.now() });
  return res.json({ ok: true, token });
});

// Ensure GET /order exists (redirects to index anchor where order form lives)
app.get('/order', (req, res) => {
  return res.redirect('/#order');
});

// Protected order endpoint: accepts form POST or AJAX. Requires token in body.authToken or Authorization header.
app.post('/order', (req, res) => {
  const authToken = req.body.authToken || (req.headers.authorization && req.headers.authorization.split(' ')[1]);

  // detect AJAX / fetch requests
  const acceptsJson = typeof req.headers.accept === 'string' && req.headers.accept.includes('application/json');
  const isAjax = req.xhr || req.headers['x-requested-with'] === 'XMLHttpRequest';

  if (!authToken || !tokens.has(authToken)) {
    const returnUrl = encodeURIComponent(req.originalUrl || '/');
    const loginUrl = `/login.html?returnUrl=${returnUrl}`;
    if (acceptsJson || isAjax) return res.status(401).json({ error: 'Unauthenticated', redirect: loginUrl });
    return res.redirect(loginUrl);
  }

  const orders = readOrders();
  const items = Array.isArray(req.body.items) ? req.body.items : [req.body.items];

  const newOrder = {
    id: nanoid(),
    name: req.body.name || tokens.get(authToken).user,
    items: items.map(item => ({
      name: item.name,
      quantity: parseInt(item.quantity || 0, 10)
    }))
  };

  // Calculate total and subtotals
  let total = 0;
  newOrder.items.forEach(item => {
    const menuItem = menuItems.find(m => m.name === item.name);
    if (menuItem) {
      const price = parseFloat(String(menuItem.price).replace(/[^0-9.]/g, '')) || 0;
      item.price = price;
      item.subtotal = price * item.quantity;
      total += item.subtotal;
    } else {
      item.price = 0;
      item.subtotal = 0;
    }
  });
  newOrder.total = total;

  orders.push(newOrder);
  writeOrders(orders);

  if (acceptsJson || isAjax) return res.json({ ok: true, order: newOrder });
  return res.render('receipt', { order: newOrder });
});

// simple endpoint to view orders
app.get('/orders', (req, res) => {
  const orders = readOrders();
  res.json(orders);
});

{
  const server = app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Use a different PORT or stop the process using it.`);
      console.error('To kill the process on Windows:');
      console.error('  netstat -a -n -o | findstr :3000   (note PID), then:');
      console.error('  taskkill /PID <PID> /F');
      process.exit(1);
    } else {
      console.error('Server error:', err);
      process.exit(1);
    }
  });
}
