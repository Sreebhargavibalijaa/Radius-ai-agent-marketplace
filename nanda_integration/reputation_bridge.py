#!/usr/bin/env python3
"""
Reputation Bridge for NANDA Integration
Connects the reputation system with NANDA's agent bridge for reputation-based agent discovery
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

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@dataclass
class AgentReputation:
    """Represents agent reputation information"""
    agent_id: str
    agent_address: str
    reputation_score: int
    total_tasks: int
    successful_tasks: int
    average_accuracy: float
    last_active: datetime
    minimum_price: str
    is_verified: bool

@dataclass
class TaskRecommendation:
    """Represents a task recommendation based on reputation"""
    agent_id: str
    agent_address: str
    reputation_score: int
    confidence: float
    estimated_cost: str
    reasoning: str

class ReputationBridge:
    """Bridge between reputation system and NANDA agent registry"""
    
    def __init__(self):
        # Configuration
        self.rpc_url = os.getenv("RADIUS_RPC_URL", "https://rpc.testnet.radiustech.xyz/qijy3pnozupwj6ddtgs78uo6vahvi5soqqrywfzoivsw5srh")
        self.nanda_registry_url = os.getenv("NANDA_REGISTRY_URL", "https://chat.nanda-registry.com:6900")
        self.reputation_contract_address = os.getenv("REPUTATION_CONTRACT_ADDRESS")
        self.payment_router_address = os.getenv("PAYMENT_ROUTER_CONTRACT_ADDRESS")
        
        # Initialize Web3
        self.w3 = Web3(Web3.HTTPProvider(self.rpc_url))
        
        # Contract instances (will be initialized when addresses are available)
        self.reputation_contract = None
        self.payment_router_contract = None
        
        # Cache for agent reputation data
        self.reputation_cache: Dict[str, AgentReputation] = {}
        self.cache_ttl = 300  # 5 minutes
        
        # Statistics
        self.stats = {
            "reputation_queries": 0,
            "agent_recommendations": 0,
            "cache_hits": 0,
            "cache_misses": 0,
            "errors": 0
        }
    
    async def initialize(self):
        """Initialize the reputation bridge"""
        logger.info("🚀 Initializing Reputation Bridge...")
        
        # Validate contracts
        if not self.reputation_contract_address:
            logger.warning("⚠️ Reputation contract address not set")
        else:
            self.reputation_contract = self._get_contract_instance("Reputation", self.reputation_contract_address)
        
        if not self.payment_router_address:
            logger.warning("⚠️ Payment Router contract address not set")
        else:
            self.payment_router_contract = self._get_contract_instance("PaymentRouter", self.payment_router_address)
        
        # Test NANDA registry connection
        if await self._test_nanda_connection():
            logger.info("✅ NANDA registry connection successful")
        else:
            logger.warning("⚠️ NANDA registry connection failed")
        
        logger.info("✅ Reputation Bridge initialized successfully")
    
    def _get_contract_instance(self, contract_name: str, address: str):
        """Get contract instance with minimal ABI"""
        try:
            abi = self._get_minimal_abi(contract_name)
            return self.w3.eth.contract(address=address, abi=abi)
        except Exception as e:
            logger.error(f"❌ Failed to create contract instance for {contract_name}: {e}")
            return None
    
    def _get_minimal_abi(self, contract_name: str) -> List[Dict]:
        """Get minimal ABI for contract interaction"""
        if contract_name == "Reputation":
            return [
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
                },
                {
                    "inputs": [{"name": "limit", "type": "uint256"}],
                    "name": "getTopAgents",
                    "outputs": [
                        {"name": "addresses", "type": "address[]"},
                        {"name": "scores", "type": "uint256[]"}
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
    
    async def _test_nanda_connection(self) -> bool:
        """Test connection to NANDA registry"""
        try:
            async with aiohttp.ClientSession() as session:
                async with session.get(f"{self.nanda_registry_url}/health", timeout=10) as response:
                    return response.status == 200
        except Exception as e:
            logger.error(f"❌ NANDA connection test failed: {e}")
            return False
    
    async def get_agent_reputation(self, agent_address: str) -> Optional[AgentReputation]:
        """Get agent reputation from blockchain"""
        try:
            # Check cache first
            cache_key = agent_address.lower()
            if cache_key in self.reputation_cache:
                cached = self.reputation_cache[cache_key]
                if (datetime.now() - cached.last_active).seconds < self.cache_ttl:
                    self.stats["cache_hits"] += 1
                    return cached
            
            self.stats["cache_misses"] += 1
            self.stats["reputation_queries"] += 1
            
            if not self.reputation_contract:
                logger.warning("⚠️ Reputation contract not available")
                return None
            
            # Get agent info from blockchain
            agent_info = await self._get_agent_info_from_blockchain(agent_address)
            if not agent_info:
                return None
            
            # Create reputation object
            reputation = AgentReputation(
                agent_id=agent_address,  # Use address as ID for now
                agent_address=agent_address,
                reputation_score=agent_info["reputation_score"],
                total_tasks=agent_info["total_tasks"],
                successful_tasks=agent_info["successful_tasks"],
                average_accuracy=agent_info["average_accuracy"],
                last_active=datetime.fromtimestamp(agent_info["last_update_time"]),
                minimum_price=agent_info.get("minimum_price", "0"),
                is_verified=agent_info["is_active"]
            )
            
            # Cache the result
            self.reputation_cache[cache_key] = reputation
            
            return reputation
            
        except Exception as e:
            logger.error(f"❌ Error getting agent reputation: {e}")
            self.stats["errors"] += 1
            return None
    
    async def _get_agent_info_from_blockchain(self, agent_address: str) -> Optional[Dict]:
        """Get agent information from blockchain contracts"""
        try:
            # Get reputation metrics
            if self.reputation_contract:
                reputation_info = self.reputation_contract.functions.getAgentInfo(
                    agent_address
                ).call()
                
                metrics = reputation_info[0]
                reputation_score = reputation_info[1]
                is_active = reputation_info[2]
                
                # Get payment router profile
                payment_profile = None
                if self.payment_router_contract:
                    try:
                        payment_profile = self.payment_router_contract.functions.getAgentProfile(
                            agent_address
                        ).call()
                    except:
                        pass
                
                return {
                    "reputation_score": reputation_score,
                    "total_tasks": metrics[0],
                    "successful_tasks": metrics[1],
                    "total_accuracy": metrics[2],
                    "last_update_time": metrics[3],
                    "average_accuracy": metrics[2] / metrics[0] if metrics[0] > 0 else 0,
                    "is_active": is_active,
                    "minimum_price": str(payment_profile[4]) if payment_profile else "0"
                }
            
            return None
            
        except Exception as e:
            logger.error(f"❌ Error getting blockchain agent info: {e}")
            return None
    
    async def get_top_agents(self, limit: int = 10) -> List[AgentReputation]:
        """Get top agents by reputation score"""
        try:
            if not self.reputation_contract:
                logger.warning("⚠️ Reputation contract not available")
                return []
            
            # Get top agents from blockchain
            top_agents = self.reputation_contract.functions.getTopAgents(limit).call()
            
            addresses = top_agents[0]
            scores = top_agents[1]
            
            # Get detailed reputation for each agent
            agent_reputations = []
            for i, address in enumerate(addresses):
                reputation = await self.get_agent_reputation(address)
                if reputation:
                    agent_reputations.append(reputation)
            
            # Sort by reputation score
            agent_reputations.sort(key=lambda x: x.reputation_score, reverse=True)
            
            return agent_reputations[:limit]
            
        except Exception as e:
            logger.error(f"❌ Error getting top agents: {e}")
            self.stats["errors"] += 1
            return []
    
    async def recommend_agents_for_task(self, task_description: str, budget: str, 
                                      required_accuracy: float = 0.7) -> List[TaskRecommendation]:
        """Recommend agents for a specific task based on reputation and requirements"""
        try:
            # Get top agents
            top_agents = await self.get_top_agents(20)
            
            recommendations = []
            for agent in top_agents:
                # Skip agents below required accuracy
                if agent.average_accuracy < required_accuracy:
                    continue
                
                # Calculate confidence based on reputation and task count
                confidence = min(1.0, (agent.reputation_score / 100.0) * 
                               min(1.0, agent.total_tasks / 10.0))
                
                # Estimate cost (use minimum price for now)
                estimated_cost = agent.minimum_price
                
                # Generate reasoning
                reasoning = self._generate_recommendation_reasoning(agent, task_description)
                
                recommendation = TaskRecommendation(
                    agent_id=agent.agent_id,
                    agent_address=agent.agent_address,
                    reputation_score=agent.reputation_score,
                    confidence=confidence,
                    estimated_cost=estimated_cost,
                    reasoning=reasoning
                )
                
                recommendations.append(recommendation)
            
            # Sort by confidence and reputation
            recommendations.sort(key=lambda x: (x.confidence, x.reputation_score), reverse=True)
            
            self.stats["agent_recommendations"] += len(recommendations)
            return recommendations[:10]  # Return top 10
            
        except Exception as e:
            logger.error(f"❌ Error recommending agents: {e}")
            self.stats["errors"] += 1
            return []
    
    def _generate_recommendation_reasoning(self, agent: AgentReputation, task_description: str) -> str:
        """Generate reasoning for agent recommendation"""
        reasoning_parts = []
        
        # Reputation score reasoning
        if agent.reputation_score >= 80:
            reasoning_parts.append("Excellent reputation score")
        elif agent.reputation_score >= 60:
            reasoning_parts.append("Good reputation score")
        else:
            reasoning_parts.append("Acceptable reputation score")
        
        # Task completion reasoning
        if agent.total_tasks >= 50:
            reasoning_parts.append("Highly experienced with many completed tasks")
        elif agent.total_tasks >= 20:
            reasoning_parts.append("Experienced with good task history")
        else:
            reasoning_parts.append("Newer agent with limited history")
        
        # Accuracy reasoning
        if agent.average_accuracy >= 90:
            reasoning_parts.append("Exceptional accuracy rate")
        elif agent.average_accuracy >= 80:
            reasoning_parts.append("High accuracy rate")
        else:
            reasoning_parts.append("Standard accuracy rate")
        
        # Activity reasoning
        days_since_active = (datetime.now() - agent.last_active).days
        if days_since_active <= 1:
            reasoning_parts.append("Very recently active")
        elif days_since_active <= 7:
            reasoning_parts.append("Recently active")
        else:
            reasoning_parts.append("Moderately active")
        
        return ". ".join(reasoning_parts) + "."
    
    async def update_nanda_registry(self, agent_id: str, reputation_data: Dict):
        """Update NANDA registry with reputation information"""
        try:
            # Prepare reputation data for NANDA
            nanda_data = {
                "agent_id": agent_id,
                "reputation_score": reputation_data.get("reputation_score", 0),
                "total_tasks": reputation_data.get("total_tasks", 0),
                "successful_tasks": reputation_data.get("successful_tasks", 0),
                "average_accuracy": reputation_data.get("average_accuracy", 0.0),
                "last_active": reputation_data.get("last_active", datetime.now().isoformat()),
                "is_verified": reputation_data.get("is_verified", False),
                "blockchain_address": reputation_data.get("agent_address", ""),
                "update_timestamp": datetime.now().isoformat()
            }
            
            # Send to NANDA registry
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"{self.nanda_registry_url}/update_reputation",
                    json=nanda_data,
                    timeout=30
                ) as response:
                    if response.status == 200:
                        logger.info(f"✅ Updated NANDA registry for agent {agent_id}")
                        return True
                    else:
                        logger.warning(f"⚠️ Failed to update NANDA registry: {response.status}")
                        return False
                        
        except Exception as e:
            logger.error(f"❌ Error updating NANDA registry: {e}")
            return False
    
    async def get_reputation_statistics(self) -> Dict:
        """Get reputation system statistics"""
        return {
            "bridge_stats": self.stats,
            "cache_size": len(self.reputation_cache),
            "cache_ttl": self.cache_ttl,
            "connected_contracts": {
                "reputation": self.reputation_contract is not None,
                "payment_router": self.payment_router_contract is not None
            },
            "nanda_registry": self.nanda_registry_url,
            "radius_rpc": self.rpc_url
        }
    
    async def health_check(self) -> Dict:
        """Perform health check of the reputation bridge"""
        health_status = {
            "status": "healthy",
            "timestamp": datetime.now().isoformat(),
            "components": {}
        }
        
        # Check blockchain connection
        try:
            latest_block = self.w3.eth.block_number
            health_status["components"]["blockchain"] = {
                "status": "healthy",
                "latest_block": latest_block,
                "connected": True
            }
        except Exception as e:
            health_status["components"]["blockchain"] = {
                "status": "unhealthy",
                "error": str(e),
                "connected": False
            }
        
        # Check NANDA registry
        nanda_healthy = await self._test_nanda_connection()
        health_status["components"]["nanda_registry"] = {
            "status": "healthy" if nanda_healthy else "unhealthy",
            "connected": nanda_healthy
        }
        
        # Check contracts
        health_status["components"]["contracts"] = {
            "reputation": self.reputation_contract is not None,
            "payment_router": self.payment_router_contract is not None
        }
        
        # Overall status
        all_healthy = all(
            comp.get("status") == "healthy" or comp.get("connected", False)
            for comp in health_status["components"].values()
        )
        
        health_status["status"] = "healthy" if all_healthy else "degraded"
        
        return health_status

async def main():
    """Main entry point for testing"""
    bridge = ReputationBridge()
    await bridge.initialize()
    
    # Test functionality
    print("🔍 Testing Reputation Bridge...")
    
    # Health check
    health = await bridge.health_check()
    print(f"Health Status: {json.dumps(health, indent=2)}")
    
    # Get statistics
    stats = await bridge.get_reputation_statistics()
    print(f"Statistics: {json.dumps(stats, indent=2)}")

if __name__ == "__main__":
    asyncio.run(main()) 