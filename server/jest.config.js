module.exports = {
  testEnvironment: 'node',
  testTimeout: 30000,
  testRegex: 'tests/.*\\.test\\.js$',
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
};
