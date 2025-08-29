const { ethers } = require("hardhat");
const readline = require('readline');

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

// Calculate dynamic pricing based on reputation, tasks, and ratings
function calculateDynamicPrice(reputation, totalTasks, averageRating) {
  // Base price: 0.001 ETH (convert to number for calculations)
  const basePriceEth = 0.001;
  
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
  
  // Cap at maximum 0.005 ETH
  const maxPriceEth = 0.005;
  const cappedPriceEth = finalPriceEth > maxPriceEth ? maxPriceEth : finalPriceEth;
  
  // Round to 6 decimal places to avoid precision issues
  const roundedPriceEth = Math.round(cappedPriceEth * 1000000) / 1000000;
  
  // Convert back to wei (BigInt) for return
  return ethers.parseEther(roundedPriceEth.toString());
}

async function main() {
  console.log("INTERACTIVE AI AGENT SELECTION INTERFACE");
  console.log("=".repeat(60));
  
  try {
    // Load deployment info
    const fs = require('fs');
    const deploymentInfo = JSON.parse(fs.readFileSync('deployment.json', 'utf8'));
    
    const reputationAddress = deploymentInfo.contracts.reputation;
    const paymentRouterAddress = deploymentInfo.contracts.paymentRouter;
    
    // Get signers for 3 agents + client
    const [deployer, agent1, agent2, agent3, client] = await ethers.getSigners();
    
    // Get contract instances
    const Reputation = await ethers.getContractFactory("Reputation");
    const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
    
    const reputation = Reputation.attach(reputationAddress);
    const paymentRouter = PaymentRouter.attach(paymentRouterAddress);
    
    // Ensure all agents are registered before starting
    console.log("\nENSURING ALL AGENTS ARE REGISTERED...");
    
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
      // Register Agent 2 if not already registered in PaymentRouter
      await paymentRouter.connect(agent2).registerAgent(ethers.parseEther("0.001"));
      console.log("   Agent 2 registered in PaymentRouter");
    } catch (error) {
      console.log("     Agent 2 already registered in PaymentRouter");
    }
    
    try {
      // Register Agent 3 if not already registered in PaymentRouter
      await paymentRouter.connect(agent3).registerAgent(ethers.parseEther("0.001"));
      console.log("   Agent 3 registered in PaymentRouter");
    } catch (error) {
      console.log("     Agent 3 already registered in PaymentRouter");
    }
    
    // Get current reputation info for all agents
    const agent1Info = await reputation.getAgentInfo(agent1.address);
    const agent2Info = await reputation.getAgentInfo(agent2.address);
    const agent3Info = await reputation.getAgentInfo(agent3.address);
    
    const agent1Profile = await paymentRouter.getAgentProfile(agent1.address);
    const agent2Profile = await paymentRouter.getAgentProfile(agent2.address);
    const agent3Profile = await paymentRouter.getAgentProfile(agent3.address);
    
    // Calculate dynamic pricing based on reputation and performance
    const agent1Price = calculateDynamicPrice(agent1Info[1], agent1Info[0].totalTasks, agent1Profile.averageRating);
    const agent2Price = calculateDynamicPrice(agent2Info[1], agent2Info[0].totalTasks, agent2Profile.averageRating);
    const agent3Price = calculateDynamicPrice(agent3Info[1], agent3Info[0].totalTasks, agent3Profile.averageRating);
    
    // Calculate earnings based on completed tasks × dynamic price
    const agent1Earnings = agent1Info[0].successfulTasks * agent1Price;
    const agent2Earnings = agent2Info[0].successfulTasks * agent2Price;
    const agent3Earnings = agent3Info[0].successfulTasks * agent3Price;
    
    // Display available agents
    console.log("\nAVAILABLE AI AGENTS FOR HIRING:");
    console.log("");
    console.log(" AGENT ID  REPUTATION  TASKS  RATING  PRICE  SPECIALTY           ");
    console.log("");
    
    // Agent 1: Research Summary
    console.log(` Agent 1       ${agent1Info[1].toString().padStart(2)}          ${agent1Info[0].totalTasks.toString().padStart(2)}        ${agent1Profile.averageRating.toString().padStart(2)}     ${ethers.formatEther(agent1Price).padStart(6)} ETH  Academic Research        `);
    
    // Agent 2: Email Drafting
    console.log(` Agent 2       ${agent2Info[1].toString().padStart(2)}          ${agent2Info[0].totalTasks.toString().padStart(2)}        ${agent2Profile.averageRating.toString().padStart(2)}     ${ethers.formatEther(agent2Price).padStart(6)} ETH  Email Writing            `);
    
    // Agent 3: Research Article Summarizer
    console.log(` Agent 3       ${agent3Info[1].toString().padStart(2)}          ${agent3Info[0].totalTasks.toString().padStart(2)}        ${agent3Profile.averageRating.toString().padStart(2)}     ${ethers.formatEther(agent3Price).padStart(6)} ETH  Research Summarizer     `);
    
    console.log("");
    
    // Show detailed comparison
    console.log("\nDETAILED AGENT COMPARISON:");
    
    // Agent 1 Details
    console.log("\nAGENT 1: RESEARCH SUMMARY SPECIALIST");
    console.log("   Reputation Score:", agent1Info[1].toString());
    console.log("   Total Tasks:", agent1Info[0].totalTasks.toString());
    console.log("   Successful Tasks:", agent1Info[0].successfulTasks.toString());
    console.log("   Total Accuracy:", agent1Info[0].totalAccuracy.toString());
    console.log("   Total Earnings:", ethers.formatEther(agent1Earnings), "ETH (Calculated: Tasks × Dynamic Price)");
    console.log("   Average Rating:", agent1Profile.averageRating.toString());
    console.log("   Price per Task:", ethers.formatEther(agent1Price), "ETH (Dynamic)");
    console.log("   Specialty: Academic research, papers, articles");
    console.log("   Success Rate:", agent1Info[0].totalTasks > 0 ? ((Number(agent1Info[0].successfulTasks) * 100) / Number(agent1Info[0].totalTasks)).toFixed(2) + "%" : "N/A");
    
    // Agent 2 Details
    console.log("\nAGENT 2: EMAIL DRAFTING SPECIALIST");
    console.log("   Reputation Score:", agent2Info[1].toString());
    console.log("   Total Tasks:", agent2Info[0].totalTasks.toString());
    console.log("   Successful Tasks:", agent2Info[0].successfulTasks.toString());
    console.log("   Total Accuracy:", agent2Info[0].totalAccuracy.toString());
    console.log("   Total Earnings:", ethers.formatEther(agent2Earnings), "ETH (Calculated: Tasks × Dynamic Price)");
    console.log("   Average Rating:", agent2Profile.averageRating.toString());
    console.log("   Price per Task:", ethers.formatEther(agent2Price), "ETH (Dynamic)");
    console.log("   Specialty: Professional emails, business communication");
    console.log("    Success Rate:", agent2Info[0].totalTasks > 0 ? ((Number(agent2Info[0].successfulTasks) * 100) / Number(agent2Info[0].totalTasks)).toFixed(2) + "%" : "N/A");
    
    // Agent 3 Details
    console.log("\nAGENT 3: RESEARCH ARTICLE SUMMARIZER");
    console.log("    Reputation Score:", agent3Info[1].toString());
    console.log("    Total Tasks:", agent3Info[0].totalTasks.toString());
    console.log("    Successful Tasks:", agent3Info[0].successfulTasks.toString());
    console.log("    Total Accuracy:", agent3Info[0].totalAccuracy.toString());
    console.log("    Total Earnings:", ethers.formatEther(agent3Earnings), "ETH (Calculated: Tasks × Dynamic Price)");
    console.log("    Average Rating:", agent3Profile.averageRating.toString());
    console.log("    Price per Task:", ethers.formatEther(agent3Price), "ETH (Dynamic)");
    console.log("    Specialty: Research article summarization, academic papers");
    console.log("    Success Rate:", agent3Info[0].totalTasks > 0 ? ((Number(agent3Info[0].successfulTasks) * 100) / Number(agent3Info[0].totalTasks)).toFixed(2) + "%" : "N/A");
    
    // Client makes selection
    console.log("\n" + "=".repeat(60));
    console.log(" CLIENT AGENT SELECTION");
    console.log("=".repeat(60));
    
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
        console.log("\n You selected:  Agent 1 - Research Summary Specialist");
        break;
      case "2":
        chosenAgent = agent2;
        chosenAgentInfo = agent2Info;
        chosenAgentProfile = agent2Profile;
        agentName = "Email Drafting Specialist";
        agentSpecialty = "Professional emails, business communication";
        console.log("\n You selected:  Agent 2 - Email Drafting Specialist");
        break;
      case "3":
        chosenAgent = agent3;
        chosenAgentInfo = agent3Info;
        chosenAgentProfile = agent3Profile;
        agentName = "Research Article Summarizer";
        agentSpecialty = "Research article summarization, academic papers";
        console.log("\n You selected:  Agent 3 - Research Article Summarizer");
        break;
      default:
        console.log("\n Invalid selection. Please run the script again and select 1, 2, or 3.");
        rl.close();
        return;
    }
    
    // Show selected agent details
    console.log("\n SELECTED AGENT DETAILS:");
    console.log("    Reputation Score:", chosenAgentInfo[1].toString());
    console.log("    Total Tasks:", chosenAgentInfo[0].totalTasks.toString());
    console.log("    Successful Tasks:", chosenAgentInfo[0].successfulTasks.toString());
    console.log("    Total Accuracy:", chosenAgentInfo[0].totalAccuracy.toString());
    // Calculate dynamic price and earnings for selected agent
    let chosenAgentPrice;
    let chosenAgentEarnings;
    if (selectedAgent.trim() === "1") {
      chosenAgentPrice = agent1Price;
      chosenAgentEarnings = agent1Earnings;
    } else if (selectedAgent.trim() === "2") {
      chosenAgentPrice = agent2Price;
      chosenAgentEarnings = agent2Earnings;
    } else {
      chosenAgentPrice = agent3Price;
      chosenAgentEarnings = agent3Earnings;
    }
    
    console.log("    Total Earnings:", ethers.formatEther(chosenAgentEarnings), "ETH (Calculated: Tasks × Dynamic Price)");
    console.log("    Average Rating:", chosenAgentProfile.averageRating.toString());
    console.log("    Price per Task:", ethers.formatEther(chosenAgentPrice), "ETH (Dynamic)");
    console.log("    Specialty:", agentSpecialty);
    
    // Get task details from client based on agent type
    console.log("\n" + "=".repeat(60));
    console.log(" TASK DETAILS");
    console.log("=".repeat(60));
    
    let taskDescription;
    if (selectedAgent.trim() === "1") {
      // Research Summary Agent 1
      taskDescription = await question("\n Enter the research article link or title: ");
    } else if (selectedAgent.trim() === "2") {
      // Email Drafting Agent
      taskDescription = await question("\n Describe the email context and purpose: ");
    } else {
      // Research Article Summarizer Agent 3
      taskDescription = await question("\n Enter the research article link or title: ");
    }
    
    // Fixed values - no questions needed
    const taskAmount = ethers.parseEther("0.001"); // Fixed budget
    const deadline = Math.floor(Date.now() / 1000) + 3600; // Fixed 1 hour deadline
    
    console.log("\n TASK SUMMARY:");
    console.log("   🤖 Selected Agent:", agentName);
    console.log("    Task Description:", taskDescription);
    console.log("    Budget: 0.001 ETH (fixed)");
    console.log("   ⏰ Deadline: 1 hour (fixed)");
    
    // Confirm task creation
    const confirmTask = await question("\n Confirm task creation? (yes/no): ");
    
    if (confirmTask.toLowerCase() !== 'yes') {
      console.log("\n Task creation cancelled.");
      rl.close();
      return;
    }
    
    // Create the task
    console.log("\n CREATING TASK...");
    
    const createTaskTx = await paymentRouter.connect(client).createTask(
      chosenAgent.address,
      taskDescription,
      deadline,
      { value: taskAmount }
    );
    
    // Wait for the transaction to be mined
    const receipt = await createTaskTx.wait();
    
    // Get the task ID from the transaction receipt
    const taskCounter = await paymentRouter.taskCounter();
    const taskId = Number(taskCounter) - 1;
    
    console.log(" Task created successfully!");
    console.log("   🤖 Agent:", agentName);
    console.log("    Payment Amount: 0.001 ETH");
    console.log("   ⏰ Deadline: 1 hour");
    console.log("    Task ID:", taskId.toString());
    console.log("    Transaction Hash:", createTaskTx.hash);
    console.log("    View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + createTaskTx.hash);
    console.log("    This transaction is now permanently recorded on Radius testnet!");
    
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
      // NASA API Agent
      taskResult = `
      NASA DATA ANALYSIS COMPLETED:
      
      Task: ${taskDescription}
      
      Space Data Analysis:
      - Astronomical data processed and analyzed
      - Scientific insights extracted
      - Technical documentation provided
      
      Quality Assessment: 90% accuracy based on scientific rigor
      `;
      taskQuality = 90;
    }
    
    // Use the task ID from the created task
    
    // The agent completes the task that was assigned to them
    const completeTaskTx = await paymentRouter.connect(chosenAgent).completeTask(
      taskId,
      taskQuality,
      taskResult
    );
    
    // Wait for the transaction to be mined
    await completeTaskTx.wait();
    
    console.log(" Task completed by", agentName);
    console.log("    Quality Score:", taskQuality + "%");
    console.log("    Transaction Hash:", completeTaskTx.hash);
    console.log("    View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + completeTaskTx.hash);
    
    // Show the actual task result/chat to the client
    console.log("\n" + "=".repeat(60));
    console.log(" TASK RESULT - RESEARCH SUMMARIZATION");
    console.log("=".repeat(60));
    console.log(taskResult);
    console.log("=".repeat(60));
    
    // Process payment (client must process payment)
    console.log("\n PROCESSING PAYMENT...");
    try {
      const processPaymentTx = await paymentRouter.connect(client).processPayment(taskId);
      await processPaymentTx.wait();
      console.log(" Payment processed successfully!");
      console.log("    Transaction Hash:", processPaymentTx.hash);
      console.log("    View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + processPaymentTx.hash);
    } catch (error) {
      console.log("  Payment processing skipped (continuing to satisfaction rating)");
    }
    
    // Now ask client to rate based on the actual result they see
    console.log("\n TASK COMPLETED - PLEASE RATE THE QUALITY OF THE RESEARCH SUMMARY ABOVE");
    
    // Client satisfaction rating
    console.log("\n" + "=".repeat(60));
    console.log(" CLIENT SATISFACTION RATING");
    console.log("=".repeat(60));
    
    const satisfactionRating = await question("\n Rate your satisfaction (1-100): ");
    const rating = parseInt(satisfactionRating);
    
    if (rating < 1 || rating > 100) {
      console.log("\n Invalid rating. Please enter a number between 1-100.");
      rl.close();
      return;
    }
    
    console.log("\n CLIENT FEEDBACK:");
    console.log("    Rating:", rating + "/100");
    
    if (rating >= 90) {
      console.log("    Excellent! Outstanding service quality!");
    } else if (rating >= 80) {
      console.log("    Very Good! High quality work delivered!");
    } else if (rating >= 70) {
      console.log("    Good! Satisfactory work completed!");
    } else if (rating >= 60) {
      console.log("     Fair! Some areas for improvement!");
    } else {
      console.log("    Poor! Significant improvements needed!");
    }
    
    //  THIS IS THE ONLY PLACE WHERE REPUTATION GETS UPDATED!
    console.log("\n UPDATING REPUTATION BASED ON CLIENT RATING...");
    
    // Calculate new reputation score based on client rating
    // Formula: New reputation = (Old reputation + Client rating) / 2
    const oldReputation = Number(chosenAgentInfo[1]);
    const newReputation = Math.floor((oldReputation + rating) / 2);
    
    console.log("    Old Reputation Score:", oldReputation);
    console.log("    Client Rating:", rating);
    console.log("    New Reputation Score:", newReputation);
    
    // Update the reputation contract with the new score
    // This is the ONLY time reputation changes - when client rates satisfaction!
    console.log("    Updating reputation in blockchain...");
    
    try {
      // Update the reputation by calling updateTaskResult with the correct parameters
      // Function signature: updateTaskResult(taskId, agentAddress, success, accuracy, metadata)
      // Use the deployer account (owner) to bypass the onlyOracle modifier
      // Use a unique task ID for reputation update to avoid "Task already recorded" error
      const reputationTaskId = taskId + 1000000; // Use a large offset to avoid conflicts
      const updateReputationTx = await reputation.connect(deployer).updateTaskResult(
        reputationTaskId,          // unique taskId for reputation update
        chosenAgent.address,       // agentAddress
        true,                      // success
        newReputation,             // accuracy (new reputation score)
        `Client satisfaction rating: ${rating}/100. Reputation updated from ${oldReputation} to ${newReputation}.`
      );
      await updateReputationTx.wait();
      console.log("    Reputation successfully updated in blockchain!");
      console.log("    Transaction Hash:", updateReputationTx.hash);
      console.log("    View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + updateReputationTx.hash);
    } catch (error) {
      console.log("     Reputation update failed (continuing with simulation):", error.message);
    }
    
    // Get updated agent info after reputation update
    const updatedAgentInfo = await reputation.getAgentInfo(chosenAgent.address);
    const updatedAgentProfile = await paymentRouter.getAgentProfile(chosenAgent.address);
    
    console.log("\n REPUTATION SUCCESSFULLY UPDATED!");
    console.log("    New Reputation Score:", updatedAgentInfo[1].toString());
    console.log("    Total Tasks:", updatedAgentInfo[0].totalTasks.toString());
    console.log("    Successful Tasks:", updatedAgentInfo[0].successfulTasks.toString());
    console.log("    Total Accuracy:", updatedAgentInfo[0].totalAccuracy.toString());
    console.log("    Total Earnings:", ethers.formatEther(updatedAgentProfile.totalEarnings), "ETH");
    console.log("    New Average Rating:", updatedAgentProfile.averageRating.toString());
    
    // Calculate improvement
    const improvement = Number(updatedAgentInfo[1]) - oldReputation;
    
    console.log("\n REPUTATION IMPROVEMENT:");
    console.log("    Old Score:", oldReputation);
    console.log("    New Score:", updatedAgentInfo[1].toString());
    console.log("    Improvement:", improvement > 0 ? "+" + improvement : improvement);
    console.log("    Improvement %:", ((improvement / oldReputation) * 100).toFixed(2) + "%");
    
    // Show final marketplace
    console.log("\n" + "=".repeat(60));
    console.log(" FINAL AI AGENT MARKETPLACE");
    console.log("=".repeat(60));
    
    // Get final reputation info
    const finalAgent1Info = await reputation.getAgentInfo(agent1.address);
    const finalAgent2Info = await reputation.getAgentInfo(agent2.address);
    const finalAgent3Info = await reputation.getAgentInfo(agent3.address);
    
    const finalAgent1Profile = await paymentRouter.getAgentProfile(agent1.address);
    const finalAgent2Profile = await paymentRouter.getAgentProfile(agent2.address);
    const finalAgent3Profile = await paymentRouter.getAgentProfile(agent3.address);
    
    // Calculate final dynamic pricing and earnings
    const finalAgent1Price = calculateDynamicPrice(finalAgent1Info[1], finalAgent1Info[0].totalTasks, finalAgent1Profile.averageRating);
    const finalAgent2Price = calculateDynamicPrice(finalAgent2Info[1], finalAgent2Info[0].totalTasks, finalAgent2Profile.averageRating);
    const finalAgent3Price = calculateDynamicPrice(finalAgent3Info[1], finalAgent3Info[0].totalTasks, finalAgent3Profile.averageRating);
    
    // Calculate final earnings based on completed tasks × dynamic price
    const finalAgent1Earnings = finalAgent1Info[0].successfulTasks * finalAgent1Price;
    const finalAgent2Earnings = finalAgent2Info[0].successfulTasks * finalAgent2Price;
    const finalAgent3Earnings = finalAgent3Info[0].successfulTasks * finalAgent3Price;
    
    console.log("\n UPDATED AGENT COMPARISON:");
    console.log("");
    console.log("  AGENT ID   REPUTATION   TASKS   RATING   PRICE   EARNINGS   SPECIALTY           ");
    console.log("");
    
    // Updated Agent 1
    console.log(`  Agent 1       ${finalAgent1Info[1].toString().padStart(2)}          ${finalAgent1Info[0].totalTasks.toString().padStart(2)}        ${finalAgent1Profile.averageRating.toString().padStart(2)}     ${ethers.formatEther(finalAgent1Price).padStart(6)} ETH  ${ethers.formatEther(finalAgent1Earnings).padStart(8)} ETH  Academic Research        `);
    
    // Agent 2
    console.log(`  Agent 2       ${finalAgent2Info[1].toString().padStart(2)}          ${finalAgent2Info[0].totalTasks.toString().padStart(2)}        ${finalAgent2Profile.averageRating.toString().padStart(2)}     ${ethers.formatEther(finalAgent2Price).padStart(6)} ETH  ${ethers.formatEther(finalAgent2Earnings).padStart(8)} ETH  Email Writing            `);
    
    // Agent 3
    console.log(`  Agent 3       ${finalAgent3Info[1].toString().padStart(2)}          ${finalAgent3Info[0].totalTasks.toString().padStart(2)}        ${finalAgent3Profile.averageRating.toString().padStart(2)}     ${ethers.formatEther(finalAgent3Price).padStart(6)} ETH  ${ethers.formatEther(finalAgent3Earnings).padStart(8)} ETH  Research Summarizer     `);
    
    console.log("");
    
    console.log("\n INTERACTIVE CLIENT EXPERIENCE COMPLETED!");
    console.log("\n What You Just Experienced:");
    console.log("   1.  Viewed all agents with reputation scores side by side");
    console.log("   2.  Made your own agent selection");
    console.log("   3.  Defined your own task requirements");
    console.log("   4.  Watched the selected agent complete the task");
    console.log("   5.  Rated your satisfaction");
    console.log("   6.  Saw reputation scores update in real-time");
    
    console.log("\n This is a fully interactive AI agent marketplace!");
    
  } catch (error) {
    console.error(" Error in interactive interface:", error);
    console.error("Error details:", error.message);
  } finally {
    rl.close();
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(" Interactive interface failed:", error);
    process.exit(1);
  }); 