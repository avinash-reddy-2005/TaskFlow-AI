module.exports = {
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/src/setupTests.js'],
  moduleNameMapper: {
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '^.*/utils/env$': '<rootDir>/src/utils/__mocks__/env.js',
  },
  transform: {
    '^.+\\.(js|jsx)$': 'babel-jest',
  },
  testRegex: 'src/.*\\.test\\.(js|jsx)$',
};
