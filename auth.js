/**
 * Authentication bridge for the main group application.
 *
 * Expected session data (adapt this function to Member 1's login code):
 * req.session.user = { role: 'Client', clientId: 1 }
 * OR req.session = { role: 'Client', clientId: 1 }
 *
 * The ClientID must be the existing dbo.Client.ClientID, not a user/account ID.
 */
function requireClient(req, res, next) {
  const sessionUser = req.session?.user || req.session || {};
  const role = String(sessionUser.role || '').toLowerCase();
  const clientId = Number(sessionUser.clientId ?? sessionUser.ClientID);

  if (!req.session || !Number.isInteger(clientId) || clientId <= 0) {
    return res.status(401).render('error', {
      pageTitle: 'Sign in required',
      statusCode: 401,
      message: 'Please sign in using a client account to access this page.',
    });
  }

  if (role !== 'client') {
    return res.status(403).render('error', {
      pageTitle: 'Access denied',
      statusCode: 403,
      message: 'This area is only available to client accounts.',
    });
  }

  req.clientId = clientId;
  next();
}

module.exports = { requireClient };
