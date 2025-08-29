#!/bin/bash

# AI Agent Reputation System Deployment Script
# This script deploys the complete reputation system on Radius blockchain

set -e

echo "🚀 Starting AI Agent Reputation System Deployment..."
echo "=================================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if .env file exists
if [ ! -f ".env" ]; then
    print_error ".env file not found. Please create one with your configuration."
    echo "Required environment variables:"
    echo "  RADIUS_RPC_URL=https://rpc.testnet.radiustech.xyz/qijy3pnozupwj6ddtgs78uo6vahvi5soqqrywfzoivsw5srh"
    echo "  PRIVATE_KEY=your_private_key_here"
    echo "  REPUTATION_CONTRACT_ADDRESS= (will be populated after deployment)"
    echo "  PAYMENT_ROUTER_CONTRACT_ADDRESS= (will be populated after deployment)"
    exit 1
fi

# Load environment variables
source .env

# Validate required environment variables
if [ -z "$PRIVATE_KEY" ]; then
    print_error "PRIVATE_KEY environment variable is required"
    exit 1
fi

if [ -z "$RADIUS_RPC_URL" ]; then
    print_error "RADIUS_RPC_URL environment variable is required"
    exit 1
fi

print_status "Environment variables loaded successfully"

# Check if Node.js and npm are installed
if ! command -v node &> /dev/null; then
    print_error "Node.js is not installed. Please install Node.js 16+ and try again."
    exit 1
fi

if ! command -v npm &> /dev/null; then
    print_error "npm is not installed. Please install npm and try again."
    exit 1
fi

print_success "Node.js $(node --version) and npm $(npm --version) detected"

# Check if Go is installed
if ! command -v go &> /dev/null; then
    print_warning "Go is not installed. The Go event listener service will not be available."
    GO_AVAILABLE=false
else
    print_success "Go $(go version) detected"
    GO_AVAILABLE=true
fi

# Check if Python 3 is installed
if ! command -v python3 &> /dev/null; then
    print_error "Python 3 is not installed. Please install Python 3.8+ and try again."
    exit 1
fi

print_success "Python $(python3 --version) detected"

# Install Node.js dependencies
print_status "Installing Node.js dependencies..."
npm install

if [ $? -eq 0 ]; then
    print_success "Node.js dependencies installed successfully"
else
    print_error "Failed to install Node.js dependencies"
    exit 1
fi

# Compile smart contracts
print_status "Compiling smart contracts..."
npm run compile

if [ $? -eq 0 ]; then
    print_success "Smart contracts compiled successfully"
else
    print_error "Failed to compile smart contracts"
    exit 1
fi

# Deploy smart contracts
print_status "Deploying smart contracts to Radius testnet..."
npm run deploy

if [ $? -eq 0 ]; then
    print_success "Smart contracts deployed successfully"
    
    # Check if deployment.json was created
    if [ -f "deployment.json" ]; then
        print_status "Reading deployment addresses..."
        
        # Extract contract addresses
        REPUTATION_ADDRESS=$(node -e "console.log(require('./deployment.json').contracts.reputation)")
        PAYMENT_ROUTER_ADDRESS=$(node -e "console.log(require('./deployment.json').contracts.paymentRouter)")
        
        print_success "Reputation Contract: $REPUTATION_ADDRESS"
        print_success "Payment Router Contract: $PAYMENT_ROUTER_ADDRESS"
        
        # Update .env file with contract addresses
        print_status "Updating .env file with contract addresses..."
        sed -i.bak "s/REPUTATION_CONTRACT_ADDRESS=/REPUTATION_CONTRACT_ADDRESS=$REPUTATION_ADDRESS/" .env
        sed -i.bak "s/PAYMENT_ROUTER_CONTRACT_ADDRESS=/PAYMENT_ROUTER_CONTRACT_ADDRESS=$PAYMENT_ROUTER_ADDRESS/" .env
        
        print_success ".env file updated with contract addresses"
    else
        print_warning "deployment.json not found. Please manually update your .env file with contract addresses."
    fi
else
    print_error "Failed to deploy smart contracts"
    exit 1
fi

# Install Python dependencies
print_status "Installing Python dependencies..."
cd python
python3 -m pip install -r requirements.txt

if [ $? -eq 0 ]; then
    print_success "Python dependencies installed successfully"
else
    print_warning "Failed to install Python dependencies. You may need to install them manually."
fi

cd ..

# Install Go dependencies (if Go is available)
if [ "$GO_AVAILABLE" = true ]; then
    print_status "Installing Go dependencies..."
    cd go/event_listener
    go mod tidy
    
    if [ $? -eq 0 ]; then
        print_success "Go dependencies installed successfully"
    else
        print_warning "Failed to install Go dependencies"
    fi
    
    cd ../..
fi

# Create necessary directories
print_status "Creating necessary directories..."
mkdir -p logs
mkdir -p data
mkdir -p cache

print_success "Directories created successfully"

# Set up environment for services
print_status "Setting up environment for services..."

# Create a startup script for the oracle service
cat > start_oracle.sh << 'EOF'
#!/bin/bash
cd "$(dirname "$0")"
source .env
cd python
python3 oracle_service.py
EOF

chmod +x start_oracle.sh

# Create a startup script for the Go event listener (if Go is available)
if [ "$GO_AVAILABLE" = true ]; then
    cat > start_event_listener.sh << 'EOF'
#!/bin/bash
cd "$(dirname "$0")"
source .env
cd go/event_listener
go run main.go
EOF

chmod +x start_event_listener.sh
fi

# Create a startup script for the NANDA integration
cat > start_nanda_bridge.sh << 'EOF'
#!/bin/bash
cd "$(dirname "$0")"
source .env
cd nanda_integration
python3 reputation_bridge.py
EOF

chmod +x start_nanda_bridge.sh

print_success "Startup scripts created successfully"

# Create a comprehensive startup script
cat > start_all.sh << 'EOF'
#!/bin/bash
cd "$(dirname "$0")"
source .env

echo "🚀 Starting AI Agent Reputation System..."

# Start services in background
echo "📡 Starting Oracle Service..."
./start_oracle.sh &
ORACLE_PID=$!

echo "🔍 Starting Event Listener..."
./start_event_listener.sh &
EVENT_LISTENER_PID=$!

echo "🌉 Starting NANDA Bridge..."
./start_nanda_bridge.sh &
NANDA_BRIDGE_PID=$!

echo "✅ All services started. PIDs:"
echo "   Oracle Service: $ORACLE_PID"
echo "   Event Listener: $EVENT_LISTENER_PID"
echo "   NANDA Bridge: $NANDA_BRIDGE_PID"

# Wait for all services
wait $ORACLE_PID $EVENT_LISTENER_PID $NANDA_BRIDGE_PID
EOF

chmod +x start_all.sh

# Create a stop script
cat > stop_all.sh << 'EOF'
#!/bin/bash
echo "🛑 Stopping AI Agent Reputation System..."

# Kill all related processes
pkill -f "oracle_service.py"
pkill -f "reputation_bridge.py"
pkill -f "event_listener"

echo "✅ All services stopped"
EOF

chmod +x stop_all.sh

# Create a health check script
cat > health_check.sh << 'EOF'
#!/bin/bash
cd "$(dirname "$0")"
source .env

echo "🔍 Health Check for AI Agent Reputation System"
echo "=============================================="

# Check Oracle Service
echo "📡 Oracle Service:"
if curl -s http://localhost:8080/health > /dev/null 2>&1; then
    echo "   ✅ Running on port 8080"
else
    echo "   ❌ Not responding on port 8080"
fi

# Check Event Listener
echo "🔍 Event Listener:"
if pgrep -f "event_listener" > /dev/null; then
    echo "   ✅ Running"
else
    echo "   ❌ Not running"
fi

# Check NANDA Bridge
echo "🌉 NANDA Bridge:"
if pgrep -f "reputation_bridge.py" > /dev/null; then
    echo "   ✅ Running"
else
    echo "   ❌ Not running"
fi

# Check blockchain connection
echo "🔗 Blockchain Connection:"
if curl -s -X POST -H "Content-Type: application/json" \
    --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
    $RADIUS_RPC_URL > /dev/null 2>&1; then
    echo "   ✅ Connected to Radius RPC"
else
    echo "   ❌ Cannot connect to Radius RPC"
fi

echo "=============================================="
EOF

chmod +x health_check.sh

print_success "All startup and utility scripts created successfully"

# Display final instructions
echo ""
echo "🎉 AI Agent Reputation System Deployment Completed!"
echo "=================================================="
echo ""
echo "📋 Next Steps:"
echo "1. Verify your .env file contains the correct contract addresses"
echo "2. Start the system using: ./start_all.sh"
echo "3. Check system health using: ./health_check.sh"
echo "4. Stop the system using: ./stop_all.sh"
echo ""
echo "🔧 Individual Services:"
echo "   Oracle Service: ./start_oracle.sh"
if [ "$GO_AVAILABLE" = true ]; then
    echo "   Event Listener: ./start_event_listener.sh"
fi
echo "   NANDA Bridge: ./start_nanda_bridge.sh"
echo ""
echo "📊 Monitoring:"
echo "   Oracle Health: http://localhost:8080/health"
echo "   Logs: Check the logs/ directory"
echo ""
echo "🌐 Integration:"
echo "   The system is now ready to integrate with NANDA's agent bridge"
echo "   Reputation scores will be automatically updated based on task completion"
echo "   Agents can be discovered and ranked based on their reputation scores"
echo ""
echo "=================================================="
print_success "Deployment completed successfully!" 