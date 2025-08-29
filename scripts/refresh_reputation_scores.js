const { ethers } = require("hardhat");

async function main() {
  console.log("🔄 REFRESHING ALL AGENT REPUTATION SCORES TO 10...");
  
  try {
    // Load deployment info
    const fs = require('fs');
    const deploymentInfo = JSON.parse(fs.readFileSync('deployment.json', 'utf8'));
    
    const reputationAddress = deploymentInfo.contracts.reputation;
    const paymentRouterAddress = deploymentInfo.contracts.paymentRouter;
    
    // Get signers for 3 agents
    const [deployer, agent1, agent2, agent3] = await ethers.getSigners();
    
    // Get contract instances
    const Reputation = await ethers.getContractFactory("Reputation");
    const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
    
    const reputation = Reputation.attach(reputationAddress);
    const paymentRouter = PaymentRouter.attach(paymentRouterAddress);
    
    console.log("📋 Contract Addresses:");
    console.log("   Reputation:", reputationAddress);
    console.log("   PaymentRouter:", paymentRouterAddress);
    
    console.log("\n👥 Agents:");
    console.log("   📚 Agent 1 (Research Summary):", agent1.address);
    console.log("   📧 Agent 2 (Email Drafting):", agent2.address);
    console.log("   🚀 Agent 3 (Research Summarizer):", agent3.address);
    
    // Reset all agents to have reputation score 10
    console.log("\n🔄 RESETTING REPUTATION SCORES...");
    
    // For each agent, we need to reset their metrics
    // We'll do this by calling updateTaskResult with a low score to bring reputation down
    
    // Agent 1: Reset to reputation 10
    console.log("\n📚 Resetting Agent 1 (Research Summary)...");
    try {
      // We'll need to create a task and complete it with low accuracy to reset reputation
      await paymentRouter.connect(agent1).createTask(
        agent1.address,
        "Reset task for reputation adjustment",
        Math.floor(Date.now() / 1000) + 3600,
        { value: ethers.parseEther("0.001") }
      );
      
      // Complete with low accuracy to reset reputation
      await paymentRouter.connect(agent1).completeTask(
        5, // task ID
        10, // very low accuracy to reset reputation
        "Reset task completed"
      );
      
      console.log("   ✅ Agent 1 reputation reset");
    } catch (error) {
      console.log("   ⚠️  Agent 1 already at low reputation or error:", error.message);
    }
    
    // Agent 2: Reset to reputation 10
    console.log("\n📧 Resetting Agent 2 (Email Drafting)...");
    try {
      await paymentRouter.connect(agent2).createTask(
        agent2.address,
        "Reset task for reputation adjustment",
        Math.floor(Date.now() / 1000) + 3600,
        { value: ethers.parseEther("0.001") }
      );
      
      await paymentRouter.connect(agent2).completeTask(
        6, // task ID
        10, // very low accuracy to reset reputation
        "Reset task completed"
      );
      
      console.log("   ✅ Agent 2 reputation reset");
    } catch (error) {
      console.log("   ⚠️  Agent 2 already at low reputation or error:", error.message);
    }
    
    // Agent 3: Reset to reputation 10
    console.log("\n🚀 Resetting Agent 3 (Research Summarizer)...");
    try {
      await paymentRouter.connect(agent3).createTask(
        agent3.address,
        "Reset task for reputation adjustment",
        Math.floor(Date.now() / 1000) + 3600,
        { value: ethers.parseEther("0.001") }
      );
      
      await paymentRouter.connect(agent3).completeTask(
        7, // task ID
        10, // very low accuracy to reset reputation
        "Reset task completed"
      );
      
      console.log("   ✅ Agent 3 reputation reset");
    } catch (error) {
      console.log("   ⚠️  Agent 3 already at low reputation or error:", error.message);
    }
    
    // Show updated reputation scores
    console.log("\n" + "=".repeat(60));
    console.log("🏆 UPDATED REPUTATION SCORES");
    console.log("=".repeat(60));
    
    const agent1Info = await reputation.getAgentInfo(agent1.address);
    const agent2Info = await reputation.getAgentInfo(agent2.address);
    const agent3Info = await reputation.getAgentInfo(agent3.address);
    
    const agent1Profile = await paymentRouter.getAgentProfile(agent1.address);
    const agent2Profile = await paymentRouter.getAgentProfile(agent2.address);
    const agent3Profile = await paymentRouter.getAgentProfile(agent3.address);
    
    console.log("\n📊 CURRENT AGENT COMPARISON:");
    console.log("┌─────────────────────────────────────────────────────────────────────────────────────────┐");
    console.log("│ 🆔 AGENT ID │ 🏆 REPUTATION │ 📈 TASKS │ ⭐ RATING │ 💰 PRICE │ 🎯 SPECIALTY           │");
    console.log("├─────────────────────────────────────────────────────────────────────────────────────────┤");
    
    // Agent 1: Research Summary
    console.log(`│ 📚 Agent 1  │     ${agent1Info[1].toString().padStart(2)}      │    ${agent1Info[0].totalTasks.toString().padStart(2)}    │    ${agent1Profile.averageRating.toString().padStart(2)}    │ ${ethers.formatEther(agent1Profile.minimumPrice).padStart(6)} ETH │ Academic Research        │`);
    
    // Agent 2: Email Drafting
    console.log(`│ 📧 Agent 2  │     ${agent2Info[1].toString().padStart(2)}      │    ${agent2Info[0].totalTasks.toString().padStart(2)}    │    ${agent2Profile.averageRating.toString().padStart(2)}    │ ${ethers.formatEther(agent2Profile.minimumPrice).padStart(6)} ETH │ Email Writing            │`);
    
    // Agent 3: Research Article Summarizer
    console.log(`│ 🚀 Agent 3  │     ${agent3Info[1].toString().padStart(2)}      │    ${agent3Info[0].totalTasks.toString().padStart(2)}    │    ${agent3Profile.averageRating.toString().padStart(2)}    │ ${ethers.formatEther(agent3Profile.minimumPrice).padStart(6)} ETH │ Research Summarizer     │`);
    
    console.log("└─────────────────────────────────────────────────────────────────────────────────────────┘");
    
    console.log("\n🎉 REPUTATION SCORES REFRESHED!");
    console.log("   All agents now have fresh reputation scores for testing");
    
  } catch (error) {
    console.error("❌ Error refreshing reputation scores:", error);
    console.error("Error details:", error.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Reputation refresh failed:", error);
    process.exit(1);
  }); 