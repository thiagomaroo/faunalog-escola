/* =========================================================
   FaunaLog — Guia Inteligente de Espécies + Identificação por Foto (IA)
   - iNaturalist API pública + Wikipédia PT-BR (zero chave)
   - Identificação por Foto via Cloudflare Worker (zero burocracia)
     ou chave pessoal gratuita do Google AI Studio (Gemini Flash)
   ========================================================= */

window.FaunaLog = window.FaunaLog || {};

(function () {
  const INAT_API = 'https://api.inaturalist.org/v1';
  const BRAZIL_PLACE_ID = 6878;

  // Quando o Prof. Thiago publicar o Cloudflare Worker, basta preencher esta URL
  // para que todos os usuários/alunos já tenham IA por foto sem configurar nada:
  const DEFAULT_AI_PROXY_URL = '';
  const AI_CONFIG_KEY = 'faunalog_photo_ai_config_v1';

  const CATEGORY_TO_ICONIC = {
    ave: 'Aves',
    mamifero: 'Mammalia',
    reptil: 'Reptilia',
    anfibio: 'Amphibia',
    inseto: 'Insecta,Arachnida',
    marinho: 'Actinopterygii,Mollusca'
  };

  const NON_ANIMAL_ICONIC = new Set(['Plantae', 'Fungi', 'Protozoa', 'Chromista']);

  function mapIconicToCategory(iconicName) {
    if (!iconicName) return 'mamifero';
    const n = String(iconicName);
    if (n === 'Aves') return 'ave';
    if (n === 'Mammalia') return 'mamifero';
    if (n === 'Reptilia') return 'reptil';
    if (n === 'Amphibia') return 'anfibio';
    if (n === 'Insecta' || n === 'Arachnida') return 'inseto';
    if (n === 'Actinopterygii' || n === 'Mollusca') return 'marinho';
    return 'mamifero';
  }

  function mapConservation(taxon) {
    const raw =
      (taxon.conservation_status && taxon.conservation_status.status) ||
      (Array.isArray(taxon.conservation_statuses) && taxon.conservation_statuses[0]?.status) ||
      '';
    const code = String(raw).toUpperCase();
    if (['LC', 'NT', 'VU', 'EN', 'CR'].includes(code)) return code;
    return 'NE';
  }

  function capitalizeFirst(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function normalizeTaxon(taxon, count = null) {
    if (!taxon) return null;
    const common = taxon.preferred_common_name
      ? capitalizeFirst(taxon.preferred_common_name.trim())
      : taxon.name;
    const photo =
      (taxon.default_photo && (taxon.default_photo.medium_url || taxon.default_photo.square_url)) ||
      null;

    return {
      id: taxon.id,
      name: common || taxon.name || 'Espécie desconhecida',
      scientificName: taxon.name || '',
      category: mapIconicToCategory(taxon.iconic_taxon_name),
      conservation: mapConservation(taxon),
      photo,
      observationsCount: count ?? taxon.observations_count ?? 0,
      wikiUrl: taxon.wikipedia_url || null
    };
  }

  async function fetchJSON(url, timeoutMs = 10000, options = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        ...options,
        signal: ctrl.signal,
        headers: {
          Accept: 'application/json',
          ...(options.headers || {})
        }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  function downscaleImageToBase64(imgSrc, maxSide = 1024) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        resolve(dataUrl.replace(/^data:image\/jpeg;base64,/, ''));
      };
      img.src = imgSrc;
    });
  }

  function normalizeAISuggestions(list) {
    const validCats = new Set(['mamifero', 'ave', 'reptil', 'anfibio', 'marinho', 'inseto']);
    const validIucn = new Set(['LC', 'NT', 'VU', 'EN', 'CR', 'NE']);
    const validDiets = new Set(['herbivoro', 'carnivoro', 'onivoro', 'polinizador', 'detritivoro', 'nao_informado']);
    const validAct = new Set(['diurno', 'crepuscular', 'noturno', 'nao_informado']);

    return (Array.isArray(list) ? list : []).slice(0, 3).map((s) => ({
      name: capitalizeFirst(String(s.name || '').trim()),
      scientificName: String(s.scientificName || '').trim(),
      confidence: ['alta', 'media', 'baixa'].includes(String(s.confidence || '').toLowerCase())
        ? String(s.confidence).toLowerCase()
        : 'media',
      category: validCats.has(s.category) ? s.category : 'ave',
      conservation: validIucn.has(String(s.conservation || '').toUpperCase())
        ? String(s.conservation).toUpperCase()
        : 'NE',
      diet: validDiets.has(s.diet) ? s.diet : 'nao_informado',
      activityPeriod: validAct.has(s.activityPeriod) ? s.activityPeriod : 'nao_informado',
      habitat: String(s.habitat || '').trim(),
      reason: String(s.reason || '').trim()
    })).filter((s) => s.name);
  }

  const Species = {
    getAIConfig() {
      try {
        const raw = localStorage.getItem(AI_CONFIG_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return {
          proxyUrl: (parsed.proxyUrl || DEFAULT_AI_PROXY_URL || '').trim(),
          apiKey: (parsed.apiKey || '').trim(),
          autoIdentify: parsed.autoIdentify !== false
        };
      } catch {
        return { proxyUrl: DEFAULT_AI_PROXY_URL, apiKey: '', autoIdentify: true };
      }
    },

    saveAIConfig(cfg) {
      const clean = {
        proxyUrl: String(cfg.proxyUrl || '').trim().replace(/\/+$/, ''),
        apiKey: String(cfg.apiKey || '').trim(),
        autoIdentify: cfg.autoIdentify !== false
      };
      try {
        localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(clean));
      } catch {
        // Ignora
      }
      return clean;
    },

    isPhotoAIReady() {
      const cfg = this.getAIConfig();
      return !!(cfg.proxyUrl || cfg.apiKey);
    },

    async identifyFromPhoto(imgSrc, locationHint = 'Brasil') {
      const cfg = this.getAIConfig();
      if (!cfg.proxyUrl && !cfg.apiKey) {
        throw new Error('IA_NOT_CONFIGURED');
      }

      const imageBase64 = await downscaleImageToBase64(imgSrc, 1024);

      // Caminho A: Cloudflare Worker Proxy (sem expor chave no app!)
      if (cfg.proxyUrl) {
        const data = await fetchJSON(cfg.proxyUrl, 25000, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64,
            mimeType: 'image/jpeg',
            locationHint
          })
        });
        return {
          note: data.note || '',
          suggestions: normalizeAISuggestions(data.suggestions)
        };
      }

      // Caminho B: Chave pessoal gratuita do Google AI Studio (Gemini Flash)
      const prompt = [
        'Você é um biólogo especialista em fauna brasileira e mundial.',
        'Analise a foto enviada e sugira até 3 espécies de ANIMAIS mais prováveis.',
        `Contexto geográfico aproximado: ${locationHint || 'Brasil'}.`,
        'Se a foto não mostrar claramente um animal ou vestígio, retorne suggestions vazio e explique em note.',
        'Responda ESTRITAMENTE em JSON válido:',
        '{ "note": "", "suggestions": [{ "name": "Nome popular PT-BR", "scientificName": "Gênero espécie", "confidence": "alta"|"media"|"baixa", "category": "mamifero"|"ave"|"reptil"|"anfibio"|"marinho"|"inseto", "conservation": "LC"|"NT"|"VU"|"EN"|"CR"|"NE", "diet": "herbivoro"|"carnivoro"|"onivoro"|"polinizador"|"detritivoro"|"nao_informado", "activityPeriod": "diurno"|"crepuscular"|"noturno"|"nao_informado", "habitat": "habitat curto", "reason": "1 frase curta explicando a pista visual" }] }'
      ].join('\n');

      const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';
      const geminiData = await fetchJSON(geminiUrl, 25000, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cfg.apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: 'image/jpeg', data: imageBase64 } }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json'
          }
        })
      });

      const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      const parsed = JSON.parse(cleaned);
      return {
        note: parsed.note || '',
        suggestions: normalizeAISuggestions(parsed.suggestions)
      };
    },

    async searchTaxa(query) {
      const q = (query || '').trim();
      if (q.length < 2) return [];

      const params = new URLSearchParams({
        q,
        locale: 'pt-BR',
        preferred_place_id: String(BRAZIL_PLACE_ID),
        per_page: '12',
        is_active: 'true'
      });

      const data = await fetchJSON(`${INAT_API}/taxa/autocomplete?${params.toString()}`);
      const results = Array.isArray(data.results) ? data.results : [];

      return results
        .filter((t) => t && t.iconic_taxon_name && !NON_ANIMAL_ICONIC.has(t.iconic_taxon_name))
        .slice(0, 8)
        .map((t) => normalizeTaxon(t))
        .filter(Boolean);
    },

    async getSuggestedSpecies({ lat = null, lng = null, category = 'ave', radius = 40 } = {}) {
      const iconic = CATEGORY_TO_ICONIC[category] || 'Aves';
      const hasCoords =
        typeof lat === 'number' && !isNaN(lat) && typeof lng === 'number' && !isNaN(lng);

      const params = new URLSearchParams({
        iconic_taxa: iconic,
        locale: 'pt-BR',
        preferred_place_id: String(BRAZIL_PLACE_ID),
        per_page: '18',
        verifiable: 'true'
      });

      if (hasCoords) {
        params.set('lat', String(lat));
        params.set('lng', String(lng));
        params.set('radius', String(radius));
      } else {
        params.set('place_id', String(BRAZIL_PLACE_ID));
      }

      const data = await fetchJSON(
        `${INAT_API}/observations/species_counts?${params.toString()}`,
        12000
      );
      const results = Array.isArray(data.results) ? data.results : [];

      return results
        .map((item) => normalizeTaxon(item.taxon, item.count))
        .filter((item) => item && item.photo);
    },

    async getWikiSummary(scientificName, commonName) {
      const candidates = [scientificName, commonName]
        .map((s) => (s || '').trim())
        .filter(Boolean);

      for (const title of candidates) {
        try {
          const encoded = encodeURIComponent(title.replace(/\s+/g, '_'));
          const data = await fetchJSON(
            `https://pt.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
            8000
          );
          if (data && data.extract && data.type !== 'disambiguation') {
            return {
              title: data.title || title,
              extract: data.extract,
              url:
                (data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page) ||
                `https://pt.wikipedia.org/wiki/${encoded}`,
              thumbnail: data.thumbnail ? data.thumbnail.source : null
            };
          }
        } catch {
          // Tenta próximo candidato
        }
      }
      return null;
    }
  };

  window.FaunaLog.Species = Species;
})();
