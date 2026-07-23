import express from 'express';
import mysql from 'mysql2/promise';

const app = express();
const port = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));

// Database connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'sql3.freesqldatabase.com',
  user: process.env.DB_USER || 'sql3833676',
  password: process.env.DB_PASSWORD || 'c4qhTndQbW',
  database: process.env.DB_NAME || 'sql3833676',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Home route
app.get('/', (req, res) => {
  res.render('index');
});

// Author routes

// Get all authors
app.get('/authors', async (req, res) => {
  try {
    let sql = 'SELECT * FROM q_authors ORDER BY lastName';
    const [rows] = await pool.query(sql);
    res.render('authorList', { authors: rows });
  } catch (err) {
    console.error('Error fetching authors:', err);
    res.status(500).send('Database error');
  }
});

// Add author form
app.get('/author/new', (req, res) => {
  res.render('newAuthor');
});

// Create new author
app.post('/author/new', async (req, res) => {
  let { fName, lName, birthDate, deathDate, sex, country, profession, portrait, biography } = req.body;
  let sql = `INSERT INTO q_authors 
             (firstName, lastName, dob, dod, sex, country, profession, portrait, biography) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  let params = [
    fName, 
    lName, 
    birthDate || null, 
    deathDate || null, 
    sex || 'M', 
    country || null, 
    profession || null, 
    portrait || null, 
    biography || null
  ];

  try {
    await pool.query(sql, params);
    res.render('newAuthor', { message: 'Author added successfully!' });
  } catch (err) {
    console.error('Error adding author:', err);
    res.status(500).send('Database error');
  }
});

// Edit author form
app.get('/author/edit', async (req, res) => {
  let authorId = req.query.authorId;
  let sql = `SELECT *, 
                DATE_FORMAT(dob, '%Y-%m-%d') AS dobISO,
                DATE_FORMAT(dod, '%Y-%m-%d') AS dodISO 
             FROM q_authors 
             WHERE authorId = ?`;

  try {
    const [rows] = await pool.query(sql, [authorId]);
    if (rows.length === 0) {
      return res.status(404).send('Author not found');
    }
    res.render('editAuthor', { authorInfo: rows });
  } catch (err) {
    console.error('Error fetching author for edit:', err);
    res.status(500).send('Database error');
  }
});

// Update author
app.post('/author/edit', async (req, res) => {
  let { authorId, fName, lName, dob, dod, sex, country, profession, portrait, biography } = req.body;
  let sql = `UPDATE q_authors 
             SET firstName = ?, lastName = ?, dob = ?, dod = ?, sex = ?, country = ?, profession = ?, portrait = ?, biography = ? 
             WHERE authorId = ?`;
  let params = [
    fName, 
    lName, 
    dob || null, 
    dod || null, 
    sex, 
    country || null, 
    profession || null, 
    portrait || null, 
    biography || null, 
    authorId
  ];

  try {
    await pool.query(sql, params);
    res.redirect('/authors');
  } catch (err) {
    console.error('Error updating author:', err);
    res.status(500).send('Database error');
  }
});

// Delete author
app.get('/author/delete', async (req, res) => {
  let authorId = req.query.authorId;
  let sql = 'DELETE FROM q_authors WHERE authorId = ?';

  try {
    await pool.query(sql, [authorId]);
    res.redirect('/authors');
  } catch (err) {
    console.error('Error deleting author:', err);
    res.status(500).send('Database error');
  }
});

// Quote routes

// Get all quotes
app.get('/quotes', async (req, res) => {
  let sql = `SELECT quoteId, quote, likes, category, q_quotes.authorId, firstName, lastName 
             FROM q_quotes 
             LEFT JOIN q_authors ON q_quotes.authorId = q_authors.authorId 
             ORDER BY quoteId DESC`;

  try {
    const [rows] = await pool.query(sql);
    res.render('quoteList', { quotes: rows });
  } catch (err) {
    console.error('Error fetching quotes:', err);
    res.status(500).send('Database error');
  }
});

// Add quote form
app.get('/quote/new', async (req, res) => {
  try {
    let authorSql = 'SELECT authorId, firstName, lastName FROM q_authors ORDER BY lastName';
    let categorySql = 'SELECT DISTINCT category FROM q_quotes ORDER BY category';

    const [authors] = await pool.query(authorSql);
    const [categories] = await pool.query(categorySql);

    res.render('newQuote', { authors, categories });
  } catch (err) {
    console.error('Error loading add quote form:', err);
    res.status(500).send('Database error');
  }
});

// Create new quote
app.post('/quote/new', async (req, res) => {
  let { quote, authorId, category, likes } = req.body;
  let sql = 'INSERT INTO q_quotes (quote, authorId, category, likes) VALUES (?, ?, ?, ?)';
  let params = [quote, authorId, category, likes || 0];

  try {
    await pool.query(sql, params);

    let authorSql = 'SELECT authorId, firstName, lastName FROM q_authors ORDER BY lastName';
    let categorySql = 'SELECT DISTINCT category FROM q_quotes ORDER BY category';
    const [authors] = await pool.query(authorSql);
    const [categories] = await pool.query(categorySql);

    res.render('newQuote', { message: 'Quote added successfully!', authors, categories });
  } catch (err) {
    console.error('Error adding quote:', err);
    res.status(500).send('Database error');
  }
});

// Edit quote form
app.get('/quote/edit', async (req, res) => {
  let quoteId = req.query.quoteId;

  try {
    let quoteSql = 'SELECT * FROM q_quotes WHERE quoteId = ?';
    let authorSql = 'SELECT authorId, firstName, lastName FROM q_authors ORDER BY lastName';
    let categorySql = 'SELECT DISTINCT category FROM q_quotes ORDER BY category';

    const [quote] = await pool.query(quoteSql, [quoteId]);
    const [authors] = await pool.query(authorSql);
    const [categories] = await pool.query(categorySql);

    if (quote.length === 0) {
      return res.status(404).send('Quote not found');
    }

    res.render('editQuote', { quote, authors, categories });
  } catch (err) {
    console.error('Error fetching quote for edit:', err);
    res.status(500).send('Database error');
  }
});

// Update quote
app.post('/quote/edit', async (req, res) => {
  let { quoteId, quote, authorId, category, likes } = req.body;
  let sql = 'UPDATE q_quotes SET quote = ?, authorId = ?, category = ?, likes = ? WHERE quoteId = ?';
  let params = [quote, authorId, category, likes || 0, quoteId];

  try {
    await pool.query(sql, params);
    res.redirect('/quotes');
  } catch (err) {
    console.error('Error updating quote:', err);
    res.status(500).send('Database error');
  }
});

// Delete quote
app.get('/quote/delete', async (req, res) => {
  let quoteId = req.query.quoteId;
  let sql = 'DELETE FROM q_quotes WHERE quoteId = ?';

  try {
    await pool.query(sql, [quoteId]);
    res.redirect('/quotes');
  } catch (err) {
    console.error('Error deleting quote:', err);
    res.status(500).send('Database error');
  }
});

// Start server
app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});