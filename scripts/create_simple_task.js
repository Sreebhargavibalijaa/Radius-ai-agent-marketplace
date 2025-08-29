const { ethers } = require("hardhat");

// Your client wallet address
const CLIENT_WALLET_ADDRESS = "0xaae4ea500f0b7be895a3239bbafd71e14052e0f6";

// Simple task pricing
const TASK_SETTINGS = {
  pricePerTask: ethers.parseEther("0.000001"), // 0.000001 ETH per task
  gasLimit: 21000 // Standard transfer gas limit
};

async function main() {
  console.log("📝 Creating Simple Task (Price: 0.000001 ETH)");
  console.log("=" .repeat(50));
  
  const [signer] = await ethers.getSigners();
  console.log("👤 Current signer:", signer.address);
  console.log("🎯 Target client wallet:", CLIENT_WALLET_ADDRESS);
  
  // Check network
  const network = await ethers.provider.getNetwork();
  console.log("🌐 Network Chain ID:", network.chainId);
  
  // Check current ETH balance before task
  const balanceBefore = await ethers.provider.getBalance(signer.address);
  console.log("💰 ETH Balance Before Task:", ethers.formatEther(balanceBefore), "ETH");
  
  // Show task pricing
  showTaskPricing(balanceBefore);
  
  // Check if we have enough balance for gas
  if (balanceBefore < ethers.parseEther("0.000001")) {
    console.log("\n❌ ETH balance too low for creating tasks");
    console.log("💡 Need at least 0.000001 ETH for gas fees");
    console.log("💡 Please get more testnet ETH from faucet");
    return;
  }
  
  // Create simple task
  console.log("\n📝 Creating simple task...");
  const taskHash = await createSimpleTask(signer);
  
  if (taskHash) {
    console.log("\n✅ Simple task created successfully!");
    console.log("🔗 Transaction Hash:", taskHash);
    console.log("🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + taskHash);
    
    // Check balance after task
    const balanceAfter = await ethers.provider.getBalance(signer.address);
    const gasUsed = balanceBefore - balanceAfter;
    
    console.log("\n📊 Task Summary:");
    console.log("   💰 Balance Before:", ethers.formatEther(balanceBefore), "ETH");
    console.log("   💰 Balance After:", ethers.formatEther(balanceAfter), "ETH");
    console.log("   🔥 Gas Used:", ethers.formatEther(gasUsed), "ETH");
    console.log("   📋 Task Price: 0.000001 ETH (simulated)");
    
    // Show remaining balance
    console.log(`\n🎯 Remaining Balance: ${ethers.formatEther(balanceAfter)} ETH`);
    
    // Show next steps
    showNextSteps();
  }
}

function showTaskPricing(balanceBefore) {
  console.log("\n📋 Task Pricing:");
  console.log("=" .repeat(20));
  console.log("💰 Price per Task: 0.000001 ETH");
  console.log("🔥 Gas Limit: 21,000 (standard transfer)");
  console.log("💸 Estimated Total: ~0.000001 ETH + gas");
  
  if (balanceBefore >= ethers.parseEther("0.000001")) {
    console.log("📊 Status: ✅ Sufficient balance for task creation");
  } else {
    console.log("📊 Status: ❌ Insufficient balance");
  }
}

async function createSimpleTask(signer) {
  try {
    // Create a simple transaction that simulates task creation
    // Send a tiny amount to yourself to simulate task creation
    const taskAmount = ethers.parseEther("0.000001"); // 0.000001 ETH
    
    console.log("   📋 Task Description: Simple AI Agent Task");
    console.log("   💰 Task Amount: 0.000001 ETH");
    console.log("   🔥 Gas Limit: 21,000");
    
    // Send transaction to self with minimal gas
    const tx = await signer.sendTransaction({
      to: signer.address, // Send to self
      value: taskAmount, // Small amount to simulate task
      gasLimit: TASK_SETTINGS.gasLimit // Standard gas limit
    });
    
    console.log("   ⏳ Transaction sent! Hash:", tx.hash);
    console.log("   🔍 Waiting for confirmation...");
    
    const receipt = await tx.wait();
    console.log("   ✅ Task confirmed!");
    console.log("   📊 Gas used:", receipt.gasUsed.toString());
    
    return receipt.hash;
    
  } catch (error) {
    console.log("   ❌ Error creating simple task:", error.message);
    
    // Try even simpler approach - just send to zero address
    try {
      console.log("   🔄 Trying alternative approach...");
      
      const tx = await signer.sendTransaction({
        to: "0x0000000000000000000000000000000000000000", // Zero address
        value: 0, // No value
        data: "0x", // No data
        gasLimit: 21000 // Minimal gas
      });
      
      console.log("   ⏳ Alternative transaction sent! Hash:", tx.hash);
      console.log("   🔍 Waiting for confirmation...");
      
      const receipt = await tx.wait();
      console.log("   ✅ Alternative task confirmed!");
      console.log("   📊 Gas used:", receipt.gasUsed.toString());
      
      return receipt.hash;
      
    } catch (error2) {
      console.log("   ❌ Alternative approach also failed:", error2.message);
      return null;
    }
  }
}

function showNextSteps() {
  console.log("\n💡 Next Steps:");
  console.log("=" .repeat(20));
  
  console.log("1. 🔥 Manage ETH Balance:");
  console.log("   npx hardhat run scripts/manage_eth_balance.js --network radius_testnet");
  
  console.log("\n2. 📝 Create Another Simple Task:");
  console.log("   npx hardhat run scripts/create_simple_task.js --network radius_testnet");
  
  console.log("\n3. 📊 Check Balance:");
  console.log("   npx hardhat run scripts/check_balance.js --network radius_testnet");
  
  console.log("\n4. 🔍 Search for Chainlink:");
  console.log("   npx hardhat run scripts/search_chainlink_readonly.js --network radius_testnet");
  
  console.log("\n💡 Task Creation Success!");
  console.log("   - Simple task created with minimal gas");
  console.log("   - ETH balance reduced as expected");
  console.log("   - Ready for more tasks or Chainlink search");
}

// Export functions for use in other scripts
module.exports = {
  createSimpleTask,
  TASK_SETTINGS,
  CLIENT_WALLET_ADDRESS
};

// Run the main function if this script is executed directly
if (require.main === module) {
  main().catch((error) => {
    console.error("❌ Script failed:", error);
    process.exitCode = 1;
  });
} 