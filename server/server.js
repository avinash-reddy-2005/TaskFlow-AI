require('dotenv').config();
const app = require('./app');
const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');

const startServer = async () => {
  if (!config.jwtSecret) {
    console.error('FATAL: JWT_SECRET environment variable is required.');
    process.exit(1);
  }

  try {
    await connectDB();
    const server = app.listen(config.port, () => {
      console.log(`Server running in ${config.nodeEnv} mode on port ${config.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`Received ${signal}. Closing HTTP server and MongoDB connection...`);
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();
