require("@nomicfoundation/hardhat-toolbox");
require('@openzeppelin/hardhat-upgrades');
require('solidity-coverage')
require('hardhat-gas-reporter')
// require('@nomiclabs/hardhat-console');
/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version:"0.8.28",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
    
  },
  gasReporter: {
    enabled: true, // Enable gas reporter
    currency: 'USD', // Currency for gas cost estimation
    gasPrice: 21, // Gas price in Gwei
    token: 'MATIC', // Token symbol if using a different network (e.g., MATIC for Polygon)
    coinmarketcap: process.env.COINMARKETCAP_API_KEY, // Optional: CoinMarketCap API key for accurate pricing
    showTimeSpent: true, // Show time spent in tests
    outputFile: 'gas-report.txt', // Output report to a file
  },

  
};

