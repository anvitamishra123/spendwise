# 💸 Spendwise — Full-Stack Expense Tracker

A full-stack expense tracking web application with **user authentication**, per-user data isolation, and a modern dark-themed UI. Built with **Node.js**, **Express**, and vanilla **JavaScript**.

---

## ✨ Features

### Authentication
- ✅ User registration & login with encrypted passwords (bcrypt)
- ✅ Session-based auth — stay logged in for 7 days
- ✅ Each user sees **only their own** expenses
- ✅ Secure logout

### Expense Management
- ✅ Add, Edit, Delete expenses
- ✅ 8 Categories: Food, Transport, Shopping, Health, Entertainment, Bills, Education, Other
- ✅ Optional notes per expense

### Dashboard
- ✅ Total spent, this month's spending, top category
- ✅ Spending breakdown by category with progress bars
- ✅ Recent transactions list

### Filtering & Search
- ✅ Filter by category, month
- ✅ Sort by date or amount
- ✅ Real-time search

### Budget Tracker
- ✅ Set a monthly budget
- ✅ Visual progress bar
- ✅ Overspend alert

---

## 🗂️ Project Structure

```
spendwise/
├── server.js              # Express backend + REST API
├── package.json
├── .gitignore
├── README.md
├── data/                  # Auto-created on first run
│   ├── users.json         # Registered users (passwords hashed)
│   └── expenses.json      # All expenses (tagged by userId)
└── public/
    ├── index.html         # Single-page app shell
    ├── css/
    │   └── style.css
    └── js/
        └── app.js
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v14+

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/spendwise.git
cd spendwise

# 2. Install dependencies
npm install

# 3. Start the server
npm start
```

Open **http://localhost:3000** in your browser.

For development with auto-reload:
```bash
npm run dev
```

---

## 🔌 API Reference

### Auth
| Method | Endpoint              | Description         |
|--------|-----------------------|---------------------|
| POST   | `/api/auth/register`  | Register new user   |
| POST   | `/api/auth/login`     | Login               |
| POST   | `/api/auth/logout`    | Logout              |
| GET    | `/api/auth/me`        | Check session       |

### Expenses (requires login)
| Method | Endpoint              | Description         |
|--------|-----------------------|---------------------|
| GET    | `/api/expenses`       | Get user's expenses |
| POST   | `/api/expenses`       | Add expense         |
| PUT    | `/api/expenses/:id`   | Update expense      |
| DELETE | `/api/expenses/:id`   | Delete expense      |
| GET    | `/api/summary`        | Spending summary    |

---

## 🛠️ Tech Stack

| Layer      | Technology                        |
|------------|-----------------------------------|
| Frontend   | HTML5, CSS3, Vanilla JavaScript   |
| Backend    | Node.js, Express.js               |
| Auth       | express-session, bcryptjs         |
| Storage    | JSON flat-file (data/)            |
| IDs        | UUID v4                           |

---

## 🔐 Security

- Passwords hashed with **bcrypt** (10 salt rounds)
- Sessions stored server-side with a secure secret
- User can only access/modify **their own** expenses
- Input validation on both client and server

---

## 📄 License

[MIT](LICENSE)

---

> Built by **Anvita Mishra** · [GitHub](https://github.com/anvitamishra123) · [LinkedIn](https://linkedin.com/in/anvita-mishra-cse)
