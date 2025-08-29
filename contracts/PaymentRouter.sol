// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./Reputation.sol";

/**
 * @title Payment Router for AI Agent Tasks
 * @dev Handles payments and task completion events for the reputation system
 */
contract PaymentRouter is Ownable, ReentrancyGuard {
    
    struct Task {
        uint256 taskId;
        address agentAddress;
        address clientAddress;
        uint256 paymentAmount;
        string taskDescription;
        uint256 deadline;
        bool isCompleted;
        bool isPaid;
        uint256 accuracy;
        string resultMetadata;
    }
    
    struct AgentProfile {
        uint256 totalEarnings;
        uint256 completedTasks;
        uint256 averageRating;
        bool isActive;
        uint256 minimumPrice;
    }
    
    // Task management
    mapping(uint256 => Task) public tasks;
    mapping(address => AgentProfile) public agentProfiles;
    
    // Reputation system integration
    Reputation public reputationContract;
    
    // Events
    event TaskCreated(uint256 indexed taskId, address indexed agentAddress, address indexed clientAddress, uint256 amount);
    event TaskCompleted(uint256 indexed taskId, address indexed agentAddress, uint256 accuracy, string metadata);
    event PaymentProcessed(uint256 indexed taskId, address indexed agentAddress, uint256 amount);
    event AgentProfileUpdated(address indexed agentAddress, uint256 minimumPrice);
    
    // Constants
    uint256 public constant PLATFORM_FEE_PERCENT = 5; // 5% platform fee
    uint256 public constant MINIMUM_TASK_AMOUNT = 0.000001 ether; // UPDATED: Reduced from 0.001 ETH to 0.000001 ETH
    uint256 public constant MAXIMUM_TASK_AMOUNT = 100 ether;
    
    // Task counter
    uint256 public taskCounter;
    
    // Modifiers
    modifier onlyAgent() {
        require(agentProfiles[msg.sender].isActive, "Agent not registered or inactive");
        _;
    }
    
    modifier onlyTaskClient(uint256 taskId) {
        require(tasks[taskId].clientAddress == msg.sender, "Only task client can call this function");
        _;
    }
    
    modifier taskExists(uint256 taskId) {
        require(tasks[taskId].taskId != 0, "Task does not exist");
        _;
    }
    
    modifier taskNotCompleted(uint256 taskId) {
        require(!tasks[taskId].isCompleted, "Task already completed");
        _;
    }
    
    constructor(address _reputationContract) Ownable(msg.sender) {
        reputationContract = Reputation(_reputationContract);
        taskCounter = 1;
    }
    
    /**
     * @dev Register as an AI agent
     * @param minimumPrice Minimum price per task in wei
     */
    function registerAgent(uint256 minimumPrice) external {
        require(minimumPrice >= MINIMUM_TASK_AMOUNT, "Minimum price too low");
        require(minimumPrice <= MAXIMUM_TASK_AMOUNT, "Minimum price too high");
        
        agentProfiles[msg.sender] = AgentProfile({
            totalEarnings: 0,
            completedTasks: 0,
            averageRating: 0,
            isActive: true,
            minimumPrice: minimumPrice
        });
        
        // Register with reputation system
        try reputationContract.registerAgent(msg.sender) {
            // Successfully registered
        } catch {
            // Reputation contract may already have this agent
        }
        
        emit AgentProfileUpdated(msg.sender, minimumPrice);
    }
    
    /**
     * @dev Create a new task
     * @param agentAddress Address of the agent to perform the task
     * @param taskDescription Description of the task
     * @param deadline Task deadline (timestamp)
     */
    function createTask(
        address agentAddress,
        string memory taskDescription,
        uint256 deadline
    ) external payable {
        require(msg.value >= MINIMUM_TASK_AMOUNT, "Payment amount too low");
        require(msg.value <= MAXIMUM_TASK_AMOUNT, "Payment amount too high");
        require(agentProfiles[agentAddress].isActive, "Agent not available");
        require(deadline > block.timestamp, "Deadline must be in the future");
        require(msg.value >= agentProfiles[agentAddress].minimumPrice, "Payment below agent's minimum price");
        
        uint256 taskId = taskCounter++;
        
        tasks[taskId] = Task({
            taskId: taskId,
            agentAddress: agentAddress,
            clientAddress: msg.sender,
            paymentAmount: msg.value,
            taskDescription: taskDescription,
            deadline: deadline,
            isCompleted: false,
            isPaid: false,
            accuracy: 0,
            resultMetadata: ""
        });
        
        emit TaskCreated(taskId, agentAddress, msg.sender, msg.value);
    }
    
    /**
     * @dev Complete a task (called by agent)
     * @param taskId ID of the task to complete
     * @param accuracy Accuracy score (0-100)
     * @param resultMetadata Additional result information
     */
    function completeTask(
        uint256 taskId,
        uint256 accuracy,
        string memory resultMetadata
    ) external taskExists(taskId) taskNotCompleted(taskId) onlyAgent {
        Task storage task = tasks[taskId];
        require(task.agentAddress == msg.sender, "Only assigned agent can complete task");
        require(block.timestamp <= task.deadline, "Task deadline passed");
        require(accuracy <= 100, "Invalid accuracy score");
        
        task.isCompleted = true;
        task.accuracy = accuracy;
        task.resultMetadata = resultMetadata;
        
        // Update agent profile
        AgentProfile storage profile = agentProfiles[msg.sender];
        profile.completedTasks++;
        
        // Calculate new average rating
        uint256 totalRating = profile.averageRating * (profile.completedTasks - 1) + accuracy;
        profile.averageRating = totalRating / profile.completedTasks;
        
        // Update reputation system
        try reputationContract.updateTaskResult(
            taskId,
            msg.sender,
            accuracy >= 70, // Consider 70%+ as successful
            accuracy,
            resultMetadata
        ) {
            // Successfully updated reputation
        } catch {
            // Reputation update failed, but task completion continues
        }
        
        emit TaskCompleted(taskId, msg.sender, accuracy, resultMetadata);
    }
    
    /**
     * @dev Process payment for completed task (called by client)
     * @param taskId ID of the completed task
     */
    function processPayment(uint256 taskId) external taskExists(taskId) onlyTaskClient(taskId) nonReentrant {
        Task storage task = tasks[taskId];
        require(task.isCompleted, "Task not completed");
        require(!task.isPaid, "Task already paid");
        
        task.isPaid = true;
        
        // Calculate platform fee
        uint256 platformFee = (task.paymentAmount * PLATFORM_FEE_PERCENT) / 100;
        uint256 agentPayment = task.paymentAmount - platformFee;
        
        // Transfer payment to agent
        (bool success, ) = task.agentAddress.call{value: agentPayment}("");
        require(success, "Failed to transfer payment to agent");
        
        // Update agent profile
        agentProfiles[task.agentAddress].totalEarnings += agentPayment;
        
        emit PaymentProcessed(taskId, task.agentAddress, agentPayment);
    }
    
    /**
     * @dev Cancel task and refund client (if not completed)
     * @param taskId ID of the task to cancel
     */
    function cancelTask(uint256 taskId) external taskExists(taskId) onlyTaskClient(taskId) nonReentrant {
        Task storage task = tasks[taskId];
        require(!task.isCompleted, "Cannot cancel completed task");
        require(!task.isPaid, "Task already paid");
        
        // Refund client
        (bool success, ) = msg.sender.call{value: task.paymentAmount}("");
        require(success, "Failed to refund payment");
        
        // Delete task
        delete tasks[taskId];
    }
    
    /**
     * @dev Get task details
     * @param taskId ID of the task
     * @return Task details struct
     */
    function getTask(uint256 taskId) external view returns (Task memory) {
        return tasks[taskId];
    }
    
    /**
     * @dev Get agent profile
     * @param agentAddress Address of the agent
     * @return Agent profile struct
     */
    function getAgentProfile(address agentAddress) external view returns (AgentProfile memory) {
        return agentProfiles[agentAddress];
    }
    
    /**
     * @dev Update agent's minimum price
     * @param newMinimumPrice New minimum price in wei
     */
    function updateMinimumPrice(uint256 newMinimumPrice) external onlyAgent {
        require(newMinimumPrice >= MINIMUM_TASK_AMOUNT, "Minimum price too low");
        require(newMinimumPrice <= MAXIMUM_TASK_AMOUNT, "Minimum price too high");
        
        agentProfiles[msg.sender].minimumPrice = newMinimumPrice;
        emit AgentProfileUpdated(msg.sender, newMinimumPrice);
    }
    
    /**
     * @dev Deactivate agent profile
     */
    function deactivateProfile() external onlyAgent {
        agentProfiles[msg.sender].isActive = false;
        emit AgentProfileUpdated(msg.sender, 0);
    }
    
    /**
     * @dev Withdraw platform fees (only owner)
     */
    function withdrawPlatformFees() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No fees to withdraw");
        
        (bool success, ) = owner().call{value: balance}("");
        require(success, "Failed to withdraw fees");
    }
    
    /**
     * @dev Update reputation contract address (only owner)
     * @param newReputationContract New reputation contract address
     */
    function updateReputationContract(address newReputationContract) external onlyOwner {
        require(newReputationContract != address(0), "Invalid reputation contract address");
        reputationContract = Reputation(newReputationContract);
    }
    
    /**
     * @dev Emergency pause (only owner)
     */
    function emergencyPause() external onlyOwner {
        // Implementation for emergency pause functionality
    }
    
    /**
     * @dev Get contract balance
     * @return Current contract balance in wei
     */
    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @dev Get task statistics
     * @return totalTasks Total number of tasks created
     * @return completedTasks Total number of completed tasks
     * @return totalPayments Total payments processed
     */
    function getTaskStatistics() external view returns (
        uint256 totalTasks,
        uint256 completedTasks,
        uint256 totalPayments
    ) {
        totalTasks = taskCounter - 1;
        totalPayments = 0;
        
        for (uint256 i = 1; i < taskCounter; i++) {
            if (tasks[i].isCompleted) {
                completedTasks++;
            }
            if (tasks[i].isPaid) {
                totalPayments += tasks[i].paymentAmount;
            }
        }
    }
} 