const express   = require('express');
const cors      = require('cors');
const morgan    = require('morgan');
const path      = require('path');

const config  = require('./config');
const routes  = require('./routes');
const { attachRequestId, requestLogger } = require('./middleware/requestMiddleware');
const { errorHandler, notFoundHandler }  = require('./middleware/errorHandler');

const createApp = () => {
  const app = express();

  // No helmet — frontend uses inline scripts
  app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  }));

  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: false }));

  if (config.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(attachRequestId);
  app.use(requestLogger);

  // Serve frontend static files
  const publicDir = path.join(__dirname, '../public');
  app.use(express.static(publicDir));

  // Root → login page
  app.get('/', (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  // API routes
  app.use('/api', routes);

  // 404 + error handlers
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
