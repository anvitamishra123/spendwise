const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3000;

// ─── File paths ───────────────────────────────────────────────────────────────
const DATA_DIR = path.join(__dirname, "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const EXPENSES_FILE = path.join(DATA_DIR, "expenses.json");

// ─── Init data files ──────────────────────────────────────────────────────────
function initData() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, JSON.stringify({ users: [] }, null, 2));
  if (!fs.existsSync(EXPENSES_FILE)) fs.writeFileSync(EXPENSES_FILE, JSON.stringify({ expenses: [] }, null, 2));
}

// ─── Data helpers ─────────────────────────────────────────────────────────────
const readUsers    = () => JSON.parse(fs.readFileSync(USERS_FILE, "utf-8")).users || [];
const readExpenses = () => JSON.parse(fs.readFileSync(EXPENSES_FILE, "utf-8")).expenses || [];
const writeUsers   = (u) => fs.writeFileSync(USERS_FILE, JSON.stringify({ users: u }, null, 2));
const writeExpenses= (e) => fs.writeFileSync(EXPENSES_FILE, JSON.stringify({ expenses: e }, null, 2));

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

app.use(session({
  secret: "spendwise-secret-key-anvita-2024",
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days — user stays logged in
  }
}));

// ─── Auth guard ───────────────────────────────────────────────────────────────
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ success: false, message: "Not authenticated" });
  }
  next();
}

// ─── AUTH ROUTES ──────────────────────────────────────────────────────────────

// Register
app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ success: false, message: "All fields are required" });
    if (password.length < 6)
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });

    const users = readUsers();
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase()))
      return res.status(400).json({ success: false, message: "Email already registered" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = {
      id: uuidv4(),
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      createdAt: new Date().toISOString()
    };
    users.push(newUser);
    writeUsers(users);

    req.session.userId = newUser.id;
    req.session.userName = newUser.name;
    req.session.userEmail = newUser.email;

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      user: { id: newUser.id, name: newUser.name, email: newUser.email }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Registration failed" });
  }
});

// Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ success: false, message: "Email and password required" });

    const users = readUsers();
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase().trim());
    if (!user)
      return res.status(401).json({ success: false, message: "Invalid email or password" });

    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(401).json({ success: false, message: "Invalid email or password" });

    req.session.userId = user.id;
    req.session.userName = user.name;
    req.session.userEmail = user.email;

    res.json({
      success: true,
      message: "Login successful",
      user: { id: user.id, name: user.name, email: user.email }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: "Login failed" });
  }
});

// Logout
app.post("/api/auth/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true, message: "Logged out" });
  });
});

// Check session
app.get("/api/auth/me", (req, res) => {
  if (!req.session.userId) {
    return res.json({ success: false, loggedIn: false });
  }
  res.json({
    success: true,
    loggedIn: true,
    user: {
      id: req.session.userId,
      name: req.session.userName,
      email: req.session.userEmail
    }
  });
});

// ─── EXPENSE ROUTES (all protected) ──────────────────────────────────────────

// GET all expenses for current user
app.get("/api/expenses", requireAuth, (req, res) => {
  const expenses = readExpenses().filter(e => e.userId === req.session.userId);
  res.json({ success: true, data: expenses });
});

// POST new expense
app.post("/api/expenses", requireAuth, (req, res) => {
  const { title, amount, category, date, note } = req.body;
  if (!title || !amount || !category || !date)
    return res.status(400).json({ success: false, message: "Title, amount, category and date are required" });
  if (isNaN(parseFloat(amount)) || parseFloat(amount) <= 0)
    return res.status(400).json({ success: false, message: "Amount must be a positive number" });

  const newExpense = {
    id: uuidv4(),
    userId: req.session.userId,
    title: title.trim(),
    amount: parseFloat(parseFloat(amount).toFixed(2)),
    category,
    date,
    note: note ? note.trim() : "",
    createdAt: new Date().toISOString()
  };

  const expenses = readExpenses();
  expenses.unshift(newExpense);
  writeExpenses(expenses);
  res.status(201).json({ success: true, data: newExpense });
});

// PUT update expense
app.put("/api/expenses/:id", requireAuth, (req, res) => {
  const expenses = readExpenses();
  const idx = expenses.findIndex(e => e.id === req.params.id && e.userId === req.session.userId);
  if (idx === -1) return res.status(404).json({ success: false, message: "Expense not found" });

  const { title, amount, category, date, note } = req.body;
  if (!title || !amount || !category || !date)
    return res.status(400).json({ success: false, message: "All fields required" });

  expenses[idx] = {
    ...expenses[idx],
    title: title.trim(),
    amount: parseFloat(parseFloat(amount).toFixed(2)),
    category,
    date,
    note: note ? note.trim() : "",
    updatedAt: new Date().toISOString()
  };
  writeExpenses(expenses);
  res.json({ success: true, data: expenses[idx] });
});

// DELETE expense
app.delete("/api/expenses/:id", requireAuth, (req, res) => {
  const expenses = readExpenses();
  const idx = expenses.findIndex(e => e.id === req.params.id && e.userId === req.session.userId);
  if (idx === -1) return res.status(404).json({ success: false, message: "Expense not found" });
  expenses.splice(idx, 1);
  writeExpenses(expenses);
  res.json({ success: true, message: "Deleted" });
});

// GET summary stats for current user
app.get("/api/summary", requireAuth, (req, res) => {
  const expenses = readExpenses().filter(e => e.userId === req.session.userId);
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const byCategory = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});
  const now = new Date();
  const monthly = expenses.filter(e => {
    const d = new Date(e.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).reduce((s, e) => s + e.amount, 0);

  res.json({
    success: true,
    data: {
      total: parseFloat(total.toFixed(2)),
      monthlyTotal: parseFloat(monthly.toFixed(2)),
      count: expenses.length,
      byCategory
    }
  });
});

// SPA fallback
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

initData();
app.listen(PORT, () => {
  console.log(`\n  💸 Spendwise running at http://localhost:${PORT}\n`);
});
