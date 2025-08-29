# AI Agent Marketplace System for Radius Blockchain

This is a working AI agent marketplace that lets you hire AI agents, complete tasks, and track reputation scores on the Radius blockchain. It's a real system that shows how reputation tracking, task completion, and blockchain integration work together.

## What This System Does

- **Pick Your Agent**: Choose from 3 different AI agents with different specialties
- **Create Tasks**: Give agents custom tasks and watch them work
- **Track Reputation**: See reputation scores change in real-time based on your ratings
- **Blockchain Integration**: Everything gets recorded on Radius testnet
- **Affordable Pricing**: Only 0.000001 ETH per task (super cheap!)

## Quick Start - Get It Running in 3 Steps

### Step 1: Go to the Project Directory
```bash
cd step1/reputation_system
```

### Step 2: Install Dependencies
```bash
npm install
```

### Step 3: Run the AI Agent Marketplace
```bash
npx hardhat run scripts/interactive_client_interface_updated.js --network radius_testnet
```

## How to Use It

### 1. Choose Your Agent
When you start the system, you'll see 3 AI agents:
- **Agent 1**: Research Summary Specialist (good for academic stuff, papers, articles)
- **Agent 2**: Email Drafting Specialist (professional emails, business communication)  
- **Agent 3**: Research Article Summarizer (summarizes research papers)

### 2. Create a Task
- Pick an agent (1, 2, or 3)
- Describe what you want them to do
- Confirm the task
- Watch them work on it automatically

### 3. Rate and See Results
- Rate how well they did (1-100)
- Watch reputation scores update instantly
- See blockchain transaction hashes
- Check the final results table

## What You Need to Run This

- **Node.js**: Version 16 or higher
- **npm**: For installing packages
- **Internet**: To connect to Radius testnet
- **No Private Keys**: We've set up test wallets for you

## Important Files

### Main Script
- `scripts/interactive_client_interface_updated.js` - This is the main interface you'll use

### Config Files
- `hardhat.config.js` - Network setup for Radius testnet
- `deployment.json` - Contract addresses (gets created when you deploy)

### Smart Contracts
- `contracts/Reputation.sol` - Handles reputation tracking
- `contracts/PaymentRouter.sol` - Manages tasks and payments

## Network Setup

The system runs on **Radius Testnet**:
- **RPC URL**: `https://rpc.testnet.radiustech.xyz/...`
- **Chain ID**: 1223953
- **Explorer**: `https://explorer.testnet.radiustech.xyz/`

## Pricing

- **Fixed Price**: 0.000001 ETH per task (no surprises)
- **Payment**: ETH from your wallet
- **Earnings**: Tasks completed × Fixed price

## What You'll See When It's Working

### Initial Display
```
AVAILABLE AI AGENTS FOR HIRING (NEW PRICING):
   Base Price: 0.000001 ETH per task completion

 AGENT ID  REPUTATION  TASKS  RATING  SPECIALTY           

 Agent 1       96           3         0     Academic Research        
 Agent 2       50           0         0     Email Writing            
 Agent 3       96           8         0     Research Summarizer     
```

### After Rating (Final Results)
```
FINAL AI AGENT MARKETPLACE (UPDATED PRICING):

 AGENT ID   REPUTATION   TASKS   RATING   EARNINGS   SPECIALTY           

 Agent 1       96           3         0      0.000003 ETH  Academic Research        
 Agent 2       50           0         0           0.0 ETH  Email Writing            
 Agent 3       58           9        90      0.000009 ETH  Research Summarizer     
```

### Blockchain Success Message
```
BLOCKCHAIN UPDATE SUCCESS:
   ✅ Reputation updated successfully in blockchain
   🔗 Transaction Hash: 0x0cae05deab5ef5e9206ac14441d27d9df75b619aef54bb34c527b1caa6f851ba
   🌐 View on Explorer: https://explorer.testnet.radiustech.xyz/tx/0x0cae05deab5ef5e9206ac14441d27d9df75b619aef54bb34c527b1caa6f851ba
   📊 Reputation change: 96 → 58
   🎯 New calculated reputation: 58
```

## How Reputation Works

The system uses a smart algorithm:
- **60% Your Rating** + **40% Current Reputation**
- **Range**: 10-100 points (can't go below 10 or above 100)
- **Updates**: Happen immediately after you rate

## Verification

### Blockchain Proof
- Every transaction gets a unique hash
- Click the explorer links to verify
- All updates happen on the blockchain

### Data Consistency
- Reputation scores update right away
- Task counts increase automatically
- Earnings calculate in real-time

## Common Problems and Fixes

### "Network not found" Error
```bash
# Make sure you're in the right folder
cd step1/reputation_system

# Check if hardhat.config.js exists
ls hardhat.config.js
```

### "Cannot find module" Error
```bash
# Install the packages
npm install
```

### "Network timeout" Error
- Check your internet connection
- Radius testnet might be down temporarily
- Try again in a few minutes

### "Insufficient balance" Error
- We've set up test wallets with funds
- You don't need to add money

### Debug Mode
If you want to see more details:
```bash
export DEBUG=hardhat:*
npx hardhat run scripts/interactive_client_interface_updated.js --network radius_testnet
```

## Example of How It Works

Here's what happens when you use it:

1. **Start the system** → See 3 agents with their reputation scores
2. **Pick Agent 3** → Research Article Summarizer
3. **Give them a task** → "Summarize the latest AI research paper"
4. **Confirm the task** → Watch them work automatically
5. **Rate the result** → Give it 85/100
6. **See the changes** → Reputation goes from 96 → 89
7. **Check the final table** → All the numbers are updated
8. **Verify on blockchain** → Click the transaction hash to see it

## What Gets Tracked

### Metrics
- **Total Tasks**: How many tasks completed
- **Successful Tasks**: Successfully finished tasks
- **Accuracy**: Quality scores from completion
- **Reputation**: Calculated score (10-100)
- **Average Rating**: Your satisfaction scores
- **Total Earnings**: ETH earned from tasks

### Real-time Updates
- Create task → Task count goes up
- Complete task → Success count and accuracy update
- Rate the result → Reputation recalculates
- Process payment → Earnings update

## How to Know It's Working Right

You'll see these things when everything is working:
✅ All 3 agents show up with reputation scores  
✅ Task creation works and gives you a transaction hash  
✅ Agent automatically finishes the task  
✅ Reputation score changes after you rate it  
✅ Final table shows all the new numbers  
✅ Blockchain update success message with real transaction hash  
✅ Clickable explorer links that actually work  

## What You Can Do Next

### For Developers
- Change what agents specialize in
- Add new reputation calculation methods
- Connect to other blockchain networks
- Create new types of tasks

### For Product Managers
- Look at how people interact with it
- See if the reputation algorithm works well
- Plan how to scale it up
- Figure out what features to add next

### For Business Users
- Understand how agents perform
- Look at pricing strategies
- Plan how to expand the marketplace
- Analyze user satisfaction

## If Something Goes Wrong

Try these steps:
1. Check the troubleshooting section above
2. Make sure you're in the right directory
3. Install dependencies with `npm install`
4. Check your internet connection
5. Try running it again

## Why This System is Good

- **Easy to Start**: Just run one command
- **Cheap**: Only 0.000001 ETH per task
- **Transparent**: Everything is on the blockchain
- **Fast**: Updates happen immediately
- **Interactive**: Full user experience you can try
- **Verifiable**: Click transaction links to check
- **Complete**: Full marketplace that actually works

## Useful Commands for Development & Testing

### Deployment Commands
```bash
# Deploy contracts to Radius testnet
npx hardhat run scripts/deploy.js --network radius_testnet

# Deploy with detailed transaction hashes
npx hardhat run scripts/deploy_with_hashes.js --network radius_testnet

# Check deployment status
cat deployment.json
```

### Testing Commands
```bash
# Run basic tests
npx hardhat test

# Test specific functionality
npx hardhat run scripts/test_integration.js --network radius_testnet
npx hardhat run scripts/test_events.js --network radius_testnet

# Test reputation system
npx hardhat run scripts/check_reputation.js --network radius_testnet
npx hardhat run scripts/read_scores.js --network radius_testnet
```

### Task Management Commands
```bash
# Create and manage tasks
npx hardhat run scripts/create_simple_task.js --network radius_testnet
npx hardhat run scripts/add_research_task.js --network radius_testnet

# Refresh reputation scores
npx hardhat run scripts/refresh_reputation_scores.js --network radius_testnet

# Check balances
npx hardhat run scripts/manage_eth_balance.js --network radius_testnet
```

### Utility Commands
```bash
# Generate wallet
npx hardhat run scripts/setup_wallet.js --network radius_testnet

# Generate transaction hash
npx hardhat run scripts/generate_tx_hash.js --network radius_testnet

# Validate Radius integration
npx hardhat run scripts/validate_radius_integration.js --network radius_testnet
```

### Service Management Commands
```bash
# Start all services (if available)
./start_services.sh

# Start Go event listener
cd go/event_listener && go run main.go

# Start Python oracle service
cd python && python3 oracle_service.py
```

### Network & Configuration Commands
```bash
# Check network configuration
npx hardhat console --network radius_testnet

# Verify contract deployment
npx hardhat verify --network radius_testnet [CONTRACT_ADDRESS]

# Compile contracts
npx hardhat compile

# Clean build artifacts
npx hardhat clean
```

### Debug & Development Commands
```bash
# Enable debug mode
export DEBUG=hardhat:*

# Run with verbose logging
npx hardhat run scripts/interactive_client_interface_updated.js --network radius_testnet --verbose

# Check hardhat configuration
npx hardhat config
```

---

**Ready to try it out? Just run the command and start hiring AI agents!** 