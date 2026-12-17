/* =========================================================
   FaunaLog Escola — Metadados de Ciências/Biologia e Exemplos
   ========================================================= */

window.FaunaLog = window.FaunaLog || {};

window.FaunaLog.Meta = {
  categories: [
    { id: 'mamifero', label: 'Mamíferos', emoji: '🐆', color: '#b45309' },
    { id: 'ave', label: 'Aves', emoji: '🦜', color: '#0f766e' },
    { id: 'reptil', label: 'Répteis', emoji: '🐊', color: '#4d7c0f' },
    { id: 'anfibio', label: 'Anfíbios', emoji: '🐸', color: '#15803d' },
    { id: 'marinho', label: 'Peixes & Aquáticos', emoji: '🐋', color: '#0369a1' },
    { id: 'inseto', label: 'Insetos & Aracnídeos', emoji: '🦋', color: '#7e22ce' }
  ],

  contexts: [
    { id: 'escola', label: 'Pátio / Escola', short: 'Escola', emoji: '🏫' },
    { id: 'casa', label: 'Em casa / Quintal', short: 'Em casa', emoji: '🏡' },
    { id: 'parque', label: 'Parque / Cidade', short: 'Parque', emoji: '🌳' },
    { id: 'trilha', label: 'Saída de Campo / Trilha', short: 'Campo', emoji: '🥾' },
    { id: 'viagem', label: 'Viagem', short: 'Viagem', emoji: '✈️' }
  ],

  albumTypes: [
    { id: 'aula', label: 'Aula / Atividade Escolar', emoji: '🏫' },
    { id: 'campo', label: 'Saída de Campo / Excursão', emoji: '🥾' },
    { id: 'cotidiano', label: 'Pátio / Quintal', emoji: '🏡' },
    { id: 'parque', label: 'Parque / Reserva', emoji: '🌳' },
    { id: 'tema', label: 'Projeto de Ciências', emoji: '🔬' }
  ],

  diets: [
    { id: 'nao_informado', label: 'Não observado / Não sei', short: 'Não informado', emoji: '❔' },
    { id: 'herbivoro', label: 'Herbívoro (plantas/frutos)', short: 'Herbívoro', emoji: '🌿' },
    { id: 'carnivoro', label: 'Carnívoro / Predador', short: 'Carnívoro', emoji: '🥩' },
    { id: 'onivoro', label: 'Onívoro (plantas e animais)', short: 'Onívoro', emoji: '🍽️' },
    { id: 'polinizador', label: 'Polinizador / Nectarívoro', short: 'Polinizador', emoji: '🌸' },
    { id: 'detritivoro', label: 'Detritívoro / Decompositor', short: 'Detritívoro', emoji: '🍂' }
  ],

  evidences: [
    { id: 'avistamento', label: 'Animal avistado', short: 'Avistado', emoji: '👀' },
    { id: 'pegada', label: 'Pegada / Rastro', short: 'Pegada', emoji: '🐾' },
    { id: 'ninho', label: 'Ninho / Toca / Teia', short: 'Ninho/Toca', emoji: '🪹' },
    { id: 'pena_muda', label: 'Pena / Pele / Casca', short: 'Vestígio', emoji: '🪶' },
    { id: 'som', label: 'Som / Canto ouvido', short: 'Som/Canto', emoji: '🎵' }
  ],

  activityPeriods: [
    { id: 'nao_informado', label: 'Não informado', emoji: '🕒' },
    { id: 'diurno', label: 'Diurno (dia)', emoji: '☀️' },
    { id: 'crepuscular', label: 'Crepuscular (amanhecer/entardecer)', emoji: '🌅' },
    { id: 'noturno', label: 'Noturno (noite)', emoji: '🌙' }
  ],

  rarities: {
    comum: { label: 'Comum', rank: 1 },
    incomum: { label: 'Incomum', rank: 2 },
    raro: { label: 'Raro', rank: 3 },
    epico: { label: 'Épico', rank: 4 }
  },

  conservation: {
    NE: 'Não avaliado (NE)',
    LC: 'Pouco preocupante (LC)',
    NT: 'Quase ameaçada (NT)',
    VU: 'Vulnerável (VU)',
    EN: 'Em perigo (EN)',
    CR: 'Criticamente em perigo (CR)'
  },

  getCategory(id) {
    return this.categories.find(c => c.id === id) || this.categories[0];
  },

  getContext(id) {
    return this.contexts.find(c => c.id === id) || this.contexts[0];
  },

  getAlbumType(id) {
    return this.albumTypes.find(t => t.id === id) || this.albumTypes[0];
  },

  getDiet(id) {
    return this.diets.find(d => d.id === id) || this.diets[0];
  },

  getEvidence(id) {
    return this.evidences.find(e => e.id === id) || this.evidences[0];
  },

  getActivityPeriod(id) {
    return this.activityPeriods.find(a => a.id === id) || this.activityPeriods[0];
  },

  evaluateBadges(sightings) {
    const list = sightings || [];
    const uniqueSpecies = new Set(
      list.map((s) => ((s.scientificName || s.name || '').trim().toLowerCase())).filter(Boolean)
    );
    const uniqueBirds = new Set(
      list
        .filter((s) => s.category === 'ave')
        .map((s) => ((s.scientificName || s.name || '').trim().toLowerCase()))
        .filter(Boolean)
    );
    const pollinatorsOrInsects = list.filter(
      (s) => s.diet === 'polinizador' || s.category === 'inseto'
    ).length;
    const indirectEvidences = list.filter(
      (s) => s.evidence && s.evidence !== 'avistamento'
    ).length;
    const uniqueGroups = new Set(list.map((s) => s.category).filter(Boolean)).size;
    const threatened = list.filter((s) => ['VU', 'EN', 'CR'].includes(s.conservation)).length;
    const withGPS = list.filter(
      (s) => typeof s.lat === 'number' && !isNaN(s.lat) && typeof s.lng === 'number' && !isNaN(s.lng)
    ).length;

    const defs = [
      {
        id: 'first',
        emoji: '🌱',
        title: 'Primeiro Registro',
        desc: 'Registrar o primeiro animal no diário de campo',
        current: list.length,
        target: 1
      },
      {
        id: 'birds',
        emoji: '🦜',
        title: 'Ornitólogo Mirim',
        desc: 'Identificar 3 espécies diferentes de aves',
        current: uniqueBirds.size,
        target: 3
      },
      {
        id: 'pollinators',
        emoji: '🌸',
        title: 'Guardião dos Polinizadores',
        desc: 'Registrar um inseto ou animal polinizador',
        current: pollinatorsOrInsects,
        target: 1
      },
      {
        id: 'detective',
        emoji: '🔎',
        title: 'Detetive da Natureza',
        desc: 'Registrar uma evidência indireta (pegada, ninho, pena ou som)',
        current: indirectEvidences,
        target: 1
      },
      {
        id: 'ecologist',
        emoji: '🌿',
        title: 'Ecólogo de Campo',
        desc: 'Observar animais de 3 grupos taxonômicos diferentes',
        current: uniqueGroups,
        target: 3
      },
      {
        id: 'guardian',
        emoji: '🛡️',
        title: 'Defensor da Fauna',
        desc: 'Registrar uma espécie ameaçada (VU, EN ou CR)',
        current: threatened,
        target: 1
      },
      {
        id: 'cartographer',
        emoji: '🗺️',
        title: 'Cartógrafo Naturalista',
        desc: 'Mapear 3 ou mais registros com coordenadas GPS',
        current: withGPS,
        target: 3
      },
      {
        id: 'scientist',
        emoji: '🎓',
        title: 'Cientista da Turma',
        desc: 'Alcançar 8 espécies únicas na Lista de Vida',
        current: uniqueSpecies.size,
        target: 8
      }
    ];

    return defs.map((b) => ({
      ...b,
      unlocked: b.current >= b.target,
      pct: Math.min(100, Math.round((b.current / b.target) * 100))
    }));
  }
};

window.FaunaLog.Seed = {
  trips: [],
  sightings: []
};
