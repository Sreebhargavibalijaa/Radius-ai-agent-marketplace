const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AI Agent Reputation System", function () {
  let reputationContract;
  let paymentRouterContract;
  let owner;
  let agent1;
  let agent2;
  let client;

  beforeEach(async function () {
    [owner, agent1, agent2, client] = await ethers.getSigners();

    // Deploy Reputation contract
    const Reputation = await ethers.getContractFactory("Reputation");
    reputationContract = await Reputation.deploy();
    await reputationContract.waitForDeployment();

    // Deploy PaymentRouter contract
    const PaymentRouter = await ethers.getContractFactory("PaymentRouter");
    paymentRouterContract = await PaymentRouter.deploy(await reputationContract.getAddress());
    await paymentRouterContract.waitForDeployment();

    // Set PaymentRouter as oracle in Reputation contract
    await reputationContract.setOracleAddress(await paymentRouterContract.getAddress());
  });

  describe("Reputation Contract", function () {
    it("Should register an agent", async function () {
      await reputationContract.registerAgent(agent1.address);
      
      const agentInfo = await reputationContract.getAgentInfo(agent1.address);
      expect(agentInfo.isActive).to.be.true;
      expect(agentInfo.reputationScore).to.equal(50); // Default score
    });

    it("Should update task result", async function () {
      await reputationContract.registerAgent(agent1.address);
      
      await reputationContract.updateTaskResult(
        1, // taskId
        agent1.address,
        true, // success
        85, // accuracy
        "Task completed successfully"
      );

      const agentInfo = await reputationContract.getAgentInfo(agent1.address);
      expect(agentInfo.totalTasks).to.equal(1);
      expect(agentInfo.successfulTasks).to.equal(1);
      expect(agentInfo.totalAccuracy).to.equal(85);
    });

    it("Should calculate reputation score correctly", async function () {
      await reputationContract.registerAgent(agent1.address);
      
      // Complete multiple tasks with high accuracy
      for (let i = 1; i <= 5; i++) {
        await reputationContract.updateTaskResult(
          i,
          agent1.address,
          true,
          90,
          `Task ${i} completed`
        );
      }

      const agentInfo = await reputationContract.getAgentInfo(agent1.address);
      expect(agentInfo.totalTasks).to.equal(5);
      expect(agentInfo.successfulTasks).to.equal(5);
      expect(agentInfo.reputationScore).to.be.greaterThan(80); // High reputation
    });
  });

  describe("Payment Router Contract", function () {
    it("Should register an agent", async function () {
      const minPrice = ethers.parseEther("0.001");
      await paymentRouterContract.connect(agent1).registerAgent(minPrice);
      
      const profile = await paymentRouterContract.getAgentProfile(agent1.address);
      expect(profile.isActive).to.be.true;
      expect(profile.minimumPrice).to.equal(minPrice);
    });

    it("Should create a task", async function () {
      const minPrice = ethers.parseEther("0.001");
      await paymentRouterContract.connect(agent1).registerAgent(minPrice);
      
      const taskAmount = ethers.parseEther("0.002");
      const deadline = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
      
      await paymentRouterContract.connect(client).createTask(
        agent1.address,
        "Test task description",
        deadline,
        { value: taskAmount }
      );

      const task = await paymentRouterContract.getTask(1);
      expect(task.agentAddress).to.equal(agent1.address);
      expect(task.clientAddress).to.equal(client.address);
      expect(task.paymentAmount).to.equal(taskAmount);
      expect(task.isCompleted).to.be.false;
    });

    it("Should complete a task", async function () {
      const minPrice = ethers.parseEther("0.001");
      await paymentRouterContract.connect(agent1).registerAgent(minPrice);
      
      const taskAmount = ethers.parseEther("0.002");
      const deadline = Math.floor(Date.now() / 1000) + 3600;
      
      await paymentRouterContract.connect(client).createTask(
        agent1.address,
        "Test task description",
        deadline,
        { value: taskAmount }
      );

      await paymentRouterContract.connect(agent1).completeTask(
        1, // taskId
        95, // accuracy
        "Task completed with high accuracy"
      );

      const task = await paymentRouterContract.getTask(1);
      expect(task.isCompleted).to.be.true;
      expect(task.accuracy).to.equal(95);
    });
  });

  describe("Integration", function () {
    it("Should update reputation when task is completed", async function () {
      const minPrice = ethers.parseEther("0.001");
      await paymentRouterContract.connect(agent1).registerAgent(minPrice);
      
      const taskAmount = ethers.parseEther("0.002");
      const deadline = Math.floor(Date.now() / 1000) + 3600;
      
      await paymentRouterContract.connect(client).createTask(
        agent1.address,
        "Test task description",
        deadline,
        { value: taskAmount }
      );

      await paymentRouterContract.connect(agent1).completeTask(
        1,
        90,
        "Task completed"
      );

      const agentInfo = await reputationContract.getAgentInfo(agent1.address);
      expect(agentInfo.totalTasks).to.equal(1);
      expect(agentInfo.successfulTasks).to.equal(1);
      expect(agentInfo.totalAccuracy).to.equal(90);
    });
  });
}); 