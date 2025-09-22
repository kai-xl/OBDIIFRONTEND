const { SerialPort } = require('serialport');

async function testPorts() {
    console.log('🔍 Scanning for available COM ports...\n');

    try {
        const ports = await SerialPort.list();

        if (ports.length === 0) {
            console.log('❌ No COM ports found');
            return;
        }

        console.log(`✅ Found ${ports.length} COM port(s):\n`);

        ports.forEach((port, index) => {
            console.log(`${index + 1}. ${port.path}`);
            console.log(`   Name: ${port.friendlyName || 'Unknown'}`);
            console.log(`   Manufacturer: ${port.manufacturer || 'Unknown'}`);
            console.log(`   VID/PID: ${port.vendorId || 'N/A'}/${port.productId || 'N/A'}`);

            // Check if it looks like a Bluetooth port
            if (port.friendlyName &&
                (port.friendlyName.toLowerCase().includes('bluetooth') ||
                 port.friendlyName.toLowerCase().includes('serial'))) {
                console.log('   🔵 Potential Bluetooth/OBD2 port');
            }
            console.log('');
        });

        // Filter for likely OBD2 ports
        const obdPorts = ports.filter(port =>
            port.friendlyName &&
            (port.friendlyName.toLowerCase().includes('bluetooth') ||
             port.friendlyName.toLowerCase().includes('serial'))
        );

        if (obdPorts.length > 0) {
            console.log(`🚗 ${obdPorts.length} potential OBD2 port(s) detected:`);
            obdPorts.forEach(port => {
                console.log(`   - ${port.path}: ${port.friendlyName}`);
            });
        } else {
            console.log('⚠️  No obvious Bluetooth/OBD2 ports found');
            console.log('   Make sure your OBD2 adapter is paired with Windows');
        }

    } catch (error) {
        console.error('❌ Error scanning ports:', error.message);
    }
}

testPorts();