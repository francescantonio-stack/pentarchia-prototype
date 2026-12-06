/** Icone segnaposto per le illustrazioni (l'arte originale arrivera con il set definitivo). */
export const ICONE: Record<string, string> = {
  "dom-fucina": "🌋",
  "dom-conca": "🌊",
  "fia-scintilla-ardita": "✨",
  "fia-cursore-fucina": "🏃",
  "fia-predone-calanchi": "🪓",
  "fia-tizzone-latrante": "🐕",
  "fia-dardo-brace": "☄️",
  "fia-slancio-furioso": "💢",
  "fia-banditore-falo": "📯",
  "fia-giavellotto-incandescente": "🔱",
  "fia-furia-scorticante": "🐗",
  "fia-assalto-concorde": "⚔️",
  "fia-cinerea-domatrice-roghi": "👩‍🚒",
  "fia-titano-scoria": "🗿",
  "mar-vedetta-risacca": "🔭",
  "mar-anguilla-spettrale": "🐍",
  "mar-archivista-conca": "📚",
  "mar-sentinella-corallo": "🪸",
  "mar-riflusso": "↩️",
  "mar-intuizione-profonda": "👁️",
  "mar-ostacolo-bruma": "🌫️",
  "mar-diniego-marino": "🚫",
  "mar-presa-abisso": "🦑",
  "mar-evocazione-schiuma": "🫧",
  "mar-faro-sommerso": "🗼",
  "mar-naia-custode-faro": "🧜‍♀️",
  "mar-leviatano-crepuscolo": "🐋",
  "tok-spirito-acqua": "💧",
};

export const COLORE_FAZIONE: Record<string, string> = {
  alba: "#ffcc4d",
  marea: "#38bdff",
  velo: "#b06cff",
  fiamma: "#ff4d3d",
  selva: "#3ee08f",
  inerte: "#9aa4b2",
};

export const SIGILLO: Record<string, string> = {
  alba: "☀",
  marea: "≈",
  velo: "☾",
  fiamma: "▲",
  selva: "✿",
};

export const NOME_TIPO: Record<string, string> = {
  dominio: "Dominio",
  unita: "Unità",
  reliquia: "Reliquia",
  suggello: "Suggello",
  rituale: "Rituale",
  reazione: "Reazione",
};

export const NOME_PAROLA: Record<string, string> = {
  sovrastare: "Sovrastare",
  altitudine: "Altitudine",
  allerta: "Allerta",
  impeto: "Impeto",
  colpoAnticipato: "Colpo anticipato",
  doppioColpo: "Doppio colpo",
  oltrepassare: "Oltrepassare",
  colpoFatale: "Colpo fatale",
  trasfusione: "Trasfusione",
  schermo: "Schermo",
  presidio: "Presidio",
  infrangibile: "Infrangibile",
  prontezza: "Prontezza",
  doppioIntercetto: "Doppio intercetto",
};

export const SPIEGA_PAROLA: Record<string, string> = {
  sovrastare: "Può essere intercettata solo da unità con Sovrastare o Altitudine.",
  altitudine: "Può intercettare unità con Sovrastare.",
  allerta: "Non si impegna quando assale.",
  impeto: "Può assalire nel turno in cui entra in campo.",
  colpoAnticipato: "Infligge il danno dello scontro prima delle unità senza questa qualità.",
  doppioColpo: "Infligge danno sia nel passo anticipato sia in quello ordinario.",
  oltrepassare: "Il danno oltre il letale per chi intercetta va al giocatore assalito.",
  colpoFatale: "Qualsiasi danno inflitto a un'unità basta ad annientarla.",
  trasfusione: "Il danno inflitto fa guadagnare altrettanta vitalità.",
  schermo: "L'avversario non può designarla come bersaglio.",
  presidio: "Non può assalire.",
  infrangibile: "Non viene annientata da effetti o danno letale.",
  prontezza: "Si può proferire in qualsiasi momento in cui si ha il diritto di azione.",
  doppioIntercetto: "Può essere intercettata solo da due o più unità.",
};
