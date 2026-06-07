const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const publicDir = path.resolve(__dirname, "public");
const indexPath = path.join(publicDir, "index.html");
const DB = path.join(__dirname, "data", "db.json");

app.use(express.json());

// Serve index.html directly
app.get("/", (req, res) => {
  res.sendFile(indexPath);
});

app.use(express.static(publicDir));

function readDB() {
  if (!fs.existsSync(DB)) return { books: [], members: [], transactions: [] };
  return JSON.parse(fs.readFileSync(DB, "utf8"));
}
function writeDB(data) {
  fs.writeFileSync(DB, JSON.stringify(data, null, 2));
}

app.get("/api/books", (req, res) => res.json(readDB().books));

app.post("/api/books", (req, res) => {
  const db = readDB();
  const book = {
    id: Date.now().toString(),
    title: req.body.title,
    author: req.body.author,
    genre: req.body.genre,
    isbn: req.body.isbn || "",
    copies: parseInt(req.body.copies) || 1,
    available: parseInt(req.body.copies) || 1,
    addedOn: new Date().toLocaleDateString("en-IN"),
  };
  db.books.push(book);
  writeDB(db);
  res.json(book);
});

app.delete("/api/books/:id", (req, res) => {
  const db = readDB();
  db.books = db.books.filter((b) => b.id !== req.params.id);
  writeDB(db);
  res.json({ success: true });
});

app.get("/api/members", (req, res) => res.json(readDB().members));

app.post("/api/members", (req, res) => {
  const db = readDB();
  const member = {
    id: Date.now().toString(),
    name: req.body.name,
    email: req.body.email || "",
    phone: req.body.phone || "",
    joinedOn: new Date().toLocaleDateString("en-IN"),
    booksHeld: 0,
  };
  db.members.push(member);
  writeDB(db);
  res.json(member);
});

app.delete("/api/members/:id", (req, res) => {
  const db = readDB();
  db.members = db.members.filter((m) => m.id !== req.params.id);
  writeDB(db);
  res.json({ success: true });
});

app.get("/api/transactions", (req, res) => res.json(readDB().transactions));

app.post("/api/issue", (req, res) => {
  const db = readDB();
  const book = db.books.find((b) => b.id === req.body.bookId);
  const member = db.members.find((m) => m.id === req.body.memberId);
  if (!book) return res.status(404).json({ error: "Book not found" });
  if (!member) return res.status(404).json({ error: "Member not found" });
  if (book.available <= 0)
    return res.status(400).json({ error: "No copies available" });
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 14);
  const txn = {
    id: Date.now().toString(),
    bookId: book.id,
    bookTitle: book.title,
    memberId: member.id,
    memberName: member.name,
    issueDate: new Date().toLocaleDateString("en-IN"),
    dueDate: dueDate.toLocaleDateString("en-IN"),
    returnDate: null,
    status: "issued",
    fine: 0,
  };
  book.available -= 1;
  member.booksHeld += 1;
  db.transactions.push(txn);
  writeDB(db);
  res.json(txn);
});

app.post("/api/return/:txnId", (req, res) => {
  const db = readDB();
  const txn = db.transactions.find((t) => t.id === req.params.txnId);
  if (!txn) return res.status(404).json({ error: "Not found" });
  const book = db.books.find((b) => b.id === txn.bookId);
  const member = db.members.find((m) => m.id === txn.memberId);
  txn.returnDate = new Date().toLocaleDateString("en-IN");
  txn.status = "returned";
  const due = new Date(txn.dueDate.split("/").reverse().join("-"));
  const diff = Math.floor((new Date() - due) / (1000 * 60 * 60 * 24));
  txn.fine = diff > 0 ? diff * 2 : 0;
  if (book) book.available += 1;
  if (member && member.booksHeld > 0) member.booksHeld -= 1;
  writeDB(db);
  res.json(txn);
});

app.get("/api/stats", (req, res) => {
  const db = readDB();
  const issued = db.transactions.filter((t) => t.status === "issued");
  const today = new Date();
  const overdue = issued.filter((t) => {
    const due = new Date(t.dueDate.split("/").reverse().join("-"));
    return today > due;
  });
  res.json({
    totalBooks: db.books.length,
    totalMembers: db.members.length,
    issued: issued.length,
    overdue: overdue.length,
  });
});

app.listen(3000, () => console.log("Server running at http://localhost:3000"));
