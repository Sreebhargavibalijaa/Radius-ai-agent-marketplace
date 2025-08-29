#!/bin/bash

# Start AI Agent Reputation System Services
echo "🚀 Starting AI Agent Reputation System Services..."

# Set environment variables
export PAYMENT_ROUTER_CONTRACT_ADDRESS="0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512"
export REPUTATION_CONTRACT_ADDRESS="0x5FbDB2315678afecb367f032d93F642f64180aa3"
export RADIUS_RPC_URL="http://127.0.0.1:8545"
export ORACLE_SERVICE_URL="http://localhost:8080"
export START_BLOCK="0"
export EVENT_INTERVAL="15s"

echo "🔧 Environment variables set:"
echo "   Payment Router: $PAYMENT_ROUTER_CONTRACT_ADDRESS"
echo "   Reputation Contract: $REPUTATION_CONTRACT_ADDRESS"
echo "   RPC URL: $RADIUS_RPC_URL"
echo "   Oracle Service: $ORACLE_SERVICE_URL"

# Check if Python oracle service is already running
if ! curl -s http://localhost:8080/health > /dev/null 2>&1; then
    echo "🐍 Starting Python Oracle Service..."
    cd python
    python3 oracle_service.py &
    ORACLE_PID=$!
    echo "   Oracle Service PID: $ORACLE_PID"
    
    # Wait for oracle service to start
    echo "⏳ Waiting for Oracle Service to start..."
    for i in {1..30}; do
        if curl -s http://localhost:8080/health > /dev/null 2>&1; then
            echo "✅ Oracle Service is ready!"
            break
        fi
        echo "   Waiting... ($i/30)"
        sleep 2
    done
else
    echo "✅ Python Oracle Service is already running"
fi

# Start Go Event Listener
echo "🐹 Starting Go Event Listener..."
cd go/event_listener
go run main.go

# Cleanup on exit
trap "echo '🛑 Shutting down services...'; kill $ORACLE_PID 2>/dev/null; exit" INT TERM
wait 