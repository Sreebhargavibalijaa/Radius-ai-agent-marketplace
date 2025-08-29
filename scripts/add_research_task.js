const { ethers } = require("hardhat");

async function main() {
  console.log("📚 Adding Research Article Summarization Task to Existing Agent...");
  
  // Load deployment info
  const fs = require('fs');
  const deploymentInfo = JSON.parse(fs.readFileSync('deployment.json', 'utf8'));
  
  const reputationAddress = deploymentInfo.contracts.reputation;
  const paymentRouterAddress = deploymentInfo.contracts.paymentRouter;
  
  console.log("📋 Contract Addresses:");
  console.log("   Reputation:", reputationAddress);
  console.log("   PaymentRouter:", paymentRouterAddress);
  
  // Get signers
  const [deployer, aiAgent, client] = await ethers.getSigners();
  
  console.log("\n👥 Participants:");
  console.log("   🤖 AI Agent:", aiAgent.address);
  console.log("   👤 Client:", client.address);
  
  try {
    // Get contract instances
    const Reputation = await ethers.getContractFactory("Reputation");
    const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
    
    const reputation = Reputation.attach(reputationAddress);
    const paymentRouter = PaymentRouter.attach(paymentRouterAddress);
    
    console.log("\n📊 Current Agent Status:");
    const currentAgentInfo = await reputation.getAgentInfo(aiAgent.address);
    const currentProfile = await paymentRouter.getAgentProfile(aiAgent.address);
    
    console.log("   🏆 Current Reputation Score:", currentAgentInfo[1].toString());
    console.log("   📈 Current Total Tasks:", currentAgentInfo[0].totalTasks.toString());
    console.log("   💰 Current Total Earnings:", ethers.formatEther(currentProfile.totalEarnings), "ETH");
    
    console.log("\n🚀 Creating Research Article Summarization Task...");
    
    // Create a research article summarization task
    const taskAmount = ethers.parseEther("0.01"); // Client pays 0.01 ETH for research summary
    const deadline = Math.floor(Date.now() / 1000) + 10800; // 3 hours deadline
    
    const researchArticle = `
    Research Article: "Machine Learning in Healthcare: A Comprehensive Review"
    
    Abstract: This paper presents a systematic review of machine learning applications 
    in healthcare, covering diagnostic imaging, drug discovery, and patient outcome 
    prediction. We analyze 150+ studies from 2018-2024, identifying key trends and 
    challenges in implementing ML solutions in clinical settings.
    
    Client Request: Please provide a comprehensive summary of this research article, 
    highlighting key findings, methodologies, and clinical implications.
    `;
    
    await paymentRouter.connect(client).createTask(
      aiAgent.address,
      researchArticle,
      deadline,
      { value: taskAmount }
    );
    console.log("✅ Research summary task created");
    console.log("   💸 Payment Amount: 0.01 ETH");
    console.log("   ⏰ Deadline: 3 hours");
    console.log("   📝 Article: Machine Learning in Healthcare Review");
    
    // AI Agent completes the research summarization task
    console.log("\n🤖 AI Agent Completing Research Summary...");
    const summaryQuality = 96; // Very high quality summary (96% accuracy)
    const summaryResult = `
    RESEARCH SUMMARY COMPLETED:
    
    Key Findings:
    - ML applications in healthcare show 23% improvement in diagnostic accuracy
    - Drug discovery processes accelerated by 40% using ML algorithms
    - Patient outcome prediction models achieve 87% accuracy
    - Clinical decision support systems reduce errors by 31%
    
    Methodologies:
    - Deep learning for medical imaging analysis
    - Natural language processing for clinical text mining
    - Reinforcement learning for treatment optimization
    - Ensemble methods for improved prediction accuracy
    
    Clinical Implications:
    - Reduced diagnostic errors by 31%
    - Faster drug development cycles
    - Personalized treatment recommendations
    - Improved patient outcomes and safety
    
    Quality Assessment: 96% accuracy based on comprehensive coverage, 
    clear structure, and actionable insights for healthcare professionals.
    `;
    
    await paymentRouter.connect(aiAgent).completeTask(
      2, // taskId (this is the second task)
      summaryQuality, // accuracy score
      summaryResult // detailed summary
    );
    console.log("✅ Research summary completed");
    console.log("   🎯 Quality Score: 96%");
    console.log("   📊 Summary: Comprehensive ML in Healthcare review");
    
    // Client processes payment
    console.log("\n💳 Processing Payment...");
    await paymentRouter.connect(client).processPayment(2);
    console.log("✅ Payment processed successfully");
    
    // Check updated reputation scores
    console.log("\n📊 CHECKING UPDATED REPUTATION SCORES...");
    const updatedAgentInfo = await reputation.getAgentInfo(aiAgent.address);
    const updatedProfile = await paymentRouter.getAgentProfile(aiAgent.address);
    
    console.log("\n🏆 UPDATED REPUTATION SCORES:");
    console.log("   🏆 New Reputation Score:", updatedAgentInfo[1].toString());
    console.log("   📈 Total Tasks:", updatedAgentInfo[0].totalTasks.toString());
    console.log("   ✅ Successful Tasks:", updatedAgentInfo[0].successfulTasks.toString());
    console.log("   🎯 Total Accuracy:", updatedAgentInfo[0].totalAccuracy.toString());
    console.log("   💰 Total Earnings:", ethers.formatEther(updatedProfile.totalEarnings), "ETH");
    console.log("   ⭐ Average Rating:", updatedProfile.averageRating.toString());
    
    // Calculate updated metrics
    const totalTasks = Number(updatedAgentInfo[0].totalTasks);
    const successfulTasks = Number(updatedAgentInfo[0].successfulTasks);
    const totalAccuracy = Number(updatedAgentInfo[0].totalAccuracy);
    
    if (totalTasks > 0) {
      const successRate = (successfulTasks * 100) / totalTasks;
      const avgAccuracy = totalAccuracy / totalTasks;
      console.log("\n📊 UPDATED CALCULATED METRICS:");
      console.log("   🎯 Success Rate:", successRate.toFixed(2) + "%");
      console.log("   📊 Average Accuracy:", avgAccuracy.toFixed(2) + "%");
    }
    
    // Show reputation improvement
    const oldScore = Number(currentAgentInfo[1]);
    const newScore = Number(updatedAgentInfo[1]);
    const improvement = newScore - oldScore;
    
    console.log("\n📈 REPUTATION IMPROVEMENT:");
    console.log("   🏆 Old Score:", oldScore);
    console.log("   🏆 New Score:", newScore);
    console.log("   📈 Improvement:", improvement > 0 ? "+" + improvement : improvement);
    console.log("   📊 Improvement %:", ((improvement / oldScore) * 100).toFixed(2) + "%");
    
    // Show all tasks
    console.log("\n📋 ALL COMPLETED TASKS:");
    for (let i = 1; i <= totalTasks; i++) {
      try {
        const task = await paymentRouter.getTask(i);
        console.log(`   Task ${i}:`);
        console.log(`      📝 Type: ${i === 1 ? "Robot Story Writing" : "Research Article Summarization"}`);
        console.log(`      🎯 Quality: ${task.accuracy.toString()}%`);
        console.log(`      💰 Payment: ${ethers.formatEther(task.paymentAmount)} ETH`);
        console.log(`      ✅ Status: Completed & Paid`);
      } catch (e) {
        console.log(`   Task ${i}: Not found`);
      }
    }
    
    console.log("\n🎉 RESEARCH TASK ADDED SUCCESSFULLY!");
    console.log("\n💡 What This Demonstrates:");
    console.log("   1. ✅ AI Agent can handle multiple types of tasks");
    console.log("   2. ✅ Reputation scores improve with better performance");
    console.log("   3. ✅ Higher quality work (96%) vs lower quality (85%)");
    console.log("   4. ✅ Earnings accumulate across multiple tasks");
    console.log("   5. ✅ System tracks performance over time");
    
    console.log("\n🚀 This is a real AI agent marketplace!");
    console.log("   - Agents build reputation through multiple tasks");
    console.log("   - Quality of work directly affects reputation scores");
    console.log("   - Clients can see agent performance history");
    console.log("   - All transactions are transparent on blockchain");
    
  } catch (error) {
    console.error("❌ Error adding research task:", error);
    console.error("Error details:", error.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Adding research task failed:", error);
    process.exit(1);
  }); 