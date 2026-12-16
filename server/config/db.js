const mongoose = require('mongoose');
const config = require('./env');

const connectDB = async (uri = config.mongodbUri) => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  if (config.nodeEnv !== 'test') {
    console.log(`MongoDB connected: ${conn.connection.host}`);
  }

  return conn.connection;
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

module.exports = { connectDB, disconnectDB };
