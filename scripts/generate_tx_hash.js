const { ethers } = require("hardhat");

// Configuration - UPDATE THESE WITH THE CORRECT ADDRESSES
const CONTRACT_CONFIG = {
  // Replace these with the actual addresses from official Chainlink documentation
  LINK_TOKEN: "0x0000000000000000000000000000000000000000", // Update this
  VRF_COORDINATOR: "0x0000000000000000000000000000000000000000", // Update this
  PRICE_FEED: "0x0000000000000000000000000000000000000000" // Update this
};

// Common ABIs
const LINK_TOKEN_ABI = [
  "function transfer(address to, uint256 amount) returns (bool)",
  "function balanceOf(address account) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)"
];

const PRICE_FEED_ABI = [
  "function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)"
];

async function main() {
  console.log("🚀 Transaction Hash Generator for Radius Testnet");
  console.log("=" .repeat(60));
  
  const [signer] = await ethers.getSigners();
  console.log("👤 Connected address:", signer.address);
  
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
    console.log("❌ No ETH balance. Get testnet ETH from Radius faucet first.");
    return;
  }
  
  console.log("\n📋 Available Actions:");
  console.log("1. Generate LINK transfer transaction");
  console.log("2. Generate price feed query transaction");
  console.log("3. Check contract status");
  console.log("4. Custom transaction");
  
  // Check contract status first
  await checkContractStatus();
  
  // Try to generate a transaction if contracts are available
  if (CONTRACT_CONFIG.LINK_TOKEN !== "0x0000000000000000000000000000000000000000") {
    await generateLinkTransaction();
  } else {
    console.log("\n💡 To generate Chainlink transactions:");
    console.log("   1. Update CONTRACT_CONFIG with correct addresses");
    console.log("   2. Get the addresses from official Chainlink documentation");
    console.log("   3. Run this script again");
  }
}

async function checkContractStatus() {
  console.log("\n🔍 Checking Contract Status...");
  
  for (const [contractName, address] of Object.entries(CONTRACT_CONFIG)) {
    if (address === "0x0000000000000000000000000000000000000000") {
      console.log(`   ⚠️  ${contractName}: Address not set`);
      continue;
    }
    
    try {
      const code = await ethers.provider.getCode(address);
      if (code === "0x") {
        console.log(`   ❌ ${contractName}: No contract at ${address}`);
      } else {
        console.log(`   ✅ ${contractName}: Contract found at ${address}`);
        console.log(`   🌐 Explorer: https://explorer.testnet.radiustech.xyz/address/${address}`);
      }
    } catch (error) {
      console.log(`   ❌ ${contractName}: Error checking ${address} - ${error.message}`);
    }
  }
}

async function generateLinkTransaction() {
  console.log("\n📤 Generating LINK Transaction...");
  
  try {
    const linkContract = new ethers.Contract(CONTRACT_CONFIG.LINK_TOKEN, LINK_TOKEN_ABI, signer);
    
    // Check LINK balance
    const linkBalance = await linkContract.balanceOf(signer.address);
    console.log(`   💎 LINK Balance: ${ethers.formatEther(linkBalance)} LINK`);
    
    if (linkBalance === 0n) {
      console.log("   💡 No LINK balance. To generate transactions, you need LINK tokens.");
      return;
    }
    
    // Generate a small transfer to yourself
    const amount = ethers.parseEther("0.001"); // 0.001 LINK
    const recipient = signer.address;
    
    console.log(`   Transferring 0.001 LINK to ${recipient}...`);
    
    const tx = await linkContract.transfer(recipient, amount);
    console.log(`   ✅ Transaction sent! Hash: ${tx.hash}`);
    
    // Wait for confirmation
    console.log("   ⏳ Waiting for confirmation...");
    const receipt = await tx.wait();
    
    console.log("   🎉 Transaction confirmed!");
    console.log(`   📊 Gas used: ${receipt.gasUsed.toString()}`);
    console.log(`   🔗 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/${receipt.hash}`);
    
    // Store transaction hash
    console.log(`\n💾 TRANSACTION HASH: ${receipt.hash}`);
    console.log(`   Save this hash to verify your Chainlink transaction!`);
    
    return receipt.hash;
    
  } catch (error) {
    console.log(`   ❌ LINK transaction failed: ${error.message}`);
    return null;
  }
}

async function generatePriceFeedTransaction() {
  console.log("\n📈 Generating Price Feed Transaction...");
  
  if (CONTRACT_CONFIG.PRICE_FEED === "0x0000000000000000000000000000000000000000") {
    console.log("   ❌ Price feed address not set");
    return;
  }
  
  try {
    const priceFeedContract = new ethers.Contract(CONTRACT_CONFIG.PRICE_FEED, PRICE_FEED_ABI, signer);
    
    // Query latest price data
    console.log("   Querying latest price data...");
    const latestData = await priceFeedContract.latestRoundData();
    
    console.log("   ✅ Price data retrieved!");
    console.log(`   💰 Price: $${latestData.answer / 100000000}`);
    console.log(`   📊 Round ID: ${latestData.roundId}`);
    console.log(`   ⏰ Updated: ${new Date(Number(latestData.updatedAt) * 1000).toISOString()}`);
    
    // Note: This is a read operation, so no transaction hash is generated
    console.log("   💡 Note: This is a read operation - no transaction hash generated");
    
  } catch (error) {
    console.log(`   ❌ Price feed query failed: ${error.message}`);
  }
}

// Helper function to validate addresses
function isValidAddress(address) {
  try {
    ethers.getAddress(address);
    return true;
  } catch {
    return false;
  }
}

// Export functions for use in other scripts
module.exports = {
  generateLinkTransaction,
  generatePriceFeedTransaction,
  checkContractStatus,
  CONTRACT_CONFIG
};

// Run the main function if this script is executed directly
if (require.main === module) {
  main().catch((error) => {
    console.error("❌ Script failed:", error);
    process.exitCode = 1;
  });
} 