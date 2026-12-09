const crypto = require('crypto');

function csrfProtection(req, res, next) {
  if (!req.session) {
    return res.status(500).send('Session middleware must be configured before CSRF protection.');
  }

  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }

  res.locals.csrfToken = req.session.csrfToken;

  if (req.method === 'POST') {
    const submitted = String(req.body?._csrf || '');
    const expected = String(req.session.csrfToken);
    const submittedBuffer = Buffer.from(submitted);
    const expectedBuffer = Buffer.from(expected);

    if (
      submittedBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(submittedBuffer, expectedBuffer)
    ) {
      return res.status(403).render('error', {
        pageTitle: 'Request rejected',
        statusCode: 403,
        message: 'Your form session has expired or the security token is invalid. Please go back, refresh the page and try again.',
      });
    }
  }

  next();
}

module.exports = { csrfProtection };
