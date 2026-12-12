import fs from "node:fs";
import path from "node:path";
import { Blockchain } from "../blockchain/blockchain.js";
import { VotingEngine } from "../voting/engine.js";
import { atomicWriteFileSync, quarantineCorruptFile, fileSignature } from "./atomicWrite.js";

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
    this.lastChainSig = null;
    this.lastPropSig = null;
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
    // Signature (mtime+size+inode), not mtime alone: two writes inside
    // one mtime tick, or an atomic rename, must still be noticed.
    const chainSig = fileSignature(this.blockchainFile);
    if (chainSig && chainSig !== this.lastChainSig) {
      this.blockchain = this.loadBlockchain();
    }
    const propSig = fileSignature(this.proposalsFile);
    if (propSig && propSig !== this.lastPropSig) {
      this.votingEngine = this.loadVotingEngine();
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
        const bc = Blockchain.loadFromFile(this.blockchainFile);
        this.lastChainSig = fileSignature(this.blockchainFile);
        return bc;
      } catch (err) {
        // Fail closed: silently starting an empty chain and saving over
        // the corrupt file destroys the only copy of the ledger.
        const quarantined = quarantineCorruptFile(this.blockchainFile);
        throw new Error(
          "Blockchain file is corrupt and was quarantined to " + quarantined +
          " for manual recovery: " + err.message
        );
      }
    }
    this.lastChainSig = null;
    return new Blockchain({ difficulty: 1 });
  }

  /**
   * Save blockchain to file
   */
  saveBlockchain() {
    this.ensureDir();
    this.blockchain.saveToFile(this.blockchainFile);
    this.lastChainSig = fileSignature(this.blockchainFile);
  }

  /**
   * Load voting engine from file or create fresh instance
   * @returns {VotingEngine}
   */
  loadVotingEngine() {
    if (fs.existsSync(this.proposalsFile)) {
      try {
        const raw = fs.readFileSync(this.proposalsFile, "utf8");
        const engine = VotingEngine.fromJSON(JSON.parse(raw));
        this.lastPropSig = fileSignature(this.proposalsFile);
        return engine;
      } catch (err) {
        const quarantined = quarantineCorruptFile(this.proposalsFile);
        throw new Error(
          "Proposals file is corrupt and was quarantined to " + quarantined +
          " for manual recovery: " + err.message
        );
      }
    }
    this.lastPropSig = null;
    return new VotingEngine();
  }

  /**
   * Save voting engine proposals to file
   */
  saveVotingEngine() {
    this.ensureDir();
    atomicWriteFileSync(this.proposalsFile, JSON.stringify(this.votingEngine.toJSON(), null, 2));
    this.lastPropSig = fileSignature(this.proposalsFile);
  }

  /**
   * Reset store (useful for testing or re-initialization)
   */
  reset() {
    if (fs.existsSync(this.blockchainFile)) fs.unlinkSync(this.blockchainFile);
    if (fs.existsSync(this.proposalsFile)) fs.unlinkSync(this.proposalsFile);
    this.blockchain = new Blockchain({ difficulty: 1 });
    this.votingEngine = new VotingEngine();
    this.lastChainSig = null;
    this.lastPropSig = null;
  }
}
