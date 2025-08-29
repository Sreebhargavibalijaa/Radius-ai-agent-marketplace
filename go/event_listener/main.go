package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math/big"
	"net/http"
	"os"
	"strconv"
	"time"

	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/core/types"
	"github.com/ethereum/go-ethereum/ethclient"
	"github.com/ethereum/go-ethereum/rpc"
)

// EventData represents the processed event data
type EventData struct {
	EventType    string      `json:"event_type"`
	TaskID       uint64      `json:"task_id"`
	AgentAddress string      `json:"agent_address"`
	ClientAddress string     `json:"client_address"`
	Amount       string      `json:"amount"`
	Accuracy     uint64      `json:"accuracy"`
	Metadata     string      `json:"metadata"`
	Timestamp    uint64      `json:"timestamp"`
	BlockNumber  uint64      `json:"block_number"`
	TxHash       string      `json:"tx_hash"`
}

// Config holds the application configuration
type Config struct {
	RPCURL                    string
	PaymentRouterAddress      string
	ReputationContractAddress string
	OracleServiceURL          string
	StartBlock               uint64
	EventInterval            time.Duration
	LogLevel                string
}

// EventListener handles blockchain event listening
type EventListener struct {
	client     *ethclient.Client
	rpcClient  *rpc.Client
	config     *Config
	lastBlock  uint64
	eventChan  chan EventData
}

// NewEventListener creates a new event listener instance
func NewEventListener(config *Config) (*EventListener, error) {
	rpcClient, err := rpc.Dial(config.RPCURL)
	if err != nil {
		return nil, fmt.Errorf("failed to connect to RPC: %w", err)
	}

	client := ethclient.NewClient(rpcClient)

	// Get current block number
	latestBlock, err := client.BlockNumber(context.Background())
	if err != nil {
		return nil, fmt.Errorf("failed to get latest block: %w", err)
	}

	startBlock := config.StartBlock
	if startBlock == 0 {
		startBlock = latestBlock - 1000 // Start from 1000 blocks ago
	}

	return &EventListener{
		client:     client,
		rpcClient:  rpcClient,
		config:     config,
		lastBlock:  startBlock,
		eventChan:  make(chan EventData, 100),
	}, nil
}

// Start begins listening for events
func (el *EventListener) Start(ctx context.Context) error {
	log.Printf("🚀 Starting event listener from block %d", el.lastBlock)
	
	ticker := time.NewTicker(el.config.EventInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-ticker.C:
			if err := el.processNewBlocks(ctx); err != nil {
				log.Printf("❌ Error processing blocks: %v", err)
			}
		}
	}
}

// processNewBlocks processes new blocks for events
func (el *EventListener) processNewBlocks(ctx context.Context) error {
	latestBlock, err := el.client.BlockNumber(ctx)
	if err != nil {
		return fmt.Errorf("failed to get latest block: %w", err)
	}

	if el.lastBlock >= latestBlock {
		return nil // No new blocks
	}

	log.Printf("📦 Processing blocks %d to %d", el.lastBlock+1, latestBlock)

	for blockNum := el.lastBlock + 1; blockNum <= latestBlock; blockNum++ {
		if err := el.processBlock(ctx, blockNum); err != nil {
			log.Printf("❌ Error processing block %d: %v", blockNum, err)
			continue
		}
	}

	el.lastBlock = latestBlock
	return nil
}

// processBlock processes a single block for events
func (el *EventListener) processBlock(ctx context.Context, blockNum uint64) error {
	block, err := el.client.BlockByNumber(ctx, big.NewInt(int64(blockNum)))
	if err != nil {
		return fmt.Errorf("failed to get block %d: %w", blockNum, err)
	}

	for _, tx := range block.Transactions() {
		if err := el.processTransaction(ctx, tx, blockNum); err != nil {
			log.Printf("❌ Error processing transaction %s: %v", tx.Hash().Hex(), err)
			continue
		}
	}

	return nil
}

// processTransaction processes a single transaction for events
func (el *EventListener) processTransaction(ctx context.Context, tx *types.Transaction, blockNum uint64) error {
	// Check if transaction is to our contract
	if tx.To() == nil || tx.To().Hex() != el.config.PaymentRouterAddress {
		return nil
	}

	receipt, err := el.client.TransactionReceipt(ctx, tx.Hash())
	if err != nil {
		return fmt.Errorf("failed to get transaction receipt: %w", err)
	}

	// Process logs for events
	for _, logEntry := range receipt.Logs {
		if err := el.processLog(ctx, logEntry, tx, blockNum); err != nil {
			log.Printf("❌ Error processing log: %v", err)
			continue
		}
	}

	return nil
}

// processLog processes a single log entry for events
func (el *EventListener) processLog(ctx context.Context, logEntry *types.Log, tx *types.Transaction, blockNum uint64) error {
	// Check if this log is from our contract
	if logEntry.Address.Hex() != el.config.PaymentRouterAddress {
		return nil
	}

	// Event signatures (first 4 bytes of keccak256 of event signature)
	// TaskCreated(uint256 indexed taskId, address indexed agentAddress, address indexed clientAddress, uint256 amount)
	// TaskCompleted(uint256 indexed taskId, address indexed agentAddress, uint256 accuracy, string metadata)
	// PaymentProcessed(uint256 indexed taskId, address indexed agentAddress, uint256 amount)

	taskCreatedSig := common.HexToHash("0x8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0")
	taskCompletedSig := common.HexToHash("0x9f678cca00000000000000000000000000000000000000000000000000000000")
	paymentProcessedSig := common.HexToHash("0x7f4091b4c6c00528cc3693c0d0c8b8b0c5b8b0c5b8b0c5b8b0c5b8b0c5b8b0c5")

	// Check event type based on topics
	if len(logEntry.Topics) == 0 {
		return nil
	}

	eventData := EventData{
		BlockNumber: blockNum,
		TxHash:      tx.Hash().Hex(),
		Timestamp:   uint64(time.Now().Unix()),
	}

	switch logEntry.Topics[0] {
	case taskCreatedSig:
		eventData.EventType = "TaskCreated"
		if err := el.parseTaskCreatedEvent(logEntry, &eventData); err != nil {
			return fmt.Errorf("failed to parse TaskCreated event: %w", err)
		}
	case taskCompletedSig:
		eventData.EventType = "TaskCompleted"
		if err := el.parseTaskCompletedEvent(logEntry, &eventData); err != nil {
			return fmt.Errorf("failed to parse TaskCompleted event: %w", err)
		}
	case paymentProcessedSig:
		eventData.EventType = "PaymentProcessed"
		if err := el.parsePaymentProcessedEvent(logEntry, &eventData); err != nil {
			return fmt.Errorf("failed to parse PaymentProcessed event: %w", err)
		}
	default:
		return nil // Unknown event
	}

	// Send event data to channel
	select {
	case el.eventChan <- eventData:
		log.Printf("✅ Processed %s event for task %d", eventData.EventType, eventData.TaskID)
	default:
		log.Printf("⚠️ Event channel full, dropping event")
	}

	return nil
}

// parseTaskCreatedEvent parses TaskCreated event data
func (el *EventListener) parseTaskCreatedEvent(logEntry *types.Log, eventData *EventData) error {
	if len(logEntry.Topics) < 4 {
		return fmt.Errorf("insufficient topics for TaskCreated event")
	}

	// Parse indexed parameters from topics
	eventData.TaskID = new(big.Int).SetBytes(logEntry.Topics[1].Bytes()).Uint64()
	eventData.AgentAddress = common.HexToAddress(logEntry.Topics[2].Hex()).Hex()
	eventData.ClientAddress = common.HexToAddress(logEntry.Topics[3].Hex()).Hex()

	// Parse non-indexed parameters from data
	if len(logEntry.Data) >= 32 {
		amount := new(big.Int).SetBytes(logEntry.Data[:32])
		eventData.Amount = amount.String()
	}

	return nil
}

// parseTaskCompletedEvent parses TaskCompleted event data
func (el *EventListener) parseTaskCompletedEvent(logEntry *types.Log, eventData *EventData) error {
	if len(logEntry.Topics) < 3 {
		return fmt.Errorf("insufficient topics for TaskCompleted event")
	}

	// Parse indexed parameters from topics
	eventData.TaskID = new(big.Int).SetBytes(logEntry.Topics[1].Bytes()).Uint64()
	eventData.AgentAddress = common.HexToAddress(logEntry.Topics[2].Hex()).Hex()

	// Parse non-indexed parameters from data
	if len(logEntry.Data) >= 64 {
		accuracy := new(big.Int).SetBytes(logEntry.Data[:32])
		eventData.Accuracy = accuracy.Uint64()
		
		// Parse metadata string (offset + length + data)
		if len(logEntry.Data) >= 96 {
			metadataOffset := new(big.Int).SetBytes(logEntry.Data[32:64]).Uint64()
			metadataLength := new(big.Int).SetBytes(logEntry.Data[64:96]).Uint64()
			
			if int(metadataOffset+metadataLength) <= len(logEntry.Data) {
				eventData.Metadata = string(logEntry.Data[metadataOffset : metadataOffset+metadataLength])
			}
		}
	}

	return nil
}

// parsePaymentProcessedEvent parses PaymentProcessed event data
func (el *EventListener) parsePaymentProcessedEvent(logEntry *types.Log, eventData *EventData) error {
	if len(logEntry.Topics) < 3 {
		return fmt.Errorf("insufficient topics for PaymentProcessed event")
	}

	// Parse indexed parameters from topics
	eventData.TaskID = new(big.Int).SetBytes(logEntry.Topics[1].Bytes()).Uint64()
	eventData.AgentAddress = common.HexToAddress(logEntry.Topics[2].Hex()).Hex()

	// Parse non-indexed parameters from data
	if len(logEntry.Data) >= 32 {
		amount := new(big.Int).SetBytes(logEntry.Data[:32])
		eventData.Amount = amount.String()
	}

	return nil
}

// GetEventChannel returns the channel for receiving events
func (el *EventListener) GetEventChannel() <-chan EventData {
	return el.eventChan
}

// Close closes the event listener
func (el *EventListener) Close() error {
	if el.client != nil {
		el.client.Close()
	}
	if el.rpcClient != nil {
		el.rpcClient.Close()
	}
	return nil
}

// sendEventToOracle sends an event to the Python oracle service
func sendEventToOracle(oracleURL string, event EventData) error {
	eventJSON, err := json.Marshal(event)
	if err != nil {
		return fmt.Errorf("failed to marshal event: %w", err)
	}

	// Create HTTP request
	req, err := http.NewRequest("POST", oracleURL+"/event", bytes.NewBuffer(eventJSON))
	if err != nil {
		return fmt.Errorf("failed to create request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")

	// Send request
	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("failed to send request: %w", err)
	}
	defer resp.Body.Close()

	// Read response
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return fmt.Errorf("failed to read response: %w", err)
	}

	// Check response status
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("oracle service returned status %d: %s", resp.StatusCode, string(body))
	}

	log.Printf("✅ Event sent to oracle service successfully")
	return nil
}

func main() {
	// Load configuration
	config := &Config{
		RPCURL:                    getEnv("RADIUS_RPC_URL", "https://rpc.testnet.radiustech.xyz/qijy3pnozupwj6ddtgs78uo6vahvi5soqqrywfzoivsw5srh"),
		PaymentRouterAddress:      getEnv("PAYMENT_ROUTER_CONTRACT_ADDRESS", ""),
		ReputationContractAddress: getEnv("REPUTATION_CONTRACT_ADDRESS", ""),
		OracleServiceURL:          getEnv("ORACLE_SERVICE_URL", "http://localhost:8080"), // Default to localhost:8080
		StartBlock:                getEnvAsUint64("START_BLOCK", 0),
		EventInterval:             getEnvAsDuration("EVENT_INTERVAL", 15*time.Second),
		LogLevel:                  getEnv("LOG_LEVEL", "INFO"),
	}

	// Validate configuration
	if config.PaymentRouterAddress == "" {
		log.Fatal("❌ PAYMENT_ROUTER_CONTRACT_ADDRESS environment variable is required")
	}

	log.Printf("🔧 Configuration loaded:")
	log.Printf("   RPC URL: %s", config.RPCURL)
	log.Printf("   Payment Router: %s", config.PaymentRouterAddress)
	log.Printf("   Reputation Contract: %s", config.ReputationContractAddress)
	log.Printf("   Oracle Service URL: %s", config.OracleServiceURL)
	log.Printf("   Start Block: %d", config.StartBlock)
	log.Printf("   Event Interval: %v", config.EventInterval)

	// Create event listener
	eventListener, err := NewEventListener(config)
	if err != nil {
		log.Fatalf("❌ Failed to create event listener: %v", err)
	}
	defer eventListener.Close()

	// Start event processing in goroutine
	go func() {
		for event := range eventListener.GetEventChannel() {
			// Process event (send to Python oracle service)
			eventJSON, _ := json.Marshal(event)
			log.Printf("📤 Event: %s", string(eventJSON))
			
			// Send event to Python oracle service
			if err := sendEventToOracle(config.OracleServiceURL, event); err != nil {
				log.Printf("❌ Failed to send event to oracle: %v", err)
			}
		}
	}()

	// Start listening for events
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	if err := eventListener.Start(ctx); err != nil {
		log.Fatalf("❌ Event listener failed: %v", err)
	}
}

// Helper functions
func getEnv(key, defaultValue string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return defaultValue
}

func getEnvAsUint64(key string, defaultValue uint64) uint64 {
	if value := os.Getenv(key); value != "" {
		if parsed, err := strconv.ParseUint(value, 10, 64); err == nil {
			return parsed
		}
	}
	return defaultValue
}

func getEnvAsDuration(key string, defaultValue time.Duration) time.Duration {
	if value := os.Getenv(key); value != "" {
		if parsed, err := time.ParseDuration(value); err == nil {
			return parsed
		}
	}
	return defaultValue
} 