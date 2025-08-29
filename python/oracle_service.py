#!/usr/bin/env python3
"""
AI Agent Reputation Oracle Service
Processes blockchain events and updates reputation scores on Radius blockchain
"""

import os
import json
import time
import logging
import asyncio
import aiohttp
from typing import Dict, List, Optional, Any
from dataclasses import dataclass
from datetime import datetime, timedelta
import requests
from web3 import Web3
from web3.contract import Contract
from web3.middleware import geth_poa_middleware
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@dataclass
class EventData:
    """Represents a blockchain event"""
    event_type: str
    task_id: int
    agent_address: str
    client_address: str
    amount: str
    accuracy: int
    metadata: str
    timestamp: int
    block_number: int
    tx_hash: str

@dataclass
class AgentMetrics:
    """Represents agent performance metrics"""
    total_tasks: int = 0
    successful_tasks: int = 0
    total_accuracy: int = 0
    last_update_time: int = 0
    reputation_score: int = 50
    is_active: bool = True

class ReputationOracle:
    """Oracle service for processing reputation updates"""
    
    def __init__(self):
        # Load configuration
        self.rpc_url = os.getenv("RADIUS_RPC_URL", "https://rpc.testnet.radiustech.xyz/qijy3pnozupwj6ddtgs78uo6vahvi5soqqrywfzoivsw5srh")
        self.private_key = os.getenv("PRIVATE_KEY")
        self.reputation_contract_address = os.getenv("REPUTATION_CONTRACT_ADDRESS")
        self.payment_router_address = os.getenv("PAYMENT_ROUTER_CONTRACT_ADDRESS")
        
        # Oracle configuration
        self.update_interval = int(os.getenv("ORACLE_UPDATE_INTERVAL", "300"))  # 5 minutes
        self.reputation_threshold = int(os.getenv("REPUTATION_UPDATE_THRESHOLD", "5"))
        
        # Initialize Web3
        self.w3 = Web3(Web3.HTTPProvider(self.rpc_url))
        self.w3.middleware_onion.inject(geth_poa_middleware, layer=0)
        
        # Validate connection
        if not self.w3.is_connected():
            raise ConnectionError(f"Failed to connect to Radius RPC: {self.rpc_url}")
        
        logger.info(f"✅ Connected to Radius RPC: {self.rpc_url}")
        logger.info(f"🔗 Chain ID: {self.w3.eth.chain_id}")
        
        # Load contract ABIs
        self.reputation_abi = self._load_contract_abi("Reputation")
        self.payment_router_abi = self._load_contract_abi("PaymentRouter")
        
        # Initialize contracts
        self.reputation_contract = self.w3.eth.contract(
            address=self.reputation_contract_address,
            abi=self.reputation_abi
        ) if self.reputation_contract_address else None
        
        self.payment_router_contract = self.w3.eth.contract(
            address=self.payment_router_address,
            abi=self.payment_router_abi
        ) if self.payment_router_address else None
        
        # Event processing queue
        self.event_queue: List[EventData] = []
        self.processed_events: set = set()
        
        # Agent metrics cache
        self.agent_metrics: Dict[str, AgentMetrics] = {}
        
        # Statistics
        self.stats = {
            "events_processed": 0,
            "reputation_updates": 0,
            "errors": 0,
            "last_update": None
        }
    
    def _load_contract_abi(self, contract_name: str) -> List[Dict]:
        """Load contract ABI from artifacts"""
        try:
            # Try to load from Hardhat artifacts
            artifacts_path = f"../artifacts/contracts/{contract_name}.sol/{contract_name}.json"
            if os.path.exists(artifacts_path):
                with open(artifacts_path, 'r') as f:
                    artifact = json.load(f)
                    return artifact['abi']
            
            # Fallback to compiled ABI
            compiled_path = f"../artifacts/{contract_name}.json"
            if os.path.exists(compiled_path):
                with open(compiled_path, 'r') as f:
                    artifact = json.load(f)
                    return artifact['abi']
            
            logger.warning(f"⚠️ ABI not found for {contract_name}, using minimal interface")
            return self._get_minimal_abi(contract_name)
            
        except Exception as e:
            logger.error(f"❌ Failed to load ABI for {contract_name}: {e}")
            return self._get_minimal_abi(contract_name)
    
    def _get_minimal_abi(self, contract_name: str) -> List[Dict]:
        """Get minimal ABI for basic contract interaction"""
        if contract_name == "Reputation":
            return [
                {
                    "inputs": [
                        {"name": "taskId", "type": "uint256"},
                        {"name": "agentAddress", "type": "address"},
                        {"name": "success", "type": "bool"},
                        {"name": "accuracy", "type": "uint256"},
                        {"name": "metadata", "type": "string"}
                    ],
                    "name": "updateTaskResult",
                    "outputs": [],
                    "stateMutability": "nonpayable",
                    "type": "function"
                },
                {
                    "inputs": [{"name": "agentAddress", "type": "address"}],
                    "name": "getAgentInfo",
                    "outputs": [
                        {"name": "metrics", "type": "tuple", "components": [
                            {"name": "totalTasks", "type": "uint256"},
                            {"name": "successfulTasks", "type": "uint256"},
                            {"name": "totalAccuracy", "type": "uint256"},
                            {"name": "lastUpdateTime", "type": "uint256"},
                            {"name": "reputationScore", "type": "uint256"},
                            {"name": "isActive", "type": "bool"}
                        ]},
                        {"name": "reputationScore", "type": "uint256"},
                        {"name": "isActive", "type": "bool"}
                    ],
                    "stateMutability": "view",
                    "type": "function"
                }
            ]
        elif contract_name == "PaymentRouter":
            return [
                {
                    "inputs": [{"name": "agentAddress", "type": "address"}],
                    "name": "getAgentProfile",
                    "outputs": [
                        {"name": "totalEarnings", "type": "uint256"},
                        {"name": "completedTasks", "type": "uint256"},
                        {"name": "averageRating", "type": "uint256"},
                        {"name": "isActive", "type": "bool"},
                        {"name": "minimumPrice", "type": "uint256"}
                    ],
                    "stateMutability": "view",
                    "type": "function"
                }
            ]
        return []
    
    async def start(self):
        """Start the oracle service"""
        logger.info("🚀 Starting Reputation Oracle Service...")
        
        # Validate contracts
        if not self.reputation_contract:
            logger.error("❌ Reputation contract not initialized")
            return
        
        if not self.payment_router_contract:
            logger.error("❌ Payment Router contract not initialized")
            return
        
        # Start event processing loop
        asyncio.create_task(self._event_processing_loop())
        
        # Start periodic reputation updates
        asyncio.create_task(self._periodic_reputation_updates())
        
        # Start HTTP server for receiving events
        await self._start_http_server()
    
    async def _event_processing_loop(self):
        """Main event processing loop"""
        while True:
            try:
                if self.event_queue:
                    event = self.event_queue.pop(0)
                    await self._process_event(event)
                
                await asyncio.sleep(1)  # Process events every second
                
            except Exception as e:
                logger.error(f"❌ Error in event processing loop: {e}")
                self.stats["errors"] += 1
                await asyncio.sleep(5)
    
    async def _process_event(self, event: EventData):
        """Process a single blockchain event"""
        try:
            event_id = f"{event.tx_hash}_{event.task_id}"
            
            if event_id in self.processed_events:
                logger.debug(f"⏭️ Event already processed: {event_id}")
                return
            
            logger.info(f"📥 Processing event: {event.event_type} for task {event.task_id}")
            
            # Process based on event type
            if event.event_type == "TaskCompleted":
                await self._handle_task_completed(event)
            elif event.event_type == "TaskCreated":
                await self._handle_task_created(event)
            elif event.event_type == "PaymentProcessed":
                await self._handle_payment_processed(event)
            
            # Mark as processed
            self.processed_events.add(event_id)
            self.stats["events_processed"] += 1
            
            # Clean up old processed events (keep last 1000)
            if len(self.processed_events) > 1000:
                self.processed_events.clear()
            
        except Exception as e:
            logger.error(f"❌ Error processing event {event.task_id}: {e}")
            self.stats["errors"] += 1
    
    async def _handle_task_completed(self, event: EventData):
        """Handle task completion event"""
        try:
            # Update local metrics cache
            if event.agent_address not in self.agent_metrics:
                self.agent_metrics[event.agent_address] = AgentMetrics()
            
            metrics = self.agent_metrics[event.agent_address]
            metrics.total_tasks += 1
            
            if event.accuracy >= 70:  # Consider 70%+ as successful
                metrics.successful_tasks += 1
            
            metrics.total_accuracy += event.accuracy
            metrics.last_update_time = event.timestamp
            
            # Calculate new reputation score
            new_score = self._calculate_reputation_score(metrics)
            metrics.reputation_score = new_score
            
            logger.info(f"📊 Updated metrics for {event.agent_address}: "
                       f"Tasks: {metrics.total_tasks}, Success: {metrics.successful_tasks}, "
                       f"Accuracy: {metrics.total_accuracy // metrics.total_tasks}%, "
                       f"Reputation: {new_score}")
            
            # Update blockchain reputation
            await self._update_blockchain_reputation(event)
            
        except Exception as e:
            logger.error(f"❌ Error handling task completion: {e}")
    
    async def _handle_task_created(self, event: EventData):
        """Handle task creation event"""
        logger.info(f"📋 New task created: {event.task_id} for agent {event.agent_address}")
        # Task creation doesn't require immediate reputation update
    
    async def _handle_payment_processed(self, event: EventData):
        """Handle payment processed event"""
        logger.info(f"💳 Payment processed for task {event.task_id}: {event.amount} wei")
        # Payment processing doesn't require immediate reputation update
    
    def _calculate_reputation_score(self, metrics: AgentMetrics) -> int:
        """Calculate reputation score based on metrics"""
        if metrics.total_tasks == 0:
            return 50  # Neutral score for new agents
        
        # Success rate component (40% weight)
        success_rate = (metrics.successful_tasks * 100) // metrics.total_tasks
        success_score = (success_rate * 40) // 100
        
        # Accuracy component (40% weight)
        avg_accuracy = metrics.total_accuracy // metrics.total_tasks
        accuracy_score = (avg_accuracy * 40) // 100
        
        # Activity component (20% weight)
        days_since_update = (int(time.time()) - metrics.last_update_time) // 86400
        activity_score = 20
        if days_since_update > 30:
            activity_score = 0
        elif days_since_update > 7:
            activity_score = 10
        
        total_score = success_score + accuracy_score + activity_score
        
        # Apply reputation decay for inactive agents
        if days_since_update > 7:
            decay_amount = (days_since_update - 7) * 1  # 1% per day
            if decay_amount > total_score:
                total_score = 10  # Minimum threshold
            else:
                total_score -= decay_amount
        
        return max(10, min(100, total_score))  # Clamp between 10-100
    
    async def _update_blockchain_reputation(self, event: EventData):
        """Update reputation on the blockchain"""
        try:
            if not self.reputation_contract:
                logger.warning("⚠️ Reputation contract not available")
                return
            
            # Prepare transaction
            nonce = self.w3.eth.get_transaction_count(self.w3.to_checksum_address(self.private_key))
            
            # Build transaction
            tx = self.reputation_contract.functions.updateTaskResult(
                event.task_id,
                event.agent_address,
                event.accuracy >= 70,  # Success threshold
                event.accuracy,
                event.metadata or ""
            ).build_transaction({
                'from': self.w3.to_checksum_address(self.private_key),
                'nonce': nonce,
                'gas': 200000,
                'gasPrice': self.w3.eth.gas_price
            })
            
            # Sign and send transaction
            signed_tx = self.w3.eth.account.sign_transaction(tx, self.private_key)
            tx_hash = self.w3.eth.send_raw_transaction(signed_tx.rawTransaction)
            
            # Wait for confirmation
            receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash, timeout=120)
            
            if receipt.status == 1:
                logger.info(f"✅ Reputation updated on blockchain: {tx_hash.hex()}")
                self.stats["reputation_updates"] += 1
                self.stats["last_update"] = datetime.now().isoformat()
            else:
                logger.error(f"❌ Transaction failed: {tx_hash.hex()}")
                self.stats["errors"] += 1
                
        except Exception as e:
            logger.error(f"❌ Error updating blockchain reputation: {e}")
            self.stats["errors"] += 1
    
    async def _periodic_reputation_updates(self):
        """Periodically update reputation scores"""
        while True:
            try:
                await asyncio.sleep(self.update_interval)
                
                logger.info("🔄 Running periodic reputation updates...")
                
                # Process any pending events
                if self.event_queue:
                    logger.info(f"📥 Processing {len(self.event_queue)} pending events...")
                
                # Update statistics
                logger.info(f"📊 Oracle Statistics: {json.dumps(self.stats, indent=2)}")
                
            except Exception as e:
                logger.error(f"❌ Error in periodic updates: {e}")
    
    async def _start_http_server(self):
        """Start HTTP server to receive events from Go service"""
        from aiohttp import web
        
        async def handle_event(request):
            """Handle incoming event data"""
            try:
                data = await request.json()
                event = EventData(
                    event_type=data.get('event_type'),
                    task_id=data.get('task_id'),
                    agent_address=data.get('agent_address'),
                    client_address=data.get('client_address'),
                    amount=data.get('amount'),
                    accuracy=data.get('accuracy'),
                    metadata=data.get('metadata'),
                    timestamp=data.get('timestamp'),
                    block_number=data.get('block_number'),
                    tx_hash=data.get('tx_hash')
                )
                
                # Add to processing queue
                self.event_queue.append(event)
                
                return web.json_response({
                    'status': 'success',
                    'message': f'Event {event.event_type} queued for processing'
                })
                
            except Exception as e:
                logger.error(f"❌ Error handling HTTP event: {e}")
                return web.json_response({
                    'status': 'error',
                    'message': str(e)
                }, status=400)
        
        async def handle_health(request):
            """Health check endpoint"""
            return web.json_response({
                'status': 'healthy',
                'timestamp': datetime.now().isoformat(),
                'stats': self.stats,
                'queue_size': len(self.event_queue),
                'connected_agents': len(self.agent_metrics)
            })
        
        # Create web application
        app = web.Application()
        app.router.add_post('/event', handle_event)
        app.router.add_get('/health', handle_health)
        
        # Start server
        runner = web.AppRunner(app)
        await runner.setup()
        
        port = int(os.getenv("ORACLE_PORT", "8080"))
        site = web.TCPSite(runner, '0.0.0.0', port)
        
        await site.start()
        logger.info(f"🌐 HTTP server started on port {port}")
        
        # Keep server running
        while True:
            await asyncio.sleep(1)

async def main():
    """Main entry point"""
    try:
        oracle = ReputationOracle()
        await oracle.start()
    except KeyboardInterrupt:
        logger.info("🛑 Oracle service stopped by user")
    except Exception as e:
        logger.error(f"❌ Oracle service failed: {e}")
        raise

if __name__ == "__main__":
    asyncio.run(main()) 