const { ethers } = require("hardhat");

async function main() {
  console.log("🔍 Reading reputation scores from blockchain...");
  
  // Load deployment info
  const fs = require('fs');
  const deploymentInfo = JSON.parse(fs.readFileSync('deployment.json', 'utf8'));
  
  const reputationAddress = deploymentInfo.contracts.reputation;
  const paymentRouterAddress = deploymentInfo.contracts.paymentRouter;
  
  console.log("📋 Contract Addresses:");
  console.log("   Reputation:", reputationAddress);
  console.log("   PaymentRouter:", paymentRouterAddress);
  
  // Get signers
  const [deployer, agent1, client] = await ethers.getSigners();
  
  console.log("\n👥 Accounts:");
  console.log("   Deployer:", deployer.address);
  console.log("   Agent:", agent1.address);
  console.log("   Client:", client.address);
  
  try {
    // Get contract instances with proper ABI
    const Reputation = await ethers.getContractFactory("Reputation");
    const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
    
    const reputation = Reputation.attach(reputationAddress);
    const paymentRouter = PaymentRouter.attach(paymentRouterAddress);
    
    console.log("\n📊 READING REPUTATION SCORES...");
    
    // Read agent info from Reputation contract
    console.log("\n1️⃣ Reputation Contract - Agent Metrics:");
    const agentInfo = await reputation.getAgentInfo(agent1.address);
    
    // The function returns (metrics, reputationScore, isActive)
    const metrics = agentInfo[0];  // First return value is the struct
    const reputationScore = agentInfo[1];  // Second return value
    const isActive = agentInfo[2];  // Third return value
    
    console.log("   📈 Agent Metrics:");
    console.log("      Total Tasks:", metrics.totalTasks.toString());
    console.log("      Successful Tasks:", metrics.successfulTasks.toString());
    console.log("      Total Accuracy:", metrics.totalAccuracy.toString());
    console.log("      Last Update Time:", new Date(Number(metrics.lastUpdateTime) * 1000).toISOString());
    console.log("      Reputation Score:", metrics.reputationScore.toString());
    console.log("      Is Active:", metrics.isActive);
    
    console.log("   🏆 Direct Reputation Score:", reputationScore.toString());
    console.log("   ✅ Is Active:", isActive);
    
    // Calculate success rate and average accuracy
    if (Number(metrics.totalTasks) > 0) {
      const successRate = (Number(metrics.successfulTasks) * 100) / Number(metrics.totalTasks);
      const avgAccuracy = Number(metrics.totalAccuracy) / Number(metrics.totalTasks);
      console.log("   📊 Calculated Metrics:");
      console.log("      Success Rate:", successRate.toFixed(2) + "%");
      console.log("      Average Accuracy:", avgAccuracy.toFixed(2) + "%");
    }
    
    // Read agent profile from PaymentRouter
    console.log("\n2️⃣ PaymentRouter Contract - Agent Profile:");
    const agentProfile = await paymentRouter.getAgentProfile(agent1.address);
    console.log("   💰 Total Earnings:", ethers.formatEther(agentProfile.totalEarnings), "ETH");
    console.log("   📋 Completed Tasks:", agentProfile.completedTasks.toString());
    console.log("   ⭐ Average Rating:", agentProfile.averageRating.toString());
    console.log("   ✅ Is Active:", agentProfile.isActive);
    console.log("   💵 Minimum Price:", ethers.formatEther(agentProfile.minimumPrice), "ETH");
    
    // Read task details
    console.log("\n3️⃣ Task Details:");
    const task = await paymentRouter.getTask(1);
    console.log("   🆔 Task ID:", task.taskId.toString());
    console.log("   🤖 Agent:", task.agentAddress);
    console.log("   👤 Client:", task.clientAddress);
    console.log("   💸 Payment Amount:", ethers.formatEther(task.paymentAmount), "ETH");
    console.log("   📝 Description:", task.taskDescription);
    console.log("   ⏰ Deadline:", new Date(Number(task.deadline) * 1000).toISOString());
    console.log("   ✅ Completed:", task.isCompleted);
    console.log("   💳 Paid:", task.isPaid);
    console.log("   🎯 Accuracy:", task.accuracy.toString());
    console.log("   📋 Metadata:", task.resultMetadata);
    
    // Check if there are more tasks
    console.log("\n4️⃣ Checking for more tasks...");
    try {
      const task2 = await paymentRouter.getTask(2);
      if (task2.taskId > 0) {
        console.log("   📋 Task 2 found!");
        console.log("      ID:", task2.taskId.toString());
        console.log("      Agent:", task2.agentAddress);
        console.log("      Completed:", task2.isCompleted);
      } else {
        console.log("   📋 Only 1 task found");
      }
    } catch (e) {
      console.log("   📋 Only 1 task exists");
    }
    
    console.log("\n🎉 REPUTATION SCORES READ SUCCESSFULLY!");
    console.log("\n💡 Summary:");
    console.log("   Agent:", agent1.address);
    console.log("   Reputation Score:", reputationScore.toString());
    console.log("   Total Tasks:", metrics.totalTasks.toString());
    console.log("   Success Rate:", metrics.totalTasks > 0 ? ((Number(metrics.successfulTasks) * 100) / Number(metrics.totalTasks)).toFixed(2) + "%" : "N/A");
    console.log("   Average Accuracy:", metrics.totalTasks > 0 ? (Number(metrics.totalAccuracy) / Number(metrics.totalTasks)).toFixed(2) + "%" : "N/A");
    
  } catch (error) {
    console.error("❌ Error reading reputation scores:", error);
    console.error("Error details:", error.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Script failed:", error);
    process.exit(1);
  }); 