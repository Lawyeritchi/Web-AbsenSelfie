// Ambil semua elemen HTML yang kita butuhkan
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const startBtn = document.getElementById('startBtn');
const switchBtn = document.getElementById('switchBtn');
const captureBtn = document.getElementById('captureBtn');
const retakeBtn = document.getElementById('retakeBtn');
const downloadBtn = document.getElementById('downloadBtn');
const locationInfo = document.getElementById('location-info');
const timeInfo = document.getElementById('time-info');
const result = document.getElementById('result');

// Variable untuk simpan data
let stream = null;
let currentLocation = null;
let capturedImage = null;
let currentCamera = 'user'; // 'user' = depan, 'environment' = belakang

// Fungsi untuk update waktu setiap detik
function updateTime() {
    const now = new Date();
    const options = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZone: 'Asia/Jakarta'
    };
    timeInfo.textContent = '🕒 ' + now.toLocaleString('id-ID', options);
}

// Update waktu setiap 1 detik
setInterval(updateTime, 1000);
updateTime();

// Fungsi untuk dapat lokasi GPS
function getLocation() {
    if (navigator.geolocation) {
        locationInfo.textContent = '📍 Mengambil lokasi...';
        
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                
                currentLocation = {
                    lat: lat,
                    lon: lon,
                    accuracy: position.coords.accuracy
                };
                
                try {
                    const address = await getAddressFromCoordinates(lat, lon);
                    locationInfo.innerHTML = `📍 ${address}<br><small>Lat: ${lat.toFixed(6)}, Long: ${lon.toFixed(6)}</small>`;
                } catch (error) {
                    locationInfo.innerHTML = `📍 Lat: ${lat.toFixed(6)}, Long: ${lon.toFixed(6)}<br><small>Akurasi: ±${Math.round(position.coords.accuracy)}m</small>`;
                }
            },
            (error) => {
                locationInfo.textContent = '❌ Gagal mendapatkan lokasi. Pastikan GPS aktif!';
                console.error('Error getting location:', error);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    } else {
        locationInfo.textContent = '❌ Browser tidak mendukung GPS';
    }
}

// Fungsi untuk ubah koordinat jadi alamat
async function getAddressFromCoordinates(lat, lon) {
    try {
        const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
            {
                headers: {
                    'User-Agent': 'GPSCameraApp/1.0'
                }
            }
        );
        
        const data = await response.json();
        
        if (data && data.address) {
            const addr = data.address;
            let addressParts = [];
            
            if (addr.road) addressParts.push(addr.road);
            if (addr.suburb) addressParts.push(addr.suburb);
            if (addr.city || addr.town || addr.village) {
                addressParts.push(addr.city || addr.town || addr.village);
            }
            if (addr.state) addressParts.push(addr.state);
            if (addr.postcode) addressParts.push(addr.postcode);
            
            return addressParts.join(', ');
        }
        
        return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
    } catch (error) {
        console.error('Error getting address:', error);
        return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
    }
}

// Fungsi untuk buka kamera
async function startCamera() {
    try {
        // Stop stream lama kalau ada
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }
        
        stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                facingMode: currentCamera,
                width: { ideal: 1280 },
                height: { ideal: 720 }
            } 
        });
        
        video.srcObject = stream;
        video.style.display = 'block';
        canvas.style.display = 'none';
        
        startBtn.disabled = true;
        switchBtn.disabled = false;
        captureBtn.disabled = false;
        retakeBtn.disabled = true;
        downloadBtn.disabled = true;
        
        // Ambil lokasi GPS
        getLocation();
        
        startBtn.textContent = '✓ Kamera Aktif';
        
        // Clear result
        result.innerHTML = '';
        
    } catch (error) {
        alert('Gagal membuka kamera! Pastikan kamu sudah mengizinkan akses kamera.');
        console.error('Error accessing camera:', error);
    }
}

// Fungsi untuk switch kamera depan/belakang
async function switchCamera() {
    currentCamera = currentCamera === 'user' ? 'environment' : 'user';
    await startCamera();
}

// Fungsi untuk ambil foto
function capturePhoto() {
    if (!currentLocation) {
        alert('Tunggu, lokasi GPS belum didapat!');
        return;
    }
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    addInfoOverlay(ctx);
    
    capturedImage = canvas.toDataURL('image/jpeg', 0.95);
    result.innerHTML = `<img src="${capturedImage}" alt="Captured Photo">`;
    
    video.style.display = 'none';
    canvas.style.display = 'block';
    
    captureBtn.disabled = true;
    switchBtn.disabled = true;
    retakeBtn.disabled = false;
    downloadBtn.disabled = false;
    
    // Stop kamera
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
}

// Fungsi untuk tambah informasi ke foto
function addInfoOverlay(ctx) {
    const width = canvas.width;
    const height = canvas.height;
    
    // Background untuk text
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, height - 200, width, 200);
    
    ctx.fillStyle = 'white';
    ctx.font = 'bold 24px Arial';
    ctx.textAlign = 'left';
    
    const padding = 20;
    let yPosition = height - 160;
    
    // Alamat
    ctx.fillText('📍 Lokasi:', padding, yPosition);
    yPosition += 30;
    
    ctx.font = '20px Arial';
    const addressText = locationInfo.textContent.replace('📍 ', '').split('<br>')[0];
    
    // Wrap text kalau terlalu panjang
    const maxWidth = width - (padding * 2);
    const words = addressText.split(' ');
    let line = '';
    
    for (let word of words) {
        const testLine = line + word + ' ';
        const metrics = ctx.measureText(testLine);
        
        if (metrics.width > maxWidth && line !== '') {
            ctx.fillText(line, padding, yPosition);
            yPosition += 25;
            line = word + ' ';
        } else {
            line = testLine;
        }
    }
    ctx.fillText(line, padding, yPosition);
    yPosition += 30;
    
    // Koordinat
    ctx.font = '18px Arial';
    ctx.fillText(`Lat: ${currentLocation.lat.toFixed(6)}, Long: ${currentLocation.lon.toFixed(6)}`, padding, yPosition);
    yPosition += 30;
    
    // Waktu
    const now = new Date();
    const timeText = now.toLocaleString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
    ctx.fillText(`🕒 ${timeText}`, padding, yPosition);
}

// Fungsi untuk download foto
function downloadPhoto() {
    if (!capturedImage) return;
    
    const link = document.createElement('a');
    const timestamp = new Date().getTime();
    link.download = `GPS_Camera_${timestamp}.jpg`;
    link.href = capturedImage;
    link.click();
}

// Fungsi untuk reset/ambil foto lagi
function retakePhoto() {
    capturedImage = null;
    result.innerHTML = '';
    startCamera();
}

// Event Listeners
startBtn.addEventListener('click', startCamera);
switchBtn.addEventListener('click', switchCamera);
captureBtn.addEventListener('click', capturePhoto);
retakeBtn.addEventListener('click', retakePhoto);
downloadBtn.addEventListener('click', downloadPhoto);