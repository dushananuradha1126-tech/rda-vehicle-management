const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const { connectMongo, MONGO_URI } = require('./mongo');
const { router: vehiclesRouter } = require('./routes/vehicles');
const excelRouter = require('./routes/excel');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'RDA Vehicle Management API', database: 'MongoDB' });
});

app.use('/api/vehicles', vehiclesRouter);
app.use('/api/excel', excelRouter);

const clientDistPath = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

connectMongo()
  .then(() => {
    console.log(`Connected to MongoDB at ${MONGO_URI}`);
    app.listen(PORT, () => {
      console.log(`RDA Vehicle Management server listening on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
