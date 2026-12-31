require('dotenv').config();
const app = require('./src/app');
const { connectDB } = require('./src/config/db');
const { seedFeaturedTripsIfEmpty } = require('./src/utils/seedTrips');

const PORT = process.env.PORT || 5000;

async function start() {
  app.listen(PORT, () => {
    console.log(`[Server] Travel-Duo API listening on http://localhost:${PORT}`);
  });

  const dbOk = await connectDB();
  if (dbOk) {
    await seedFeaturedTripsIfEmpty();
  }
}

start();
