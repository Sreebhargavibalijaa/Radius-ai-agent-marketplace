require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    radius_testnet: {
      url: "https://rpc.testnet.radiustech.xyz/qijy3pnozupwj6ddtgs78uo6vahvi5soqqrywfzoivsw5srh",
      accounts: [process.env.PRIVATE_KEY || "0x79bded6370cdbafb00a80adc8f9be5deb8750e7f293398b397a87cca56b7ad2b"],
      chainId: 1223953, // Actual Radius testnet chain ID
      gasPrice: 20000000000, // 20 gwei
      gas: 8000000
    },
    hardhat: {
      chainId: 1337
    }
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  },
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY
  }
}; 