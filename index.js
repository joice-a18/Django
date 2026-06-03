const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'django-pos-secret-key-2026';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Multer para upload de imagens
const uploadDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// Banco de Dados
const db = new sqlite3.Database('./database.db', (err) => {
  if (err) console.error(err);
  else console.log('✅ SQLite conectado');
});

// Criar tabelas
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT,
    email TEXT UNIQUE,
    password TEXT,
    role TEXT DEFAULT 'user'
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT,
    price REAL NOT NULL,
    stock INTEGER DEFAULT 0,
    image TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY,
    date TEXT DEFAULT CURRENT_TIMESTAMP,
    total REAL NOT NULL,
    user_id INTEGER,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS sale_items (
    id INTEGER PRIMARY KEY,
    sale_id INTEGER,
    product_id INTEGER,
    quantity INTEGER,
    price REAL,
    FOREIGN KEY(sale_id) REFERENCES sales(id),
    FOREIGN KEY(product_id) REFERENCES products(id)
  )`);
});

// ===================== ROTAS =====================

// Servir HTMLs
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'login.html')));
app.get('/django', (req, res) => res.sendFile(path.join(__dirname, 'public', 'django.html')));

// ===================== AUTH =====================
app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  const hashed = await bcrypt.hash(password, 10);

  db.run('INSERT INTO users (name, email, password) VALUES (?, ?, ?)', [name, email, hashed], function(err) {
    if (err) return res.status(400).json({ error: 'Email já cadastrado' });
    res.json({ success: true, id: this.lastID });
  });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;

  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }
    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '1d' });
    res.json({ success: true, token, user: { id: user.id, name: user.name, email: user.email } });
  });
});

// ===================== PRODUTOS =====================
app.get('/api/products', (req, res) => {
  db.all('SELECT * FROM products', [], (err, rows) => {
    res.json(rows);
  });
});

app.post('/api/products', upload.single('image'), (req, res) => {
  const { name, category, price, stock } = req.body;
  const image = req.file ? `/uploads/${req.file.filename}` : null;

  db.run('INSERT INTO products (name, category, price, stock, image) VALUES (?, ?, ?, ?, ?)',
    [name, category, price, stock, image], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, success: true });
    });
});

app.get('/api/products/:id', (req, res) => {
  db.get('SELECT * FROM products WHERE id = ?', [req.params.id], (err, row) => {
    res.json(row);
  });
});

// ===================== VENDAS =====================
app.post('/api/sales', (req, res) => {
  const { items, total } = req.body;

  db.run('INSERT INTO sales (total) VALUES (?)', [total], function(err) {
    const saleId = this.lastID;

    const stmt = db.prepare('INSERT INTO sale_items (sale_id, product_id, quantity, price) VALUES (?, ?, ?, ?)');
    
    items.forEach(item => {
      stmt.run(saleId, item.product_id, item.quantity, item.price);
      
      // Atualizar estoque
      db.run('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.product_id]);
    });

    stmt.finalize();
    res.json({ success: true, saleId });
  });
});

app.get('/api/sales/history', (req, res) => {
  db.all(`
    SELECT s.id, s.date, s.total, 
           si.quantity, si.price, p.name as product_name
    FROM sales s
    JOIN sale_items si ON s.id = si.sale_id
    JOIN products p ON si.product_id = p.id
    ORDER BY s.date DESC
  `, [], (err, rows) => res.json(rows));
});

app.get('/api/reports/top-products', (req, res) => {
  db.all(`
    SELECT p.name, SUM(si.quantity) as total_sold, SUM(si.quantity * si.price) as revenue
    FROM sale_items si
    JOIN products p ON si.product_id = p.id
    GROUP BY p.id
    ORDER BY total_sold DESC
    LIMIT 10
  `, [], (err, rows) => res.json(rows));
});

// ===================== STATIC =====================
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
  console.log(`📍 Login: http://localhost:${PORT}`);
  console.log(`📍 Sistema DJANGO: http://localhost:${PORT}/django`);
});