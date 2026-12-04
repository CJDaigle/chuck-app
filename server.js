const express = require('express');
const path = require('path');
const client = require('prom-client');

const app = express();

const PORT = Number.parseInt(process.env.PORT || '80', 10);

client.collectDefaultMetrics({
  prefix: process.env.PROM_METRICS_PREFIX || '',
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
});

app.use((req, res, next) => {
  const end = httpRequestDurationSeconds.startTimer();

  res.on('finish', () => {
    const route = req.route?.path || req.path || 'unknown';
    end({
      method: req.method,
      route,
      status_code: String(res.statusCode),
    });
  });

  next();
});

app.get('/health', (req, res) => {
  res.status(200).type('text/plain').send('healthy\n');
});

app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
  } catch (err) {
    res.status(500).type('text/plain').send('error generating metrics\n');
  }
});

const buildDir = path.join(__dirname, 'build');

app.use(
  express.static(buildDir, {
    index: false,
  }),
);

app.get('*', (req, res) => {
  res.sendFile(path.join(buildDir, 'index.html'));
});

const server = app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

const shutdown = () => {
  server.close(() => {
    process.exit(0);
  });

  setTimeout(() => {
    process.exit(1);
  }, 10_000).unref();
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
