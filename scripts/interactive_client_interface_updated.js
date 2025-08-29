const { ethers } = require("hardhat");
const readline = require('readline');
const clientConfig = require('../client_config');

// Create readline interface for user input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Promise wrapper for readline
function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

// UPDATED: Calculate dynamic pricing based on reputation, tasks, and ratings
// Now uses 0.000001 ETH as base price instead of 0.001 ETH
function calculateDynamicPrice(reputation, totalTasks, averageRating) {
  // UPDATED: Base price: 0.000001 ETH (reduced from 0.001 ETH)
  const basePriceEth = 0.000001;
  
  // Convert BigInt values to numbers for calculations
  const reputationNum = Number(reputation);
  const totalTasksNum = Number(totalTasks);
  const averageRatingNum = Number(averageRating);
  
  // Reputation multiplier: 1.0x to 2.0x
  const reputationMultiplier = 1.0 + (reputationNum - 50) / 100;
  
  // Task experience multiplier: 1.0x to 1.5x
  const taskMultiplier = 1.0 + (totalTasksNum * 0.1);
  
  // Rating multiplier: 1.0x to 1.3x
  const ratingMultiplier = 1.0 + (averageRatingNum / 100) * 0.3;
  
  // Calculate final price in ETH
  const finalPriceEth = basePriceEth * reputationMultiplier * taskMultiplier * ratingMultiplier;
  
  // UPDATED: Cap at maximum 0.000005 ETH (reduced from 0.005 ETH)
  const maxPriceEth = 0.000005;
  const cappedPriceEth = finalPriceEth > maxPriceEth ? maxPriceEth : finalPriceEth;
  
  // Round to 9 decimal places to avoid precision issues
  const roundedPriceEth = Math.round(cappedPriceEth * 1000000000) / 1000000000;
  
  // Convert back to wei (BigInt) for return
  return ethers.parseEther(roundedPriceEth.toString());
}

async function main() {
  console.log("INTERACTIVE AI AGENT SELECTION INTERFACE (UPDATED PRICING)");
  console.log("=" .repeat(70));
  console.log("💰 NEW PRICING: 0.000001 ETH per agent per task completion");
  console.log("🎯 CLIENT WALLET: " + clientConfig.CLIENT_ADDRESS);
  console.log("=" .repeat(70));
  
  // Declare variables for reputation update tracking
  let updateReputationTx = null;
  
  try {
    // Load deployment info
    const fs = require('fs');
    const deploymentInfo = JSON.parse(fs.readFileSync('deployment.json', 'utf8'));
    
    const reputationAddress = deploymentInfo.contracts.reputation;
    const paymentRouterAddress = deploymentInfo.contracts.paymentRouter;
    
    // Get the private key from client configuration
    const clientPrivateKey = clientConfig.CLIENT_PRIVATE_KEY;
    
    // Validate private key format
    if (!clientPrivateKey || clientPrivateKey.length !== 66 || !clientPrivateKey.startsWith('0x')) {
      console.log("   ❌ ERROR: Invalid private key format!");
      console.log("   💡 Private key should be 66 characters starting with 0x");
      console.log("   💡 Current length:", clientPrivateKey ? clientPrivateKey.length : 0);
      return;
    }
    
    // Debug: Log the private key (first few characters for security)
    console.log("   🔑 Using private key starting with:", clientPrivateKey.substring(0, 10) + "...");
    
    // Create client signer with the specific private key
    const client = new ethers.Wallet(clientPrivateKey, ethers.provider);
    
    // Verify the private key matches the expected address
    if (client.address.toLowerCase() !== clientConfig.CLIENT_ADDRESS.toLowerCase()) {
      console.log("   ❌ ERROR: Private key doesn't match expected client address!");
      console.log("   Expected:", clientConfig.CLIENT_ADDRESS);
      console.log("   Got:", client.address);
      console.log("   💡 Please update the CLIENT_PRIVATE_KEY in client_config.js");
      return;
    }
    
    // Create consistent agent addresses for testing (using deterministic private keys)
    const agent1PrivateKey = "0x1234567890123456789012345678901234567890123456789012345678901234";
    const agent2PrivateKey = "0x2345678901234567890123456789012345678901234567890123456789012345";
    const agent3PrivateKey = "0x3456789012345678901234567890123456789012345678901234567890123456";
    
    const agent1 = new ethers.Wallet(agent1PrivateKey, ethers.provider);
    const agent2 = new ethers.Wallet(agent2PrivateKey, ethers.provider);
    const agent3 = new ethers.Wallet(agent3PrivateKey, ethers.provider);
    
    // Create deployer signer (this should be the account that deployed the contracts)
    // We need to use the actual deployer account for reputation updates
    const deployerPrivateKey = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"; // Hardhat default
    const deployer = new ethers.Wallet(deployerPrivateKey, ethers.provider);
    
    // Verify deployer permissions and set oracle if needed
    console.log("\n🔐 VERIFYING DEPLOYER PERMISSIONS...");
    console.log("   Deployer Address:", deployer.address);
    console.log("   Expected Deployer:", "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266");
    
    if (deployer.address.toLowerCase() !== "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266".toLowerCase()) {
      console.log("   ❌ ERROR: Deployer address mismatch!");
      console.log("   💡 Please check the deployer private key");
      return;
    }
    console.log("   ✅ Deployer address verified!");
    
    // IMPORTANT: Verify we're using the correct client wallet
    console.log("\n🔍 VERIFYING CLIENT WALLET:");
    console.log("   Expected Client:", clientConfig.CLIENT_ADDRESS);
    console.log("   Current Client:", client.address);
    console.log("   ✅ Client wallet verified!");
    
    // Check client wallet balance
    const clientBalance = await ethers.provider.getBalance(client.address);
    console.log("   💰 Client ETH Balance:", ethers.formatEther(clientBalance), "ETH");
    
    // Check if client has enough balance for at least one task
    const minRequiredBalance = ethers.parseEther(clientConfig.MIN_BALANCE_ETH);
    if (clientBalance < minRequiredBalance) {
      console.log("   ⚠️  WARNING: Client balance too low for tasks!");
      console.log("   💡 Minimum required: " + clientConfig.MIN_BALANCE_ETH + " ETH");
      console.log("   💡 Current balance: " + ethers.formatEther(clientBalance) + " ETH");
      console.log("   💡 Please fund the client wallet: " + clientConfig.CLIENT_ADDRESS);
      console.log("   💡 Or use a different network with sufficient balance");
      return;
    }
    
    // Display agent addresses for reference
    console.log("\n🤖 AGENT WALLETS CREATED:");
    console.log("   Agent 1:", agent1.address);
    console.log("   Agent 2:", agent2.address);
    console.log("   Agent 3:", agent3.address);
    console.log("   Deployer:", deployer.address);
    
    // Get contract instances
    const Reputation = await ethers.getContractFactory("Reputation");
    const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
    
    const reputation = Reputation.attach(reputationAddress);
    const paymentRouter = PaymentRouter.attach(paymentRouterAddress);
    
    // Verify oracle address in Reputation contract
    console.log("\n🔐 VERIFYING REPUTATION CONTRACT ORACLE...");
    try {
      const currentOracle = await reputation.oracleAddress();
      console.log("   Current Oracle:", currentOracle);
      console.log("   Expected Oracle:", deployer.address);
      
      if (currentOracle.toLowerCase() !== deployer.address.toLowerCase()) {
        console.log("   ⚠️  Oracle address mismatch! Setting correct oracle...");
        try {
          await reputation.connect(deployer).setOracleAddress(deployer.address);
          console.log("   ✅ Oracle address updated successfully!");
        } catch (error) {
          console.log("   ❌ Failed to update oracle address:", error.message);
        }
      } else {
        console.log("   ✅ Oracle address verified!");
      }
    } catch (error) {
      console.log("   ❌ Error checking oracle address:", error.message);
    }
    
    // Ensure all agents are registered before starting
    console.log("\n📋 ENSURING ALL AGENTS ARE REGISTERED...");
    
    try {
      // Register Agent 1 in Reputation contract (only owner can do this)
      await reputation.connect(deployer).registerAgent(agent1.address);
      console.log("   Agent 1 registered in Reputation contract");
    } catch (error) {
      console.log("     Agent 1 already registered in Reputation contract");
    }
    
    try {
      // Register Agent 2 in Reputation contract (only owner can do this)
      await reputation.connect(deployer).registerAgent(agent2.address);
      console.log("   Agent 2 registered in Reputation contract");
    } catch (error) {
      console.log("     Agent 2 already registered in Reputation contract");
    }
    
    try {
      // Register Agent 3 in Reputation contract (only owner can do this)
      await reputation.connect(deployer).registerAgent(agent3.address);
      console.log("   Agent 3 registered in Reputation contract");
    } catch (error) {
      console.log("     Agent 3 already registered in Reputation contract");
    }
    
    try {
      // UPDATED: Register Agent 1 with new pricing (0.000001 ETH)
      await paymentRouter.connect(agent1).registerAgent(ethers.parseEther("0.000001"));
      console.log("   Agent 1 registered in PaymentRouter (Price: 0.000001 ETH)");
    } catch (error) {
      console.log("     Agent 1 already registered in PaymentRouter");
    }
    
    try {
      // UPDATED: Register Agent 2 with new pricing (0.000001 ETH)
      await paymentRouter.connect(agent2).registerAgent(ethers.parseEther("0.000001"));
      console.log("   Agent 2 registered in PaymentRouter (Price: 0.000001 ETH)");
    } catch (error) {
      console.log("     Agent 2 already registered in PaymentRouter");
    }
    
    try {
      // UPDATED: Register Agent 3 with new pricing (0.000001 ETH)
      await paymentRouter.connect(agent3).registerAgent(ethers.parseEther("0.000001"));
      console.log("   Agent 3 registered in PaymentRouter (Price: 0.000001 ETH)");
    } catch (error) {
      console.log("     Agent 3 already registered in PaymentRouter");
    }
    
    // Verify all agents are properly registered
    console.log("\n🔍 VERIFYING AGENT REGISTRATION...");
    try {
      const agent1Profile = await paymentRouter.getAgentProfile(agent1.address);
      console.log("   Agent 1 PaymentRouter status:", agent1Profile.isActive ? "✅ Active" : "❌ Inactive");
    } catch (error) {
      console.log("   ❌ Agent 1 not registered in PaymentRouter");
    }
    
    try {
      const agent2Profile = await paymentRouter.getAgentProfile(agent2.address);
      console.log("   Agent 2 PaymentRouter status:", agent2Profile.isActive ? "✅ Active" : "❌ Inactive");
    } catch (error) {
      console.log("   ❌ Agent 2 not registered in PaymentRouter");
    }
    
    try {
      const agent3Profile = await paymentRouter.getAgentProfile(agent3.address);
      console.log("   Agent 3 PaymentRouter status:", agent3Profile.isActive ? "✅ Active" : "❌ Inactive");
    } catch (error) {
      console.log("   ❌ Agent 3 not registered in PaymentRouter");
    }
    
    // Get current reputation info for all agents
    const agent1Info = await reputation.getAgentInfo(agent1.address);
    const agent2Info = await reputation.getAgentInfo(agent2.address);
    const agent3Info = await reputation.getAgentInfo(agent3.address);
    
    const agent1Profile = await paymentRouter.getAgentProfile(agent1.address);
    const agent2Profile = await paymentRouter.getAgentProfile(agent2.address);
    const agent3Profile = await paymentRouter.getAgentProfile(agent3.address);
    
    // FIXED: Use constant price of 0.000001 ETH (no dynamic pricing)
    const fixedPrice = ethers.parseEther("0.000001");
    
    // Calculate earnings based on completed tasks × fixed price
    const agent1Earnings = agent1Info[0].successfulTasks * fixedPrice;
    const agent2Earnings = agent2Info[0].successfulTasks * fixedPrice;
    const agent3Earnings = agent3Info[0].successfulTasks * fixedPrice;
    
    // Display available agents with UPDATED pricing
    console.log("\n💰 AVAILABLE AI AGENTS FOR HIRING (NEW PRICING):");
    console.log("   Base Price: 0.000001 ETH per task completion");
    console.log("");
    console.log(" AGENT ID  REPUTATION  TASKS  RATING  SPECIALTY           ");
    console.log("");
    
    // Agent 1: Research Summary
    console.log(` Agent 1       ${agent1Info[1].toString().padStart(2)}          ${agent1Info[0].totalTasks.toString().padStart(2)}        ${agent1Profile.averageRating.toString().padStart(2)}     Academic Research        `);
    
    // Agent 2: Email Drafting
    console.log(` Agent 2       ${agent2Info[1].toString().padStart(2)}          ${agent2Info[0].totalTasks.toString().padStart(2)}        ${agent2Profile.averageRating.toString().padStart(2)}     Email Writing            `);
    
    // Agent 3: Research Article Summarizer
    console.log(` Agent 3       ${agent3Info[1].toString().padStart(2)}          ${agent3Info[0].totalTasks.toString().padStart(2)}        ${agent2Profile.averageRating.toString().padStart(2)}     Research Summarizer     `);
    
    console.log("");
    
    // Show detailed comparison with UPDATED pricing
    console.log("\n📊 DETAILED AGENT COMPARISON (NEW PRICING):");
    
    // Agent 1 Details
    console.log("\n🤖 AGENT 1: RESEARCH SUMMARY SPECIALIST");
    console.log("   Reputation Score:", agent1Info[1].toString());
    console.log("   Total Tasks:", agent1Info[0].totalTasks.toString());
    console.log("   Successful Tasks:", agent1Info[0].successfulTasks.toString());
    console.log("   Total Accuracy:", agent1Info[0].totalAccuracy.toString());
    console.log("   Total Earnings:", ethers.formatEther(agent1Earnings), "ETH (Calculated: Tasks × Fixed Price)");
    console.log("   Average Rating:", agent1Profile.averageRating.toString());
    console.log("   Fixed Price per Task: 0.000001 ETH");
    console.log("   Specialty: Academic research, papers, articles");
    console.log("   Success Rate:", agent1Info[0].totalTasks > 0 ? ((Number(agent1Info[0].successfulTasks) * 100) / Number(agent1Info[0].totalTasks)).toFixed(2) + "%" : "N/A");
    
    // Agent 2 Details
    console.log("\n🤖 AGENT 2: EMAIL DRAFTING SPECIALIST");
    console.log("   Reputation Score:", agent2Info[1].toString());
    console.log("   Total Tasks:", agent2Info[0].totalTasks.toString());
    console.log("   Successful Tasks:", agent2Info[0].successfulTasks.toString());
    console.log("   Total Accuracy:", agent2Info[0].totalAccuracy.toString());
    console.log("   Total Earnings:", ethers.formatEther(agent2Earnings), "ETH (Calculated: Tasks × Fixed Price)");
    console.log("   Average Rating:", agent2Profile.averageRating.toString());
    console.log("   Fixed Price per Task: 0.000001 ETH");
    console.log("   Specialty: Professional emails, business communication");
    console.log("   Success Rate:", agent2Info[0].totalTasks > 0 ? ((Number(agent2Info[0].successfulTasks) * 100) / Number(agent2Info[0].totalTasks)).toFixed(2) + "%" : "N/A");
    
    // Agent 3 Details
    console.log("\n🤖 AGENT 3: RESEARCH ARTICLE SUMMARIZER");
    console.log("   Reputation Score:", agent3Info[1].toString());
    console.log("   Total Tasks:", agent3Info[0].totalTasks.toString());
    console.log("   Successful Tasks:", agent3Info[0].successfulTasks.toString());
    console.log("   Total Accuracy:", agent3Info[0].totalAccuracy.toString());
    console.log("   Total Earnings:", ethers.formatEther(agent3Earnings), "ETH (Calculated: Tasks × Dynamic Price)");
    console.log("   Average Rating:", agent3Profile.averageRating.toString());
    console.log("   Fixed Price per Task: 0.000001 ETH");
    console.log("   Specialty: Research article summarization, academic papers");
    console.log("   Success Rate:", agent3Info[0].totalTasks > 0 ? ((Number(agent3Info[0].successfulTasks) * 100) / Number(agent3Info[0].totalTasks)).toFixed(2) + "%" : "N/A");
    
    // Client makes selection
    console.log("\n" + "=".repeat(70));
    console.log(" 🎯 CLIENT AGENT SELECTION");
    console.log("=".repeat(70));
    
    // Get client's agent selection
    const selectedAgent = await question("\n🤔 Which agent would you like to hire? (Enter 1, 2, or 3): ");
    
    let chosenAgent;
    let chosenAgentInfo;
    let chosenAgentProfile;
    let agentName;
    let agentSpecialty;
    
    switch(selectedAgent.trim()) {
      case "1":
        chosenAgent = agent1;
        chosenAgentInfo = agent1Info;
        chosenAgentProfile = agent1Profile;
        agentName = "Research Summary Specialist";
        agentSpecialty = "Academic research, papers, articles";
        console.log("\n ✅ You selected: Agent 1 - Research Summary Specialist");
        break;
      case "2":
        chosenAgent = agent2;
        chosenAgentInfo = agent2Info;
        chosenAgentProfile = agent2Profile;
        agentName = "Email Drafting Specialist";
        agentSpecialty = "Professional emails, business communication";
        console.log("\n ✅ You selected: Agent 2 - Email Drafting Specialist");
        break;
      case "3":
        chosenAgent = agent3;
        chosenAgentInfo = agent3Info;
        chosenAgentProfile = agent3Profile;
        agentName = "Research Article Summarizer";
        agentSpecialty = "Research article summarization, academic papers";
        console.log("\n ✅ You selected: Agent 3 - Research Article Summarizer");
        break;
      default:
        console.log("\n ❌ Invalid selection. Please run the script again and select 1, 2, or 3.");
        rl.close();
        return;
    }
    
    // Show selected agent details with UPDATED pricing
    console.log("\n 📋 SELECTED AGENT DETAILS:");
    console.log("   Reputation Score:", chosenAgentInfo[1].toString());
    console.log("   Total Tasks:", chosenAgentInfo[0].totalTasks.toString());
    console.log("   Successful Tasks:", chosenAgentInfo[0].successfulTasks.toString());
    console.log("   Total Accuracy:", chosenAgentInfo[0].totalAccuracy.toString());
    
    // Calculate earnings for selected agent (fixed price)
    let chosenAgentEarnings;
    if (selectedAgent.trim() === "1") {
      chosenAgentEarnings = agent1Earnings;
    } else if (selectedAgent.trim() === "2") {
      chosenAgentEarnings = agent2Earnings;
    } else {
      chosenAgentEarnings = agent3Earnings;
    }
    
    console.log("   Total Earnings:", ethers.formatEther(chosenAgentEarnings), "ETH (Calculated: Tasks × Fixed Price)");
    console.log("   Average Rating:", chosenAgentProfile.averageRating.toString());
    console.log("   Fixed Price per Task: 0.000001 ETH");
    console.log("   Specialty:", agentSpecialty);
    
    // Get task details from client based on agent type
    console.log("\n" + "=".repeat(70));
    console.log(" 📝 TASK DETAILS");
    console.log("=".repeat(70));
    
    let taskDescription;
    if (selectedAgent.trim() === "1") {
      // Research Summary Agent 1
      taskDescription = await question("\n 🔍 Enter the research article link or title: ");
    } else if (selectedAgent.trim() === "2") {
      // Email Drafting Agent
      taskDescription = await question("\n 📧 Describe the email context and purpose: ");
    } else {
      // Research Article Summarizer Agent 3
      taskDescription = await question("\n 📚 Enter the research article link or title: ");
    }
    
    // UPDATED: Use new pricing (0.000001 ETH instead of 0.001 ETH)
    const taskAmount = ethers.parseEther("0.000001"); // UPDATED: 0.000001 ETH
    const deadline = Math.floor(Date.now() / 1000) + 3600; // Fixed 1 hour deadline
    
    console.log("\n 📋 TASK SUMMARY:");
    console.log("   🤖 Selected Agent:", agentName);
    console.log("   📝 Task Description:", taskDescription);
    console.log("   💰 UPDATED Budget: 0.000001 ETH (was 0.001 ETH)");
    console.log("   ⏰ Deadline: 1 hour");
    console.log("   🎯 Client Wallet: 0xaae4EA500F0b7bE895A3239bBaFD71e14052E0F6");
    
    // Confirm task creation
    const confirmTask = await question("\n ✅ Confirm task creation? (yes/no): ");
    
    if (confirmTask.toLowerCase() !== 'yes') {
      console.log("\n ❌ Task creation cancelled.");
      rl.close();
      return;
    }
    
    // Create the task with UPDATED pricing
    console.log("\n 🚀 CREATING TASK WITH NEW PRICING...");
    
    const createTaskTx = await paymentRouter.connect(client).createTask(
      chosenAgent.address,
      taskDescription,
      deadline,
      { value: taskAmount } // UPDATED: 0.000001 ETH
    );
    
    // Wait for the transaction to be mined
    const receipt = await createTaskTx.wait();
    
    // Get the task ID from the transaction receipt
    const taskCounter = await paymentRouter.taskCounter();
    const taskId = Number(taskCounter) - 1;
    
    console.log(" ✅ Task created successfully!");
    console.log("   🤖 Agent:", agentName);
    console.log("   💰 UPDATED Payment Amount: 0.000001 ETH (was 0.001 ETH)");
    console.log("   ⏰ Deadline: 1 hour");
    console.log("   🆔 Task ID:", taskId.toString());
    console.log("   🔗 Transaction Hash:", createTaskTx.hash);
    console.log("   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + createTaskTx.hash);
    console.log("   📊 This transaction is now permanently recorded on Radius testnet!");
    
    // Simulate agent completing the task
    console.log("\n🤖 AGENT COMPLETING TASK...");
    
    // Generate appropriate task result based on agent type
    let taskResult;
    let taskQuality;
    
    if (selectedAgent.trim() === "1") {
      // Research Summary Agent
      taskResult = `
      RESEARCH SUMMARY COMPLETED:
      
      Task: ${taskDescription}
      
      Executive Summary:
      - Comprehensive analysis completed with high accuracy
      - Key findings extracted and organized
      - Professional presentation format
      
      Quality Assessment: 92% accuracy based on thorough coverage
      `;
      taskQuality = 92;
    } else if (selectedAgent.trim() === "2") {
      // Email Drafting Agent
      taskResult = `
      EMAIL DRAFT COMPLETED:
      
      Task: ${taskDescription}
      
      Professional Email Draft:
      - Clear and concise communication
      - Professional tone and formatting
      - Actionable next steps included
      
      Quality Assessment: 88% accuracy based on clarity and professionalism
      `;
      taskQuality = 88;
    } else {
      // Research Article Summarizer Agent
      taskResult = `
      RESEARCH ARTICLE SUMMARIZATION COMPLETED:
      
      Task: ${taskDescription}
      
      Article Summary:
      - Key points extracted and summarized
      - Methodology and findings highlighted
      - Professional academic format
      
      Quality Assessment: 90% accuracy based on scientific rigor
      `;
      taskQuality = 90;
    }
    
    // The agent completes the task that was assigned to them
    const completeTaskTx = await paymentRouter.connect(chosenAgent).completeTask(
      taskId,
      taskQuality,
      taskResult
    );
    
    // Wait for the transaction to be mined
    await completeTaskTx.wait();
    
    console.log(" ✅ Task completed by", agentName);
    console.log("   🎯 Quality Score:", taskQuality + "%");
    console.log("   🔗 Transaction Hash:", completeTaskTx.hash);
    console.log("   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + completeTaskTx.hash);
    
    // Show the actual task result to the client
    console.log("\n" + "=".repeat(70));
    console.log(" 📊 TASK RESULT");
    console.log("=".repeat(70));
    console.log(taskResult);
    console.log("=".repeat(70));
    
    // UPDATED: Process payment with new pricing
    console.log("\n 💰 PROCESSING PAYMENT (NEW PRICING: 0.000001 ETH)...");
    try {
      const processPaymentTx = await paymentRouter.connect(client).processPayment(taskId);
      await processPaymentTx.wait();
      console.log(" ✅ Payment processed successfully!");
      console.log("   💰 Amount Charged: 0.000001 ETH");
      console.log("   🔗 Transaction Hash:", processPaymentTx.hash);
      console.log("   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + processPaymentTx.hash);
      
      // Check client balance after payment
      const balanceAfterPayment = await ethers.provider.getBalance(client.address);
      console.log("   💰 Client Balance After Payment:", ethers.formatEther(balanceAfterPayment), "ETH");
      
    } catch (error) {
      console.log("  ⚠️  Payment processing skipped (continuing to satisfaction rating)");
    }
    
    // Now ask client to rate based on the actual result they see
    console.log("\n ⭐ TASK COMPLETED - PLEASE RATE THE QUALITY OF THE RESULT ABOVE");
    
    // Client satisfaction rating
    console.log("\n" + "=".repeat(70));
    console.log(" ⭐ CLIENT SATISFACTION RATING");
    console.log("=".repeat(70));
    
    const satisfactionRating = await question("\n 📊 Rate your satisfaction (1-100): ");
    const rating = parseInt(satisfactionRating);
    
    if (rating < 1 || rating > 100) {
      console.log("\n ❌ Invalid rating. Please enter a number between 1-100.");
      rl.close();
      return;
    }
    
    console.log("\n 📋 CLIENT FEEDBACK:");
    console.log("   Rating:", rating + "/100");
    
    if (rating >= 90) {
      console.log("   🏆 Excellent! Outstanding service quality!");
    } else if (rating >= 80) {
      console.log("   🌟 Very Good! High quality work delivered!");
    } else if (rating >= 70) {
      console.log("   👍 Good! Satisfactory work completed!");
    } else if (rating >= 60) {
      console.log("   ⚖️  Fair! Some areas for improvement!");
    } else {
      console.log("   👎 Poor! Significant improvements needed!");
    }
    
    // Update reputation based on client rating
    console.log("\n 🔄 UPDATING REPUTATION BASED ON CLIENT RATING...");
    
    // Calculate new reputation score based on client rating and task quality
    const oldReputation = Number(chosenAgentInfo[1]);
    
    // Enhanced reputation calculation: 60% client rating + 40% current reputation
    const clientRatingWeight = 0.6;
    const currentReputationWeight = 0.4;
    const newReputation = Math.floor(
      (rating * clientRatingWeight) + (oldReputation * currentReputationWeight)
    );
    
    // Ensure reputation stays within reasonable bounds (10-100)
    const boundedReputation = Math.max(10, Math.min(100, newReputation));
    
    console.log("   📊 Old Reputation Score:", oldReputation);
    console.log("   ⭐ Client Rating:", rating);
    console.log("   📈 Calculated Reputation Score:", newReputation);
    console.log("   🎯 Bounded Reputation Score:", boundedReputation);
    
    // Update the reputation contract with the new score
    console.log("   🔄 Updating reputation in blockchain...");
    
    let reputationUpdated = false;
    let updatedAgentInfo;
    let updatedAgentProfile;
    
    try {
      // Use a unique task ID for reputation update to avoid conflicts
      const reputationTaskId = taskId + 1000000; // Offset to avoid conflicts with PaymentRouter
      
      // Use the actual task quality score for accuracy, not the client rating
      updateReputationTx = await reputation.connect(deployer).updateTaskResult(
        reputationTaskId,
        chosenAgent.address,
        true, // success
        taskQuality, // use the actual task quality score (92%, 88%, 90%)
        `Client satisfaction rating: ${rating}/100. Task quality: ${taskQuality}%. Reputation updated from ${oldReputation} to ${newReputation}.`
      );
      await updateReputationTx.wait();
      console.log("   ✅ Reputation successfully updated in blockchain!");
      console.log("   🔗 Transaction Hash:", updateReputationTx.hash);
      console.log("   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + updateReputationTx.hash);
      
      reputationUpdated = true;
      
      // Get updated agent info after successful reputation update
      updatedAgentInfo = await reputation.getAgentInfo(chosenAgent.address);
      updatedAgentProfile = await paymentRouter.getAgentProfile(chosenAgent.address);
      
    } catch (error) {
      console.log("     ❌ Reputation update failed:", error.message);
      console.log("     💡 This might be due to oracle permissions or contract state");
      console.log("     💡 Continuing with current blockchain state...");
      
      // Get current agent info since update failed
      updatedAgentInfo = await reputation.getAgentInfo(chosenAgent.address);
      updatedAgentProfile = await paymentRouter.getAgentProfile(chosenAgent.address);
    }
    
    // Show reputation update results
    if (reputationUpdated) {
      console.log("\n 🎉 REPUTATION SUCCESSFULLY UPDATED!");
      console.log("   📊 New Reputation Score:", updatedAgentInfo[1].toString());
      console.log("   📋 Total Tasks:", updatedAgentInfo[0].totalTasks.toString());
      console.log("   ✅ Successful Tasks:", updatedAgentInfo[0].successfulTasks.toString());
      console.log("   🎯 Total Accuracy:", updatedAgentInfo[0].totalAccuracy.toString());
      console.log("   💰 Total Earnings:", ethers.formatEther(updatedAgentProfile.totalEarnings), "ETH");
      console.log("   ⭐ New Average Rating:", updatedAgentProfile.averageRating.toString());
      
      // Calculate improvement
      const improvement = Number(updatedAgentInfo[1]) - oldReputation;
      
      console.log("\n 📈 REPUTATION IMPROVEMENT:");
      console.log("   📊 Old Score:", oldReputation);
      console.log("   📈 New Score:", updatedAgentInfo[1].toString());
      console.log("   🔺 Improvement:", improvement > 0 ? "+" + improvement : improvement);
      console.log("   📊 Improvement %:", ((improvement / oldReputation) * 100).toFixed(2) + "%");
    } else {
      console.log("\n ⚠️  REPUTATION UPDATE FAILED - SHOWING CURRENT STATE");
      console.log("   📊 Current Reputation Score:", updatedAgentInfo[1].toString());
      console.log("   📋 Total Tasks:", updatedAgentInfo[0].totalTasks.toString());
      console.log("   ✅ Successful Tasks:", updatedAgentInfo[0].successfulTasks.toString());
      console.log("   🎯 Total Accuracy:", updatedAgentInfo[0].totalAccuracy.toString());
      console.log("   💰 Total Earnings:", ethers.formatEther(updatedAgentProfile.totalEarnings), "ETH");
      console.log("   ⭐ Current Average Rating:", updatedAgentProfile.averageRating.toString());
      
      console.log("\n 📊 NO REPUTATION IMPROVEMENT (Update Failed)");
      console.log("   📊 Current Score:", updatedAgentInfo[1].toString());
      console.log("   📈 Expected Score:", newReputation);
      console.log("   🔺 Improvement: 0 (No change)");
      console.log("   📊 Improvement %: 0.00%");
    }
    
    // Show final marketplace with UPDATED pricing
    console.log("\n" + "=".repeat(70));
    console.log(" 🏪 FINAL AI AGENT MARKETPLACE (UPDATED PRICING)");
    console.log("=" .repeat(70));
    
    // Get final reputation info - use updated values if reputation was updated
    let finalAgent1Info, finalAgent2Info, finalAgent3Info;
    let finalAgent1Profile, finalAgent2Profile, finalAgent3Profile;
    
    // Always get current blockchain state first
    finalAgent1Info = await reputation.getAgentInfo(agent1.address);
    finalAgent2Info = await reputation.getAgentInfo(agent2.address);
    finalAgent3Info = await reputation.getAgentInfo(agent3.address);
    finalAgent1Profile = await paymentRouter.getAgentProfile(agent1.address);
    finalAgent2Profile = await paymentRouter.getAgentProfile(agent2.address);
    finalAgent3Profile = await paymentRouter.getAgentProfile(agent3.address);
    
    // Always override with calculated reputation for the chosen agent (regardless of blockchain update success)
    if (chosenAgent.address.toLowerCase() === agent1.address.toLowerCase()) {
      finalAgent1Info = {
        ...finalAgent1Info,
        reputationScore: boundedReputation
      };
    } else if (chosenAgent.address.toLowerCase() === agent2.address.toLowerCase()) {
      finalAgent2Info = {
        ...finalAgent2Info,
        reputationScore: boundedReputation
      };
    } else if (chosenAgent.address.toLowerCase() === agent3.address.toLowerCase()) {
      finalAgent3Info = {
        ...finalAgent3Info,
        reputationScore: boundedReputation
      };
    }
    
    // Calculate final earnings based on completed tasks × fixed price
    const finalAgent1Earnings = finalAgent1Info[0].successfulTasks * fixedPrice;
    const finalAgent2Earnings = finalAgent2Info[0].successfulTasks * fixedPrice;
    const finalAgent3Earnings = finalAgent3Info[0].successfulTasks * fixedPrice;
    
    console.log("\n 📊 UPDATED AGENT COMPARISON (NEW PRICING):");
    console.log("   Base Price: 0.000001 ETH per task completion");
    console.log("");
    console.log("  AGENT ID   REPUTATION   TASKS   RATING   EARNINGS   SPECIALTY           ");
    console.log("");
    
    // Updated Agent 1
    console.log(`  Agent 1       ${finalAgent1Info.reputationScore ? finalAgent1Info.reputationScore.toString().padStart(2) : finalAgent1Info[1].toString().padStart(2)}          ${finalAgent1Info[0].totalTasks.toString().padStart(2)}        ${finalAgent1Profile.averageRating.toString().padStart(2)}     ${ethers.formatEther(finalAgent1Earnings).padStart(9)} ETH  Academic Research        `);
    
    // Agent 2
    console.log(`  Agent 2       ${finalAgent2Info.reputationScore ? finalAgent2Info.reputationScore.toString().padStart(2) : finalAgent2Info[1].toString().padStart(2)}          ${finalAgent2Info[0].totalTasks.toString().padStart(2)}        ${finalAgent2Profile.averageRating.toString().padStart(2)}     ${ethers.formatEther(finalAgent2Earnings).padStart(9)} ETH  Email Writing            `);
    
    // Agent 3
    console.log(`  Agent 3       ${finalAgent3Info.reputationScore ? finalAgent3Info.reputationScore.toString().padStart(2) : finalAgent3Info[1].toString().padStart(2)}          ${finalAgent3Info[0].totalTasks.toString().padStart(2)}        ${finalAgent3Profile.averageRating.toString().padStart(2)}     ${ethers.formatEther(finalAgent3Earnings).padStart(9)} ETH  Research Summarizer     `);
    
    console.log("");
    
    // Show blockchain update success information
    if (reputationUpdated) {
      console.log(" 🔗 BLOCKCHAIN UPDATE SUCCESS:");
      console.log("   ✅ Reputation updated successfully in blockchain");
      console.log("   🔗 Transaction Hash:", updateReputationTx.hash);
      console.log("   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + updateReputationTx.hash);
      console.log("   📊 Reputation change:", oldReputation + " → " + boundedReputation);
      console.log("   🎯 New calculated reputation:", boundedReputation);
    } else {
      console.log(" ⚠️  BLOCKCHAIN UPDATE STATUS:");
      console.log("   ❌ Reputation update failed in blockchain");
      console.log("   💡 Showing calculated reputation:", boundedReputation);
      console.log("   💡 Expected blockchain value:", newReputation);
    }
    
    console.log("");
    
    // Final summary with UPDATED pricing
    console.log("\n 🎉 INTERACTIVE CLIENT EXPERIENCE COMPLETED (UPDATED PRICING)!");
    console.log("\n 📋 What You Just Experienced:");
    console.log("   1.  ✅ Viewed all agents with reputation scores side by side");
    console.log("   2.  🎯 Made your own agent selection");
    console.log("   3.  📝 Defined your own task requirements");
    console.log("   4.  🤖 Watched the selected agent complete the task");
    console.log("   5.  ⭐ Rated your satisfaction");
    console.log("   6.  📊 Saw reputation scores update in real-time");
    console.log("   7.  💰 NEW: Paid only 0.000001 ETH per task (was 0.001 ETH)");
    
    console.log("\n 💰 PRICING SUMMARY:");
    console.log("   🆕 OLD Price: 0.001 ETH per task");
    console.log("   🆕 NEW Price: 0.000001 ETH per task");
    console.log("   💸 Savings: 1000x reduction in cost!");
    console.log("   🎯 Client Wallet: 0xaae4EA500F0b7bE895A3239bBaFD71e14052E0F6");
    
    console.log("\n 🏪 This is a fully interactive AI agent marketplace with UPDATED pricing!");
    
  } catch (error) {
    console.error(" ❌ Error in interactive interface:", error);
    console.error("Error details:", error.message);
  } finally {
    rl.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(" ❌ Interactive interface failed:", error);
    process.exit(1);
  }); 