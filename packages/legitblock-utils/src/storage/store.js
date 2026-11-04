import fs from "node:fs";
import path from "node:path";
import { Blockchain } from "../blockchain/blockchain.js";
import { VotingEngine } from "../voting/engine.js";

/**
 * File-based state persistence store for LegitBlock
 */
export class LegitBlockStore {
  /**
   * @param {string} dataDir - Directory path to store blockchain and proposals
   */
  constructor(dataDir = "./data/legitblock") {
    this.dataDir = path.resolve(dataDir);
    this.blockchainFile = path.join(this.dataDir, "blockchain.json");
    this.proposalsFile = path.join(this.dataDir, "proposals.json");
    this.lastChainMtime = 0;
    this.lastPropMtime = 0;
    this.ensureDir();

    this.blockchain = this.loadBlockchain();
    this.votingEngine = this.loadVotingEngine();
  }

  ensureDir() {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  syncIfModified() {
    if (fs.existsSync(this.blockchainFile)) {
      const stat = fs.statSync(this.blockchainFile);
      if (stat.mtimeMs > this.lastChainMtime) {
        this.blockchain = this.loadBlockchain();
      }
    }
    if (fs.existsSync(this.proposalsFile)) {
      const stat = fs.statSync(this.proposalsFile);
      if (stat.mtimeMs > this.lastPropMtime) {
        this.votingEngine = this.loadVotingEngine();
      }
    }
  }

  /**
   * Check if organization blockchain has been initialized
   * @returns {boolean}
   */
  isInitialized() {
    this.syncIfModified();
    return this.blockchain.chain.length > 0;
  }

  /**
   * Load blockchain from file or create fresh instance
   * @returns {Blockchain}
   */
  loadBlockchain() {
    if (fs.existsSync(this.blockchainFile)) {
      try {
        const stat = fs.statSync(this.blockchainFile);
        this.lastChainMtime = stat.mtimeMs;
        const bc = Blockchain.loadFromFile(this.blockchainFile);
        return bc;
      } catch (err) {
        console.error("Failed to load blockchain, creating new:", err);
      }
    }
    return new Blockchain({ difficulty: 1 });
  }

  /**
   * Save blockchain to file
   */
  saveBlockchain() {
    this.ensureDir();
    this.blockchain.saveToFile(this.blockchainFile);
    if (fs.existsSync(this.blockchainFile)) {
      this.lastChainMtime = fs.statSync(this.blockchainFile).mtimeMs;
    }
  }

  /**
   * Load voting engine from file or create fresh instance
   * @returns {VotingEngine}
   */
  loadVotingEngine() {
    if (fs.existsSync(this.proposalsFile)) {
      try {
        const stat = fs.statSync(this.proposalsFile);
        this.lastPropMtime = stat.mtimeMs;
        const raw = fs.readFileSync(this.proposalsFile, "utf8");
        return VotingEngine.fromJSON(JSON.parse(raw));
      } catch (err) {
        console.error("Failed to load proposals, creating new:", err);
      }
    }
    return new VotingEngine();
  }

  /**
   * Save voting engine proposals to file
   */
  saveVotingEngine() {
    this.ensureDir();
    fs.writeFileSync(this.proposalsFile, JSON.stringify(this.votingEngine.toJSON(), null, 2), "utf8");
    if (fs.existsSync(this.proposalsFile)) {
      this.lastPropMtime = fs.statSync(this.proposalsFile).mtimeMs;
    }
  }

  /**
   * Reset store (useful for testing or re-initialization)
   */
  reset() {
    if (fs.existsSync(this.blockchainFile)) fs.unlinkSync(this.blockchainFile);
    if (fs.existsSync(this.proposalsFile)) fs.unlinkSync(this.proposalsFile);
    this.blockchain = new Blockchain({ difficulty: 1 });
    this.votingEngine = new VotingEngine();
    this.lastChainMtime = 0;
    this.lastPropMtime = 0;
  }
}
