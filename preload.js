const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Serial port operations
  getSerialPorts: () => ipcRenderer.invoke('get-serial-ports'),
  connectOBD: (portPath, baudRate) => ipcRenderer.invoke('connect-obd', portPath, baudRate),
  disconnectOBD: () => ipcRenderer.invoke('disconnect-obd'),
  getConnectionStatus: () => ipcRenderer.invoke('get-connection-status'),

  // Data polling
  startPolling: () => ipcRenderer.invoke('start-polling'),
  stopPolling: () => ipcRenderer.invoke('stop-polling'),

  // Simulation mode
  startSimulation: () => ipcRenderer.invoke('start-simulation'),
  stopSimulation: () => ipcRenderer.invoke('stop-simulation'),

  // Fullscreen controls
  toggleFullscreen: () => ipcRenderer.invoke('toggle-fullscreen'),
  isFullscreen: () => ipcRenderer.invoke('is-fullscreen'),

  // Data listeners
  onOBDData: (callback) => {
    ipcRenderer.on('obd-data', (event, data) => callback(data));
  },

  removeAllListeners: () => {
    ipcRenderer.removeAllListeners('obd-data');
  }
});