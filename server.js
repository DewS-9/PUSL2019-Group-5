require('dotenv').config();

const express = require('express');
const path = require('path');
const session = require('express-session');
const helmet = require('helmet');
const { csrfProtection } = require('./middleware/csrf');
const clientRoutes = require('./routes/client.routes');
const { getPool } = require('./db/pool');

const app = express();
const port = Number(process.env.PORT || 3000);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  name: 'ai_freelance.sid',
  secret: process.env.SESSION_SECRET || 'development-only-change-this-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 2,
  },
}));

app.use(csrfProtection);
app.use((req, res, next) => {
  res.locals.currentPath = req.path;
  next();
});

app.get('/', (req, res) => res.redirect('/client/dashboard'));
app.use('/client', clientRoutes);

app.use((req, res) => {
  res.status(404).render('error', {
    pageTitle: 'Page not found',
    statusCode: 404,
    message: 'The page you requested could not be found.',
  });
});

app.use((error, req, res, next) => {
  console.error('Unhandled application error:', error);
  if (res.headersSent) return next(error);
  res.status(500).render('error', {
    pageTitle: 'Server error',
    statusCode: 500,
    message: 'An unexpected server error occurred.',
  });
});

async function start() {
  try {
    await getPool();
    app.listen(port, () => {
      console.log(`Client module is running at http://localhost:${port}`);
    });
  } catch (error) {
    console.error('Could not connect to SQL Server:', error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) start();

module.exports = app;
