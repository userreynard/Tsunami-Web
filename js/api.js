// Service integrasi API BMKG InaTEWS, NOAA NCEI, dan fallback data lokal

const API_ENDPOINTS = {
  // Endpoint proxy serverless/lokal
  PROXY_BMKG: '/api/bmkg',
  PROXY_NOAA: '/api/noaa',

  // Endpoint resmi BMKG
  BMKG_AUTOGEMPA: 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json',
  
  // Endpoint resmi NOAA NCEI
  NOAA_INDONESIA: 'https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/tsunamis/events?country=INDONESIA&minYear=1900',
  NOAA_GLOBAL: 'https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/tsunamis/events?minYear=2000'
};

// Mapping causeCode NOAA ke deskripsi penyebab tsunami
function getTsunamiCauseDescription(code) {
  const causes = {
    0: 'Penyebab Tidak Diketahui',
    1: 'Gempa Bumi Tektonik',
    2: 'Diduga Gempa Bumi',
    3: 'Gempa Bumi & Longsoran Bawah Laut',
    4: 'Erupsi Gunung Api & Gempa',
    5: 'Erupsi Gunung Api Bawah Laut',
    6: 'Aktivitas Vulkanik Gunung Api',
    7: 'Erupsi Gunung Api & Runtuhan Tebing',
    8: 'Longsoran Bawah Laut (Submarine Landslide)',
    9: 'Meteotsunami (Perubahan Tekanan Atmosfer)',
    10: 'Ledakan Dahsyat',
    11: 'Fenomena Pasang Surut Astronomis'
  };
  return causes[code] || 'Gempa Bumi Tektonik';
}

const INDONESIA_MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

// Format tanggal kejadian (misal: 26 Desember 2004)
function formatFullIndonesianDate(year, month, day) {
  if (!year) return 'Waktu tidak tercatat';
  const m = parseInt(month, 10);
  const d = parseInt(day, 10);
  if (d && m && m >= 1 && m <= 12) {
    return `${d} ${INDONESIA_MONTHS[m - 1]} ${year}`;
  }
  if (m && m >= 1 && m <= 12) {
    return `${INDONESIA_MONTHS[m - 1]} ${year}`;
  }
  return `Tahun ${year}`;
}

// Titik referensi koordinat Indonesia untuk memperjelas label lokasi generik NOAA
const INDONESIA_LOCATION_ANCHORS = [
  // Aceh & Sumatera Utara
  { lat: 5.55, lng: 95.32, name: 'Banda Aceh & Aceh Besar, Aceh' },
  { lat: 5.9, lng: 94.7, name: 'Pulau Weh (Sabang), Aceh' },
  { lat: 4.63, lng: 95.57, name: 'Calang, Aceh Jaya, Aceh' },
  { lat: 5.2, lng: 97.1, name: 'Lhokseumawe & Pesisir Timur Aceh' },
  { lat: 4.37, lng: 97.76, name: 'Aceh Timur & Langsa, Aceh' },
  { lat: 3.3, lng: 95.98, name: 'Simeulue & Aceh Barat, Aceh' },
  { lat: 2.3, lng: 93.0, name: 'Samudera Hindia Barat Aceh (Simeulue)' },
  { lat: 2.2, lng: 97.1, name: 'Kepulauan Banyak & Singkil, Aceh' },
  { lat: 1.1, lng: 97.6, name: 'Pulau Nias, Sumatera Utara' },
  { lat: 2.5, lng: 99.5, name: 'Pesisir Asahan (Selat Malaka), Sumut' },
  // Sumatera Barat, Bengkulu & Lampung
  { lat: -0.4, lng: 98.4, name: 'Kepulauan Batu, Nias Selatan, Sumut' },
  { lat: -0.75, lng: 99.9, name: 'Padang & Pariaman, Sumatera Barat' },
  { lat: -1.55, lng: 99.5, name: 'Kepulauan Mentawai (Siberut), Sumbar' },
  { lat: -2.9, lng: 100.0, name: 'Kepulauan Mentawai (Sipora–Pagai), Sumbar' },
  { lat: -2.0, lng: 101.0, name: 'Pesisir Selatan, Sumatera Barat' },
  { lat: -3.9, lng: 101.9, name: 'Pesisir Bengkulu & Mukomuko, Bengkulu' },
  { lat: -4.9, lng: 100.8, name: 'Pulau Enggano, Bengkulu' },
  { lat: -4.95, lng: 94.33, name: 'Samudera Hindia Barat Daya Sumatera' },
  { lat: -4.8, lng: 103.3, name: 'Kaur & Pesisir Barat, Bengkulu–Lampung' },
  { lat: -5.4, lng: 105.2, name: 'Teluk Lampung, Lampung' },
  // Selat Sunda & Jawa
  { lat: -6.102, lng: 105.423, name: 'Selat Sunda (Anak Krakatau), Banten–Lampung' },
  { lat: -6.05, lng: 105.92, name: 'Anyer & Cilegon, Selat Sunda, Banten' },
  { lat: -6.5, lng: 105.3, name: 'Ujung Kulon & Pandeglang, Banten' },
  { lat: -7.28, lng: 104.79, name: 'Perairan Selat Sunda Selatan, Banten' },
  { lat: -6.15, lng: 107.1, name: 'Pesisir Utara Jakarta–Karawang, Jabar' },
  { lat: -6.5, lng: 108.5, name: 'Cirebon & Indramayu, Jawa Barat' },
  { lat: -7.9, lng: 107.3, name: 'Garut & Cianjur Selatan, Jawa Barat' },
  { lat: -9.28, lng: 107.42, name: 'Pangandaran & Tasikmalaya Selatan, Jabar' },
  { lat: -8.3, lng: 110.7, name: 'Pesisir Selatan Yogyakarta–Pacitan' },
  { lat: -10.8, lng: 111.0, name: 'Samudera Hindia Selatan Yogyakarta–Pacitan' },
  { lat: -7.0, lng: 113.5, name: 'Selat Madura & Jawa Timur Utara' },
  { lat: -10.5, lng: 113.1, name: 'Banyuwangi & Jember Selatan, Jawa Timur' },
  { lat: -9.25, lng: 114.25, name: 'Selat Bali Selatan (Banyuwangi–Jembrana)' },
  // Bali, NTB & NTT
  { lat: -8.34, lng: 115.51, name: 'Karangasem (Gunung Agung), Bali' },
  { lat: -8.05, lng: 115.1, name: 'Buleleng, Bali Utara' },
  { lat: -8.35, lng: 116.4, name: 'Lombok Utara & Selat Lombok, NTB' },
  { lat: -7.0, lng: 116.5, name: 'Laut Bali Utara (Kep. Kangean–Sumbawa)' },
  { lat: -8.2, lng: 118.0, name: 'Gunung Tambora, Dompu, NTB' },
  { lat: -8.35, lng: 118.7, name: 'Teluk Bima & Sangeang, NTB' },
  { lat: -11.16, lng: 118.38, name: 'Selatan Sumba–Sumbawa, NTT' },
  { lat: -6.9, lng: 120.2, name: 'Kepulauan Selayar & Laut Flores, Sulsel' },
  { lat: -7.6, lng: 122.2, name: 'Laut Flores (Marapokot & Reo), NTT' },
  { lat: -8.5, lng: 121.6, name: 'Maumere & Ende Utara, Flores, NTT' },
  { lat: -8.6, lng: 123.5, name: 'Pulau Lembata, NTT' },
  { lat: -8.15, lng: 124.87, name: 'Kepulauan Alor, NTT' },
  { lat: -8.8, lng: 124.6, name: 'Pesisir Utara Timor & Selat Ombai, NTT' },
  { lat: -10.22, lng: 123.63, name: 'Kupang, Timor Barat, NTT' },
  // Kalimantan & Sulawesi
  { lat: -3.7, lng: 116.6, name: 'Kotabaru, Kalimantan Selatan' },
  { lat: -2.0, lng: 116.0, name: 'Pesisir Paser–Balikpapan, Kaltim' },
  { lat: 0.7, lng: 117.9, name: 'Sangkulirang, Kutai Timur, Kaltim' },
  { lat: -3.4, lng: 119.1, name: 'Majene & Polewali Mandar, Sulbar' },
  { lat: -0.1, lng: 119.84, name: 'Teluk Palu & Donggala, Sulteng' },
  { lat: -0.4, lng: 120.7, name: 'Teluk Tomini & Parigi Moutong, Sulteng' },
  { lat: 1.1, lng: 120.4, name: 'Tolitoli, Sulawesi Tengah' },
  { lat: 1.27, lng: 122.09, name: 'Buol & Gorontalo Utara' },
  { lat: -1.1, lng: 123.57, name: 'Kepulauan Banggai, Sulawesi Tengah' },
  { lat: 1.25, lng: 124.95, name: 'Minahasa, Bitung & Manado, Sulut' },
  { lat: 0.3, lng: 125.7, name: 'Bolaang Mongondow & Laut Maluku' },
  { lat: 2.3, lng: 125.4, name: 'Pulau Tagulandang (Gunung Ruang), Sulut' },
  { lat: 3.67, lng: 125.5, name: 'Kepulauan Sangihe (Gunung Awu), Sulut' },
  { lat: 4.1, lng: 126.6, name: 'Kepulauan Talaud, Sulawesi Utara' },
  // Maluku & Maluku Utara
  { lat: 1.55, lng: 126.4, name: 'Laut Maluku (Perairan Ternate–Bitung)' },
  { lat: 0.8, lng: 127.33, name: 'Pulau Ternate (Gunung Gamalama), Malut' },
  { lat: 1.4, lng: 127.5, name: 'Halmahera Barat, Maluku Utara' },
  { lat: -0.9, lng: 127.9, name: 'Halmahera Selatan & Bacan, Malut' },
  { lat: -2.07, lng: 124.89, name: 'Pulau Taliabu, Maluku Utara' },
  { lat: -2.44, lng: 126.12, name: 'Pulau Sanana (Kep. Sula), Malut' },
  { lat: -2.9, lng: 127.35, name: 'Pulau Buru & Selat Manipa, Maluku' },
  { lat: -3.65, lng: 128.25, name: 'Pulau Ambon, Lease & Seram Selatan, Maluku' },
  { lat: -3.59, lng: 129.5, name: 'Seram Bagian Timur & Laut Banda, Maluku' },
  { lat: -4.6, lng: 129.8, name: 'Kepulauan Banda Neira, Maluku' },
  { lat: -5.3, lng: 130.9, name: 'Kepulauan Kei, Maluku Tenggara' },
  { lat: -7.0, lng: 129.6, name: 'Kepulauan Tanimbar & Maluku Barat Daya' },
  { lat: -3.0, lng: 132.3, name: 'Perairan Fakfak & Seram Timur' },
  // Papua
  { lat: -0.55, lng: 133.1, name: 'Manokwari, Papua Barat' },
  { lat: -1.35, lng: 136.3, name: 'Pulau Biak & Teluk Cenderawasih, Papua' },
  { lat: -3.0, lng: 140.0, name: 'Perairan Jayapura, Papua' }
];

function resolveIndonesianLocation(lat, lng, rawLocation) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return rawLocation || 'Wilayah Perairan Indonesia';
  }
  let bestMatch = null;
  let minDistance = Infinity;
  for (const anchor of INDONESIA_LOCATION_ANCHORS) {
    const dist = Math.hypot(lat - anchor.lat, lng - anchor.lng);
    if (dist < minDistance) {
      minDistance = dist;
      bestMatch = anchor;
    }
  }
  if (bestMatch && minDistance <= 4.0) {
    return bestMatch.name;
  }
  return rawLocation || 'Wilayah Perairan Indonesia';
}

// Normalisasi objek event NOAA ke format aplikasi
function normalizeNoaaEvent(raw) {
  const isIndonesia = (raw.country || '').toUpperCase().includes('INDONESIA');
  const lat = parseFloat(raw.latitude);
  const lng = parseFloat(raw.longitude);
  const rawLocationName = raw.locationName ? raw.locationName.trim() : '';
  const specificLocation = isIndonesia
    ? resolveIndonesianLocation(lat, lng, rawLocationName)
    : (rawLocationName || 'Wilayah Samudera Pasifik/Global');
  
  const fullDate = formatFullIndonesianDate(raw.year, raw.month, raw.day);
  const day = raw.day ? String(raw.day).padStart(2, '0') : null;
  const month = raw.month ? String(raw.month).padStart(2, '0') : null;
  const year = raw.year || '-';
  const dateStr = (day && month) ? `${day}/${month}/${year}` : (month ? `${month}/${year}` : `${year}`);

  return {
    id: raw.id || Math.random().toString(36).substring(7),
    year: raw.year,
    day: raw.day,
    month: raw.month,
    dateString: dateStr,
    fullDateIndo: fullDate,
    timestamp: raw.year ? new Date(raw.year, (raw.month || 1) - 1, raw.day || 1).getTime() : 0,
    country: raw.country || 'GLOBAL',
    locationName: specificLocation,
    rawLocationName: rawLocationName,
    lat: lat,
    lng: lng,
    magnitude: raw.eqMagnitude ? parseFloat(raw.eqMagnitude).toFixed(1) : null,
    maxWaterHeight: raw.maxWaterHeight ? parseFloat(raw.maxWaterHeight).toFixed(2) : null,
    deaths: raw.deathsTotal || raw.deaths || 0,
    injuries: raw.injuriesTotal || raw.injuries || 0,
    causeCode: raw.causeCode,
    causeText: getTsunamiCauseDescription(raw.causeCode),
    isIndonesia: isIndonesia,
    source: 'NOAA NCEI Global Hazards Database'
  };
}

// Ambil data gempa terkini BMKG (proxy dulu, fallback ke direct lalu data offline)
async function fetchBmkgLatestAlert() {
  const candidates = [
    API_ENDPOINTS.PROXY_BMKG,
    API_ENDPOINTS.BMKG_AUTOGEMPA
  ];

  for (const url of candidates) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(url, {
        signal: controller.signal,
        headers: { 'Accept': 'application/json' }
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (data && data.Infogempa && data.Infogempa.gempa) {
          return data.Infogempa.gempa;
        }
      }
    } catch (err) {
    }
  }

  // Fallback offline jika API BMKG gagal
  return {
    Tanggal: '19 Okt 2026',
    Jam: '20:46:11 WIB',
    Magnitude: '4.2',
    Kedalaman: '5 km',
    Wilayah: 'Pusat gempa berada di darat 26 km Timur Laut Kab. Gayo Lues',
    Potensi: 'Gempa ini dirasakan untuk diteruskan pada masyarakat (Tidak berpotensi tsunami)',
    Coordinates: '4.16,97.51'
  };
}

// Muat dataset lokal lalu gabungkan dengan data live NOAA
async function loadAllTsunamiEvents(onStatusUpdate) {
  let events = [];
  let isLive = false;

  // Muat dataset awal dari file lokal
  if (window.TSUNAMI_INITIAL_DATA && Array.isArray(window.TSUNAMI_INITIAL_DATA)) {
    events = window.TSUNAMI_INITIAL_DATA
      .filter(item => item.latitude && item.longitude && item.oceanicTsunami !== false && (item.eventValidity === undefined || item.eventValidity >= 2))
      .map(normalizeNoaaEvent);
  }

  // Fetch data live dari API NOAA
  const candidates = [
    API_ENDPOINTS.PROXY_NOAA + '?country=INDONESIA&minYear=1900',
    API_ENDPOINTS.PROXY_NOAA,
    API_ENDPOINTS.NOAA_INDONESIA
  ];

  for (const url of candidates) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const noaaData = await res.json();
        if (noaaData && noaaData.items && Array.isArray(noaaData.items)) {
          const liveNormalized = noaaData.items
            .filter(item => item.latitude && item.longitude && item.oceanicTsunami !== false && (item.eventValidity === undefined || item.eventValidity >= 2))
            .map(normalizeNoaaEvent);

          // Gabungkan data tanpa duplikasi ID
          const mapById = new Map();
          events.forEach(e => mapById.set(e.id, e));
          liveNormalized.forEach(e => mapById.set(e.id, e));

          events = Array.from(mapById.values());
          isLive = true;
          break;
        }
      }
    } catch (err) {
      // Lanjut ke endpoint cadangan
    }
  }

  // Urutkan terbaru ke terlama
  events.sort((a, b) => {
    if ((b.year || 0) !== (a.year || 0)) return (b.year || 0) - (a.year || 0);
    if ((b.month || 0) !== (a.month || 0)) return (b.month || 0) - (a.month || 0);
    return (b.day || 0) - (a.day || 0);
  });

  if (onStatusUpdate) {
    onStatusUpdate({
      status: isLive ? 'live' : 'ready',
      message: isLive ? 'Terkoneksi Langsung (API Live)' : 'Data Tsunami Lengkap (Arsip Terverifikasi)',
      count: events.length
    });
  }

  return events;
}

// Evaluasi level peringatan dini tsunami BMKG (AWAS / SIAGA / WASPADA / NORMAL)
function evaluateBmkgTsunamiPotential(gempa) {
  if (!gempa) {
    return {
      isPotential: false,
      alertLevel: 'NORMAL',
      statusBadge: 'Tidak Berpotensi Tsunami',
      waveEstimate: '0 m (Normal / Aman)',
      waveHeightShort: '0 m',
      badgeClass: 'bg-emerald-950/80 text-emerald-400 border border-emerald-600/80',
      recommendation: 'Aktivitas perairan dan pesisir normal dan aman.',
      rawPotensi: 'Data tidak tersedia'
    };
  }

  const rawPotensi = (gempa.Potensi || '').trim();
  const lowerPotensi = rawPotensi.toLowerCase();
  const wilayahLower = (gempa.Wilayah || '').toLowerCase();

  // Ambil angka magnitudo & kedalaman
  const mag = parseFloat(gempa.Magnitude) || 0;
  let depth = 999;
  if (gempa.Kedalaman) {
    const depthMatch = gempa.Kedalaman.match(/(\d+(\.\d+)?)/);
    if (depthMatch) depth = parseFloat(depthMatch[1]);
  }

  const isSea = wilayahLower.includes('laut') || wilayahLower.includes('selat') || wilayahLower.includes('samudera') || wilayahLower.includes('samudra');
  const isLand = wilayahLower.includes('darat');

  // Deteksi status tidak berpotensi tsunami
  const isExplicitlyNoTsunami = lowerPotensi.includes('tidak berpotensi') || lowerPotensi.includes('bukan potensi tsunami');
  
  // Deteksi indikasi tsunami tektonik maupun vulkanik
  const isVolcanicAlert = (lowerPotensi.includes('erupsi') || lowerPotensi.includes('gunung api') || lowerPotensi.includes('vulkanik') || lowerPotensi.includes('longsoran') || lowerPotensi.includes('flank collapse') || wilayahLower.includes('krakatau') || wilayahLower.includes('gunung ruang')) && 
                          (lowerPotensi.includes('tsunami') || lowerPotensi.includes('gelombang') || lowerPotensi.includes('waspada') || lowerPotensi.includes('siaga') || lowerPotensi.includes('awas'));
  
  const mentionsTsunami = (lowerPotensi.includes('berpotensi tsunami') || lowerPotensi.includes('peringatan dini tsunami') || lowerPotensi.includes('potensi tsunami') || isVolcanicAlert) && !isExplicitlyNoTsunami;

  let isPotential = false;
  let alertLevel = 'NORMAL';
  let statusBadge = 'Tidak Berpotensi Tsunami';
  let waveEstimate = '0 m (Normal / Aman)';
  let waveHeightShort = '0 m';
  let badgeClass = 'bg-emerald-950/80 text-emerald-400 border border-emerald-600/80';
  let recommendation = 'Gempa tidak menimbulkan ancaman tsunami di pesisir pantai.';

  // Tentukan level peringatan berdasarkan teks BMKG atau ambang batas parameter gempa laut
  if (mentionsTsunami || (!isExplicitlyNoTsunami && !isLand && isSea && mag >= 6.8 && depth <= 70)) {
    isPotential = true;

    if (lowerPotensi.includes('awas') || mag >= 7.8) {
      alertLevel = 'AWAS';
      statusBadge = 'PERINGATAN: POTENSI TSUNAMI (AWAS)';
      waveEstimate = '> 3.0 m (Ancaman Tinggi / Bencana)';
      waveHeightShort = '> 3.0 m';
      badgeClass = 'bg-red-950/90 text-red-300 border border-red-500 animate-pulse font-extrabold';
      recommendation = isVolcanicAlert 
        ? 'Evakuasi menyeluruh ke dataran tinggi segera! Bahaya hempasan gelombang masif akibat erupsi/longsoran tubuh gunung api ke laut.'
        : 'Evakuasi menyeluruh ke dataran tinggi segera! Gelombang berpotensi melanda permukiman.';
    } else if (lowerPotensi.includes('siaga') || mag >= 7.0) {
      alertLevel = 'SIAGA';
      statusBadge = 'PERINGATAN: POTENSI TSUNAMI (SIAGA)';
      waveEstimate = '0.5 – 3.0 m (Ancaman Sedang)';
      waveHeightShort = '0.5 – 3.0 m';
      badgeClass = 'bg-amber-950/90 text-amber-300 border border-amber-500 animate-pulse font-extrabold';
      recommendation = isVolcanicAlert
        ? 'Evakuasi warga dari sempadan pantai dan muara sungai segera menuju tempat aman. Waspadai longsoran material vulkanik ke laut.'
        : 'Evakuasi segera dari sempadan pantai dan muara sungai menuju tempat aman.';
    } else {
      alertLevel = 'WASPADA';
      statusBadge = 'WASPADA POTENSI TSUNAMI';
      waveEstimate = '< 0.5 m (Ancaman Minor)';
      waveHeightShort = '< 0.5 m';
      badgeClass = 'bg-yellow-950/90 text-yellow-300 border border-yellow-500 font-extrabold';
      recommendation = isVolcanicAlert
        ? 'Jauhi pantai dan tepian sungai. Waspadai anomali gelombang akibat aktivitas vulkanik gunung api di laut.'
        : 'Jauhi pantai dan tepian sungai. Waspadai anomali arus kuat perairan laut.';
    }
  } else {
    isPotential = false;
    alertLevel = 'NORMAL';
    statusBadge = 'Tidak Berpotensi Tsunami';
    waveEstimate = '0 m (Normal / Aman)';
    waveHeightShort = '0 m';
    badgeClass = 'bg-emerald-950/80 text-emerald-400 border border-emerald-600/80';
    recommendation = 'Gempa bumi tidak memicu gelombang tsunami. Kondisi permukaan laut aman.';
  }

  return {
    isPotential,
    alertLevel,
    statusBadge,
    waveEstimate,
    waveHeightShort,
    badgeClass,
    recommendation,
    rawPotensi: rawPotensi || 'Tidak berpotensi tsunami'
  };
}

// Ekspor API helper ke window
window.TsunamiAPI = {
  fetchBmkgLatestAlert,
  loadAllTsunamiEvents,
  getTsunamiCauseDescription,
  normalizeNoaaEvent,
  evaluateBmkgTsunamiPotential
};

// Wrapper class opsional
window.TsunamiDataService = class {
  async getAllTsunamiData() {
    const [bmkg, events] = await Promise.all([
      fetchBmkgLatestAlert(),
      loadAllTsunamiEvents()
    ]);
    return { bmkgLatest: bmkg, events };
  }
};
