const { ethers } = require("hardhat");

async function main() {
  console.log("🔍 Checking reputation scores on blockchain...");
  
  // Load deployment info
  const fs = require('fs');
  const deploymentInfo = JSON.parse(fs.readFileSync('deployment.json', 'utf8'));
  
  const reputationAddress = deploymentInfo.contracts.reputation;
  const paymentRouterAddress = deploymentInfo.contracts.paymentRouter;
  
  console.log("📋 Contract Addresses:");
  console.log("   Reputation:", reputationAddress);
  console.log("   PaymentRouter:", paymentRouterAddress);
  
  // Get contract instances
  const Reputation = await ethers.getContractFactory("Reputation");
  const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
  
  const reputation = Reputation.attach(reputationAddress);
  const paymentRouter = PaymentRouter.attach(paymentRouterAddress);
  
  // Get signers
  const [deployer, agent1, client] = await ethers.getSigners();
  
  console.log("\n👥 Accounts:");
  console.log("   Deployer:", deployer.address);
  console.log("   Agent:", agent1.address);
  console.log("   Client:", client.address);
  
  try {
    // Check agent info from Reputation contract
    console.log("\n📊 Reputation Contract - Agent Info:");
    const agentInfo = await reputation.getAgentInfo(agent1.address);
    console.log("   Total Tasks:", agentInfo.totalTasks.toString());
    console.log("   Successful Tasks:", agentInfo.successfulTasks.toString());
    console.log("   Total Accuracy:", agentInfo.totalAccuracy.toString());
    console.log("   Last Update Time:", new Date(agentInfo.lastUpdateTime * 1000).toISOString());
    console.log("   Reputation Score:", agentInfo.reputationScore.toString());
    console.log("   Is Active:", agentInfo.isActive);
    
    // Check agent profile from PaymentRouter
    console.log("\n💳 PaymentRouter Contract - Agent Profile:");
    const agentProfile = await paymentRouter.getAgentProfile(agent1.address);
    console.log("   Total Earnings:", ethers.formatEther(agentProfile.totalEarnings), "ETH");
    console.log("   Completed Tasks:", agentProfile.completedTasks.toString());
    console.log("   Average Rating:", agentProfile.averageRating.toString());
    console.log("   Is Active:", agentProfile.isActive);
    console.log("   Minimum Price:", ethers.formatEther(agentProfile.minimumPrice), "ETH");
    
    // Check task details
    console.log("\n📋 Task Details:");
    const task = await paymentRouter.getTask(1);
    console.log("   Task ID:", task.taskId.toString());
    console.log("   Agent:", task.agentAddress);
    console.log("   Client:", task.clientAddress);
    console.log("   Payment Amount:", ethers.formatEther(task.paymentAmount), "ETH");
    console.log("   Task Description:", task.taskDescription);
    console.log("   Deadline:", new Date(task.deadline * 1000).toISOString());
    console.log("   Is Completed:", task.isCompleted);
    console.log("   Is Paid:", task.isPaid);
    console.log("   Accuracy:", task.accuracy.toString());
    console.log("   Result Metadata:", task.resultMetadata);
    
    // Check contract statistics
    console.log("\n📈 Contract Statistics:");
    const stats = await paymentRouter.getTaskStatistics();
    console.log("   Total Tasks:", stats.totalTasks.toString());
    console.log("   Completed Tasks:", stats.completedTasks.toString());
    console.log("   Total Payments:", ethers.formatEther(stats.totalPayments), "ETH");
    
    // Check contract balances
    console.log("\n💰 Contract Balances:");
    const reputationBalance = await ethers.provider.getBalance(reputationAddress);
    const paymentRouterBalance = await ethers.provider.getBalance(paymentRouterAddress);
    console.log("   Reputation Contract:", ethers.formatEther(reputationBalance), "ETH");
    console.log("   PaymentRouter Contract:", ethers.formatEther(paymentRouterBalance), "ETH");
    
    console.log("\n🎉 Reputation check completed successfully!");
    
  } catch (error) {
    console.error("❌ Error checking reputation:", error);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Reputation check failed:", error);
    process.exit(1);
  }); 