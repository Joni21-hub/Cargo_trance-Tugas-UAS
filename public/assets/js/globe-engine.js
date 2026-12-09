/* ==========================================================================
   MERIDIAN — Multimodal 3D Earth & Route Animation Engine
   MapLibre GL JS v5 · Daylight OSM / Esri Satellite
   Animated Vehicle Markers: Truk Darat Cabang -> Kapal Mitra (Laut) / Pesawat Mitra (Udara)
   ========================================================================== */

window.MeridianGlobe = (function () {
  let heroMap = null;
  let inlineMap = null;
  let workspaceMap = null;
  let currentLocations = [];
  let currentShipments = [];
  let activeShipment = null;
  let activeStyleMode = 'satellite'; // 'satellite' (3D Earth Globe default) | 'osm'
  let workspaceThemeMode = 'dark';  // 'dark' (Night Starlight) | 'light' (Cool Blue Sky & Clouds)
  try {
    const savedWsTheme = window.localStorage.getItem('meridian_ws_theme');
    if (savedWsTheme === 'light' || savedWsTheme === 'dark') workspaceThemeMode = savedWsTheme;
  } catch {}
  const mapCallbacks = new WeakMap();
  const mapPopups = new WeakMap();
  const mapVehicleStores = new WeakMap(); // map -> Map<shipmentId, entry>
  let animRafId = null;

  const WORKSPACE_CITY_LIGHTS = [
    [98.67, 3.59], [106.85, -6.18], [109.34, -0.02], [119.43, -5.14], [140.71, -2.53],
    [112.75, -7.25], [103.85, 1.29], [114.17, 22.32], [121.47, 31.23], [139.77, 35.65],
    [126.98, 37.57], [151.21, -33.87], [79.85, 6.95], [72.88, 19.08], [55.27, 25.20],
    [32.30, 31.26], [4.48, 51.92], [9.99, 53.55], [-0.12, 51.51], [-74.01, 40.71],
    [-118.24, 33.74], [13.40, 52.52],
  ];

  function buildWsCityLightsGeoJSON() {
    return {
      type: 'FeatureCollection',
      features: WORKSPACE_CITY_LIGHTS.map((coords, i) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: coords },
        properties: { phase: i * 0.45 },
      })),
    };
  }

  function buildWsRouteSparksGeoJSON(routes, nowMs) {
    const features = [];
    const lines = [
      ...(routes?.traveled?.features || []).map(f => ({ coords: f.geometry?.coordinates || [], speed: 1.0, op: 0.92 })),
      ...(routes?.upcoming?.features || []).map(f => ({ coords: f.geometry?.coordinates || [], speed: 0.65, op: 0.48 })),
    ];
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!Array.isArray(l.coords) || l.coords.length < 2 || typeof l.coords[0][0] !== 'number') continue;
      for (let k = 0; k < 2; k++) {
        const u = ((nowMs * 0.00014 * l.speed) + i * 0.23 + k * 0.5) % 1;
        const idx = u * (l.coords.length - 1);
        const i0 = Math.floor(idx);
        const i1 = Math.min(l.coords.length - 1, i0 + 1);
        const frac = idx - i0;
        const pt = [
          l.coords[i0][0] + (l.coords[i1][0] - l.coords[i0][0]) * frac,
          l.coords[i0][1] + (l.coords[i1][1] - l.coords[i0][1]) * frac,
        ];
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: pt },
          properties: { op: l.op },
        });
      }
    }
    return { type: 'FeatureCollection', features };
  }

  function getVehicleStore(map) {
    let store = mapVehicleStores.get(map);
    if (!store) {
      store = new Map();
      mapVehicleStores.set(map, store);
    }
    return store;
  }

  function buildGlobeStyle() {
    return {
      version: 8,
      projection: { type: 'globe' },
      sky: {
        'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.82, 5, 0.42, 7, 0],
      },
      sources: {
        'osm-tiles': {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 18,
          attribution: '&copy; OpenStreetMap contributors',
        },
        'esri-satellite': {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 17,
          attribution: 'Imagery &copy; Esri, Maxar',
        },
        'esri-labels': {
          type: 'raster',
          tiles: [
            'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 17,
        },
      },
      layers: [
        {
          id: 'layer-osm',
          type: 'raster',
          source: 'osm-tiles',
          layout: { visibility: activeStyleMode === 'osm' ? 'visible' : 'none' },
        },
        {
          id: 'layer-satellite',
          type: 'raster',
          source: 'esri-satellite',
          layout: { visibility: activeStyleMode === 'satellite' ? 'visible' : 'none' },
        },
        {
          id: 'layer-satellite-labels',
          type: 'raster',
          source: 'esri-labels',
          paint: { 'raster-opacity': 0.9 },
          layout: { visibility: activeStyleMode === 'satellite' ? 'visible' : 'none' },
        },
      ],
    };
  }

  /* ------------------------------------------------------------------------
     REALISTIC MULTIMODAL TRANSIT HUBS & PATH BUILDERS (LAND / SEA / AIR)
     ------------------------------------------------------------------------ */
  const TRANSIT_HUBS = {
    // Sea Maritime Transit Hubs
    SGSIN: { code: 'SGSIN', name: 'Pelabuhan Singapura', country: 'Singapura', type: 'PORT', role: 'Hub Transshipment ASEAN', lng: 103.8520, lat: 1.2903 },
    LKCMB: { code: 'LKCMB', name: 'Pelabuhan Kolombo', country: 'Sri Lanka', type: 'PORT', role: 'Transit Samudra Hindia', lng: 79.8428, lat: 6.9497 },
    EGPSD: { code: 'EGPSD', name: 'Port Said · Terusan Suez', country: 'Mesir', type: 'PORT', role: 'Lintas Terusan Suez ke Mediterania', lng: 32.3019, lat: 31.2653 },
    ESALG: { code: 'ESALG', name: 'Algeciras · Selat Gibraltar', country: 'Spanyol', type: 'PORT', role: 'Transit Mediterania Barat', lng: -5.4478, lat: 36.1312 },
    NLRTM: { code: 'NLRTM', name: 'Pelabuhan Rotterdam', country: 'Belanda', type: 'PORT', role: 'Hub Utama Eropa & Atlantik', lng: 4.4777, lat: 51.9244 },
    HKHKG: { code: 'HKHKG', name: 'Pelabuhan Hong Kong', country: 'Tiongkok', type: 'PORT', role: 'Transit Laut Tiongkok Selatan', lng: 114.1694, lat: 22.3193 },
    CNSHA: { code: 'CNSHA', name: 'Pelabuhan Shanghai', country: 'Tiongkok', type: 'PORT', role: 'Hub Kontainer Asia Timur', lng: 121.4737, lat: 31.2304 },
    JPTYO: { code: 'JPTYO', name: 'Pelabuhan Tokyo / Yokohama', country: 'Jepang', type: 'PORT', role: 'Transit Akhir Samudra Pasifik', lng: 139.7745, lat: 35.6298 },
    IDTPR: { code: 'IDTPR', name: 'Pelabuhan Tanjung Priok', country: 'Indonesia', type: 'PORT', role: 'Hub Ekspor/Impor Nasional', lng: 106.8836, lat: -6.1018 },
    IDMAK: { code: 'IDMAK', name: 'Pelabuhan Makassar', country: 'Indonesia', type: 'PORT', role: 'Hub Transshipment Indonesia Timur', lng: 119.4000, lat: -5.1166 },

    // Air Cargo Transit Hubs
    IDCGK: { code: 'IDCGK', name: 'Bandara Kargo Soekarno-Hatta', country: 'Indonesia', type: 'AIRPORT', role: 'Hub Konsolidasi Udara Nasional', lng: 106.6558, lat: -6.1256 },
    WSSS:  { code: 'WSSS',  name: 'Bandara Kargo Changi', country: 'Singapura', type: 'AIRPORT', role: 'Transit Kargo Udara Asia Tenggara', lng: 103.9915, lat: 1.3644 },
    OMDB:  { code: 'OMDB',  name: 'Dubai World Central Cargo', country: 'Uni Emirat Arab', type: 'AIRPORT', role: 'Transit Udara Timur Tengah', lng: 55.1614, lat: 24.8964 },
    EDDF:  { code: 'EDDF',  name: 'Bandara Kargo Frankfurt', country: 'Jerman', type: 'AIRPORT', role: 'Transit Udara Eropa & Trans-Atlantik', lng: 8.5622, lat: 50.0379 },
    RJAA:  { code: 'RJAA',  name: 'Bandara Kargo Narita Tokyo', country: 'Jepang', type: 'AIRPORT', role: 'Transit Udara Trans-Pasifik', lng: 140.3929, lat: 35.7720 },
    VHHH:  { code: 'VHHH',  name: 'Hong Kong International Cargo', country: 'Tiongkok', type: 'AIRPORT', role: 'Transit Udara Asia Timur', lng: 113.9185, lat: 22.3080 },
  };

  function classifyGeoRegion(loc) {
    if (!loc) return 'OTHER';
    const c = (loc.code || '').toUpperCase();
    const lng = parseFloat(loc.longitude);
    const lat = parseFloat(loc.latitude);
    if (['IDTPR', 'IDBLW', 'IDPNK', 'IDMAK', 'IDDJJ', 'IDKNO', 'IDCGK', 'WIOO', 'IDUPG', 'WAJJ'].includes(c) || (loc.country || '').toLowerCase() === 'indonesia') {
      return 'INDONESIA';
    }
    if (c === 'SGSIN' || c === 'WSSS') return 'SINGAPORE';
    if (['USJFK'].includes(c) || (lng < -50 && lng > -95 && lat > 20)) return 'US_EAST';
    if (['USLAX'].includes(c) || (lng <= -95 && lat > 15)) return 'US_WEST';
    if (['NLRTM', 'DEHAM', 'EDDF'].includes(c) || (lng >= -12 && lng <= 30 && lat > 34)) return 'EUROPE';
    if (['CNSHA', 'JPTYO', 'HKHKG', 'RJAA', 'VHHH'].includes(c) || (lng >= 108 && lng <= 150 && lat >= 18)) return 'EAST_ASIA';
    return 'OTHER';
  }

  function resolveIntermediateTransitHubs(origin, dest, mode) {
    const oCode = (origin.code || '').toUpperCase();
    const dCode = (dest.code || '').toUpperCase();
    const oReg = classifyGeoRegion(origin);
    const dReg = classifyGeoRegion(dest);

    const pick = (codes) => codes
      .filter(code => code !== oCode && code !== dCode && TRANSIT_HUBS[code])
      .map(code => ({ ...TRANSIT_HUBS[code] }));

    const isSEA = mode !== 'AIR';

    // 1. Export: Indonesia / Singapore -> Global
    if (oReg === 'INDONESIA' || oReg === 'SINGAPORE') {
      if (dReg === 'US_EAST') {
        return isSEA
          ? pick(['SGSIN', 'LKCMB', 'EGPSD', 'NLRTM'])
          : pick(oReg === 'INDONESIA' ? ['IDCGK', 'WSSS', 'OMDB', 'EDDF'] : ['OMDB', 'EDDF']);
      }
      if (dReg === 'US_WEST') {
        return isSEA
          ? pick(['SGSIN', 'CNSHA', 'JPTYO'])
          : pick(oReg === 'INDONESIA' ? ['IDCGK', 'WSSS', 'RJAA'] : ['RJAA']);
      }
      if (dReg === 'EUROPE') {
        return isSEA
          ? pick(['SGSIN', 'LKCMB', 'EGPSD', 'ESALG'])
          : pick(oReg === 'INDONESIA' ? ['IDCGK', 'WSSS', 'OMDB'] : ['OMDB']);
      }
      if (dReg === 'EAST_ASIA') {
        if (isSEA) {
          return dCode === 'JPTYO' ? pick(['SGSIN', 'HKHKG', 'CNSHA']) : pick(['SGSIN', 'HKHKG']);
        }
        return pick(oReg === 'INDONESIA' ? ['IDCGK', 'WSSS', 'VHHH'] : ['VHHH']);
      }
      if (dReg === 'SINGAPORE') {
        return isSEA ? pick(['IDTPR']) : pick(['IDCGK']);
      }
      if (dReg === 'INDONESIA') {
        // Domestic inter-island
        const oLng = parseFloat(origin.longitude);
        const dLng = parseFloat(dest.longitude);
        if (Math.abs(dLng - oLng) > 12) {
          return isSEA ? pick(['IDTPR', 'IDMAK']) : pick(['IDCGK']);
        }
        return isSEA ? pick(['IDTPR']) : pick(['IDCGK']);
      }
      return isSEA ? pick(['SGSIN']) : pick(['WSSS']);
    }

    // 2. Import: Global -> Indonesia / Singapore (mirror route)
    if (dReg === 'INDONESIA' || dReg === 'SINGAPORE') {
      const reversed = resolveIntermediateTransitHubs(dest, origin, mode).reverse();
      return reversed;
    }

    // 3. International <-> International fallback
    if ((oReg === 'EUROPE' && dReg === 'EAST_ASIA') || (oReg === 'EAST_ASIA' && dReg === 'EUROPE')) {
      const codes = isSEA ? ['EGPSD', 'LKCMB', 'SGSIN'] : ['OMDB', 'WSSS'];
      return pick(oReg === 'EUROPE' ? codes : codes.reverse());
    }
    return isSEA ? pick(['SGSIN', 'EGPSD']) : pick(['OMDB']);
  }

  function getShipmentTransitStops(s) {
    if (!s || !s.origin_location || !s.destination_location) return [];
    const mode = (s.transport_mode || s.carrier?.transport_mode || 'SEA').toUpperCase();
    const origin = s.origin_location;
    const dest = s.destination_location;
    const pct = Math.max(0, Math.min(100, Number(s.travel_progress_pct ?? 15)));
    const isDelivered = s.status === 'DELIVERED';

    const stops = [];

    // 0. Optional Land Truck Pickup Leg
    if (s.pickup_address || (s.pickup_latitude && s.pickup_longitude)) {
      stops.push({
        kind: 'pickup',
        code: 'TRUK',
        name: s.pickup_address || s.pickup_city || 'Lokasi Gudang Pengirim',
        country: origin.country || 'Indonesia',
        role: 'Penjemputan Armada Truk Darat Cabang',
        type: 'LAND',
        lng: s.pickup_longitude != null ? parseFloat(s.pickup_longitude) : parseFloat(origin.longitude),
        lat: s.pickup_latitude != null ? parseFloat(s.pickup_latitude) : parseFloat(origin.latitude),
      });
    }

    // 1. Origin Hub
    stops.push({
      kind: 'origin',
      code: origin.code || 'ORIG',
      name: origin.name || 'Pelabuhan / Bandara Asal',
      country: origin.country || '',
      role: mode === 'AIR' ? 'Muat Pesawat & Bea Cukai Asal' : 'Muat Kontainer, Segel & Bea Cukai Asal',
      type: origin.type || (mode === 'AIR' ? 'AIRPORT' : 'PORT'),
      lng: parseFloat(origin.longitude),
      lat: parseFloat(origin.latitude),
    });

    // 2. Intermediate Realistic Transit Hubs
    const transits = resolveIntermediateTransitHubs(origin, dest, mode);
    transits.forEach((h, idx) => {
      stops.push({
        kind: 'transit',
        transitIndex: idx + 1,
        code: h.code,
        name: h.name,
        country: h.country,
        role: h.role,
        type: h.type,
        lng: h.lng,
        lat: h.lat,
      });
    });

    // 3. Destination Hub
    stops.push({
      kind: 'dest',
      code: dest.code || 'DEST',
      name: dest.name || 'Pelabuhan / Bandara Tujuan',
      country: dest.country || '',
      role: 'Bea Cukai Tujuan & Penyerahan ke Pembeli',
      type: dest.type || (mode === 'AIR' ? 'AIRPORT' : 'PORT'),
      lng: parseFloat(dest.longitude),
      lat: parseFloat(dest.latitude),
    });

    // Calculate proportional progress thresholds & estimated arrival times per stop
    const depMs = s.expected_departure ? new Date(s.expected_departure).getTime() : Date.now();
    const arrMs = (s.calculated_eta || s.expected_arrival)
      ? new Date(s.calculated_eta || s.expected_arrival).getTime()
      : (depMs + 14 * 86400000);
    const totalMs = Math.max(3600000, arrMs - depMs);
    const totalStops = stops.length;

    // Assign threshold % across stops
    stops.forEach((st, idx) => {
      let thr = 0;
      if (idx === 0) thr = 0;
      else if (idx === totalStops - 1) thr = 100;
      else if (st.kind === 'origin') thr = 15;
      else {
        const startIdx = stops[0].kind === 'pickup' ? 1 : 0;
        const mainCount = totalStops - 1 - startIdx;
        const posInMain = idx - startIdx;
        thr = Math.round(15 + (posInMain / Math.max(1, mainCount)) * 82);
      }
      st.pctThreshold = thr;

      // Estimated timestamp at this transit stop
      const timeFraction = st.kind === 'pickup' ? 0 : (st.kind === 'origin' ? 0.04 : (thr / 100));
      const estDate = new Date(depMs + totalMs * timeFraction);
      st.etaIso = !isNaN(estDate.getTime()) ? estDate.toISOString() : null;

      // Match any recorded Operator tracking_event at this location code
      const matchedEv = (s.tracking_events || []).find(ev =>
        ev.location && (ev.location.code || '').toUpperCase() === (st.code || '').toUpperCase()
      );
      if (matchedEv) {
        st.recordedEvent = matchedEv;
      }
    });

    // Determine exact status ('done' | 'current' | 'upcoming')
    let activeIdx = 0;
    if (isDelivered) {
      activeIdx = totalStops - 1;
    } else if (['CREATED', 'BOOKED'].includes(s.status)) {
      activeIdx = 0;
    } else if (s.status === 'CONFIRMED') {
      activeIdx = stops[0].kind === 'pickup' ? 0 : 0;
    } else if (s.status === 'PICKED_UP') {
      activeIdx = stops[0].kind === 'pickup' ? 1 : 0;
    } else {
      for (let i = 0; i < totalStops; i++) {
        if (pct >= stops[i].pctThreshold) activeIdx = i;
      }
      if (activeIdx >= totalStops - 1 && !isDelivered) {
        activeIdx = Math.max(0, totalStops - 2);
      }
    }

    stops.forEach((st, idx) => {
      if (isDelivered || idx < activeIdx) st.state = 'done';
      else if (idx === activeIdx) st.state = 'current';
      else st.state = 'upcoming';
    });

    return stops;
  }

  function buildArcSegment(p1, p2, steps = 20) {
    const oLng = p1[0];
    const oLat = p1[1];
    const dLng = p2[0];
    const dLat = p2[1];
    let endLng = dLng;
    if (Math.abs(endLng - oLng) > 180) {
      endLng = endLng < oLng ? endLng + 360 : endLng - 360;
    }
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lng = oLng + (endLng - oLng) * t;
      const baseLat = oLat + (dLat - oLat) * t;
      const arcLift = Math.sin(Math.PI * t) * Math.min(12, Math.abs(endLng - oLng) * 0.11);
      const normLng = lng > 180 ? lng - 360 : (lng < -180 ? lng + 360 : lng);
      pts.push([normLng, Math.max(-80, Math.min(82, baseLat + arcLift))]);
    }
    return pts;
  }

  function buildAirArcCoords(origin, dest, transitStops = []) {
    const waypoints = [[parseFloat(origin.longitude), parseFloat(origin.latitude)]];
    transitStops.forEach(t => waypoints.push([t.lng, t.lat]));
    waypoints.push([parseFloat(dest.longitude), parseFloat(dest.latitude)]);

    const pts = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const seg = buildArcSegment(waypoints[i], waypoints[i + 1], 18);
      if (i > 0) seg.shift();
      pts.push(...seg);
    }
    return pts;
  }

  /* Insert natural sea-channel waypoints between two maritime ports so lines hug oceans cleanly */
  function maritimeBridgeWaypoints(codeA, codeB) {
    const pair = `${codeA}->${codeB}`;
    const rev = `${codeB}->${codeA}`;
    const map = {
      'IDBLW->SGSIN': [[100.6, 3.1], [102.3, 1.9]],
      'IDTPR->SGSIN': [[106.1, -3.6], [104.8, -0.6]],
      'SGSIN->LKCMB': [[100.2, 4.3], [95.2, 6.2], [88.0, 6.1], [82.2, 5.8]],
      'LKCMB->EGPSD': [[73.0, 8.2], [62.0, 11.2], [51.4, 12.8], [45.0, 12.2], [43.3, 12.7], [39.6, 18.8], [36.1, 24.4], [33.7, 28.1]],
      'EGPSD->ESALG': [[26.5, 34.0], [18.5, 35.8], [11.2, 37.4], [3.5, 37.0], [-1.5, 36.3]],
      'EGPSD->NLRTM': [[26.5, 34.0], [18.2, 35.8], [11.0, 37.4], [2.5, 36.9], [-5.5, 35.98], [-9.4, 37.1], [-9.9, 43.3], [-5.4, 48.6], [-0.5, 50.4], [2.2, 51.3]],
      'ESALG->NLRTM': [[-9.4, 37.1], [-9.9, 43.3], [-5.4, 48.6], [-0.5, 50.4], [2.2, 51.3]],
      'ESALG->DEHAM': [[-9.4, 37.1], [-9.9, 43.3], [-5.4, 48.6], [1.6, 51.1], [5.2, 53.6]],
      'NLRTM->USJFK': [[1.8, 51.1], [-3.2, 49.8], [-11.0, 49.0], [-24.0, 47.6], [-38.0, 45.4], [-52.0, 43.1], [-64.5, 41.2]],
      'SGSIN->HKHKG': [[106.8, 5.5], [110.5, 12.0], [113.2, 18.5]],
      'SGSIN->CNSHA': [[106.8, 5.5], [111.2, 12.5], [117.5, 21.0], [121.8, 26.8]],
      'HKHKG->CNSHA': [[117.8, 23.2], [121.6, 27.4]],
      'CNSHA->JPTYO': [[125.8, 30.8], [131.5, 31.8], [136.5, 33.6]],
      'JPTYO->USLAX': [[150.0, 37.4], [166.0, 40.2], [180.0, 41.2], [-164.0, 40.6], [-146.0, 38.4], [-131.0, 35.8]],
    };
    if (map[pair]) return map[pair];
    if (map[rev]) return [...map[rev]].reverse();
    return [];
  }

  /* Smooth Centripetal Catmull-Rom Spline (unwrapped across ±180° so curves are silky & corner-free) */
  function smoothRouteSpline(rawCoords, subdivisions = 9) {
    if (!rawCoords || rawCoords.length < 2) return rawCoords || [];

    // Unwrap longitudes so spline math is continuous across the Pacific antimeridian
    const unwrapped = [[rawCoords[0][0], rawCoords[0][1]]];
    for (let i = 1; i < rawCoords.length; i++) {
      let lng = rawCoords[i][0];
      const prevLng = unwrapped[i - 1][0];
      while (lng - prevLng > 180) lng -= 360;
      while (lng - prevLng < -180) lng += 360;
      unwrapped.push([lng, rawCoords[i][1]]);
    }

    // Deduplicate near-identical consecutive points
    const pts = [unwrapped[0]];
    for (let i = 1; i < unwrapped.length; i++) {
      const dx = unwrapped[i][0] - pts[pts.length - 1][0];
      const dy = unwrapped[i][1] - pts[pts.length - 1][1];
      if (Math.hypot(dx, dy) > 0.02) pts.push(unwrapped[i]);
    }
    if (pts.length === 2) {
      // Add subtle natural curve midpoint for 2-point segments (e.g. land pickup or short hop)
      const mx = (pts[0][0] + pts[1][0]) / 2;
      const my = (pts[0][1] + pts[1][1]) / 2;
      const dx = pts[1][0] - pts[0][0];
      const dy = pts[1][1] - pts[0][1];
      const perpLat = my + Math.min(1.6, Math.hypot(dx, dy) * 0.12);
      pts.splice(1, 0, [mx, perpLat]);
    }

    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];

      const steps = i === pts.length - 1 ? subdivisions : subdivisions;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;

        const lng = 0.5 * (
          (2 * p1[0]) +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
        );
        const lat = 0.5 * (
          (2 * p1[1]) +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
        );

        let normLng = lng;
        while (normLng > 180) normLng -= 360;
        while (normLng < -180) normLng += 360;
        out.push([normLng, Math.max(-82, Math.min(82, lat))]);
      }
    }
    const last = pts[pts.length - 1];
    let lastLng = last[0];
    while (lastLng > 180) lastLng -= 360;
    while (lastLng < -180) lastLng += 360;
    out.push([lastLng, last[1]]);
    return out;
  }

  /* Slice a polyline into [traveledCoords, upcomingCoords] at progress t in [0, 1] */
  function splitPathAtProgress(coords, t) {
    if (!coords || coords.length < 2) return { traveled: coords || [], upcoming: [] };
    if (t <= 0.005) return { traveled: [coords[0], coords[0]], upcoming: coords };
    if (t >= 0.995) return { traveled: coords, upcoming: [coords[coords.length - 1], coords[coords.length - 1]] };

    const segLengths = [];
    let total = 0;
    for (let i = 0; i < coords.length - 1; i++) {
      let dx = coords[i + 1][0] - coords[i][0];
      if (Math.abs(dx) > 180) dx = dx > 0 ? dx - 360 : dx + 360;
      const dy = coords[i + 1][1] - coords[i][1];
      const len = Math.hypot(dx, dy);
      segLengths.push(len);
      total += len;
    }
    if (total === 0) return { traveled: coords, upcoming: [] };

    const target = total * t;
    let acc = 0;
    for (let i = 0; i < segLengths.length; i++) {
      const len = segLengths[i];
      if (acc + len >= target) {
        const localT = len === 0 ? 0 : (target - acc) / len;
        let x1 = coords[i][0];
        let x2 = coords[i + 1][0];
        if (Math.abs(x2 - x1) > 180) x2 = x2 < x1 ? x2 + 360 : x2 - 360;
        let midLng = x1 + (x2 - x1) * localT;
        if (midLng > 180) midLng -= 360;
        if (midLng < -180) midLng += 360;
        const midLat = coords[i][1] + (coords[i + 1][1] - coords[i][1]) * localT;
        const splitPt = [midLng, midLat];
        return {
          traveled: [...coords.slice(0, i + 1), splitPt],
          upcoming: [splitPt, ...coords.slice(i + 1)],
        };
      }
      acc += len;
    }
    return { traveled: coords, upcoming: [] };
  }

  function buildSeaCorridorCoords(origin, dest, transitStops = []) {
    const nodes = [
      { code: (origin.code || '').toUpperCase(), lng: parseFloat(origin.longitude), lat: parseFloat(origin.latitude) },
      ...transitStops.map(t => ({ code: (t.code || '').toUpperCase(), lng: t.lng, lat: t.lat })),
      { code: (dest.code || '').toUpperCase(), lng: parseFloat(dest.longitude), lat: parseFloat(dest.latitude) },
    ];

    const pts = [[nodes[0].lng, nodes[0].lat]];
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const bridges = maritimeBridgeWaypoints(a.code, b.code);
      bridges.forEach(wp => pts.push(wp));
      pts.push([b.lng, b.lat]);
    }
    return smoothRouteSpline(pts, 8);
  }

  /* Split any route polyline crossing the ±180° antimeridian into MultiLineString segments
     so MapLibre Globe NEVER draws a horizontal line slicing across Asia/Europe! */
  function toSafeGeoJsonLineGeometry(coords) {
    if (!coords || coords.length < 2) {
      return { type: 'LineString', coordinates: coords || [] };
    }
    const segments = [];
    let current = [coords[0]];
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const next = coords[i];
      const diff = next[0] - prev[0];
      if (Math.abs(diff) > 180) {
        // Interpolate crossing latitude at ±180°
        const sign = prev[0] >= 0 ? 180 : -180;
        const adjNextLng = diff > 0 ? next[0] - 360 : next[0] + 360;
        const frac = (sign - prev[0]) / (adjNextLng - prev[0]);
        const crossLat = prev[1] + (next[1] - prev[1]) * Math.max(0, Math.min(1, frac));
        current.push([sign, crossLat]);
        segments.push(current);
        current = [[-sign, crossLat], next];
      } else {
        current.push(next);
      }
    }
    if (current.length >= 2) segments.push(current);
    if (segments.length <= 1) {
      return { type: 'LineString', coordinates: segments[0] || coords };
    }
    return { type: 'MultiLineString', coordinates: segments };
  }

  function buildFullShipmentPath(s) {
    const mode = (s.transport_mode || s.carrier?.transport_mode || 'SEA').toUpperCase();
    const origin = s.origin_location;
    const dest = s.destination_location;
    if (!origin || !dest) return { land: [], main: [], combined: [], stops: [], mode };

    const stops = getShipmentTransitStops(s);
    const transitStops = stops.filter(st => st.kind === 'transit');

    let land = [];
    if (s.pickup_latitude && s.pickup_longitude) {
      land = smoothRouteSpline([
        [parseFloat(s.pickup_longitude), parseFloat(s.pickup_latitude)],
        [parseFloat(origin.longitude), parseFloat(origin.latitude)],
      ], 10);
    }

    const main = mode === 'AIR'
      ? buildAirArcCoords(origin, dest, transitStops)
      : buildSeaCorridorCoords(origin, dest, transitStops);

    const combined = land.length >= 2 ? [land[0], ...main] : main;
    return { land, main, combined, stops, mode };
  }

  /* Interpolate a point along a polyline at progress t in [0, 1] */
  function pointAlongPath(coords, t) {
    if (!coords || coords.length === 0) return [106.88, -6.10];
    if (coords.length === 1 || t <= 0) return coords[0];
    if (t >= 1) return coords[coords.length - 1];

    const segLengths = [];
    let total = 0;
    for (let i = 0; i < coords.length - 1; i++) {
      let dx = coords[i + 1][0] - coords[i][0];
      // Handle antimeridian jump cleanly
      if (Math.abs(dx) > 180) dx = dx > 0 ? dx - 360 : dx + 360;
      const dy = coords[i + 1][1] - coords[i][1];
      const len = Math.hypot(dx, dy);
      segLengths.push(len);
      total += len;
    }
    if (total === 0) return coords[0];

    const target = total * t;
    let acc = 0;
    for (let i = 0; i < segLengths.length; i++) {
      const len = segLengths[i];
      if (acc + len >= target) {
        const localT = len === 0 ? 0 : (target - acc) / len;
        let x1 = coords[i][0];
        let x2 = coords[i + 1][0];
        if (Math.abs(x2 - x1) > 180) {
          x2 = x2 < x1 ? x2 + 360 : x2 - 360;
        }
        let lng = x1 + (x2 - x1) * localT;
        if (lng > 180) lng -= 360;
        if (lng < -180) lng += 360;
        const lat = coords[i][1] + (coords[i + 1][1] - coords[i][1]) * localT;
        return [lng, lat];
      }
      acc += len;
    }
    return coords[coords.length - 1];
  }

  /* Detailed Multi-Tone Illustrated Vehicle SVGs (Kapal Kontainer / Pesawat Jet Kargo / Truk Kontainer) */
  function getVehicleSvg(visualMode) {
    if (visualMode === 'LAND') {
      // Sleek Modern Articulated Semi-Trailer Container Truck (facing right by default; auto-flipped if heading west)
      return `
        <svg class="veh-svg veh-svg-truck" width="28" height="28" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
          <!-- Container Box Trailer -->
          <rect x="3" y="10" width="19" height="13" rx="2.2" fill="#f8fafc" stroke="#0f172a" stroke-width="1.2"/>
          <rect x="4.5" y="11.5" width="16" height="4" rx="1" fill="#38bdf8"/>
          <line x1="8.5" y1="16.5" x2="8.5" y2="21.2" stroke="#94a3b8" stroke-width="1.1" stroke-linecap="round"/>
          <line x1="12.5" y1="16.5" x2="12.5" y2="21.2" stroke="#94a3b8" stroke-width="1.1" stroke-linecap="round"/>
          <line x1="16.5" y1="16.5" x2="16.5" y2="21.2" stroke="#94a3b8" stroke-width="1.1" stroke-linecap="round"/>
          <!-- Tractor Cab -->
          <path d="M22 13.5H27.8C29.1 13.5 30.2 14.2 30.8 15.4L32.8 19.2C33.1 19.8 33.2 20.4 33.2 21V23H22V13.5Z" fill="#fb923c" stroke="#0f172a" stroke-width="1.2" stroke-linejoin="round"/>
          <!-- Windshield -->
          <path d="M24.4 15H28.3L30.6 19H24.4V15Z" fill="#0f172a"/>
          <path d="M25 15.5H28L29.7 18.4H25V15.5Z" fill="#7dd3fc"/>
          <!-- Headlight glow -->
          <rect x="31.6" y="20.2" width="1.8" height="1.8" rx="0.6" fill="#fef08a"/>
          <!-- Chassis & Wheels -->
          <line x1="4" y1="23.2" x2="32.5" y2="23.2" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/>
          <circle cx="8" cy="24.5" r="3" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.3"/>
          <circle cx="8" cy="24.5" r="1.1" fill="#38bdf8"/>
          <circle cx="15" cy="24.5" r="3" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.3"/>
          <circle cx="15" cy="24.5" r="1.1" fill="#38bdf8"/>
          <circle cx="27.8" cy="24.5" r="3" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.3"/>
          <circle cx="27.8" cy="24.5" r="1.1" fill="#fb923c"/>
        </svg>`;
    }

    if (visualMode === 'AIR') {
      // Sleek Wide-Body Twin-Jet Cargo Freighter (Nose pointing UP 0° for real-time compass heading rotation)
      return `
        <svg class="veh-svg veh-svg-plane" width="30" height="30" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
          <!-- Jet Engine Contrails -->
          <line x1="12.2" y1="22" x2="12.2" y2="32.5" stroke="#c4b5fd" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.55" stroke-dasharray="2 2"/>
          <line x1="23.8" y1="22" x2="23.8" y2="32.5" stroke="#c4b5fd" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.55" stroke-dasharray="2 2"/>
          <!-- Twin Under-Wing Turbofan Engines -->
          <rect x="10.7" y="15.8" width="3" height="5.6" rx="1.3" fill="#cbd5e1" stroke="#0f172a" stroke-width="0.9"/>
          <rect x="22.3" y="15.8" width="3" height="5.6" rx="1.3" fill="#cbd5e1" stroke="#0f172a" stroke-width="0.9"/>
          <!-- Swept Main Wings -->
          <path d="M18 11.5L3.2 20.5L3.8 22.8L18 17.8L32.2 22.8L32.8 20.5L18 11.5Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.1" stroke-linejoin="round"/>
          <!-- Wingtip Strobe Accents -->
          <path d="M3.4 20.6L6.4 18.8L6.7 21.6L3.8 22.7Z" fill="#38bdf8"/>
          <path d="M32.6 20.6L29.6 18.8L29.3 21.6L32.2 22.7Z" fill="#38bdf8"/>
          <!-- Tail Horizontal Stabilizers -->
          <path d="M18 25.5L10.8 30.2L11.4 31.8L18 29.2L24.6 31.8L25.2 30.2L18 25.5Z" fill="#cbd5e1" stroke="#0f172a" stroke-width="1" stroke-linejoin="round"/>
          <!-- Wide-Body Fuselage -->
          <path d="M18 2.8C16.1 2.8 15.2 5.8 15.2 9.5V25.5C15.2 28.4 16.5 32.2 18 32.8C19.5 32.2 20.8 28.4 20.8 25.5V9.5C20.8 5.8 19.9 2.8 18 2.8Z" fill="#ffffff" stroke="#0f172a" stroke-width="1.15"/>
          <!-- Dorsal Airline Stripe -->
          <line x1="18" y1="9.5" x2="18" y2="28" stroke="#6366f1" stroke-width="1.5" stroke-linecap="round"/>
          <!-- Cockpit Visor -->
          <path d="M16.3 6.6C16.8 5.7 19.2 5.7 19.7 6.6L19.3 8.1C18.6 7.7 17.4 7.7 16.7 8.1L16.3 6.6Z" fill="#0ea5e9"/>
        </svg>`;
    }

    // Sleek Top-Down Ocean Container Ship (Bow pointing UP 0° with colorful ISO container bays, bridge & white wake!)
    return `
      <svg class="veh-svg veh-svg-ship" width="30" height="30" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <!-- Ocean V-Wake Trails -->
        <path d="M14.2 30.5L10.5 34.5" stroke="#bae6fd" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.7"/>
        <path d="M21.8 30.5L25.5 34.5" stroke="#bae6fd" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.7"/>
        <path d="M18 31.2V35" stroke="#e0f2fe" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.65"/>
        <!-- Ship Hull -->
        <path d="M18 2.5C15.2 6.2 12.2 10.6 12.2 15.2V28.2C12.2 29.8 13.5 31 15.1 31H20.9C22.5 31 23.8 29.8 23.8 28.2V15.2C23.8 10.6 20.8 6.2 18 2.5Z" fill="#0f172a" stroke="#e0f2fe" stroke-width="1.35" stroke-linejoin="round"/>
        <!-- Inner Deck Rim -->
        <path d="M18 5.2C16.1 8 13.8 11.4 13.8 15.2V27.6C13.8 28.5 14.5 29.2 15.4 29.2H20.6C21.5 29.2 22.2 28.5 22.2 27.6V15.2C22.2 11.4 19.9 8 18 5.2Z" fill="#1e293b"/>
        <!-- Bow Forecastle Beacon -->
        <circle cx="18" cy="7.6" r="1.3" fill="#38bdf8"/>
        <!-- Stacked Multi-Color ISO Container Bays -->
        <rect x="14.6" y="10.5" width="3.1" height="3.8" rx="0.6" fill="#38bdf8"/>
        <rect x="18.3" y="10.5" width="3.1" height="3.8" rx="0.6" fill="#fb923c"/>
        <rect x="14.6" y="15.0" width="3.1" height="3.8" rx="0.6" fill="#34d399"/>
        <rect x="18.3" y="15.0" width="3.1" height="3.8" rx="0.6" fill="#38bdf8"/>
        <rect x="14.6" y="19.5" width="3.1" height="3.6" rx="0.6" fill="#fbbf24"/>
        <rect x="18.3" y="19.5" width="3.1" height="3.6" rx="0.6" fill="#818cf8"/>
        <!-- White Navigation Bridge Superstructure -->
        <rect x="13.8" y="24.0" width="8.4" height="3.2" rx="1" fill="#f8fafc" stroke="#0f172a" stroke-width="0.8"/>
        <line x1="15.2" y1="25.2" x2="20.8" y2="25.2" stroke="#0284c7" stroke-width="1.1" stroke-linecap="round"/>
      </svg>`;
  }

  /* ------------------------------------------------------------------------
     GEOJSON BUILDERS FOR PORTS/AIRPORTS & MULTIMODAL ROUTES
     (Only render ports & route lines for the actively selected/clicked shipment)
     ------------------------------------------------------------------------ */
  function buildPortsGeoJSON(locations, focused) {
    if (!focused) {
      return { type: 'FeatureCollection', features: [] };
    }

    const stops = getShipmentTransitStops(focused);
    const features = [];

    stops.forEach(st => {
      if (st.kind === 'pickup') return; // Pickup is already marked at start of orange land line
      if (isNaN(st.lng) || isNaN(st.lat)) return;
      let dotColor = '#38bdf8';
      let stageLabel = 'Pelabuhan / Bandara';
      if (st.kind === 'origin') {
        dotColor = '#fb923c';
        stageLabel = 'Titik Asal Muat';
      } else if (st.kind === 'dest') {
        dotColor = '#34d399';
        stageLabel = 'Tujuan Akhir';
      } else if (st.kind === 'transit') {
        dotColor = st.state === 'done' ? '#34d399' : (st.state === 'current' ? '#38bdf8' : '#fbbf24');
        stageLabel = `Transit #${st.transitIndex || ''}`;
      }

      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [st.lng, st.lat],
        },
        properties: {
          code: st.code,
          name: st.name,
          country: st.country || '',
          island: st.role || stageLabel,
          type: st.type || 'PORT',
          stage: stageLabel,
          isEndpoint: (st.kind === 'origin' || st.kind === 'dest') ? 1 : 0,
          dotColor,
        },
      });
    });

    return { type: 'FeatureCollection', features };
  }

  function buildRoutesGeoJSON(shipments, focused) {
    const traveledFeatures = [];
    const upcomingFeatures = [];
    const landFeatures = [];

    if (focused) {
      const s = focused;
      const { land, main, mode } = buildFullShipmentPath(s);
      if (land.length >= 2) {
        landFeatures.push({
          type: 'Feature',
          geometry: toSafeGeoJsonLineGeometry(land),
          properties: { shipment_id: s.id, tracking_number: s.tracking_number },
        });
      }
      if (main.length >= 2) {
        const rawPct = Math.max(0, Math.min(100, Number(s.travel_progress_pct ?? 20))) / 100;
        const mainPct = (s.status === 'DELIVERED' || rawPct >= 1)
          ? 1
          : (['CREATED', 'BOOKED', 'CONFIRMED'].includes(s.status) && land.length >= 2
            ? 0.02
            : (land.length >= 2 ? Math.max(0.03, (rawPct - 0.18) / 0.82) : Math.max(0.04, rawPct)));

        // High-contrast neon palette over satellite oceans & continents
        let color = mode === 'AIR' ? '#a78bfa' : '#38bdf8';
        let glowColor = mode === 'AIR' ? '#8b5cf6' : '#00e5ff';
        let coreColor = mode === 'AIR' ? '#f5f3ff' : '#e0f2fe';

        if (s.is_delayed && s.status !== 'DELIVERED') {
          color = '#fb7185';
          glowColor = '#f43f5e';
          coreColor = '#ffe4e6';
        }

        const { traveled, upcoming } = splitPathAtProgress(main, mainPct);

        if (traveled.length >= 2) {
          traveledFeatures.push({
            type: 'Feature',
            geometry: toSafeGeoJsonLineGeometry(traveled),
            properties: {
              shipment_id: s.id,
              tracking_number: s.tracking_number,
              color,
              glowColor,
              coreColor,
              mode,
            },
          });
        }

        if (upcoming.length >= 2 && mainPct < 0.995) {
          upcomingFeatures.push({
            type: 'Feature',
            geometry: toSafeGeoJsonLineGeometry(upcoming),
            properties: {
              shipment_id: s.id,
              tracking_number: s.tracking_number,
              color,
              glowColor,
              mode,
            },
          });
        }
      }
    }

    return {
      traveled: { type: 'FeatureCollection', features: traveledFeatures },
      upcoming: { type: 'FeatureCollection', features: upcomingFeatures },
      land: { type: 'FeatureCollection', features: landFeatures },
    };
  }

  function attachDataLayers(map, interactive) {
    map.addSource('meridian-routes-traveled', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('meridian-routes-upcoming', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('meridian-land-routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('meridian-ports', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

    // 1. Land truck pickup corridor (warm amber aura + crisp dashed core)
    map.addLayer({
      id: 'layer-land-glow',
      type: 'line',
      source: 'meridian-land-routes',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#fb923c',
        'line-width': 11,
        'line-blur': 6,
        'line-opacity': 0.34,
      },
    });
    map.addLayer({
      id: 'layer-land-routes',
      type: 'line',
      source: 'meridian-land-routes',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#fed7aa',
        'line-width': 3.2,
        'line-dasharray': [2, 1.6],
      },
    });

    // 2. Upcoming remaining corridor ahead (translucent delicate track)
    map.addLayer({
      id: 'layer-upcoming-glow',
      type: 'line',
      source: 'meridian-routes-upcoming',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'glowColor'], '#38bdf8'],
        'line-width': 3.6,
        'line-blur': 2.5,
        'line-opacity': 0.14,
      },
    });
    map.addLayer({
      id: 'layer-upcoming-track',
      type: 'line',
      source: 'meridian-routes-upcoming',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#7dd3fc'],
        'line-width': 1.4,
        'line-dasharray': [2, 2.2],
        'line-opacity': 0.56,
      },
    });

    // 3. Traveled active corridor (refined crisp thread — zero harsh neon tube)
    map.addLayer({
      id: 'layer-traveled-aura',
      type: 'line',
      source: 'meridian-routes-traveled',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'glowColor'], '#38bdf8'],
        'line-width': 5.2,
        'line-blur': 3.4,
        'line-opacity': 0.22,
      },
    });
    map.addLayer({
      id: 'layer-traveled-ribbon',
      type: 'line',
      source: 'meridian-routes-traveled',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#60a5fa'],
        'line-width': 2.1,
        'line-opacity': 0.88,
      },
    });
    map.addLayer({
      id: 'layer-traveled-core',
      type: 'line',
      source: 'meridian-routes-traveled',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'coreColor'], '#f8fafc'],
        'line-width': 0.9,
        'line-opacity': 0.92,
      },
    });

    // 3b. Twinkling city & hub lights + live streaming pulse sparks along routes
    map.addSource('meridian-ws-city-lights', { type: 'geojson', data: buildWsCityLightsGeoJSON() });
    map.addSource('meridian-ws-sparks', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });

    map.addLayer({
      id: 'layer-city-lights-halo',
      type: 'circle',
      source: 'meridian-ws-city-lights',
      paint: {
        'circle-radius': 5.2,
        'circle-color': '#fde68a',
        'circle-blur': 0.85,
        'circle-opacity': workspaceThemeMode === 'light' ? 0.10 : 0.36,
      },
    });
    map.addLayer({
      id: 'layer-city-lights-core',
      type: 'circle',
      source: 'meridian-ws-city-lights',
      paint: {
        'circle-radius': 1.7,
        'circle-color': '#fffbeb',
        'circle-opacity': workspaceThemeMode === 'light' ? 0.32 : 0.85,
      },
    });
    map.addLayer({
      id: 'layer-ws-sparks-halo',
      type: 'circle',
      source: 'meridian-ws-sparks',
      paint: {
        'circle-radius': 6,
        'circle-color': '#bae6fd',
        'circle-blur': 0.9,
        'circle-opacity': 0.34,
      },
    });
    map.addLayer({
      id: 'layer-ws-sparks-core',
      type: 'circle',
      source: 'meridian-ws-sparks',
      paint: {
        'circle-radius': 2.2,
        'circle-color': '#ffffff',
        'circle-opacity': ['get', 'op'],
      },
    });

    // 4. 3-Ring Glowing Beacon Nodes for Origin, Transit Hubs & Destination
    map.addLayer({
      id: 'layer-ports-halo',
      type: 'circle',
      source: 'meridian-ports',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'isEndpoint'], 1], 14, 10],
        'circle-color': ['coalesce', ['get', 'dotColor'], '#38bdf8'],
        'circle-blur': 0.85,
        'circle-opacity': 0.48,
      },
    });
    map.addLayer({
      id: 'layer-ports-dot',
      type: 'circle',
      source: 'meridian-ports',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['case', ['==', ['get', 'isEndpoint'], 1], 6.8, 5.2], 6, 9],
        'circle-color': '#061328',
        'circle-stroke-width': 2.4,
        'circle-stroke-color': ['coalesce', ['get', 'dotColor'], '#38bdf8'],
      },
    });
    map.addLayer({
      id: 'layer-ports-core',
      type: 'circle',
      source: 'meridian-ports',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'isEndpoint'], 1], 2.9, 2.1],
        'circle-color': '#ffffff',
      },
    });

    map.on('move', () => updateAllVehicleHeadings(map));

    if (interactive) {
      map.on('mouseenter', 'layer-ports-dot', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'layer-ports-dot', () => { map.getCanvas().style.cursor = ''; });
      map.on('click', 'layer-ports-dot', e => {
        const f = e.features && e.features[0];
        if (!f) return;
        const p = f.properties;
        const coords = f.geometry.coordinates.slice();
        const tipe = p.type === 'AIRPORT' ? 'Bandara Kargo Mitra' : 'Pelabuhan Kapal Mitra';
        showPopup(map, coords, `
          <div class="gl-pop-kicker">${p.code} &middot; ${p.stage || tipe}</div>
          <div class="gl-pop-title">${p.name}</div>
          <div class="gl-pop-sub">${p.island ? p.island + ' · ' : ''}${p.country}</div>
        `);
      });
    }
  }

  function showPopup(map, coords, html) {
    const prev = mapPopups.get(map);
    if (prev) prev.remove();
    const next = new maplibregl.Popup({ closeButton: true, offset: 14, maxWidth: '280px' })
      .setLngLat(coords)
      .setHTML(html)
      .addTo(map);
    mapPopups.set(map, next);
  }

  /* ------------------------------------------------------------------------
     ANIMATED MULTIMODAL VEHICLE MARKERS (TRUCK -> SHIP / AIRPLANE)
     ------------------------------------------------------------------------ */
  function computeVehicleScreenTransform(map, pathCoords, t, visualMode) {
    if (!map || !pathCoords || pathCoords.length < 2) return '';
    try {
      const t1 = Math.max(0, Math.min(0.985, t - 0.015));
      const t2 = Math.min(1, t1 + 0.03);
      const p1 = map.project(pointAlongPath(pathCoords, t1));
      const p2 = map.project(pointAlongPath(pathCoords, t2));
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      if (Math.hypot(dx, dy) < 0.2) return '';
      if (visualMode === 'LAND') {
        return dx < -0.3 ? 'scaleX(-1)' : 'scaleX(1)';
      }
      const angleDeg = Math.atan2(dx, -dy) * (180 / Math.PI);
      return `rotate(${angleDeg.toFixed(1)}deg)`;
    } catch {
      return '';
    }
  }

  function updateAllVehicleHeadings(map) {
    const store = mapVehicleStores.get(map);
    if (!store) return;
    store.forEach(entry => {
      const rotEl = entry.el?.querySelector?.('.vehicle-icon-rot');
      if (!rotEl) return;
      const tf = computeVehicleScreenTransform(map, entry.pathCoords, entry.currentPct, entry.visualMode);
      if (tf) rotEl.style.transform = tf;
    });
  }

  function buildVehicleMarkerHtml(modeBadgeClass, visualMode, modeText, trackingNumber, pctInt, daysLabel, transformCss) {
    return `
      <div class="vehicle-orb-wrap">
        <span class="vehicle-pulse-ring ${modeBadgeClass}"></span>
        <div class="vehicle-badge ${modeBadgeClass}">
          <div class="vehicle-icon-rot" style="${transformCss ? `transform:${transformCss};` : ''}">${getVehicleSvg(visualMode)}</div>
        </div>
      </div>
      <div class="vehicle-label">
        <span class="veh-status-dot ${modeBadgeClass}"></span>
        <span>${modeText}</span>
        <span class="veh-sep">&middot;</span>
        <span>${trackingNumber}</span>
        <span class="veh-pct">${pctInt}%${daysLabel}</span>
      </div>
    `;
  }

  function syncAnimatedVehicles(map, shipments, focused) {
    if (!map) return;

    const store = getVehicleStore(map);
    const validIds = new Set();
    const visibleShipments = focused ? [focused] : [];

    visibleShipments.forEach(s => {
      const { land, main, combined, mode } = buildFullShipmentPath(s);
      if (combined.length === 0) return;

      validIds.add(s.id);
      const pct = Math.max(0, Math.min(100, Number(s.travel_progress_pct ?? 20))) / 100;
      const pctInt = Math.round(pct * 100);

      // Determine current active vehicle icon (Truck on land pickup leg, then Ship or Airplane!)
      let visualMode = mode;
      let activePath = main;
      let pathProgress = pct;

      if (land.length >= 2 && (['CREATED', 'BOOKED', 'CONFIRMED', 'PICKED_UP'].includes(s.status) || pct <= 0.25)) {
        visualMode = 'LAND';
        activePath = land;
        pathProgress = s.status === 'CREATED' ? 0.15 : (s.status === 'CONFIRMED' ? 0.45 : (s.status === 'PICKED_UP' ? 0.85 : Math.min(1, pct * 4)));
      } else {
        visualMode = mode === 'AIR' ? 'AIR' : (mode === 'LAND' ? 'LAND' : 'SEA');
        activePath = main;
        pathProgress = (s.status === 'DELIVERED' || pct >= 1) ? 1 : (land.length >= 2 ? Math.max(0.05, (pct - 0.2) / 0.8) : pct);
      }

      const modeBadgeClass = s.status === 'DELIVERED'
        ? 'mode-done'
        : (s.is_delayed ? 'mode-delayed' : (visualMode === 'AIR' ? 'mode-air' : (visualMode === 'LAND' ? 'mode-land' : 'mode-sea')));

      const modeText = visualMode === 'LAND' ? 'TRUK' : (visualMode === 'AIR' ? 'PESAWAT' : 'KAPAL');
      const daysLabel = s.simulated_days_elapsed > 0 ? ` · H+${s.simulated_days_elapsed}` : '';

      let entry = store.get(s.id);
      if (!entry) {
        const el = document.createElement('div');
        el.className = 'vehicle-marker';
        const tf = computeVehicleScreenTransform(map, activePath, pathProgress, visualMode);
        el.innerHTML = buildVehicleMarkerHtml(modeBadgeClass, visualMode, modeText, s.tracking_number, pctInt, daysLabel, tf);
        el.addEventListener('click', () => {
          const cb = mapCallbacks.get(map);
          if (cb) cb(s.id);
          const pos = pointAlongPath(activePath, pathProgress);
          showPopup(map, pos, `
            <div class="gl-pop-kicker">${s.tracking_number} &middot; ${modeText}</div>
            <div class="gl-pop-title">${s.cargo_description || 'Pengiriman Kargo'}</div>
            <div class="gl-pop-sub">Progres perjalanan: ${pctInt}%${daysLabel}</div>
          `);
        });

        const startCoords = pointAlongPath(activePath, pathProgress);
        const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat(startCoords)
          .addTo(map);

        entry = { marker, el, currentPct: pathProgress, targetPct: pathProgress, pathCoords: activePath, visualMode };
        store.set(s.id, entry);
      } else {
        const tf = computeVehicleScreenTransform(map, activePath, pathProgress, visualMode);
        entry.el.innerHTML = buildVehicleMarkerHtml(modeBadgeClass, visualMode, modeText, s.tracking_number, pctInt, daysLabel, tf);
        entry.pathCoords = activePath;
        entry.targetPct = pathProgress;
        if (entry.visualMode !== visualMode) {
          entry.visualMode = visualMode;
          entry.currentPct = Math.max(0, pathProgress - 0.12);
        }
        if (Math.abs(entry.targetPct - entry.currentPct) <= 0.002) {
          entry.currentPct = pathProgress;
          entry.marker.setLngLat(pointAlongPath(activePath, pathProgress));
        }
      }
    });

    // Remove markers for deleted/unloaded shipments
    for (const [id, entry] of store.entries()) {
      if (!validIds.has(id)) {
        entry.marker.remove();
        store.delete(id);
      }
    }

    startVehicleGlideLoop();
  }

  function startVehicleGlideLoop() {
    if (animRafId) return;
    function step() {
      let moving = false;
      [inlineMap, workspaceMap].forEach(map => {
        if (!map) return;
        const store = mapVehicleStores.get(map);
        if (!store) return;
        store.forEach(entry => {
          const diff = entry.targetPct - entry.currentPct;
          if (Math.abs(diff) > 0.002) {
            entry.currentPct += diff * 0.08;
            moving = true;
          } else {
            entry.currentPct = entry.targetPct;
          }
          const coords = pointAlongPath(entry.pathCoords, entry.currentPct);
          entry.marker.setLngLat(coords);
          const rotEl = entry.el?.querySelector?.('.vehicle-icon-rot');
          if (rotEl) {
            const tf = computeVehicleScreenTransform(map, entry.pathCoords, entry.currentPct, entry.visualMode);
            if (tf) rotEl.style.transform = tf;
          }
        });
      });
      if (moving) {
        animRafId = requestAnimationFrame(step);
      } else {
        animRafId = null;
      }
    }
    animRafId = requestAnimationFrame(step);
  }

  let lastInlineRoutes = null;
  function areDataLayersReady(map) {
    return Boolean(map && map.getSource('meridian-ports') && map.getSource('meridian-routes-traveled'));
  }

  function pushDataToMap(map, locations, shipments, focused, withVehicles) {
    // Do NOT block on map.isStyleLoaded(): MapLibre returns false whenever background raster tiles are still streaming
    if (!areDataLayersReady(map)) return;
    const routes = buildRoutesGeoJSON(shipments, focused);
    if (map === inlineMap) lastInlineRoutes = routes;
    map.getSource('meridian-routes-traveled')?.setData(routes.traveled);
    map.getSource('meridian-routes-upcoming')?.setData(routes.upcoming);
    map.getSource('meridian-land-routes')?.setData(routes.land);
    map.getSource('meridian-ports')?.setData(buildPortsGeoJSON(locations, focused));

    if (withVehicles) {
      syncAnimatedVehicles(map, shipments, focused);
    }
  }

  /* ------------------------------------------------------------------------
     PUBLIC API
     ------------------------------------------------------------------------ */
  /* ------------------------------------------------------------------------
     HOME & AUTH: COSMIC STARFIELD + ROTATING SATELLITE GLOBE
     ------------------------------------------------------------------------ */
  let starfieldStarted = false;
  function initStarfield(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || starfieldStarted) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    starfieldStarted = true;

    let stars = [];
    let shootingStar = null;
    let nextShootingTime = Date.now() + 2200;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const count = Math.min(320, Math.max(120, Math.floor((canvas.width * canvas.height) / 4200)));
      const tints = ['#ffffff', '#f8fafc', '#bae6fd', '#7dd3fc', '#38bdf8', '#fed7aa'];
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.4 + 0.35,
        baseAlpha: Math.random() * 0.5 + 0.35,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.014 + 0.004,
        tint: tints[Math.floor(Math.random() * tints.length)],
      }));
    }
    resize();
    window.addEventListener('resize', resize);

    function maybeSpawnShootingStar() {
      const now = Date.now();
      if (!shootingStar && now > nextShootingTime) {
        shootingStar = {
          x: Math.random() * (canvas.width * 0.8),
          y: Math.random() * (canvas.height * 0.45),
          len: Math.random() * 75 + 55,
          speed: Math.random() * 6 + 8,
          angle: (Math.PI / 4) + ((Math.random() - 0.5) * 0.25),
          opacity: 1,
        };
        nextShootingTime = now + Math.random() * 5500 + 3500;
      }
    }

    function draw() {
      const canvasEl = document.getElementById(canvasId);
      const isVisible = canvasEl && !canvasEl.classList.contains('hidden');

      if (isVisible) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 1. Draw twinkling cosmic stars
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          s.phase += s.speed;
          const alpha = s.baseAlpha + Math.sin(s.phase) * 0.26;
          const clampedAlpha = Math.max(0.12, Math.min(0.98, alpha));

          ctx.globalAlpha = clampedAlpha;
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();

          // Subtle glow ring for larger stars
          if (s.r > 1.2 && clampedAlpha > 0.65) {
            ctx.globalAlpha = (clampedAlpha - 0.5) * 0.35;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r * 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 2. Occasional shooting star across deep space
        maybeSpawnShootingStar();
        if (shootingStar) {
          const dx = Math.cos(shootingStar.angle) * shootingStar.len;
          const dy = Math.sin(shootingStar.angle) * shootingStar.len;
          const grad = ctx.createLinearGradient(
            shootingStar.x, shootingStar.y,
            shootingStar.x - dx, shootingStar.y - dy
          );
          grad.addColorStop(0, `rgba(255, 255, 255, ${Math.max(0, shootingStar.opacity)})`);
          grad.addColorStop(0.35, `rgba(56, 189, 248, ${Math.max(0, shootingStar.opacity * 0.8)})`);
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');

          ctx.globalAlpha = 1;
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(shootingStar.x, shootingStar.y);
          ctx.lineTo(shootingStar.x - dx, shootingStar.y - dy);
          ctx.stroke();

          shootingStar.x += Math.cos(shootingStar.angle) * shootingStar.speed;
          shootingStar.y += Math.sin(shootingStar.angle) * shootingStar.speed;
          shootingStar.opacity -= 0.024;
          if (shootingStar.opacity <= 0 || shootingStar.x > canvas.width || shootingStar.y > canvas.height) {
            shootingStar = null;
          }
        }

        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  function buildHeroGlobeStyle() {
    const base = buildGlobeStyle();
    base.sky = {
      'horizon-color': '#648cb8',
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.44, 5, 0.20, 7, 0],
    };
    base.layers = base.layers.map(l => {
      if (l.id === 'layer-osm' || l.id === 'layer-satellite-labels') {
        return { ...l, layout: { ...(l.layout || {}), visibility: 'none' } };
      }
      if (l.id === 'layer-satellite') {
        return {
          ...l,
          layout: { ...(l.layout || {}), visibility: 'visible' },
          paint: {
            'raster-saturation': -0.44,
            'raster-brightness-min': 0.11,
            'raster-brightness-max': 0.72,
            'raster-contrast': 0.20,
            'raster-hue-rotate': 10,
          },
        };
      }
      return l;
    });
    return base;
  }

  function buildSoaringArcCoords(p1, p2, liftLat, bowLng = 0, steps = 44) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const arc = Math.sin(Math.PI * t);
      const lng = p1[0] + (p2[0] - p1[0]) * t + bowLng * arc;
      const lat = Math.max(-80, Math.min(80, p1[1] + (p2[1] - p1[1]) * t + liftLat * arc));
      pts.push([lng, lat]);
    }
    return pts;
  }

  function sampleArcAt(coords, u) {
    const clamped = Math.max(0, Math.min(1, u));
    const idx = clamped * (coords.length - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(coords.length - 1, i0 + 1);
    const f = idx - i0;
    return [
      coords[i0][0] + (coords[i1][0] - coords[i0][0]) * f,
      coords[i0][1] + (coords[i1][1] - coords[i0][1]) * f,
    ];
  }

  const HERO_ARCHIPELAGO_NODES = [
    // 5 Pulau Utama Indonesia (Primary Pinpoints)
    { coords: [98.67, 3.59], tier: 'primary' },   // Sumatra (Medan / Belawan)
    { coords: [106.85, -6.18], tier: 'primary' }, // Jawa (Jakarta / Tanjung Priok)
    { coords: [116.83, -1.27], tier: 'primary' }, // Kalimantan (Balikpapan / IKN)
    { coords: [119.43, -5.14], tier: 'primary' }, // Sulawesi (Makassar)
    { coords: [140.71, -2.53], tier: 'primary' }, // Papua (Jayapura)

    // Hub Nusantara Pendukung (Subtle Island Starlight Twinkles)
    { coords: [95.32, 5.55], tier: 'city' },      // Banda Aceh
    { coords: [100.35, -0.95], tier: 'city' },    // Padang
    { coords: [104.75, -2.99], tier: 'hub' },     // Palembang
    { coords: [110.42, -6.97], tier: 'city' },    // Semarang
    { coords: [112.75, -7.25], tier: 'hub' },     // Surabaya
    { coords: [115.22, -8.65], tier: 'city' },    // Bali
    { coords: [109.34, -0.02], tier: 'hub' },     // Pontianak
    { coords: [114.59, -3.32], tier: 'city' },    // Banjarmasin
    { coords: [124.84, 1.48], tier: 'hub' },      // Manado
    { coords: [128.18, -3.69], tier: 'city' },    // Ambon
    { coords: [131.25, -0.88], tier: 'hub' },     // Sorong
    { coords: [140.40, -8.49], tier: 'city' },    // Merauke

    // Hub Ekspor-Impor Regional & Dunia
    { coords: [103.85, 1.29], tier: 'hub' },      // Singapura
    { coords: [114.17, 22.32], tier: 'hub' },     // Hong Kong
    { coords: [121.47, 31.23], tier: 'city' },    // Shanghai
    { coords: [139.77, 35.65], tier: 'hub' },     // Tokyo
    { coords: [79.85, 6.95], tier: 'city' },      // Kolombo
    { coords: [55.27, 25.20], tier: 'hub' },      // Dubai
    { coords: [130.84, -12.46], tier: 'city' },   // Darwin
  ];

  const HERO_FLIGHT_ARC_DEFS = [
    // Lemparan Jauh dari Jawa (Hub Utama) ke Seluruh Dunia
    { p1: [106.85, -6.18], p2: [139.77, 35.65],  lift: 16, bow: -6,  speed: 0.55, phase: 0.05 }, // Tokyo
    { p1: [106.85, -6.18], p2: [55.27, 25.20],   lift: 18, bow: 4,   speed: 0.50, phase: 0.38 }, // Dubai
    { p1: [106.85, -6.18], p2: [151.21, -33.87], lift: 12, bow: 6,   speed: 0.58, phase: 0.71 }, // Sydney
    { p1: [106.85, -6.18], p2: [121.47, 31.23],  lift: 12, bow: -4,  speed: 0.60, phase: 0.22 }, // Shanghai
    { p1: [98.67, 3.59],   p2: [4.48, 51.92],    lift: 22, bow: 0,   speed: 0.38, phase: 0.55 }, // Rotterdam
    { p1: [98.67, 3.59],   p2: [72.88, 19.08],   lift: 12, bow: 2,   speed: 0.62, phase: 0.88 }, // Mumbai
    { p1: [119.43, -5.14], p2: [-118.24, 33.74], lift: 26, bow: 0,   speed: 0.34, phase: 0.12 }, // Los Angeles
    { p1: [119.43, -5.14], p2: [126.98, 37.57],  lift: 14, bow: 3,   speed: 0.56, phase: 0.64 }, // Seoul
    { p1: [140.71, -2.53], p2: [174.76, -36.85], lift: 12, bow: 4,   speed: 0.60, phase: 0.47 }, // Auckland
    { p1: [116.83, -1.27], p2: [114.17, 22.32],  lift: 10, bow: -3,  speed: 0.70, phase: 0.30 }, // Hong Kong
    { p1: [106.85, -6.18], p2: [103.85, 1.29],   lift: 4,  bow: -2,  speed: 0.95, phase: 0.80 }, // Singapura
    // Lompatan Antar-Pulau Utama
    { p1: [98.67, 3.59],   p2: [140.71, -2.53],  lift: 10, bow: 0,   speed: 0.52, phase: 0.18 }, // Sumatra -> Papua
    { p1: [106.85, -6.18], p2: [119.43, -5.14],  lift: 6,  bow: 0,   speed: 0.85, phase: 0.60 }, // Jawa -> Sulawesi
    { p1: [116.83, -1.27], p2: [140.71, -2.53],  lift: 8,  bow: 0,   speed: 0.70, phase: 0.92 }, // Kalimantan -> Papua
  ];

  let heroPrecomputedArcs = null;
  function getHeroPrecomputedArcs() {
    if (!heroPrecomputedArcs) {
      heroPrecomputedArcs = HERO_FLIGHT_ARC_DEFS.map(def => ({
        ...def,
        coords: buildSoaringArcCoords(def.p1, def.p2, def.lift, def.bow, 44),
      }));
    }
    return heroPrecomputedArcs;
  }

  function buildHeroSparksGeoJSON(nowMs) {
    const arcs = getHeroPrecomputedArcs();
    const features = [];
    const trailSteps = [
      { lag: 0.000, r: 1.95, op: 0.96, halo: true },
      { lag: 0.022, r: 1.35, op: 0.62, halo: false },
      { lag: 0.045, r: 1.00, op: 0.38, halo: false },
      { lag: 0.068, r: 0.72, op: 0.20, halo: false },
    ];
    for (let i = 0; i < arcs.length; i++) {
      const a = arcs[i];
      const head = ((nowMs * 0.000088 * a.speed) + a.phase) % 1;
      for (let s = 0; s < trailSteps.length; s++) {
        const u = head - trailSteps[s].lag;
        if (u < 0 || u > 1) continue;
        const edgeFade = Math.min(1, u * 7, (1 - u) * 7);
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: sampleArcAt(a.coords, u) },
          properties: {
            r: trailSteps[s].r,
            op: Number((trailSteps[s].op * edgeFade).toFixed(3)),
            isHead: trailSteps[s].halo ? 1 : 0,
            haloOp: Number((0.28 * edgeFade).toFixed(3)),
          },
        });
      }
    }
    return { type: 'FeatureCollection', features };
  }

  function attachHeroDelicateLayers(map) {
    const arcs = getHeroPrecomputedArcs();
    const arcsGeoJSON = {
      type: 'FeatureCollection',
      features: arcs.map(a => ({
        type: 'Feature',
        geometry: toSafeGeoJsonLineGeometry(a.coords),
        properties: {},
      })),
    };
    const nodesGeoJSON = {
      type: 'FeatureCollection',
      features: HERO_ARCHIPELAGO_NODES.map(n => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: n.coords },
        properties: { tier: n.tier },
      })),
    };

    map.addSource('meridian-hero-arcs', { type: 'geojson', data: arcsGeoJSON });
    map.addSource('meridian-hero-nodes', { type: 'geojson', data: nodesGeoJSON });
    map.addSource('meridian-hero-sparks', { type: 'geojson', data: buildHeroSparksGeoJSON(performance.now()) });

    // Whisper-soft silver-ice atmospheric glow (ZERO neon tube)
    map.addLayer({
      id: 'layer-hero-arcs-whisper',
      type: 'line',
      source: 'meridian-hero-arcs',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#cbd5e1',
        'line-width': 2.1,
        'line-blur': 1.5,
        'line-opacity': 0.14,
      },
    });

    // Ultra-thin curved flight hairline (Pinterest Slide 4 signature thread)
    map.addLayer({
      id: 'layer-hero-arcs-thread',
      type: 'line',
      source: 'meridian-hero-arcs',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#f8fafc',
        'line-width': 0.85,
        'line-opacity': 0.44,
      },
    });

    // Subtle soft starlight halo on island nodes
    map.addLayer({
      id: 'layer-hero-nodes-halo',
      type: 'circle',
      source: 'meridian-hero-nodes',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'tier'], 'primary'], 5.2, ['==', ['get', 'tier'], 'hub'], 3.6, 2.4],
        'circle-color': '#e0f2fe',
        'circle-blur': 0.85,
        'circle-opacity': ['case', ['==', ['get', 'tier'], 'primary'], 0.30, ['==', ['get', 'tier'], 'hub'], 0.20, 0.12],
      },
    });

    // Crisp tiny pinpoint starlight dots on each island
    map.addLayer({
      id: 'layer-hero-nodes-core',
      type: 'circle',
      source: 'meridian-hero-nodes',
      paint: {
        'circle-radius': ['case', ['==', ['get', 'tier'], 'primary'], 2.0, ['==', ['get', 'tier'], 'hub'], 1.5, 1.05],
        'circle-color': '#ffffff',
        'circle-opacity': ['case', ['==', ['get', 'tier'], 'primary'], 0.94, ['==', ['get', 'tier'], 'hub'], 0.78, 0.52],
      },
    });

    // Soft tiny halo for gliding light specks
    map.addLayer({
      id: 'layer-hero-sparks-halo',
      type: 'circle',
      source: 'meridian-hero-sparks',
      filter: ['==', ['get', 'isHead'], 1],
      paint: {
        'circle-radius': 4.8,
        'circle-color': '#e0f2fe',
        'circle-blur': 0.85,
        'circle-opacity': ['get', 'haloOp'],
      },
    });

    // Pinpoint gliding light specks flying along the curved island trajectories
    map.addLayer({
      id: 'layer-hero-sparks-core',
      type: 'circle',
      source: 'meridian-hero-sparks',
      paint: {
        'circle-radius': ['get', 'r'],
        'circle-color': '#ffffff',
        'circle-opacity': ['get', 'op'],
      },
    });
  }

  function initHeroGlobe(containerId, locations) {
    initStarfield('cosmic-starfield');
    const el = document.getElementById(containerId);
    if (!el || typeof maplibregl === 'undefined') return;
    currentLocations = locations || currentLocations;

    if (heroMap) {
      heroMap.resize();
      return;
    }

    const initialZoom = (typeof window !== 'undefined' && window.innerWidth <= 640) ? 1.02 : 1.44;

    heroMap = new maplibregl.Map({
      container: containerId,
      style: buildHeroGlobeStyle(),
      center: [117, -1.2],
      zoom: initialZoom,
      minZoom: 0.55,
      maxZoom: 16,
      attributionControl: false,
      canvasContextAttributes: { alpha: true },
    });

    heroMap.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

    heroMap.on('load', () => {
      attachHeroDelicateLayers(heroMap);

      // Silent orbital cradle anchored around Indonesia & Asia-Pacific
      let heroSpinning = true;
      let resumeTimer = null;
      const pauseSpin = () => {
        heroSpinning = false;
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(() => {
          if (!heroMap) return;
          const nowT = performance.now() * 0.00016;
          const z = (typeof window !== 'undefined' && window.innerWidth <= 640) ? 1.02 : 1.44;
          heroMap.easeTo({
            center: [117 + Math.sin(nowT) * 14, -1.2 + Math.cos(nowT * 0.72) * 3],
            zoom: z,
            duration: 1400,
          });
          setTimeout(() => { heroSpinning = true; }, 1420);
        }, 5000);
      };
      ['mousedown', 'touchstart', 'wheel'].forEach(evt => heroMap.on(evt, pauseSpin));
      function spinHero(now) {
        const ts = now || performance.now();
        if (heroMap && !document.getElementById('page-home')?.classList.contains('hidden')) {
          if (heroSpinning) {
            const t = ts * 0.00016;
            const targetLng = 117 + Math.sin(t) * 14;
            const targetLat = -1.2 + Math.cos(t * 0.72) * 3;
            heroMap.setCenter([targetLng, targetLat]);
          }
          heroMap.getSource('meridian-hero-sparks')?.setData(buildHeroSparksGeoJSON(ts));
        }
        requestAnimationFrame(spinHero);
      }
      requestAnimationFrame(spinHero);
    });
  }

  function applyWorkspaceGlobeTheme(map) {
    if (!map || !map.getLayer('layer-satellite')) return;
    const isLight = workspaceThemeMode === 'light';
    try {
      map.setSky(isLight
        ? { 'sky-color': '#c7e3ff', 'horizon-color': '#60a5fa', 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.56, 5, 0.25, 7, 0] }
        : { 'sky-color': '#030816', 'horizon-color': '#1d4ed8', 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.72, 5, 0.34, 7, 0] });
    } catch {}
    try {
      map.setPaintProperty('layer-satellite', 'raster-saturation', isLight ? 0.14 : -0.34);
      map.setPaintProperty('layer-satellite', 'raster-brightness-min', isLight ? 0.16 : 0.03);
      map.setPaintProperty('layer-satellite', 'raster-brightness-max', isLight ? 1.0 : 0.70);
      map.setPaintProperty('layer-satellite', 'raster-contrast', isLight ? 0.08 : 0.24);
      map.setPaintProperty('layer-satellite-labels', 'raster-opacity', isLight ? 0.85 : 0.55);
      map.setPaintProperty('layer-city-lights-halo', 'circle-opacity', isLight ? 0.10 : 0.36);
      map.setPaintProperty('layer-city-lights-core', 'circle-opacity', isLight ? 0.30 : 0.86);
    } catch {}
  }

  function setWorkspaceTheme(mode) {
    workspaceThemeMode = mode === 'light' ? 'light' : 'dark';
    [inlineMap, workspaceMap].forEach(m => applyWorkspaceGlobeTheme(m));
  }

  function getInlineGlobePadding(hasFocused) {
    if (typeof window === 'undefined') return { top: 24, bottom: 24, left: 0, right: 295 };
    const vw = window.innerWidth;
    if (vw <= 960) return { top: 14, bottom: 14, left: 14, right: 14 };
    const is3Zone = Boolean(document.getElementById('ws-inline-globe-wrap')?.classList.contains('is-3zone'));
    if (is3Zone) {
      if (vw <= 1180) {
        return { top: 18, bottom: 18, left: hasFocused ? 258 : 20, right: 266 };
      }
      return { top: 24, bottom: 24, left: hasFocused ? 295 : 24, right: 310 };
    }
    const bottomPad = Math.round(Math.min(245, Math.max(195, window.innerHeight * 0.31)));
    const rightPad = hasFocused ? 415 : 125;
    return { top: 102, bottom: bottomPad, left: 0, right: rightPad };
  }

  function buildWorkspaceMap(containerId, existingMap, onSelectShipment, zoomLevel = 2.6, withControls = true, autoSpin = false) {
    const el = document.getElementById(containerId);
    if (!el || typeof maplibregl === 'undefined') return existingMap;

    if (existingMap) {
      mapCallbacks.set(existingMap, onSelectShipment);
      setTimeout(() => {
        existingMap.resize();
        if (autoSpin) existingMap.setPadding(getInlineGlobePadding(Boolean(activeShipment)));
        pushDataToMap(existingMap, currentLocations, currentShipments, activeShipment, true);
      }, 60);
      return existingMap;
    }

    const map = new maplibregl.Map({
      container: containerId,
      style: buildGlobeStyle(),
      center: [115, 2],
      zoom: zoomLevel,
      minZoom: 0.9,
      maxZoom: 16,
      padding: autoSpin ? getInlineGlobePadding(Boolean(activeShipment)) : { top: 0, bottom: 0, left: 0, right: 0 },
      attributionControl: false,
      canvasContextAttributes: { alpha: true },
    });

    mapCallbacks.set(map, onSelectShipment);
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
    if (withControls) {
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    }

    map.on('load', () => {
      attachDataLayers(map, true);
      applyWorkspaceGlobeTheme(map);
      pushDataToMap(map, currentLocations, currentShipments, activeShipment, true);

      if (autoSpin) {
        let spinning = true;
        ['mousedown', 'touchstart', 'wheel'].forEach(evt => map.on(evt, () => { spinning = false; }));
        function spinInline(now) {
          const ts = now || performance.now();
          const stageEl = document.getElementById('ws-inline-globe-stage');
          const wsEl = document.getElementById('page-workspace');
          if (map && wsEl && !wsEl.classList.contains('hidden') && stageEl && !stageEl.classList.contains('hidden')) {
            if (spinning && !activeShipment) {
              const c = map.getCenter();
              map.setCenter([c.lng + 0.045, c.lat]);
            }
            if (lastInlineRoutes) {
              map.getSource('meridian-ws-sparks')?.setData(buildWsRouteSparksGeoJSON(lastInlineRoutes, ts));
            }
          }
          requestAnimationFrame(spinInline);
        }
        requestAnimationFrame(spinInline);
      }
    });

    return map;
  }

  function getInlineZooms() {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    if (vw <= 767) return { idle: 0.78, focused: 1.50 };
    if (vw <= 960) return { idle: 0.94, focused: 1.88 };
    return { idle: 1.06, focused: 2.35 };
  }

  function initInlineGlobe(containerId, onSelectShipment) {
    const z = getInlineZooms();
    inlineMap = buildWorkspaceMap(containerId, inlineMap, onSelectShipment, z.idle, false, true);
    setLayerMode(activeStyleMode);
  }

  function initWorkspaceGlobe(containerId, onSelectShipment) {
    workspaceMap = buildWorkspaceMap(containerId, workspaceMap, onSelectShipment, 2.6, true, false);
    setLayerMode(activeStyleMode);
  }

  function syncWorkspaceData(locations, shipments, focused) {
    currentLocations = locations || currentLocations;
    currentShipments = shipments || [];
    activeShipment = focused || null;
    if (inlineMap) {
      inlineMap.setPadding(getInlineGlobePadding(Boolean(activeShipment)));
      pushDataToMap(inlineMap, currentLocations, currentShipments, activeShipment, true);
    }
    if (workspaceMap) pushDataToMap(workspaceMap, currentLocations, currentShipments, activeShipment, true);
  }

  function focusShipment(s) {
    activeShipment = s || null;
    const z = getInlineZooms();
    if (!s) {
      [inlineMap, workspaceMap].forEach((m, idx) => {
        if (!m) return;
        const pop = mapPopups.get(m);
        if (pop) pop.remove();
        pushDataToMap(m, currentLocations, currentShipments, null, true);
        m.flyTo({
          center: [115, 2],
          zoom: idx === 0 ? z.idle : 2.2,
          pitch: 0,
          bearing: 0,
          padding: idx === 0 ? getInlineGlobePadding(false) : { top: 0, bottom: 0, left: 0, right: 0 },
          duration: 900,
        });
      });
      return;
    }
    const { land, main, combined } = buildFullShipmentPath(s);
    const rawPct = Math.max(0, Math.min(100, Number(s.travel_progress_pct ?? 30))) / 100;
    let targetPt = null;
    if (s.status === 'DELIVERED' || rawPct >= 1) {
      targetPt = (main.length >= 1 ? main[main.length - 1] : (combined.length >= 1 ? combined[combined.length - 1] : null));
    } else if (land.length >= 2 && (['CREATED', 'BOOKED', 'CONFIRMED', 'PICKED_UP'].includes(s.status) || rawPct <= 0.25)) {
      const lp = s.status === 'CREATED' ? 0.15 : (s.status === 'CONFIRMED' ? 0.45 : (s.status === 'PICKED_UP' ? 0.85 : Math.min(1, rawPct * 4)));
      targetPt = pointAlongPath(land, lp);
    } else if (main.length >= 2) {
      const mp = land.length >= 2 ? Math.max(0.05, (rawPct - 0.2) / 0.8) : rawPct;
      targetPt = pointAlongPath(main, mp);
    } else if (combined.length >= 2) {
      targetPt = pointAlongPath(combined, Math.max(0.15, rawPct));
    }

    [inlineMap, workspaceMap].forEach((m, idx) => {
      if (!m) return;
      pushDataToMap(m, currentLocations, currentShipments, activeShipment, true);
      if (targetPt) {
        m.flyTo({
          center: targetPt,
          zoom: idx === 0 ? z.focused : 3.2,
          padding: idx === 0 ? getInlineGlobePadding(true) : { top: 0, bottom: 0, left: 0, right: 0 },
          duration: 1100,
          essential: true,
        });
      }
    });
  }

  function zoomToPort(lat, lng, name, code) {
    const coords = [parseFloat(lng), parseFloat(lat)];
    [workspaceMap, inlineMap].forEach(m => {
      if (!m) return;
      const isInline = m === inlineMap;
      m.flyTo({
        center: coords,
        zoom: isInline ? 5.8 : 7.5,
        pitch: isInline ? 18 : 25,
        padding: isInline ? getInlineGlobePadding(Boolean(activeShipment)) : { top: 0, bottom: 0, left: 0, right: 0 },
        duration: 1200,
        essential: true,
      });
      showPopup(m, coords, `
        <div class="gl-pop-kicker">${code}</div>
        <div class="gl-pop-title">${name}</div>
      `);
    });
  }

  function setLayerMode(mode) {
    activeStyleMode = mode === 'osm' ? 'osm' : 'satellite';
    document.getElementById('btn-layer-sat')?.classList.toggle('btn-primary', activeStyleMode === 'satellite');
    document.getElementById('btn-layer-sat')?.classList.toggle('btn-outline', activeStyleMode !== 'satellite');
    document.getElementById('btn-layer-osm')?.classList.toggle('btn-primary', activeStyleMode === 'osm');
    document.getElementById('btn-layer-osm')?.classList.toggle('btn-outline', activeStyleMode !== 'osm');

    document.getElementById('btn-inline-layer-sat')?.classList.toggle('btn-dark-accent', activeStyleMode === 'satellite');
    document.getElementById('btn-inline-layer-sat')?.classList.toggle('btn-dark-glass', activeStyleMode !== 'satellite');
    document.getElementById('btn-inline-layer-osm')?.classList.toggle('btn-dark-accent', activeStyleMode === 'osm');
    document.getElementById('btn-inline-layer-osm')?.classList.toggle('btn-dark-glass', activeStyleMode !== 'osm');

    // Hero globe on the home page always stays on the cosmic satellite look
    [inlineMap, workspaceMap].forEach(m => {
      if (!m || !m.getLayer('layer-satellite')) return;
      m.setLayoutProperty('layer-osm', 'visibility', activeStyleMode === 'osm' ? 'visible' : 'none');
      m.setLayoutProperty('layer-satellite', 'visibility', activeStyleMode === 'satellite' ? 'visible' : 'none');
      m.setLayoutProperty('layer-satellite-labels', 'visibility', activeStyleMode === 'satellite' ? 'visible' : 'none');
    });
  }

  function resetView() {
    [inlineMap, workspaceMap].forEach((m, idx) => {
      if (!m) return;
      const pop = mapPopups.get(m);
      if (pop) pop.remove();
      m.flyTo({
        center: [115, 2],
        zoom: idx === 0 ? 1.18 : 2.5,
        pitch: 0,
        bearing: 0,
        padding: idx === 0 ? getInlineGlobePadding(Boolean(activeShipment)) : { top: 0, bottom: 0, left: 0, right: 0 },
        duration: 900,
      });
    });
  }

  function resizeAll() {
    if (heroMap) heroMap.resize();
    if (inlineMap) {
      inlineMap.resize();
      inlineMap.setPadding(getInlineGlobePadding(Boolean(activeShipment)));
    }
    if (workspaceMap) workspaceMap.resize();
  }

  return {
    initHeroGlobe,
    initInlineGlobe,
    initStarfield,
    initWorkspaceGlobe,
    getShipmentTransitStops,
    syncWorkspaceData,
    focusShipment,
    zoomToPort,
    setLayerMode,
    setWorkspaceTheme,
    resetView,
    resizeAll,
  };
})();

// Auto-initialize cosmic starfield immediately when DOM is ready
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.MeridianGlobe?.initStarfield?.('cosmic-starfield'));
  } else {
    window.MeridianGlobe?.initStarfield?.('cosmic-starfield');
  }
}
