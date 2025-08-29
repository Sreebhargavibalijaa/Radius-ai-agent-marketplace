const { ethers } = require("hardhat");

async function main() {
  console.log("🚀 Starting deployment of Reputation System on Radius Testnet...");
  console.log("=".repeat(70));
  
  // Get the deployer account
  const [deployer] = await ethers.getSigners();
  console.log("📝 Deploying contracts with account:", deployer.address);
  console.log("💰 Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "ETH");
  
  // Get network info
  const network = await deployer.provider.getNetwork();
  console.log("🌐 Network Chain ID:", network.chainId);
  console.log("🔗 Network Name:", hre.network.name);
  
  if (network.chainId !== 1223953) {
    console.log("⚠️  WARNING: You're not on Radius testnet (expected chainId: 1223953)");
    console.log("   Current chainId:", network.chainId);
    console.log("   Please run: npx hardhat run scripts/deploy_with_hashes.js --network radius_testnet");
    process.exit(1);
  }
  
  console.log("✅ Confirmed: Connected to Radius Testnet!");
  console.log("");

  // Deploy Reputation contract first
  console.log("📋 Deploying Reputation contract...");
  const Reputation = await ethers.getContractFactory("Reputation");
  const reputation = await Reputation.deploy();
  
  console.log("   📤 Transaction sent, waiting for deployment...");
  const reputationReceipt = await reputation.waitForDeployment();
  
  const reputationAddress = await reputation.getAddress();
  const reputationTxHash = reputationReceipt.deploymentTransaction().hash;
  
  console.log("✅ Reputation contract deployed successfully!");
  console.log("   📍 Contract Address:", reputationAddress);
  console.log("   🔗 Transaction Hash:", reputationTxHash);
  console.log("   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + reputationTxHash);
  console.log("");

  // Deploy PaymentRouter contract with Reputation contract address
  console.log("💳 Deploying PaymentRouter contract...");
  const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
  const paymentRouter = await PaymentRouter.deploy(reputationAddress);
  
  console.log("   📤 Transaction sent, waiting for deployment...");
  const paymentRouterReceipt = await paymentRouter.waitForDeployment();
  
  const paymentRouterAddress = await paymentRouter.getAddress();
  const paymentRouterTxHash = paymentRouterReceipt.deploymentTransaction().hash;
  
  console.log("✅ PaymentRouter contract deployed successfully!");
  console.log("   📍 Contract Address:", paymentRouterAddress);
  console.log("   🔗 Transaction Hash:", paymentRouterTxHash);
  console.log("   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + paymentRouterTxHash);
  console.log("");

  // Set PaymentRouter as oracle in Reputation contract
  console.log("🔗 Setting PaymentRouter as oracle in Reputation contract...");
  const setOracleTx = await reputation.setOracleAddress(paymentRouterAddress);
  const setOracleReceipt = await setOracleTx.wait();
  const setOracleTxHash = setOracleReceipt.hash;
  
  console.log("✅ Oracle address set successfully!");
  console.log("   🔗 Transaction Hash:", setOracleTxHash);
  console.log("   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/" + setOracleTxHash);
  console.log("");

  // Verify deployment
  console.log("🔍 Verifying deployment...");
  
  const reputationOracle = await reputation.oracleAddress();
  const paymentRouterReputation = await paymentRouter.reputationContract();
  
  console.log("📊 Deployment Summary:");
  console.log("   Reputation Contract:", reputationAddress);
  console.log("   PaymentRouter Contract:", paymentRouterAddress);
  console.log("   Reputation Oracle:", reputationOracle);
  console.log("   PaymentRouter Reputation:", paymentRouterReputation);
  console.log("");

  // Save deployment addresses with transaction hashes
  const deploymentInfo = {
    network: hre.network.name,
    chainId: network.chainId,
    deployer: deployer.address,
    contracts: {
      reputation: reputationAddress,
      paymentRouter: paymentRouterAddress
    },
    transactions: {
      reputationDeployment: reputationTxHash,
      paymentRouterDeployment: paymentRouterTxHash,
      setOracle: setOracleTxHash
    },
    timestamp: new Date().toISOString(),
    explorer: "https://explorer.testnet.radiustech.xyz"
  };
  
  const fs = require('fs');
  fs.writeFileSync(
    'deployment.json', 
    JSON.stringify(deploymentInfo, null, 2)
  );
  
  console.log("💾 Deployment info saved to deployment.json");
  console.log("");

  // Display verification instructions
  console.log("🔍 VERIFICATION INSTRUCTIONS:");
  console.log("=".repeat(50));
  console.log("To verify this deployment on Radius testnet explorer:");
  console.log("");
  console.log("1. Go to: https://explorer.testnet.radiustech.xyz");
  console.log("2. Search for these transaction hashes:");
  console.log("   • Reputation Contract:", reputationTxHash);
  console.log("   • PaymentRouter Contract:", paymentRouterTxHash);
  console.log("   • Set Oracle:", setOracleTxHash);
  console.log("");
  console.log("3. Or search for contract addresses:");
  console.log("   • Reputation:", reputationAddress);
  console.log("   • PaymentRouter:", paymentRouterAddress);
  console.log("");
  console.log("🎉 Reputation System deployment completed successfully!");
  console.log("");

  // Instructions for next steps
  console.log("📋 Next steps:");
  console.log("1. Update your .env file with the contract addresses:");
  console.log(`   REPUTATION_CONTRACT_ADDRESS=${reputationAddress}`);
  console.log(`   PAYMENT_ROUTER_CONTRACT_ADDRESS=${paymentRouterAddress}`);
  console.log("2. Run the Go event listener service");
  console.log("3. Start the Python oracle service");
  console.log("4. Test the system with sample tasks");
  console.log("");
  console.log("🔗 All transactions are now permanently recorded on Radius testnet!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  }); 