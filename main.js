const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');

let mainWindow;
let obdPort = null;
let parser = null;
let isConnected = false;
let simulationMode = false;
let simulationInterval = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'assets/icon.png'),
    title: 'OBD2 Dashboard',
    resizable: true,
    minWidth: 800,
    minHeight: 600,
    fullscreenable: true
  });

  // Remove default menu bar
  Menu.setApplicationMenu(null);

  mainWindow.loadFile('src/index.html');

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  // Add fullscreen keyboard shortcut
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.key.toLowerCase() === 'f11') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    }
    if (input.key === 'F11') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    }
    if (input.key === 'Escape' && mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(false);
    }
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  // Clean up all intervals and connections
  cleanupResources();

  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Add cleanup function
function cleanupResources() {
  // Stop simulation interval
  if (simulationInterval) {
    clearInterval(simulationInterval);
    simulationInterval = null;
  }

  // Stop polling interval
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }

  // Close OBD port
  if (obdPort && obdPort.isOpen) {
    try {
      obdPort.close();
    } catch (error) {
      console.log('Error closing OBD port:', error.message);
    }
  }

  // Reset flags
  simulationMode = false;
  isConnected = false;
}

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('before-quit', () => {
  cleanupResources();
});

// IPC handlers
ipcMain.handle('get-serial-ports', async () => {
  try {
    const ports = await SerialPort.list();
    return ports.filter(port =>
      port.friendlyName &&
      (port.friendlyName.toLowerCase().includes('bluetooth') ||
       port.friendlyName.toLowerCase().includes('serial'))
    );
  } catch (error) {
    console.error('Error listing ports:', error);
    return [];
  }
});

ipcMain.handle('connect-obd', async (event, portPath, baudRate = 38400) => {
  try {
    if (obdPort && obdPort.isOpen) {
      obdPort.close();
    }

    obdPort = new SerialPort({
      path: portPath,
      baudRate: baudRate,
      autoOpen: false
    });

    parser = obdPort.pipe(new ReadlineParser({ delimiter: '\r' }));

    return new Promise((resolve, reject) => {
      const initTimeout = setTimeout(() => {
        reject(new Error('Connection timeout - OBD2 adapter not responding'));
      }, 10000); // 10 second timeout

      let initStep = 0;
      let responseBuffer = [];

      obdPort.open((err) => {
        if (err) {
          clearTimeout(initTimeout);
          reject(err);
          return;
        }

        parser.on('data', (data) => {
          const response = data.trim();
          console.log(`OBD Response: "${response}"`);

          // Handle initialization responses
          if (initStep < 4) {
            responseBuffer.push(response);

            // Check for positive responses during initialization
            if (response.includes('OK') || response.includes('ELM327') || response.includes('>')) {
              handleInitStep();
            } else if (response.includes('NO DATA') || response.includes('ERROR') || response.includes('?')) {
              clearTimeout(initTimeout);
              reject(new Error(`OBD2 initialization failed at step ${initStep}: ${response}`));
              return;
            }
          } else {
            // Normal operation - handle OBD data
            handleOBDResponse(response);
          }
        });

        function handleInitStep() {
          initStep++;
          console.log(`Init step ${initStep} completed`);

          switch (initStep) {
            case 1:
              // Reset completed, turn off echo
              setTimeout(() => sendOBDCommand('ATE0'), 300);
              break;
            case 2:
              // Echo off completed, set auto protocol
              setTimeout(() => sendOBDCommand('ATSP0'), 300);
              break;
            case 3:
              // Protocol set, test with a simple PID
              setTimeout(() => sendOBDCommand('0100'), 300);
              break;
            case 4:
              // Test command responded - connection successful
              clearTimeout(initTimeout);
              isConnected = true;
              console.log('OBD2 connection established successfully');
              resolve({ success: true, message: 'Connected to OBD2 adapter successfully' });
              break;
          }
        }

        // Start initialization sequence
        console.log('Starting ELM327 initialization...');
        setTimeout(() => {
          sendOBDCommand('ATZ'); // Reset ELM327
        }, 1000);
      });
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
});

ipcMain.handle('disconnect-obd', async () => {
  try {
    if (obdPort && obdPort.isOpen) {
      obdPort.close();
      isConnected = false;
      return { success: true, message: 'Disconnected successfully' };
    }
    return { success: true, message: 'Already disconnected' };
  } catch (error) {
    return { success: false, message: error.message };
  }
});

ipcMain.handle('get-connection-status', () => {
  return isConnected;
});

function sendOBDCommand(command) {
  if (obdPort && obdPort.isOpen) {
    obdPort.write(command + '\r');
  }
}

function handleOBDResponse(data) {
  if (!data || data.length < 4) return;

  // Filter out ELM327 status messages during normal operation
  const cleanData = data.trim();
  if (cleanData === '>' || cleanData === 'OK' || cleanData === 'SEARCHING...' ||
      cleanData.includes('STOPPED') || cleanData.includes('BUS INIT')) {
    return;
  }

  console.log(`Processing OBD data: ${cleanData}`);

  // Check if mainWindow exists and is not destroyed
  if (mainWindow && !mainWindow.isDestroyed()) {
    // Send raw data to renderer for parsing
    mainWindow.webContents.send('obd-data', cleanData);
  }
}

// Start polling for OBD data when connected
let pollingInterval;

ipcMain.handle('start-polling', () => {
  if (!isConnected || simulationMode) return;

  console.log('Starting OBD2 data polling...');

  pollingInterval = setInterval(() => {
    if (!isConnected || !obdPort || !obdPort.isOpen) {
      console.log('Stopping polling - connection lost');
      if (pollingInterval) {
        clearInterval(pollingInterval);
        pollingInterval = null;
      }
      return;
    }

    // Slower, more reliable polling for real OBD2 adapters
    sendOBDCommand('010C'); // RPM
    setTimeout(() => sendOBDCommand('010D'), 100); // Speed
    setTimeout(() => sendOBDCommand('0111'), 200); // Throttle
    setTimeout(() => sendOBDCommand('0105'), 300); // Coolant temp
    setTimeout(() => sendOBDCommand('0104'), 400); // Engine load
    setTimeout(() => sendOBDCommand('0114'), 500); // O2 Sensor Bank 1 Sensor 1
  }, 1000); // Slower 1 second polling for real adapters
});

ipcMain.handle('stop-polling', () => {
  if (pollingInterval) {
    clearInterval(pollingInterval);
    pollingInterval = null;
  }
});

// Simulation mode handlers
ipcMain.handle('start-simulation', () => {
  simulationMode = true;
  isConnected = true; // Fake connection for UI

  simulationInterval = setInterval(() => {
    // Generate fake OBD data with smoother transitions
    const time = Date.now() / 1000;

    // Check if window still exists before sending data
    if (!mainWindow || mainWindow.isDestroyed()) {
      clearInterval(simulationInterval);
      simulationInterval = null;
      return;
    }

    // Simulate varying RPM (1000-6000) with smoother transitions
    const rpm = Math.floor(2000 + 2000 * Math.sin(time * 0.5) + 500 * Math.sin(time * 2));
    mainWindow.webContents.send('obd-data', `41 0C ${(rpm * 4).toString(16).padStart(4, '0').toUpperCase()}`);

    setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      // Simulate speed (0-120 km/h)
      const speed = Math.floor(60 + 40 * Math.sin(time * 0.3) + 10 * Math.sin(time * 1.5));
      mainWindow.webContents.send('obd-data', `41 0D ${speed.toString(16).padStart(2, '0').toUpperCase()}`);
    }, 50);

    setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      // Simulate throttle (0-100%)
      const throttle = Math.floor(50 + 30 * Math.sin(time * 0.7) + 15 * Math.sin(time * 1.2));
      const throttleHex = Math.floor((throttle / 100) * 255);
      mainWindow.webContents.send('obd-data', `41 11 ${throttleHex.toString(16).padStart(2, '0').toUpperCase()}`);
    }, 100);

    setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      // Simulate coolant temp (80-100°C)
      const temp = Math.floor(90 + 5 * Math.sin(time * 0.1));
      const tempHex = temp + 40; // OBD formula offset
      mainWindow.webContents.send('obd-data', `41 05 ${tempHex.toString(16).padStart(2, '0').toUpperCase()}`);
    }, 150);

    setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      // Simulate engine load (20-80%)
      const load = Math.floor(40 + 20 * Math.sin(time * 0.4) + 10 * Math.sin(time * 1.1));
      const loadHex = Math.floor((load / 100) * 255);
      mainWindow.webContents.send('obd-data', `41 04 ${loadHex.toString(16).padStart(2, '0').toUpperCase()}`);
    }, 200);

    setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      // Simulate O2 sensor voltage (0.1-0.9V typical range)
      const o2Voltage = 0.5 + 0.3 * Math.sin(time * 0.8) + 0.1 * Math.sin(time * 2.5);
      const o2Hex = Math.floor((o2Voltage / 1.275) * 255); // OBD formula for O2 sensor
      mainWindow.webContents.send('obd-data', `41 14 ${o2Hex.toString(16).padStart(2, '0').toUpperCase()}`);
    }, 250);

  }, 100); // Ultra smooth - 100ms for silky animations
});

ipcMain.handle('stop-simulation', () => {
  simulationMode = false;
  isConnected = false;
  if (simulationInterval) {
    clearInterval(simulationInterval);
    simulationInterval = null;
  }
});

// Fullscreen handlers
ipcMain.handle('toggle-fullscreen', () => {
  if (mainWindow) {
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
    return mainWindow.isFullScreen();
  }
  return false;
});

ipcMain.handle('is-fullscreen', () => {
  return mainWindow ? mainWindow.isFullScreen() : false;
});