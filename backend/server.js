require('dotenv').config();
const app = require('./src/app');
const { connectDB } = require('./src/config/db');
const { seedFeaturedTripsIfEmpty } = require('./src/utils/seedTrips');
const { ensureSingleAdmin } = require('./src/utils/seedAdmin');

const PORT = process.env.PORT || 5000;

async function bootstrapDatabase(attempt = 1) {
  const dbOk = await connectDB();
  if (dbOk) {
    await ensureSingleAdmin();
    await seedFeaturedTripsIfEmpty();
    return;
  }
  if (attempt < 5) {
    setTimeout(() => bootstrapDatabase(attempt + 1), 15000);
  }
}

async function start() {
  app.listen(PORT, () => {
    console.log(`[Server] Travel-Duo API listening on http://localhost:${PORT}`);
  });

  bootstrapDatabase(1);
}

start();
