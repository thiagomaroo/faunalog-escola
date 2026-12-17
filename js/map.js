/* =========================================================
   FaunaLog — Mapa Interativo (Leaflet + Fallback Offline SVG)
   ========================================================= */

window.FaunaLog = window.FaunaLog || {};

(function () {
  let mainMap = null;
  let mainMarkersLayer = null;
  let mainMarkersById = {};
  let mainSightingsCache = [];

  let pickerMap = null;
  let pickerMarker = null;
  let pickerCallback = null;

  function hasLeaflet() {
    return typeof window.L !== 'undefined';
  }

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function createPinIcon(categoryId) {
    const cat = window.FaunaLog.Meta.getCategory(categoryId);
    return window.L.divIcon({
      className: 'fauna-marker-wrapper',
      html: `<div class="fauna-marker-pin" style="background:${cat.color}"><span>${cat.emoji}</span></div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 34],
      popupAnchor: [0, -34]
    });
  }

  function formatDateBR(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  /* ---------- Fallback SVG Offline ---------- */
  function projectEquirect(lat, lng, w, h) {
    const x = ((lng + 180) / 360) * w;
    const y = ((90 - lat) / 180) * h;
    return { x, y };
  }

  function renderOfflineMainMap(container, sightings, onOpenDetail) {
    const w = 1000;
    const h = 520;
    const pinsHtml = sightings
      .map((s) => {
        const cat = window.FaunaLog.Meta.getCategory(s.category);
        const { x, y } = projectEquirect(s.lat, s.lng, w, h);
        return `
          <g class="svg-pin" data-id="${escapeHTML(s.id)}" style="cursor:pointer" transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
            <circle r="13" fill="${cat.color}" stroke="#fff" stroke-width="2.5"></circle>
            <text text-anchor="middle" dy="5" font-size="13">${cat.emoji}</text>
            <title>${escapeHTML(s.name)} — ${escapeHTML(s.location)}</title>
          </g>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="offline-map-wrap">
        <div class="offline-map-banner">Modo mapa offline (conecte-se para tiles detalhados)</div>
        <svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
          <defs>
            <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(27,94,67,0.12)" stroke-width="1"/>
            </pattern>
          </defs>
          <rect width="${w}" height="${h}" fill="url(#grid)" />
          <!-- Contornos simplificados dos continentes -->
          <g fill="rgba(27,94,67,0.22)" stroke="rgba(27,94,67,0.4)" stroke-width="1.2">
            <!-- América do Norte -->
            <path d="M90,90 L240,85 L270,155 L210,220 L165,205 L110,155 Z"/>
            <!-- América do Sul -->
            <path d="M235,235 L315,245 L365,305 L335,385 L285,455 L260,415 L245,320 Z"/>
            <!-- Europa & Ásia -->
            <path d="M460,85 L620,75 L825,95 L865,175 L785,240 L675,230 L565,200 L470,165 Z"/>
            <!-- África -->
            <path d="M465,195 L565,195 L610,275 L555,390 L505,380 L475,295 L445,245 Z"/>
            <!-- Oceania -->
            <path d="M775,315 L885,320 L895,395 L805,405 L765,365 Z"/>
          </g>
          ${pinsHtml}
        </svg>
      </div>
    `;

    container.querySelectorAll('.svg-pin').forEach((pin) => {
      pin.addEventListener('click', () => {
        const id = pin.getAttribute('data-id');
        if (onOpenDetail) onOpenDetail(id);
      });
    });
  }

  function renderOfflinePickerMap(container, lat, lng, onPick) {
    const w = 600;
    const h = 240;
    const hasPos = typeof lat === 'number' && !isNaN(lat) && typeof lng === 'number' && !isNaN(lng);
    const pos = hasPos ? projectEquirect(lat, lng, w, h) : null;

    container.innerHTML = `
      <div class="offline-map-wrap" style="cursor:crosshair" title="Clique para marcar latitude e longitude">
        <svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none">
          <g fill="rgba(27,94,67,0.22)" stroke="rgba(27,94,67,0.38)" stroke-width="1">
            <path d="M55,40 L145,38 L162,72 L126,102 L98,95 L66,72 Z"/>
            <path d="M141,108 L189,113 L219,141 L201,178 L171,210 L156,192 L147,148 Z"/>
            <path d="M276,40 L372,35 L495,44 L519,81 L471,111 L405,106 L339,92 L282,76 Z"/>
            <path d="M279,90 L339,90 L366,127 L333,180 L303,176 L285,136 L267,113 Z"/>
            <path d="M465,145 L531,148 L537,183 L483,187 L459,169 Z"/>
          </g>
          ${pos ? `<circle cx="${pos.x.toFixed(1)}" cy="${pos.y.toFixed(1)}" r="7" fill="#c86d3b" stroke="#fff" stroke-width="2"/>` : ''}
        </svg>
      </div>
    `;

    const wrap = container.querySelector('.offline-map-wrap');
    wrap.addEventListener('click', (e) => {
      const rect = wrap.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      const pickedLng = Number((rx * 360 - 180).toFixed(5));
      const pickedLat = Number((90 - ry * 180).toFixed(5));
      renderOfflinePickerMap(container, pickedLat, pickedLng, onPick);
      if (onPick) onPick(pickedLat, pickedLng);
    });
  }

  /* ---------- API Pública do Mapa ---------- */
  const MapCtrl = {
    renderMainMap(container, sightings, onOpenDetail) {
      const located = sightings.filter(
        (s) => typeof s.lat === 'number' && !isNaN(s.lat) && typeof s.lng === 'number' && !isNaN(s.lng)
      );
      mainSightingsCache = located;

      if (!hasLeaflet()) {
        renderOfflineMainMap(container, located, onOpenDetail);
        return;
      }

      if (!mainMap) {
        container.innerHTML = '';
        mainMap = window.L.map(container, {
          zoomControl: true,
          scrollWheelZoom: true
        }).setView([-15.8, -51.9], 4);

        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap',
          maxZoom: 18
        }).addTo(mainMap);

        mainMarkersLayer = window.L.layerGroup().addTo(mainMap);
      }

      mainMarkersLayer.clearLayers();
      mainMarkersById = {};

      located.forEach((s) => {
        const cat = window.FaunaLog.Meta.getCategory(s.category);
        const marker = window.L.marker([s.lat, s.lng], {
          icon: createPinIcon(s.category)
        });

        const photo = s.photos && s.photos.length > 0 ? s.photos[0] : null;
        const popupHTML = `
          <div class="map-popup-card">
            ${photo ? `<img src="${photo}" alt="${escapeHTML(s.name)}" />` : ''}
            <div class="map-popup-body">
              <h4>${cat.emoji} ${escapeHTML(s.name)}</h4>
              <p>${escapeHTML(s.location)}<br/>${formatDateBR(s.date)}</p>
              <button type="button" class="btn btn-primary btn-xs popup-detail-btn" data-id="${escapeHTML(s.id)}">Ver detalhes</button>
            </div>
          </div>
        `;

        marker.bindPopup(popupHTML, { maxWidth: 240 });
        marker.on('popupopen', (e) => {
          const btn = e.popup.getElement()?.querySelector('.popup-detail-btn');
          if (btn) {
            btn.onclick = () => {
              if (onOpenDetail) onOpenDetail(s.id);
            };
          }
        });

        marker.addTo(mainMarkersLayer);
        mainMarkersById[s.id] = marker;
      });

      setTimeout(() => {
        if (mainMap) {
          mainMap.invalidateSize();
          this.fitAll();
        }
      }, 80);
    },

    fitAll() {
      if (!mainMap || mainSightingsCache.length === 0) return;
      if (mainSightingsCache.length === 1) {
        const s = mainSightingsCache[0];
        mainMap.setView([s.lat, s.lng], 10);
      } else {
        const bounds = window.L.latLngBounds(mainSightingsCache.map((s) => [s.lat, s.lng]));
        mainMap.fitBounds(bounds, { padding: [46, 46], maxZoom: 12 });
      }
    },

    focusSighting(id) {
      if (!mainMap || !mainMarkersById[id]) return;
      const marker = mainMarkersById[id];
      const latlng = marker.getLatLng();
      mainMap.setView(latlng, 11, { animate: true });
      marker.openPopup();
    },

    invalidateMain() {
      if (mainMap) {
        setTimeout(() => mainMap.invalidateSize(), 100);
      }
    },

    initPicker(container, initialLat, initialLng, onPick) {
      pickerCallback = onPick;

      if (!hasLeaflet()) {
        renderOfflinePickerMap(container, initialLat, initialLng, onPick);
        return;
      }

      if (!pickerMap) {
        container.innerHTML = '';
        pickerMap = window.L.map(container, {
          zoomControl: true,
          attributionControl: false
        }).setView([-15.8, -51.9], 3);

        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 18
        }).addTo(pickerMap);

        pickerMap.on('click', (e) => {
          const lat = Number(e.latlng.lat.toFixed(5));
          const lng = Number(e.latlng.lng.toFixed(5));
          this.setPickerCoords(container, lat, lng);
          if (pickerCallback) pickerCallback(lat, lng);
        });
      }

      this.setPickerCoords(container, initialLat, initialLng);
      setTimeout(() => {
        if (pickerMap) pickerMap.invalidateSize();
      }, 120);
    },

    setPickerCoords(container, lat, lng) {
      const valid = typeof lat === 'number' && !isNaN(lat) && typeof lng === 'number' && !isNaN(lng);

      if (!hasLeaflet()) {
        renderOfflinePickerMap(container, valid ? lat : null, valid ? lng : null, pickerCallback);
        return;
      }

      if (!pickerMap) return;

      if (!valid) {
        if (pickerMarker) {
          pickerMap.removeLayer(pickerMarker);
          pickerMarker = null;
        }
        pickerMap.setView([-15.8, -51.9], 3);
        return;
      }

      if (pickerMarker) {
        pickerMarker.setLatLng([lat, lng]);
      } else {
        pickerMarker = window.L.marker([lat, lng]).addTo(pickerMap);
      }
      pickerMap.setView([lat, lng], Math.max(pickerMap.getZoom(), 7));
    }
  };

  window.FaunaLog.Map = MapCtrl;
})();
