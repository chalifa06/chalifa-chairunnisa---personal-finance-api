// Nama: Chalifa Chairunnisa - NIM: [isi NIM kamu]
const express = require('express');
const { PrismaClient } = require('@prisma/client');

const app = express();
const prisma = new PrismaClient();
app.use(express.json());

// ───────────────────────────────────────────
// SOAL 1 — Wallet Endpoints
// ───────────────────────────────────────────

// 1a. GET /wallets
app.get('/wallets', async (req, res) => {
  const wallets = await prisma.wallet.findMany({
    orderBy: { createdAt: 'desc' }
  });
  res.json(wallets);
});

// 1b. POST /wallets
app.post('/wallets', async (req, res) => {
  const { name, currency } = req.body;
  if (!name || name.trim() === '') {
    return res.status(400).json({ error: 'name wajib diisi' });
  }
  const wallet = await prisma.wallet.create({
    data: { name, currency }
  });
  res.status(201).json(wallet);
});

// 1c. DELETE /wallets/:id
app.delete('/wallets/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) {
    return res.status(404).json({ error: 'Wallet tidak ditemukan' });
  }
  await prisma.transaction.deleteMany({ where: { walletId: id } });
  await prisma.wallet.delete({ where: { id } });
  res.status(204).send();
});

// ───────────────────────────────────────────
// SOAL 2 — Transaction Endpoints
// ───────────────────────────────────────────

// 2a. GET /wallets/:id/transactions
app.get('/wallets/:id/transactions', async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) {
    return res.status(404).json({ error: 'Wallet tidak ditemukan' });
  }
  const transactions = await prisma.transaction.findMany({
    where: { walletId: id },
    orderBy: { date: 'desc' }
  });
  res.json(transactions);
});

// 2b. POST /wallets/:id/transactions
app.post('/wallets/:id/transactions', async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) {
    return res.status(404).json({ error: 'Wallet tidak ditemukan' });
  }
  const { amount, type, category, date, note } = req.body;
  if (!amount || !type || !category || !date) {
    return res.status(400).json({ error: 'amount, type, category, dan date wajib diisi' });
  }
  if (type !== 'income' && type !== 'expense') {
    return res.status(400).json({ error: 'type harus "income" atau "expense"' });
  }
  if (amount <= 0) {
    return res.status(400).json({ error: 'amount harus lebih dari 0' });
  }
  const transaction = await prisma.transaction.create({
    data: {
      amount,
      type,
      category,
      date: new Date(date),
      note: note || null,
      walletId: id
    }
  });
  res.status(201).json(transaction);
});

// 2c. DELETE /transactions/:id (BONUS: return deleted data)
app.delete('/transactions/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const transaction = await prisma.transaction.findUnique({
    where: { id },
    include: { wallet: { select: { name: true } } }
  });
  if (!transaction) {
    return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
  }
  await prisma.transaction.delete({ where: { id } });
  res.status(200).json({ deleted: transaction });
});

// ───────────────────────────────────────────
// SOAL 3 — Balance & Summary
// ───────────────────────────────────────────

// 3a. GET /wallets/:id/balance
app.get('/wallets/:id/balance', async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) {
    return res.status(404).json({ error: 'Wallet tidak ditemukan' });
  }
  const transactions = await prisma.transaction.findMany({ where: { walletId: id } });
  let totalIncome = 0;
  let totalExpense = 0;
  for (const t of transactions) {
    if (t.type === 'income') totalIncome += t.amount;
    else totalExpense += t.amount;
  }
  res.json({
    walletId: id,
    walletName: wallet.name,
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense
  });
});

// 3b. GET /wallets/:id/summary
app.get('/wallets/:id/summary', async (req, res) => {
  const id = parseInt(req.params.id);
  const wallet = await prisma.wallet.findUnique({ where: { id } });
  if (!wallet) {
    return res.status(404).json({ error: 'Wallet tidak ditemukan' });
  }
  const transactions = await prisma.transaction.findMany({ where: { walletId: id } });
  const map = {};
  for (const t of transactions) {
    if (!map[t.category]) {
      map[t.category] = { count: 0, totalAmount: 0, income: 0, expense: 0 };
    }
    map[t.category].count += 1;
    map[t.category].totalAmount += t.amount;
    if (t.type === 'income') map[t.category].income += 1;
    else map[t.category].expense += 1;
  }
  const summary = Object.entries(map).map(([category, data]) => ({
    category,
    count: data.count,
    totalAmount: data.totalAmount,
    avgAmount: parseFloat((data.totalAmount / data.count).toFixed(2)),
    types: { income: data.income, expense: data.expense }
  }));
  res.json({
    walletId: id,
    walletName: wallet.name,
    summary
  });
});

// ───────────────────────────────────────────
const PORT = 3000;
app.listen(PORT, () => console.log(`Server jalan di port ${PORT}`));