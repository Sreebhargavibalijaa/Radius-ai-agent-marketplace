const { ethers } = require("hardhat");

// Your wallet address from the faucet
const FAUCET_WALLET_ADDRESS = "0x7726146b15Bc048F5d3029ecDa268A9681D0f972";

// Common Chainlink addresses to search for
const CHAINLINK_ADDRESSES_TO_SEARCH = [
  // Standard Chainlink testnet addresses (these might work on Radius)
  "0x779877A7B0D9E8603169DdbD7836e478b4624789", // Sepolia LINK
  "0x326C977E6efc84E512bB9C30f76E30c160eD06FB", // Goerli LINK
  "0x514910771AF9Ca656af840dff83E8264EcF986CA", // Mainnet LINK
  "0x01BE23585060835E02B77ef475b0Cc51aA1e0709", // Mainnet VRF
  "0x8A753747A1Fa494EC906cE90E9f37563A8AF630e", // Sepolia ETH/USD
  "0xAb5c49c7Bf332B64D1EeB6165AbCB1C4a82C7Ff2", // Sepolia BTC/USD
];

// Chainlink contract ABIs
const LINK_TOKEN_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (uint8)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)"
];

const PRICE_FEED_ABI = [
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)",
  "function description() view returns (string)"
];

async function main() {
  console.log("🔗 Setting Up Wallet for Chainlink Search on Radius Testnet");
  console.log("=" .repeat(70));
  
  // Check if we have a private key
  const [signer] = await ethers.getSigners();
  console.log("👤 Current signer address:", signer.address);
  console.log("🎯 Target faucet address:", FAUCET_WALLET_ADDRESS);
  
  if (signer.address !== FAUCET_WALLET_ADDRESS) {
    console.log("\n⚠️  Warning: Signer address doesn't match faucet address!");
    console.log("   To use your faucet wallet, you need to:");
    console.log("   1. Get your private key from your wallet (MetaMask, etc.)");
    console.log("   2. Set it as an environment variable:");
    console.log("      export PRIVATE_KEY=your_private_key_here");
    console.log("   3. Run this script again");
    console.log("\n   For now, we'll continue with the current signer...");
  } else {
    console.log("✅ Using faucet wallet!");
  }
  
  // Check network
  const network = await ethers.provider.getNetwork();
  console.log("🌐 Network Chain ID:", network.chainId);
  
  if (network.chainId !== 1223953n) {
    console.log("⚠️  Warning: Not connected to Radius testnet (expected: 1223953)");
  }
  
  // Check ETH balance
  const ethBalance = await ethers.provider.getBalance(signer.address);
  console.log("💰 ETH Balance:", ethers.formatEther(ethBalance), "ETH");
  
  if (ethBalance === 0n) {
    console.log("❌ No ETH balance. Please get testnet ETH from the faucet first.");
    return;
  }
  
  console.log("\n🔍 Searching for Chainlink contracts...");
  console.log("   This will help us find the correct addresses for Radius testnet");
  
  // Search for Chainlink contracts
  await searchForChainlinkContracts();
  
  // Show next steps
  showNextSteps();
}

async function searchForChainlinkContracts() {
  console.log("\n📋 Checking Common Chainlink Addresses:");
  
  let foundContracts = [];
  
  for (const address of CHAINLINK_ADDRESSES_TO_SEARCH) {
    try {
      console.log(`\n🔍 Checking: ${address}`);
      
      // Check if contract exists
      const code = await ethers.provider.getCode(address);
      if (code === "0x") {
        console.log("   ❌ No contract at this address");
        continue;
      }
      
      console.log("   ✅ Contract found! Trying to identify...");
      
      // Try to identify the contract type
      try {
        // Try LINK token functions
        const linkContract = new ethers.Contract(address, LINK_TOKEN_ABI, ethers.provider);
        const name = await linkContract.name();
        const symbol = await linkContract.symbol();
        const decimals = await linkContract.decimals();
        const totalSupply = await linkContract.totalSupply();
        
        console.log(`   🔗 LINK Token: ${name} (${symbol})`);
        console.log(`   📊 Decimals: ${decimals}, Total Supply: ${ethers.formatEther(totalSupply)}`);
        console.log(`   🌐 Explorer: https://explorer.testnet.radiustech.xyz/address/${address}`);
        
        foundContracts.push({
          type: "LINK_TOKEN",
          address: address,
          name: name,
          symbol: symbol
        });
        
      } catch (error) {
        // Try price feed functions
        try {
          const priceFeedContract = new ethers.Contract(address, PRICE_FEED_ABI, ethers.provider);
          const description = await priceFeedContract.description();
          const latestData = await priceFeedContract.latestRoundData();
          
          console.log(`   📈 Price Feed: ${description}`);
          console.log(`   💰 Latest Price: $${latestData.answer / 100000000}`);
          console.log(`   🌐 Explorer: https://explorer.testnet.radiustech.xyz/address/${address}`);
          
          foundContracts.push({
            type: "PRICE_FEED",
            address: address,
            description: description
          });
          
        } catch (error2) {
          console.log(`   ❓ Unknown contract type (not LINK token or price feed)`);
          console.log(`   🌐 Explorer: https://explorer.testnet.radiustech.xyz/address/${address}`);
        }
      }
      
    } catch (error) {
      console.log(`   ❌ Error checking contract: ${error.message}`);
    }
  }
  
  // Summary of found contracts
  if (foundContracts.length > 0) {
    console.log("\n🎉 SUCCESS! Found Chainlink contracts:");
    console.log("=" .repeat(50));
    for (const contract of foundContracts) {
      if (contract.type === "LINK_TOKEN") {
        console.log(`🔗 ${contract.name} (${contract.symbol}): ${contract.address}`);
      } else if (contract.type === "PRICE_FEED") {
        console.log(`📈 Price Feed: ${contract.description} - ${contract.address}`);
      }
    }
    
    console.log("\n💾 Update your scripts with these addresses!");
  } else {
    console.log("\n❌ No Chainlink contracts found at common addresses.");
    console.log("   This suggests Chainlink might not be deployed on Radius testnet yet.");
  }
}

function showNextSteps() {
  console.log("\n📋 Next Steps:");
  console.log("=" .repeat(30));
  
  console.log("1. 🔑 Set Private Key (if using faucet wallet):");
  console.log("   export PRIVATE_KEY=your_private_key_here");
  
  console.log("\n2. 🔍 Search Explorer:");
  console.log("   Go to: https://explorer.testnet.radiustech.xyz");
  console.log("   Search for 'Chainlink' or 'LINK'");
  
  console.log("\n3. 📚 Check Documentation:");
  console.log("   - Chainlink docs: https://docs.chain.link/");
  console.log("   - Radius docs: Check for Chainlink integration");
  
  console.log("\n4. 🚀 Run Scripts Again:");
  console.log("   Once you have addresses, update the scripts and run:");
  console.log("   npx hardhat run scripts/generate_tx_hash.js --network radius_testnet");
}

// Export functions for use in other scripts
module.exports = {
  searchForChainlinkContracts,
  FAUCET_WALLET_ADDRESS,
  CHAINLINK_ADDRESSES_TO_SEARCH
};

// Run the main function if this script is executed directly
if (require.main === module) {
  main().catch((error) => {
    console.error("❌ Script failed:", error);
    process.exitCode = 1;
  });
} 