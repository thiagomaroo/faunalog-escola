/* =========================================================
   FaunaLog Escola — Camada de Persistência Local (IndexedDB)
   Banco isolado da versão comercial + Perfil do Aluno/Escola
   ========================================================= */

window.FaunaLog = window.FaunaLog || {};

(function () {
  const DB_NAME = 'FaunaLogEscolaDB';
  const DB_VERSION = 1;
  const LS_PREFIX = 'faunalog_escola_v1_';
  const PROFILE_LS_KEY = 'faunalog_escola_profile_v1';

  let idb = null;
  let engine = 'IndexedDB';

  function openIDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        return reject(new Error('IndexedDB indisponível'));
      }
      try {
        const req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('sightings')) {
            db.createObjectStore('sightings', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('trips')) {
            db.createObjectStore('trips', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('meta')) {
            db.createObjectStore('meta', { keyPath: 'key' });
          }
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = (e) => reject(e.target.error || new Error('Erro ao abrir IndexedDB'));
      } catch (err) {
        reject(err);
      }
    });
  }

  function lsRead(store) {
    try {
      const raw = localStorage.getItem(LS_PREFIX + store);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function lsWrite(store, items) {
    localStorage.setItem(LS_PREFIX + store, JSON.stringify(items));
  }

  function idbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  function idbPut(storeName, item) {
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(item);
      tx.oncomplete = () => resolve(item);
      tx.onerror = () => reject(tx.error);
    });
  }

  function idbDelete(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function idbClear(storeName) {
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  const DB = {
    async init() {
      try {
        idb = await openIDB();
        engine = 'IndexedDB';
      } catch (err) {
        console.warn('Usando fallback localStorage:', err);
        idb = null;
        engine = 'LocalStorage';
      }

      const seeded = await this.getMeta('seeded');
      if (!seeded) {
        await this.seedSamples();
      }
      return engine;
    },

    getEngineName() {
      return engine;
    },

    getProfile() {
      try {
        const raw = localStorage.getItem(PROFILE_LS_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return {
          name: parsed.name || '',
          className: parsed.className || '',
          school: parsed.school || ''
        };
      } catch {
        return { name: '', className: '', school: '' };
      }
    },

    async saveProfile(profile) {
      const clean = {
        name: (profile.name || '').trim(),
        className: (profile.className || '').trim(),
        school: (profile.school || '').trim()
      };
      try {
        localStorage.setItem(PROFILE_LS_KEY, JSON.stringify(clean));
      } catch {
        // Ignora
      }
      await this.setMeta('studentProfile', clean);
      return clean;
    },

    async getMeta(key) {
      if (idb) {
        const all = await idbGetAll('meta');
        const found = all.find(m => m.key === key);
        return found ? found.value : null;
      }
      const all = lsRead('meta');
      const found = all.find(m => m.key === key);
      return found ? found.value : null;
    },

    async setMeta(key, value) {
      const record = { key, value };
      if (idb) return idbPut('meta', record);
      const all = lsRead('meta').filter(m => m.key !== key);
      all.push(record);
      lsWrite('meta', all);
    },

    async getAllSightings() {
      if (idb) return idbGetAll('sightings');
      return lsRead('sightings');
    },

    async saveSighting(sighting) {
      const item = { ...sighting };
      if (!item.id) {
        item.id = 'edu-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      }
      if (!item.createdAt) {
        item.createdAt = new Date().toISOString();
      }
      item.updatedAt = new Date().toISOString();

      if (idb) return idbPut('sightings', item);
      const all = lsRead('sightings').filter(s => s.id !== item.id);
      all.push(item);
      lsWrite('sightings', all);
      return item;
    },

    async deleteSighting(id) {
      if (idb) return idbDelete('sightings', id);
      const all = lsRead('sightings').filter(s => s.id !== id);
      lsWrite('sightings', all);
    },

    async getAllTrips() {
      if (idb) return idbGetAll('trips');
      return lsRead('trips');
    },

    async saveTrip(trip) {
      const item = { ...trip };
      if (!item.id) {
        item.id = 'atv-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      }
      if (idb) return idbPut('trips', item);
      const all = lsRead('trips').filter(t => t.id !== item.id);
      all.push(item);
      lsWrite('trips', all);
      return item;
    },

    async deleteTrip(id) {
      if (idb) return idbDelete('trips', id);
      const all = lsRead('trips').filter(t => t.id !== id);
      lsWrite('trips', all);
    },

    async seedSamples() {
      const { trips, sightings } = window.FaunaLog.Seed;
      for (const t of trips) {
        await this.saveTrip(t);
      }
      for (const s of sightings) {
        await this.saveSighting(s);
      }
      await this.setMeta('seeded', true);
    },

    async clearAll() {
      if (idb) {
        await idbClear('sightings');
        await idbClear('trips');
      } else {
        lsWrite('sightings', []);
        lsWrite('trips', []);
      }
      await this.setMeta('seeded', true);
    },

    async exportJSON() {
      const [sightings, trips] = await Promise.all([
        this.getAllSightings(),
        this.getAllTrips()
      ]);
      const profile = this.getProfile();
      return JSON.stringify(
        {
          app: 'FaunaLogEscola',
          version: 1,
          exportedAt: new Date().toISOString(),
          studentProfile: profile,
          trips,
          sightings
        },
        null,
        2
      );
    },

    async importJSON(jsonText) {
      const data = JSON.parse(jsonText);
      if (!data || (!Array.isArray(data.sightings) && !Array.isArray(data.trips))) {
        throw new Error('Arquivo JSON inválido para o FaunaLog Escola.');
      }
      let addedTrips = 0;
      let addedSightings = 0;
      const fallbackProfile = data.studentProfile || {};

      if (Array.isArray(data.trips)) {
        for (const t of data.trips) {
          if (t && t.name) {
            await this.saveTrip(t);
            addedTrips++;
          }
        }
      }
      if (Array.isArray(data.sightings)) {
        for (const s of data.sightings) {
          if (s && s.name) {
            const enriched = {
              ...s,
              studentName: s.studentName || fallbackProfile.name || '',
              studentClass: s.studentClass || fallbackProfile.className || '',
              studentSchool: s.studentSchool || fallbackProfile.school || ''
            };
            await this.saveSighting(enriched);
            addedSightings++;
          }
        }
      }
      return { addedTrips, addedSightings };
    },

    async exportCSV() {
      const [sightings, trips] = await Promise.all([
        this.getAllSightings(),
        this.getAllTrips()
      ]);
      const tripMap = Object.fromEntries(trips.map(t => [t.id, t.name]));
      const Meta = window.FaunaLog.Meta;
      const headers = [
        'Escola',
        'Turma',
        'Aluno / Observador',
        'Nome Popular',
        'Nome Científico',
        'Grupo',
        'Papel Ecológico',
        'Evidência',
        'Período de Atividade',
        'Contexto',
        'Raridade',
        'IUCN',
        'Álbum / Atividade',
        'Data',
        'Horário',
        'Local',
        'Latitude',
        'Longitude',
        'Indivíduos',
        'Habitat',
        'Comportamento',
        'Anotações'
      ];

      const escapeCell = (val) => {
        const s = val == null ? '' : String(val);
        if (/[",\n\r;]/.test(s)) {
          return '"' + s.replace(/"/g, '""') + '"';
        }
        return s;
      };

      const rows = sightings.map((s) => [
        s.studentSchool || '',
        s.studentClass || '',
        s.studentName || '',
        s.name,
        s.scientificName || '',
        Meta.getCategory(s.category).label,
        Meta.getDiet(s.diet).short,
        Meta.getEvidence(s.evidence).short,
        Meta.getActivityPeriod(s.activityPeriod).label,
        Meta.getContext(s.context || 'escola').label,
        Meta.rarities[s.rarity]?.label || s.rarity,
        s.conservation || 'NE',
        tripMap[s.tripId] || '',
        s.date || '',
        s.time || '',
        s.location || '',
        s.lat ?? '',
        s.lng ?? '',
        s.count ?? 1,
        s.habitat || '',
        s.behavior || '',
        s.notes || ''
      ]);

      const csvLines = [
        headers.map(escapeCell).join(';'),
        ...rows.map(r => r.map(escapeCell).join(';'))
      ];

      return '\uFEFF' + csvLines.join('\r\n');
    },

    compressImage(file, maxDimension = 1400, quality = 0.82) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Falha ao ler imagem'));
        reader.onload = (e) => {
          const img = new Image();
          img.onerror = () => reject(new Error('Arquivo não é uma imagem válida'));
          img.onload = () => {
            let { width, height } = img;
            if (width > maxDimension || height > maxDimension) {
              if (width > height) {
                height = Math.round((height * maxDimension) / width);
                width = maxDimension;
              } else {
                width = Math.round((width * maxDimension) / height);
                height = maxDimension;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', quality));
          };
          img.src = e.target.result;
        };
        reader.readAsDataURL(file);
      });
    }
  };

  window.FaunaLog.DB = DB;
})();
