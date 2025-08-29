const { ethers } = require("hardhat");

async function main() {
  console.log("🧪 Starting test events creation...");
  
  // Get the deployer account
  const [deployer, agent1, client] = await ethers.getSigners();
  console.log("📝 Using account:", deployer.address);
  console.log("🤖 Agent account:", agent1.address);
  console.log("👤 Client account:", client.address);

  // Load deployed contracts from deployment.json
  const fs = require('fs');
  let deploymentInfo;
  
  try {
    deploymentInfo = JSON.parse(fs.readFileSync('deployment.json', 'utf8'));
    console.log("📋 Loaded deployment info:", deploymentInfo);
  } catch (error) {
    console.log("❌ No deployment.json found, deploying new contracts...");
    
    // Deploy Reputation contract first
    const Reputation = await ethers.getContractFactory("Reputation");
    const reputation = await Reputation.deploy();
    await reputation.waitForDeployment();
    
    const reputationAddress = await reputation.getAddress();
    console.log("✅ Reputation contract deployed to:", reputationAddress);
    
    // Deploy PaymentRouter contract
    const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
    const paymentRouter = await PaymentRouter.deploy(reputationAddress);
    await paymentRouter.waitForDeployment();
    
    const paymentRouterAddress = await paymentRouter.getAddress();
    console.log("✅ PaymentRouter contract deployed to:", paymentRouterAddress);
    
    // Set PaymentRouter as oracle in Reputation contract
    await reputation.setOracleAddress(paymentRouterAddress);
    console.log("✅ Oracle address set successfully");
    
    deploymentInfo = {
      contracts: {
        reputation: reputationAddress,
        paymentRouter: paymentRouterAddress
      }
    };
  }

  const reputationAddress = deploymentInfo.contracts.reputation;
  const paymentRouterAddress = deploymentInfo.contracts.paymentRouter;

  // Get contract instances
  const Reputation = await ethers.getContractFactory("Reputation");
  const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
  
  const reputation = Reputation.attach(reputationAddress);
  const paymentRouter = PaymentRouter.attach(paymentRouterAddress);

  console.log("\n🚀 Creating test events...");

  try {
    // 1. Register an agent in Reputation contract first (as owner)
    console.log("\n1️⃣ Registering agent in Reputation contract...");
    await reputation.registerAgent(agent1.address);
    console.log("✅ Agent registered in Reputation contract");

    // 2. Register agent profile in PaymentRouter
    console.log("\n2️⃣ Registering agent profile in PaymentRouter...");
    const minPrice = ethers.parseEther("0.001");
    await paymentRouter.connect(agent1).registerAgent(minPrice);
    console.log("✅ Agent profile registered in PaymentRouter");

    // 3. Create a task
    console.log("\n3️⃣ Creating a task...");
    const taskAmount = ethers.parseEther("0.002");
    const deadline = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
    
    await paymentRouter.connect(client).createTask(
      agent1.address,
      "Test AI task: Write a short story about a robot",
      deadline,
      { value: taskAmount }
    );
    console.log("✅ Task created successfully");

    // 4. Complete the task in PaymentRouter (this will also update reputation)
    console.log("\n4️⃣ Completing the task in PaymentRouter...");
    await paymentRouter.connect(agent1).completeTask(
      1, // taskId
      85, // accuracy
      "Task completed successfully - story written with 85% accuracy"
    );
    console.log("✅ Task completed in PaymentRouter");

    // 5. Process payment
    console.log("\n5️⃣ Processing payment...");
    await paymentRouter.connect(client).processPayment(1);
    console.log("✅ Payment processed successfully");

    // 6. Check results
    console.log("\n6️⃣ Checking results...");
    const agentInfo = await reputation.getAgentInfo(agent1.address);
    console.log("📊 Agent Info:");
    console.log("   Total Tasks:", agentInfo.totalTasks.toString());
    console.log("   Successful Tasks:", agentInfo.successfulTasks.toString());
    console.log("   Total Accuracy:", agentInfo.totalAccuracy.toString());
    console.log("   Reputation Score:", agentInfo.reputationScore.toString());
    console.log("   Is Active:", agentInfo.isActive);

    console.log("\n🎉 Test events created successfully!");
    console.log("🔍 Check your Go event listener and Python oracle service for event processing logs");

  } catch (error) {
    console.error("❌ Error creating test events:", error);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Test events failed:", error);
    process.exit(1);
  }); 