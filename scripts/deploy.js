const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Starting deployment of Reputation System...");
  
  // Get the deployer account
  const [deployer] = await ethers.getSigners();
  console.log("📝 Deploying contracts with account:", deployer.address);
  console.log("💰 Account balance:", (await deployer.provider.getBalance(deployer.address)).toString());

  // Deploy Reputation contract first
  console.log("\n📋 Deploying Reputation contract...");
  const Reputation = await ethers.getContractFactory("Reputation");
  const reputation = await Reputation.deploy();
  await reputation.waitForDeployment();
  
  const reputationAddress = await reputation.getAddress();
  console.log("✅ Reputation contract deployed to:", reputationAddress);
  
  // Deploy PaymentRouter contract with Reputation contract address
  console.log("\n💳 Deploying PaymentRouter contract...");
  const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
  const paymentRouter = await PaymentRouter.deploy(reputationAddress);
  await paymentRouter.waitForDeployment();
  
  const paymentRouterAddress = await paymentRouter.getAddress();
  console.log("✅ PaymentRouter contract deployed to:", paymentRouterAddress);
  
  // Set PaymentRouter as oracle in Reputation contract
  console.log("\n🔗 Setting PaymentRouter as oracle in Reputation contract...");
  const setOracleTx = await reputation.setOracleAddress(paymentRouterAddress);
  await setOracleTx.wait();
  console.log("✅ Oracle address set successfully");
  
  // Verify deployment
  console.log("\n🔍 Verifying deployment...");
  
  const reputationOracle = await reputation.oracleAddress();
  const paymentRouterReputation = await paymentRouter.reputationContract();
  
  console.log("📊 Deployment Summary:");
  console.log("   Reputation Contract:", reputationAddress);
  console.log("   PaymentRouter Contract:", paymentRouterAddress);
  console.log("   Reputation Oracle:", reputationOracle);
  console.log("   PaymentRouter Reputation:", paymentRouterReputation);
  
  // Save deployment addresses
  const deploymentInfo = {
    network: hre.network.name,
    deployer: deployer.address,
    contracts: {
      reputation: reputationAddress,
      paymentRouter: paymentRouterAddress
    },
    timestamp: new Date().toISOString()
  };
  
  const fs = require('fs');
  fs.writeFileSync(
    'deployment.json', 
    JSON.stringify(deploymentInfo, null, 2)
  );
  
  console.log("\n💾 Deployment info saved to deployment.json");
  console.log("\n🎉 Reputation System deployment completed successfully!");
  
  // Instructions for next steps
  console.log("\n📋 Next steps:");
  console.log("1. Update your .env file with the contract addresses:");
  console.log(`   REPUTATION_CONTRACT_ADDRESS=${reputationAddress}`);
  console.log(`   PAYMENT_ROUTER_CONTRACT_ADDRESS=${paymentRouterAddress}`);
  console.log("2. Run the Go event listener service");
  console.log("3. Start the Python oracle service");
  console.log("4. Test the system with sample tasks");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  }); 