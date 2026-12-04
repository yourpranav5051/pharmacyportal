import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env, getJwtSecret } from './config/env.js';

async function start() {
  getJwtSecret();

  try {
    await connectDatabase(env.mongodbUri);
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`MedStock server listening on http://localhost:${env.port}`);
  });
}

start();
