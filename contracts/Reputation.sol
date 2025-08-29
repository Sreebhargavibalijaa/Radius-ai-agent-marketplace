// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title Reputation System for AI Agents
 * @dev Tracks agent performance metrics and reputation scores on Radius blockchain
 */
contract Reputation is Ownable, Pausable {
    
    struct AgentMetrics {
        uint256 totalTasks;
        uint256 successfulTasks;
        uint256 totalAccuracy;
        uint256 lastUpdateTime;
        uint256 reputationScore;
        bool isActive;
    }
    
    struct TaskResult {
        uint256 taskId;
        address agentAddress;
        bool success;
        uint256 accuracy;
        uint256 timestamp;
        string metadata;
    }
    
    // Mapping from agent address to their metrics
    mapping(address => AgentMetrics) public agentMetrics;
    
    // Mapping from task ID to task result
    mapping(uint256 => TaskResult) public taskResults;
    
    // Array of all registered agents
    address[] public registeredAgents;
    
    // Events
    event AgentRegistered(address indexed agentAddress, uint256 timestamp);
    event TaskCompleted(uint256 indexed taskId, address indexed agentAddress, bool success, uint256 accuracy);
    event ReputationUpdated(address indexed agentAddress, uint256 newScore, uint256 timestamp);
    event AgentDeactivated(address indexed agentAddress, uint256 timestamp);
    
    // Constants
    uint256 public constant MAX_ACCURACY = 100;
    uint256 public constant REPUTATION_DECAY_RATE = 1; // 1% per day
    uint256 public constant MIN_REPUTATION_THRESHOLD = 10;
    
    // Modifiers
    modifier onlyRegisteredAgent() {
        require(agentMetrics[msg.sender].isActive, "Agent not registered or inactive");
        _;
    }
    
    modifier onlyOracle() {
        require(msg.sender == owner() || msg.sender == oracleAddress, "Only oracle can call this function");
        _;
    }
    
    // Oracle address for automated updates
    address public oracleAddress;
    
    constructor() Ownable(msg.sender) {
        oracleAddress = msg.sender;
    }
    
    /**
     * @dev Register a new AI agent
     * @param agentAddress The address of the agent to register
     */
    function registerAgent(address agentAddress) external onlyOwner {
        require(agentAddress != address(0), "Invalid agent address");
        require(!agentMetrics[agentAddress].isActive, "Agent already registered");
        
        agentMetrics[agentAddress] = AgentMetrics({
            totalTasks: 0,
            successfulTasks: 0,
            totalAccuracy: 0,
            lastUpdateTime: block.timestamp,
            reputationScore: 50, // Start with neutral reputation
            isActive: true
        });
        
        registeredAgents.push(agentAddress);
        emit AgentRegistered(agentAddress, block.timestamp);
    }
    
    /**
     * @dev Update agent metrics after task completion
     * @param taskId Unique identifier for the task
     * @param agentAddress Address of the agent that completed the task
     * @param success Whether the task was completed successfully
     * @param accuracy Accuracy score (0-100)
     * @param metadata Additional task metadata
     */
    function updateTaskResult(
        uint256 taskId,
        address agentAddress,
        bool success,
        uint256 accuracy,
        string memory metadata
    ) external onlyOracle {
        require(agentMetrics[agentAddress].isActive, "Agent not registered or inactive");
        require(accuracy <= MAX_ACCURACY, "Accuracy exceeds maximum");
        require(taskResults[taskId].timestamp == 0, "Task already recorded");
        
        // Record task result
        taskResults[taskId] = TaskResult({
            taskId: taskId,
            agentAddress: agentAddress,
            success: success,
            accuracy: accuracy,
            timestamp: block.timestamp,
            metadata: metadata
        });
        
        // Update agent metrics
        AgentMetrics storage metrics = agentMetrics[agentAddress];
        metrics.totalTasks++;
        if (success) {
            metrics.successfulTasks++;
        }
        metrics.totalAccuracy += accuracy;
        metrics.lastUpdateTime = block.timestamp;
        
        // Calculate new reputation score
        uint256 newScore = calculateReputationScore(agentAddress);
        metrics.reputationScore = newScore;
        
        emit TaskCompleted(taskId, agentAddress, success, accuracy);
        emit ReputationUpdated(agentAddress, newScore, block.timestamp);
    }
    
    /**
     * @dev Calculate reputation score based on performance metrics
     * @param agentAddress Address of the agent
     * @return Calculated reputation score
     */
    function calculateReputationScore(address agentAddress) public view returns (uint256) {
        AgentMetrics storage metrics = agentMetrics[agentAddress];
        
        if (metrics.totalTasks == 0) {
            return 50; // Neutral score for new agents
        }
        
        // Success rate component (40% weight)
        uint256 successRate = (metrics.successfulTasks * 100) / metrics.totalTasks;
        uint256 successScore = (successRate * 40) / 100;
        
        // Accuracy component (40% weight)
        uint256 avgAccuracy = metrics.totalAccuracy / metrics.totalTasks;
        uint256 accuracyScore = (avgAccuracy * 40) / 100;
        
        // Activity component (20% weight) - rewards consistent activity
        uint256 daysSinceLastUpdate = (block.timestamp - metrics.lastUpdateTime) / 1 days;
        uint256 activityScore = 20;
        if (daysSinceLastUpdate > 30) {
            activityScore = 0; // No activity for 30+ days
        } else if (daysSinceLastUpdate > 7) {
            activityScore = 10; // Reduced activity
        }
        
        uint256 totalScore = successScore + accuracyScore + activityScore;
        
        // Apply reputation decay for inactive agents
        if (daysSinceLastUpdate > 7) {
            uint256 decayAmount = (daysSinceLastUpdate - 7) * REPUTATION_DECAY_RATE;
            if (decayAmount > totalScore) {
                totalScore = MIN_REPUTATION_THRESHOLD;
            } else {
                totalScore -= decayAmount;
            }
        }
        
        return totalScore;
    }
    
    /**
     * @dev Get comprehensive agent information
     * @param agentAddress Address of the agent
     * @return metrics Agent metrics struct
     * @return reputationScore Current reputation score
     * @return isActive Whether the agent is currently active
     */
    function getAgentInfo(address agentAddress) external view returns (
        AgentMetrics memory metrics,
        uint256 reputationScore,
        bool isActive
    ) {
        metrics = agentMetrics[agentAddress];
        reputationScore = calculateReputationScore(agentAddress);
        isActive = metrics.isActive;
    }
    
    /**
     * @dev Get all registered agents
     * @return Array of agent addresses
     */
    function getAllAgents() external view returns (address[] memory) {
        return registeredAgents;
    }
    
    /**
     * @dev Get agent ranking by reputation score
     * @param limit Maximum number of agents to return
     * @return addresses Array of agent addresses sorted by reputation
     * @return scores Array of corresponding reputation scores
     */
    function getTopAgents(uint256 limit) external view returns (
        address[] memory addresses,
        uint256[] memory scores
    ) {
        uint256 agentCount = registeredAgents.length;
        if (limit > agentCount) {
            limit = agentCount;
        }
        
        addresses = new address[](limit);
        scores = new uint256[](limit);
        
        // Create temporary array for sorting
        address[] memory tempAgents = new address[](agentCount);
        uint256[] memory tempScores = new uint256[](agentCount);
        
        for (uint256 i = 0; i < agentCount; i++) {
            tempAgents[i] = registeredAgents[i];
            tempScores[i] = calculateReputationScore(registeredAgents[i]);
        }
        
        // Simple bubble sort (can be optimized for production)
        for (uint256 i = 0; i < agentCount - 1; i++) {
            for (uint256 j = 0; j < agentCount - i - 1; j++) {
                if (tempScores[j] < tempScores[j + 1]) {
                    (tempAgents[j], tempAgents[j + 1]) = (tempAgents[j + 1], tempAgents[j]);
                    (tempScores[j], tempScores[j + 1]) = (tempScores[j + 1], tempScores[j]);
                }
            }
        }
        
        // Copy top agents
        for (uint256 i = 0; i < limit; i++) {
            addresses[i] = tempAgents[i];
            scores[i] = tempScores[i];
        }
    }
    
    /**
     * @dev Deactivate an agent (only owner)
     * @param agentAddress Address of the agent to deactivate
     */
    function deactivateAgent(address agentAddress) external onlyOwner {
        require(agentMetrics[agentAddress].isActive, "Agent already inactive");
        
        agentMetrics[agentAddress].isActive = false;
        emit AgentDeactivated(agentAddress, block.timestamp);
    }
    
    /**
     * @dev Set oracle address (only owner)
     * @param newOracle New oracle address
     */
    function setOracleAddress(address newOracle) external onlyOwner {
        require(newOracle != address(0), "Invalid oracle address");
        oracleAddress = newOracle;
    }
    
    /**
     * @dev Pause the contract (only owner)
     */
    function pause() external onlyOwner {
        _pause();
    }
    
    /**
     * @dev Unpause the contract (only owner)
     */
    function unpause() external onlyOwner {
        _unpause();
    }
    
    /**
     * @dev Emergency function to recover stuck tokens (only owner)
     * @param agentAddress Address of the agent to recover
     * @param amount Amount to recover
     */
    function emergencyRecover(address agentAddress, uint256 amount) external onlyOwner {
        // Implementation depends on token type
        // This is a placeholder for emergency token recovery
    }
} 