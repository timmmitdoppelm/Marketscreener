export const DEFAULT_THEMES = {
  "Halbleiter": ["NVDA", "AVGO", "AMD", "MU", "AMAT", "LRCX", "KLAC", "TSM", "QCOM"],
  "KI-Infrastruktur": ["ANET", "SMCI", "VRT", "DELL", "PLTR"],
  "Cybersecurity": ["CRWD", "PANW", "ZS", "FTNT", "NET"],
  "Software / SaaS": ["MSFT", "ADBE", "NOW", "SNOW", "DDOG", "CRM", "INTU"],
  "Internet / Konsum": ["AMZN", "META", "NFLX", "MELI", "BKNG", "UBER", "SHOP"],
  "Biotech": ["VRTX", "REGN", "GILD", "AMGN", "MRNA"],
  "Energie / Solar": ["ENPH", "FSLR", "CEG", "VST"],
  "Krypto / Fintech": ["COIN", "HOOD", "MSTR", "AFRM", "SOFI", "PYPL"],
  "Raumfahrt / Quanten": ["RKLB", "IONQ", "ASTS", "RGTI", "LUNR"],
  "Nuklear / Versorger": ["OKLO", "SMR", "NNE", "GEV"],
  "Industrie / Defense": ["AXON", "GE", "RTX", "LMT", "HWM", "TDG"],
  "Medtech": ["ISRG", "DXCM", "PODD", "TMDX"]
};

export function themeFor(ticker, themes = DEFAULT_THEMES) {
  for (const [name, list] of Object.entries(themes)) if (list.includes(ticker)) return name;
  return "";
}
