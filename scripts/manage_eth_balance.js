const { ethers } = require("hardhat");

// Your client wallet address
const CLIENT_WALLET_ADDRESS = "0xaae4ea500f0b7be895a3239bbafd71e14052e0f6";

// Updated pricing and gas management settings
const TASK_SETTINGS = {
  pricePerTask: ethers.parseEther("0.000001"), // New price: 0.000001 ETH per task
  gasPerTask: ethers.parseEther("0.000002"),   // Estimated gas per task: 0.000002 ETH
  totalCostPerTask: ethers.parseEther("0.000003") // Price + Gas = 0.000003 ETH total
};

const GAS_SETTINGS = {
  targetBalance: ethers.parseEther("0.00001"),  // Keep 0.00001 ETH for operations
  maxBalance: ethers.parseEther("0.0001"),      // Max balance before reducing
  burnAmount: ethers.parseEther("0.00005")      // Amount to burn per transaction
};

async function main() {
  console.log("💰 Managing ETH Balance for Client Wallet");
  console.log("=" .repeat(50));
  
  const [signer] = await ethers.getSigners();
  console.log("👤 Current signer:", signer.address);
  console.log("🎯 Target client wallet:", CLIENT_WALLET_ADDRESS);
  
  // Check network
  const network = await ethers.provider.getNetwork();
  console.log("🌐 Network Chain ID:", network.chainId);
  
  // Check current ETH balance
  const currentBalance = await ethers.provider.getBalance(signer.address);
  console.log("💰 Current ETH Balance:", ethers.formatEther(currentBalance), "ETH");
  
  // Show task pricing information
  showTaskPricing(currentBalance);
  
  // Check if we can create tasks
  if (currentBalance >= TASK_SETTINGS.totalCostPerTask) {
    const maxTasks = Number(currentBalance / TASK_SETTINGS.totalCostPerTask);
    console.log(`\n✅ You can create up to ${maxTasks} tasks with current balance!`);
    
    if (currentBalance > GAS_SETTINGS.maxBalance) {
      console.log("\n🔥 ETH balance too high! Reducing balance...");
      await reduceEthBalance(signer, currentBalance);
    }
  } else {
    console.log("\n❌ ETH balance too low for creating tasks");
    console.log(`💡 Need at least ${ethers.formatEther(TASK_SETTINGS.totalCostPerTask)} ETH per task`);
    console.log("💡 Please get more testnet ETH from faucet");
  }
  
  // Show balance management options
  showBalanceManagementOptions();
}

function showTaskPricing(currentBalance) {
  console.log("\n📋 Task Pricing Information:");
  console.log("=" .repeat(35));
  console.log(`💰 Price per Task: ${ethers.formatEther(TASK_SETTINGS.pricePerTask)} ETH`);
  console.log(`🔥 Estimated Gas per Task: ${ethers.formatEther(TASK_SETTINGS.gasPerTask)} ETH`);
  console.log(`💸 Total Cost per Task: ${ethers.formatEther(TASK_SETTINGS.totalCostPerTask)} ETH`);
  
  if (currentBalance >= TASK_SETTINGS.totalCostPerTask) {
    const maxTasks = Number(currentBalance / TASK_SETTINGS.totalCostPerTask);
    console.log(`📊 With current balance (${ethers.formatEther(currentBalance)} ETH):`);
    console.log(`   🎯 Can create: ${maxTasks} tasks`);
    console.log(`   💰 Remaining after ${maxTasks} tasks: ${ethers.formatEther(currentBalance - (TASK_SETTINGS.totalCostPerTask * BigInt(maxTasks)))} ETH`);
  }
}

async function reduceEthBalance(signer, currentBalance) {
  try {
    console.log("   📊 Current balance:", ethers.formatEther(currentBalance), "ETH");
    console.log("   🎯 Target balance:", ethers.formatEther(GAS_SETTINGS.targetBalance), "ETH");
    
    // Calculate how much to burn
    const excessBalance = currentBalance - GAS_SETTINGS.targetBalance;
    const burnAmount = excessBalance > GAS_SETTINGS.burnAmount ? GAS_SETTINGS.burnAmount : excessBalance;
    
    console.log(`   🔥 Burning ${ethers.formatEther(burnAmount)} ETH...`);
    
    // Create a transaction to burn ETH (send to zero address with data)
    const tx = await signer.sendTransaction({
      to: "0x0000000000000000000000000000000000000000", // Zero address
      value: burnAmount,
      data: "0x", // Empty data
      gasLimit: 21000 // Standard transfer gas
    });
    
    console.log("   ⏳ Transaction sent! Hash:", tx.hash);
    console.log("   🔍 Waiting for confirmation...");
    
    const receipt = await tx.wait();
    console.log("   ✅ Transaction confirmed!");
    console.log("   📊 Gas used:", receipt.gasUsed.toString());
    
    // Check new balance
    const newBalance = await ethers.provider.getBalance(signer.address);
    console.log("   💰 New ETH Balance:", ethers.formatEther(newBalance), "ETH");
    
    // Show explorer link
    console.log("   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + receipt.hash);
    
    return receipt.hash;
    
  } catch (error) {
    console.log("   ❌ Error reducing ETH balance:", error.message);
    return null;
  }
}

async function createDummyTask(signer) {
  console.log("\n📝 Creating Dummy Task to Consume Gas...");
  
  try {
    // Create a simple transaction that consumes gas
    const tx = await signer.sendTransaction({
      to: signer.address, // Send to self
      value: 0, // No value transfer
      data: "0x12345678", // Some data to consume gas
      gasLimit: 50000 // Higher gas limit for data transaction
    });
    
    console.log("   ✅ Dummy task created! Hash:", tx.hash);
    console.log("   ⏳ Waiting for confirmation...");
    
    const receipt = await tx.wait();
    console.log("   🎯 Task completed!");
    console.log("   📊 Gas used:", receipt.gasUsed.toString());
    
    // Check new balance
    const newBalance = await ethers.provider.getBalance(signer.address);
    console.log("   💰 New ETH Balance:", ethers.formatEther(newBalance), "ETH");
    
    return receipt.hash;
    
  } catch (error) {
    console.log("   ❌ Error creating dummy task:", error.message);
    return null;
  }
}

function showBalanceManagementOptions() {
  console.log("\n📋 ETH Balance Management Options:");
  console.log("=" .repeat(40));
  
  console.log("1. 🔥 Reduce Balance:");
  console.log("   npx hardhat run scripts/manage_eth_balance.js --network radius_testnet");
  
  console.log("\n2. 📝 Create Dummy Task (0.000001 ETH):");
  console.log("   npx hardhat run scripts/create_dummy_task.js --network radius_testnet");
  
  console.log("\n3. 📊 Check Balance:");
  console.log("   npx hardhat run scripts/check_balance.js --network radius_testnet");
  
  console.log("\n4. 🎯 Task Creation Strategy:");
  console.log("   - Each task costs 0.000001 ETH + gas");
  console.log("   - Total cost per task: ~0.000003 ETH");
  console.log("   - Keep balance around 0.00001 ETH");
  console.log("   - Run balance management before creating tasks");
  
  console.log("\n💡 New Pricing Benefits:");
  console.log("   - Much more affordable task creation");
  console.log("   - Better balance management");
  console.log("   - More tasks can be created with same ETH");
}

// Export functions for use in other scripts
module.exports = {
  reduceEthBalance,
  TASK_SETTINGS,
  GAS_SETTINGS,
  CLIENT_WALLET_ADDRESS
};

// Run the main function if this script is executed directly
if (require.main === module) {
  main().catch((error) => {
    console.error("❌ Script failed:", error);
    process.exitCode = 1;
  });
} 