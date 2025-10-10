class Dashboard {
    constructor() {
        this.parser = new OBD2Parser();
        this.isConnected = false;
        this.gauges = {};
        this.dataLog = [];
        this.maxLogEntries = 50;

        this.initializeElements();
        this.initializeGauges();
        this.initializeO2Chart();
        this.initializeMiniO2Chart();
        this.setupEventListeners();
        this.setupHeaderAutoHide();
        this.loadSerialPorts();
    }

    initializeElements() {
        this.elements = {
            // Original elements
            portSelect: document.getElementById('portSelect'),
            baudSelect: document.getElementById('baudSelect'),
            connectBtn: document.getElementById('connectBtn'),
            disconnectBtn: document.getElementById('disconnectBtn'),
            simBtn: document.getElementById('simBtn'),
            fullscreenBtn: document.getElementById('fullscreenBtn'),
            statusIndicator: document.getElementById('statusIndicator'),
            statusText: document.getElementById('statusText'),

            // Navigation elements
            dashboard1Btn: document.getElementById('dashboard1Btn'),
            dashboard2Btn: document.getElementById('dashboard2Btn'),
            dashboard3Btn: document.getElementById('dashboard3Btn'),
            dashboard4Btn: document.getElementById('dashboard4Btn'),
            dashboard1: document.getElementById('dashboard1'),
            dashboard2: document.getElementById('dashboard2'),
            dashboard3: document.getElementById('dashboard3'),
            dashboard4: document.getElementById('dashboard4'),

            // Color picker
            colorPicker: document.getElementById('colorPicker'),

            // Classic dashboard elements
            rpmValue: document.getElementById('rpmValue'),
            speedValue: document.getElementById('speedValue'),
            throttleValue: document.getElementById('throttleValue'),
            coolantValue: document.getElementById('coolantValue'),
            loadValue: document.getElementById('loadValue'),
            fuelValue: document.getElementById('fuelValue'),
            intakeValue: document.getElementById('intakeValue'),
            dataLog: document.getElementById('dataLog'),

            // Modern dashboard elements
            modernSpeedValue: document.getElementById('modernSpeedValue'),
            modernRpmValue: document.getElementById('modernRpmValue'),
            modernThrottleValue: document.getElementById('modernThrottleValue'),
            modernCoolantValue: document.getElementById('modernCoolantValue'),
            modernLoadValue: document.getElementById('modernLoadValue'),
            rpmBar: document.getElementById('rpmBar'),

            // O2 Sensor dashboard elements
            o2Value: document.getElementById('o2Value'),
            o2RpmValue: document.getElementById('o2RpmValue'),

            // Mini O2 graph elements
            miniO2Btn: document.getElementById('miniO2Btn'),
            miniO2Container: document.getElementById('miniO2Container')
        };

        this.currentDashboard = 1;
        this.isSimulationMode = false;
    }

    initializeGauges() {
        this.gauges.rpm = this.createGauge('rpmGauge', 0, 8000, '#ff4444');
        this.gauges.speed = this.createGauge('speedGauge', 0, 120, '#4488ff'); // 120 mph max
        this.gauges.throttle = this.createGauge('throttleGauge', 0, 100, '#44ff44');
        this.gauges.modernSpeed = this.createModernGauge('modernSpeedGauge', 0, 120); // 120 mph max
    }

    createGauge(containerId, min, max, color) {
        const container = document.getElementById(containerId);
        const canvas = container.querySelector('canvas');
        const ctx = canvas.getContext('2d');

        return {
            canvas: canvas,
            ctx: ctx,
            min: min,
            max: max,
            color: color,
            value: 0,
            draw: function() {
                const centerX = canvas.width / 2;
                const centerY = canvas.height / 2;
                const radius = canvas.width / 2 - 20;

                // Clear canvas
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                // Draw background arc
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius, 0.75 * Math.PI, 0.25 * Math.PI);
                ctx.strokeStyle = '#333';
                ctx.lineWidth = 10;
                ctx.stroke();

                // Calculate value angle
                const valueRatio = (this.value - this.min) / (this.max - this.min);
                const valueAngle = 0.75 * Math.PI + (valueRatio * 1.5 * Math.PI);

                // Draw value arc
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius, 0.75 * Math.PI, valueAngle);
                ctx.strokeStyle = this.color;
                ctx.lineWidth = 8;
                ctx.stroke();

                // Draw center circle
                ctx.beginPath();
                ctx.arc(centerX, centerY, 8, 0, 2 * Math.PI);
                ctx.fillStyle = this.color;
                ctx.fill();

                // Draw needle
                const needleLength = radius - 15;
                const needleX = centerX + Math.cos(valueAngle) * needleLength;
                const needleY = centerY + Math.sin(valueAngle) * needleLength;

                ctx.beginPath();
                ctx.moveTo(centerX, centerY);
                ctx.lineTo(needleX, needleY);
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 3;
                ctx.stroke();

                // Draw scale marks
                for (let i = 0; i <= 10; i++) {
                    const angle = 0.75 * Math.PI + (i / 10) * 1.5 * Math.PI;
                    const markStart = radius - 5;
                    const markEnd = radius;
                    const startX = centerX + Math.cos(angle) * markStart;
                    const startY = centerY + Math.sin(angle) * markStart;
                    const endX = centerX + Math.cos(angle) * markEnd;
                    const endY = centerY + Math.sin(angle) * markEnd;

                    ctx.beginPath();
                    ctx.moveTo(startX, startY);
                    ctx.lineTo(endX, endY);
                    ctx.strokeStyle = '#666';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                }
            },
            update: function(newValue) {
                const targetValue = Math.max(this.min, Math.min(this.max, newValue));

                // Smooth animation
                if (!this.animationId) {
                    const animateStep = () => {
                        const diff = targetValue - this.value;
                        if (Math.abs(diff) > 0.5) {
                            this.value += diff * 0.25; // Faster, smoother easing
                            this.draw();
                            this.animationId = requestAnimationFrame(animateStep);
                        } else {
                            this.value = targetValue;
                            this.draw();
                            this.animationId = null;
                        }
                    };
                    this.animationId = requestAnimationFrame(animateStep);
                } else {
                    // Update target for ongoing animation
                    this.targetValue = targetValue;
                }
            }
        };
    }

    createModernGauge(canvasId, min, max) {
        const canvas = document.getElementById(canvasId);
        const ctx = canvas.getContext('2d');

        return {
            canvas: canvas,
            ctx: ctx,
            min: min,
            max: max,
            value: 0,
            draw: function() {
                const centerX = canvas.width / 2;
                const centerY = canvas.height / 2;
                const radius = canvas.width / 2 - 30;

                // Clear canvas
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                // Get current accent color
                const accentColor = getComputedStyle(document.documentElement)
                    .getPropertyValue('--accent-color').trim() || '#00ff88';

                // Draw background circle
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
                ctx.strokeStyle = '#333';
                ctx.lineWidth = 15;
                ctx.stroke();

                // Calculate progress
                const progress = (this.value - this.min) / (this.max - this.min);
                const endAngle = -Math.PI / 2 + (progress * 2 * Math.PI);

                // Draw progress arc
                ctx.beginPath();
                ctx.arc(centerX, centerY, radius, -Math.PI / 2, endAngle);
                ctx.strokeStyle = accentColor;
                ctx.lineWidth = 12;
                ctx.lineCap = 'round';
                ctx.stroke();

                // Center dot removed - was interfering with value display
            },
            update: function(newValue) {
                const targetValue = Math.max(this.min, Math.min(this.max, newValue));

                // Smooth animation for modern gauge too
                if (!this.animationId) {
                    const animateStep = () => {
                        const diff = targetValue - this.value;
                        if (Math.abs(diff) > 0.5) {
                            this.value += diff * 0.25; // Faster, smoother easing
                            this.draw();
                            this.animationId = requestAnimationFrame(animateStep);
                        } else {
                            this.value = targetValue;
                            this.draw();
                            this.animationId = null;
                        }
                    };
                    this.animationId = requestAnimationFrame(animateStep);
                } else {
                    // Update target for ongoing animation
                    this.targetValue = targetValue;
                }
            }
        };
    }

    initializeO2Chart() {
        this.o2ChartData = {
            labels: [],
            datasets: [
                {
                    label: 'O2 Normal (V)',
                    data: [],
                    borderColor: '#00ff88',
                    backgroundColor: 'rgba(0, 255, 136, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 6
                },
                {
                    label: 'O2 Warning (V)',
                    data: [],
                    borderColor: '#ffaa00',
                    backgroundColor: 'rgba(255, 170, 0, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 6
                },
                {
                    label: 'O2 Danger (V)',
                    data: [],
                    borderColor: '#ff4444',
                    backgroundColor: 'rgba(255, 68, 68, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 6
                }
            ]
        };

        this.o2Chart = new Chart(document.getElementById('o2Chart'), {
            type: 'line',
            data: this.o2ChartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: {
                        type: 'linear',
                        position: 'bottom',
                        title: {
                            display: true,
                            text: 'Time (seconds)',
                            color: '#ccc',
                            font: { size: 14 }
                        },
                        grid: { color: '#333' },
                        ticks: { color: '#ccc' }
                    },
                    y: {
                        min: 0,
                        max: 1.2,
                        title: {
                            display: true,
                            text: 'Voltage (V)',
                            color: '#ccc',
                            font: { size: 14 }
                        },
                        grid: { color: '#333' },
                        ticks: { color: '#ccc' }
                    }
                },
                plugins: {
                    legend: {
                        labels: { color: '#ccc', font: { size: 14 } }
                    }
                },
                elements: {
                    line: { borderJoinStyle: 'round' }
                }
            }
        });

        this.o2ChartStartTime = Date.now();
        this.maxDataPoints = 100; // Keep last 100 data points
    }

    initializeMiniO2Chart() {
        this.miniO2ChartData = {
            labels: [],
            datasets: [
                {
                    label: 'O2 Normal (V)',
                    data: [],
                    borderColor: '#00ff88',
                    backgroundColor: 'rgba(0, 255, 136, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 4
                },
                {
                    label: 'O2 Warning (V)',
                    data: [],
                    borderColor: '#ffaa00',
                    backgroundColor: 'rgba(255, 170, 0, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 4
                },
                {
                    label: 'O2 Danger (V)',
                    data: [],
                    borderColor: '#ff4444',
                    backgroundColor: 'rgba(255, 68, 68, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 4
                }
            ]
        };

        this.miniO2Chart = new Chart(document.getElementById('miniO2Chart'), {
            type: 'line',
            data: this.miniO2ChartData,
            options: {
                responsive: false,
                maintainAspectRatio: false,
                scales: {
                    x: {
                        type: 'linear',
                        position: 'bottom',
                        display: false // Hide x-axis for compact view
                    },
                    y: {
                        min: 0,
                        max: 1.2,
                        display: false // Hide y-axis for compact view
                    }
                },
                plugins: {
                    legend: {
                        display: false // Hide legend for compact view
                    }
                },
                elements: {
                    line: { borderJoinStyle: 'round' }
                },
                animation: false // Disable animations for better performance
            }
        });

        this.miniO2ChartStartTime = Date.now();
    }


    setupEventListeners() {
        this.elements.connectBtn.addEventListener('click', () => this.connect());
        this.elements.disconnectBtn.addEventListener('click', () => this.disconnect());
        this.elements.simBtn.addEventListener('click', () => this.toggleSimulation());
        this.elements.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());

        // Mini O2 graph toggle
        this.elements.miniO2Btn.addEventListener('click', () => this.toggleMiniO2Graph());

        // Dashboard navigation
        this.elements.dashboard1Btn.addEventListener('click', () => this.switchDashboard(1));
        this.elements.dashboard2Btn.addEventListener('click', () => this.switchDashboard(2));
        this.elements.dashboard3Btn.addEventListener('click', () => this.switchDashboard(3));
        this.elements.dashboard4Btn.addEventListener('click', () => this.switchDashboard(4));

        // Color picker
        this.elements.colorPicker.addEventListener('change', (e) => this.changeThemeColor(e.target.value));

        // Listen for OBD data
        window.electronAPI.onOBDData((data) => {
            this.handleOBDData(data);
        });
    }

    switchDashboard(dashboardNumber) {
        // Hide all dashboards
        this.elements.dashboard1.style.display = 'none';
        this.elements.dashboard2.style.display = 'none';
        this.elements.dashboard3.style.display = 'none';
        this.elements.dashboard4.style.display = 'none';

        // Remove active class from all buttons
        this.elements.dashboard1Btn.classList.remove('active');
        this.elements.dashboard2Btn.classList.remove('active');
        this.elements.dashboard3Btn.classList.remove('active');
        this.elements.dashboard4Btn.classList.remove('active');

        // Show selected dashboard and activate button
        if (dashboardNumber === 1) {
            this.elements.dashboard1.style.display = 'flex';
            this.elements.dashboard1Btn.classList.add('active');
        } else if (dashboardNumber === 2) {
            this.elements.dashboard2.style.display = 'block';
            this.elements.dashboard2Btn.classList.add('active');
        } else if (dashboardNumber === 3) {
            this.elements.dashboard3.style.display = 'flex';
            this.elements.dashboard3Btn.classList.add('active');
        } else if (dashboardNumber === 4) {
            this.elements.dashboard4.style.display = 'block';
            this.elements.dashboard4Btn.classList.add('active');
        }

        this.currentDashboard = dashboardNumber;

        // Redraw gauges after switching
        setTimeout(() => {
            Object.values(this.gauges).forEach(gauge => gauge.draw());
        }, 100);
    }

    changeThemeColor(color) {
        document.documentElement.style.setProperty('--accent-color', color);

        // Update gauge colors
        this.gauges.rpm.color = color;
        this.gauges.speed.color = color;
        this.gauges.throttle.color = color;

        // Update O2 chart colors (only normal dataset uses theme color)
        if (this.o2Chart) {
            this.o2ChartData.datasets[0].borderColor = color; // Normal state uses theme color
            this.o2ChartData.datasets[0].backgroundColor = color + '1A';
            // Warning and danger colors stay fixed (yellow and red)
            this.o2Chart.update();
        }


        // Update scrollbar colors dynamically
        this.updateScrollbarColors(color);

        // Redraw all gauges with new color
        Object.values(this.gauges).forEach(gauge => gauge.draw());
    }

    updateScrollbarColors(color) {
        // Convert hex to rgba for scrollbar styling
        const hex = color.replace('#', '');
        const r = parseInt(hex.substr(0, 2), 16);
        const g = parseInt(hex.substr(2, 2), 16);
        const b = parseInt(hex.substr(4, 2), 16);

        const scrollbarColor = `rgba(${r}, ${g}, ${b}, 0.3)`;
        const scrollbarHoverColor = `rgba(${r}, ${g}, ${b}, 0.6)`;

        // Create or update dynamic scrollbar styles
        let scrollbarStyle = document.getElementById('dynamic-scrollbar-style');
        if (!scrollbarStyle) {
            scrollbarStyle = document.createElement('style');
            scrollbarStyle.id = 'dynamic-scrollbar-style';
            document.head.appendChild(scrollbarStyle);
        }

        scrollbarStyle.textContent = `
            #dashboard1::-webkit-scrollbar-thumb,
            #dashboard2::-webkit-scrollbar-thumb {
                background: ${scrollbarColor};
            }

            #dashboard1::-webkit-scrollbar-thumb:hover,
            #dashboard2::-webkit-scrollbar-thumb:hover {
                background: ${scrollbarHoverColor};
            }

            #dashboard1, #dashboard2 {
                scrollbar-color: ${scrollbarColor} transparent;
            }
        `;
    }

    setupHeaderAutoHide() {
        const header = document.querySelector('.dashboard-header');
        const hoverZone = document.querySelector('.header-hover-zone');
        let hideTimeout;

        const showHeader = () => {
            header.classList.add('visible');
            if (hideTimeout) {
                clearTimeout(hideTimeout);
                hideTimeout = null;
            }
        };

        const hideHeaderDelayed = () => {
            hideTimeout = setTimeout(() => {
                header.classList.remove('visible');
            }, 1000); // Hide after 1 second of no hover
        };

        // Show header when mouse enters hover zone
        hoverZone.addEventListener('mouseenter', showHeader);

        // Keep header visible when hovering over header itself
        header.addEventListener('mouseenter', showHeader);

        // Start hide timer when leaving hover zone
        hoverZone.addEventListener('mouseleave', hideHeaderDelayed);

        // Start hide timer when leaving header
        header.addEventListener('mouseleave', hideHeaderDelayed);

        // Show header initially for 3 seconds, then hide
        showHeader();
        setTimeout(() => {
            if (!header.matches(':hover') && !hoverZone.matches(':hover')) {
                header.classList.remove('visible');
            }
        }, 3000);
    }

    async toggleSimulation() {
        if (this.isSimulationMode) {
            // Stop simulation
            await window.electronAPI.stopSimulation();
            this.isSimulationMode = false;
            this.elements.simBtn.textContent = 'Sim';
            this.elements.simBtn.style.background = '#333';
            this.updateConnectionStatus(false);
            this.addLogEntry('Simulation stopped', 'info');
        } else {
            // Start simulation
            await window.electronAPI.startSimulation();
            this.isSimulationMode = true;
            this.isConnected = true;
            this.elements.simBtn.textContent = 'Stop Sim';
            this.elements.simBtn.style.background = '#ff6600';
            this.updateConnectionStatus(true, 'Simulation Mode');
            this.addLogEntry('Simulation started - generating fake OBD data', 'success');
        }
    }

    async toggleFullscreen() {
        try {
            const isFullscreen = await window.electronAPI.toggleFullscreen();
            this.elements.fullscreenBtn.textContent = isFullscreen ? '🗗' : '⛶';
            this.elements.fullscreenBtn.title = isFullscreen ? 'Exit Fullscreen (F11 or Esc)' : 'Enter Fullscreen (F11)';
        } catch (error) {
            console.error('Error toggling fullscreen:', error);
        }
    }

    async loadSerialPorts() {
        try {
            this.elements.portSelect.innerHTML = '<option value="">Loading...</option>';
            this.elements.portSelect.disabled = true;

            const ports = await window.electronAPI.getSerialPorts();

            this.elements.portSelect.innerHTML = '<option value="">Select COM Port</option>';

            if (ports.length === 0) {
                this.elements.portSelect.innerHTML = '<option value="">No Bluetooth COM ports found</option>';
            } else {
                ports.forEach(port => {
                    const option = document.createElement('option');
                    option.value = port.path;
                    option.textContent = `${port.path} - ${port.friendlyName}`;
                    this.elements.portSelect.appendChild(option);
                });
            }

            this.elements.portSelect.disabled = false;
        } catch (error) {
            console.error('Error loading serial ports:', error);
            this.elements.portSelect.innerHTML = '<option value="">Error loading ports</option>';
        }
    }

    async connect() {
        const selectedPort = this.elements.portSelect.value;
        const selectedBaud = parseInt(this.elements.baudSelect.value);

        if (!selectedPort) {
            alert('Please select a COM port');
            return;
        }

        try {
            this.elements.connectBtn.disabled = true;
            this.elements.connectBtn.textContent = 'Connecting...';
            this.addLogEntry(`Attempting to connect to ${selectedPort} at ${selectedBaud} baud...`, 'info');

            const result = await window.electronAPI.connectOBD(selectedPort, selectedBaud);

            if (result.success) {
                this.isConnected = true;
                this.updateConnectionStatus(true, 'Connected');
                this.elements.connectBtn.disabled = true;
                this.elements.disconnectBtn.disabled = false;
                this.elements.portSelect.disabled = true;
                this.elements.baudSelect.disabled = true;

                // Start polling for data
                await window.electronAPI.startPolling();
                this.addLogEntry('Successfully connected to OBD2 adapter - reading vehicle data...', 'success');
                this.addLogEntry('If no data appears, make sure your vehicle is running and supports OBD2', 'info');
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error('Connection error:', error);
            this.addLogEntry(`Connection failed: ${error.message}`, 'error');

            // Provide helpful error messages
            if (error.message.includes('timeout')) {
                this.addLogEntry('Tip: Make sure OBD2 adapter is plugged in and vehicle is running', 'info');
            } else if (error.message.includes('Access denied') || error.message.includes('in use')) {
                this.addLogEntry('Tip: Close any other apps using this COM port and try again', 'info');
            }

            alert(`Connection failed: ${error.message}`);
        } finally {
            this.elements.connectBtn.textContent = 'Connect';
            this.elements.connectBtn.disabled = this.isConnected;
        }
    }

    async disconnect() {
        try {
            await window.electronAPI.stopPolling();
            const result = await window.electronAPI.disconnectOBD();

            this.isConnected = false;
            this.updateConnectionStatus(false);
            this.elements.connectBtn.disabled = false;
            this.elements.disconnectBtn.disabled = true;
            this.elements.portSelect.disabled = false;
            this.elements.baudSelect.disabled = false;

            this.addLogEntry('Disconnected from OBD2 adapter', 'info');
        } catch (error) {
            console.error('Disconnect error:', error);
            this.addLogEntry(`Disconnect error: ${error.message}`, 'error');
        }
    }

    updateConnectionStatus(connected, customText = null) {
        if (connected) {
            this.elements.statusIndicator.className = 'status-connected';
            this.elements.statusText.textContent = customText || 'Connected';
        } else {
            this.elements.statusIndicator.className = 'status-disconnected';
            this.elements.statusText.textContent = 'Disconnected';
        }
    }

    handleOBDData(rawData) {
        const parsedData = this.parser.parseResponse(rawData);

        if (parsedData) {
            this.updateDisplay(parsedData);
            this.addLogEntry(`${parsedData.name}: ${parsedData.value} ${parsedData.unit}`, 'data');
        } else if (rawData.trim()) {
            this.addLogEntry(`Raw: ${rawData}`, 'raw');
        }
    }

    updateDisplay(data) {
        switch (data.name) {
            case 'RPM':
                // Classic dashboard
                this.gauges.rpm.update(data.value);
                if (this.elements.rpmValue) {
                    this.elements.rpmValue.textContent = Math.round(data.value);
                }

                // Modern dashboard
                if (this.elements.modernRpmValue) {
                    this.elements.modernRpmValue.textContent = Math.round(data.value);
                    // Update RPM bar (0-8000 RPM range)
                    const rpmPercent = Math.min((data.value / 8000) * 100, 100);
                    this.elements.rpmBar.style.width = `${rpmPercent}%`;
                }

                break;

            case 'Speed':
                // Convert km/h to mph (1 km/h = 0.621371 mph)
                const speedMph = data.value * 0.621371;

                // Classic dashboard
                this.gauges.speed.update(speedMph);
                if (this.elements.speedValue) {
                    this.elements.speedValue.textContent = `${Math.round(speedMph)} mph`;
                }

                // Modern dashboard
                this.gauges.modernSpeed.update(speedMph);
                if (this.elements.modernSpeedValue) {
                    this.elements.modernSpeedValue.textContent = Math.round(speedMph);
                }

                break;

            case 'Throttle':
                // Classic dashboard
                this.gauges.throttle.update(data.value);
                if (this.elements.throttleValue) {
                    this.elements.throttleValue.textContent = `${Math.round(data.value)}%`;
                }

                // Modern dashboard
                if (this.elements.modernThrottleValue) {
                    this.elements.modernThrottleValue.textContent = `${Math.round(data.value)}%`;
                }

                break;

            case 'Coolant':
                if (this.elements.coolantValue) {
                    this.elements.coolantValue.textContent = `${Math.round(data.value)}°C`;
                }
                if (this.elements.modernCoolantValue) {
                    this.elements.modernCoolantValue.textContent = `${Math.round(data.value)}°C`;
                }
                break;

            case 'Load':
                if (this.elements.loadValue) {
                    this.elements.loadValue.textContent = `${Math.round(data.value)}%`;
                }
                if (this.elements.modernLoadValue) {
                    this.elements.modernLoadValue.textContent = `${Math.round(data.value)}%`;
                }
                break;

            case 'Fuel':
                if (this.elements.fuelValue) {
                    this.elements.fuelValue.textContent = `${Math.round(data.value)}%`;
                }
                break;

            case 'Intake':
                if (this.elements.intakeValue) {
                    this.elements.intakeValue.textContent = `${Math.round(data.value)}°C`;
                }
                break;

            case 'O2Sensor':
                if (this.elements.o2Value) {
                    this.elements.o2Value.textContent = data.value.toFixed(2);
                }

                // Update O2 chart
                this.updateO2Chart(data.value);
                // Also update mini O2 chart if visible
                this.updateMiniO2Chart(data.value);
                break;
        }

        // Update O2 dashboard background color and RPM display
        if (data.name === 'RPM') {
            this.updateO2Background(data.value);
            if (this.elements.o2RpmValue) {
                this.elements.o2RpmValue.textContent = Math.round(data.value);
            }
        }
    }

    updateO2Background(rpm) {
        const o2Dashboard = this.elements.dashboard3;
        if (!o2Dashboard) return;

        // Remove existing RPM classes
        o2Dashboard.classList.remove('rpm-low', 'rpm-medium', 'rpm-high');

        // Add appropriate class based on RPM ranges
        if (rpm >= 0 && rpm <= 3599) {
            o2Dashboard.classList.add('rpm-low'); // Bright lime green background
        } else if (rpm >= 3600 && rpm <= 4999) {
            o2Dashboard.classList.add('rpm-medium'); // Bright yellow background
        } else if (rpm >= 5000 && rpm <= 9000) {
            o2Dashboard.classList.add('rpm-high'); // Bright red background
        }
        // If RPM is outside these ranges, no background class (default dark)
    }

    updateO2Chart(o2Value) {
        if (!this.o2Chart) return;

        const currentTime = (Date.now() - this.o2ChartStartTime) / 1000; // Time in seconds

        // Determine danger level based on O2 sensor voltage
        // Typical O2 sensor: 0.1V = lean (danger), 0.45V = stoich, 0.9V = rich
        let datasetIndex = 0; // Default to normal (green)

        if (o2Value < 0.2) {
            // Very lean - engine could stall (RED - DANGER)
            datasetIndex = 2;
        } else if (o2Value < 0.35) {
            // Approaching lean condition (YELLOW - WARNING)
            datasetIndex = 1;
        } else {
            // Normal range (GREEN - NORMAL)
            datasetIndex = 0;
        }

        // Add new data point to appropriate dataset
        this.o2ChartData.labels.push(currentTime);
        this.o2ChartData.datasets[datasetIndex].data.push({
            x: currentTime,
            y: o2Value
        });

        // Keep only the last N data points for performance (clean all datasets)
        if (this.o2ChartData.labels.length > this.maxDataPoints) {
            this.o2ChartData.labels.shift();
            // Clean old data from all datasets
            this.o2ChartData.datasets.forEach(dataset => {
                if (dataset.data.length > 0 && dataset.data[0].x < currentTime - 60) {
                    dataset.data.shift();
                }
            });
        }

        // Update chart scales to show recent data
        if (this.o2ChartData.labels.length > 0) {
            const minTime = Math.max(0, currentTime - 60); // Show last 60 seconds
            this.o2Chart.options.scales.x.min = minTime;
            this.o2Chart.options.scales.x.max = currentTime + 5;
        }

        // Update chart
        this.o2Chart.update('none'); // Use 'none' mode for better performance
    }

    updateMiniO2Chart(o2Value) {
        if (!this.miniO2Chart || this.elements.miniO2Container.style.display === 'none') return;

        const currentTime = (Date.now() - this.miniO2ChartStartTime) / 1000;

        // Same danger level logic as main O2 chart
        let datasetIndex = 0;
        if (o2Value < 0.2) {
            datasetIndex = 2; // Danger
        } else if (o2Value < 0.35) {
            datasetIndex = 1; // Warning
        }

        // Add new data point
        this.miniO2ChartData.labels.push(currentTime);
        this.miniO2ChartData.datasets[datasetIndex].data.push({
            x: currentTime,
            y: o2Value
        });

        // Keep only last 50 data points for mini chart (less than main chart)
        if (this.miniO2ChartData.labels.length > 50) {
            this.miniO2ChartData.labels.shift();
            this.miniO2ChartData.datasets.forEach(dataset => {
                if (dataset.data.length > 0 && dataset.data[0].x < currentTime - 30) {
                    dataset.data.shift();
                }
            });
        }

        // Update chart scales
        if (this.miniO2ChartData.labels.length > 0) {
            const minTime = Math.max(0, currentTime - 30); // Show last 30 seconds
            this.miniO2Chart.options.scales.x.min = minTime;
            this.miniO2Chart.options.scales.x.max = currentTime + 2;
        }

        this.miniO2Chart.update('none');
    }

    toggleMiniO2Graph() {
        const container = this.elements.miniO2Container;
        if (container.style.display === 'none' || !container.style.display) {
            this.showMiniO2Graph();
        } else {
            this.hideMiniO2Graph();
        }
    }

    showMiniO2Graph() {
        this.elements.miniO2Container.style.display = 'block';
        this.elements.miniO2Btn.style.background = 'var(--accent-color)';
        this.elements.miniO2Btn.style.color = '#000';

        // Reset mini chart data to sync with main chart timing
        this.miniO2ChartStartTime = this.o2ChartStartTime;
        this.miniO2ChartData.labels = [];
        this.miniO2ChartData.datasets.forEach(dataset => {
            dataset.data = [];
        });
        this.miniO2Chart.update();
    }

    hideMiniO2Graph() {
        this.elements.miniO2Container.style.display = 'none';
        this.elements.miniO2Btn.style.background = '#333';
        this.elements.miniO2Btn.style.color = '#ccc';
    }


    addLogEntry(message, type = 'info') {
        const timestamp = new Date().toLocaleTimeString();
        const entry = `[${timestamp}] ${message}`;

        this.dataLog.unshift(entry);

        if (this.dataLog.length > this.maxLogEntries) {
            this.dataLog.pop();
        }

        this.elements.dataLog.innerHTML = this.dataLog
            .map(entry => `<div class="log-entry log-${type}">${entry}</div>`)
            .join('');
    }
}

// Initialize dashboard when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.dashboard = new Dashboard();

    // Initial gauge draw
    Object.values(window.dashboard.gauges).forEach(gauge => gauge.draw());

    // Initialize scrollbar colors with default theme
    window.dashboard.updateScrollbarColors('#aa44ff');
});