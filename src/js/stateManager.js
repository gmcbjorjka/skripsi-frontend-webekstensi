// State Manager - Mengelola state extension secara terpusat
class StateManager {
  constructor() {
    this.state = {
      isEnabled: false,
      detectionMode: "auto", // auto, manual
      lastScannedUrl: null,
      detectionResult: null,
      timestamp: null,
    };
    this.listeners = [];
    this.loadState();
  }

  // Load state dari Chrome storage
  loadState() {
    chrome.storage.local.get(["phishingDetectorState"], (result) => {
      if (result.phishingDetectorState) {
        this.state = { ...this.state, ...result.phishingDetectorState };
      }
      this.notifyListeners();
    });
  }

  // Save state ke Chrome storage
  saveState() {
    chrome.storage.local.set({ phishingDetectorState: this.state });
  }

  // Update state
  setState(newState) {
    this.state = { ...this.state, ...newState };
    this.saveState();
    this.notifyListeners();
  }

  // Get current state
  getState() {
    return { ...this.state };
  }

  // Toggle enabled status
  toggleEnabled() {
    const newState = !this.state.isEnabled;
    this.setState({ isEnabled: newState });
    return newState;
  }

  // Set detection result
  setDetectionResult(result, url) {
    this.setState({
      detectionResult: result,
      lastScannedUrl: url,
      timestamp: new Date().toISOString(),
    });
  }

  // Subscribe to state changes
  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  // Notify all listeners
  notifyListeners() {
    this.listeners.forEach((listener) => listener(this.state));
  }

  // Reset state
  reset() {
    this.setState({
      detectionResult: null,
      lastScannedUrl: null,
      timestamp: null,
    });
  }
}

// Create singleton instance
const stateManager = new StateManager();
