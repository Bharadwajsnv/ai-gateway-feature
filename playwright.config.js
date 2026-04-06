// playwright.config.js
module.exports = {
  testDir: './tests',
  use: {
    headless: false,
    baseURL: 'http://localhost:3000',
  },
};