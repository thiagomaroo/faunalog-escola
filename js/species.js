/* =========================================================
   FaunaLog — Guia Inteligente de Espécies (Sem Burocracia)
   Usa API pública gratuita do iNaturalist + Wikipédia PT-BR
   (zero cadastro, zero chave de API)
   ========================================================= */

window.FaunaLog = window.FaunaLog || {};

(function () {
  const INAT_API = 'https://api.inaturalist.org/v1';
  const BRAZIL_PLACE_ID = 6878;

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
    if (!iconicName) return 'outro';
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

  async function fetchJSON(url, timeoutMs = 10000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  const Species = {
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
        per_page: '14',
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
        .filter((item) => item && item.photo)
        .slice(0, 10);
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
          // Tenta o próximo candidato
        }
      }
      return null;
    }
  };

  window.FaunaLog.Species = Species;
})();
