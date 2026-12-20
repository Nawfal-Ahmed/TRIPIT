export const COUNTRY_CODES = {
  india: "in",
  japan: "jp",
  portugal: "pt",
  france: "fr",
  "united states": "us",
  usa: "us",
  italy: "it",
  spain: "es",
  thailand: "th",
  "united kingdom": "gb",
  uk: "gb",
  germany: "de",
  australia: "au",
  canada: "ca",
  switzerland: "ch",
  indonesia: "id",
  vietnam: "vn",
  greece: "gr",
  mexico: "mx",
  "south korea": "kr",
  singapore: "sg",
  netherlands: "nl",
  austria: "at",
  norway: "no",
  iceland: "is",
  "new zealand": "nz",
  brazil: "br",
  uae: "ae",
  "united arab emirates": "ae",
  malaysia: "my",
  "sri lanka": "lk",
  nepal: "np",
  turkey: "tr",
};

export const COUNTRY_REGIONS = {
  india: [
    { name: "Andhra Pradesh", type: "state" },
    { name: "Arunachal Pradesh", type: "state" },
    { name: "Assam", type: "state" },
    { name: "Bihar", type: "state" },
    { name: "Chhattisgarh", type: "state" },
    { name: "Goa", type: "state", hint: "Beaches & cafes" },
    { name: "Gujarat", type: "state" },
    { name: "Haryana", type: "state" },
    { name: "Himachal Pradesh", type: "state", hint: "Mountains & trails" },
    { name: "Jharkhand", type: "state" },
    { name: "Karnataka", type: "state", hint: "Bengaluru, Coorg & Hampi" },
    { name: "Kerala", type: "state", hint: "Backwaters & hills" },
    { name: "Madhya Pradesh", type: "state" },
    { name: "Maharashtra", type: "state", hint: "Mumbai & Western Ghats" },
    { name: "Manipur", type: "state" },
    { name: "Meghalaya", type: "state" },
    { name: "Mizoram", type: "state" },
    { name: "Nagaland", type: "state" },
    { name: "Odisha", type: "state" },
    { name: "Punjab", type: "state" },
    { name: "Rajasthan", type: "state", hint: "Forts & deserts" },
    { name: "Sikkim", type: "state" },
    { name: "Tamil Nadu", type: "state", hint: "Temples & coast" },
    { name: "Telangana", type: "state" },
    { name: "Tripura", type: "state" },
    { name: "Uttar Pradesh", type: "state", hint: "Agra & Varanasi" },
    { name: "Uttarakhand", type: "state", hint: "Rishikesh & peaks" },
    { name: "West Bengal", type: "state", hint: "Kolkata & Darjeeling" },
    { name: "Delhi", type: "region", hint: "Markets & monuments" },
    { name: "Ladakh", type: "region", hint: "High-altitude passes" },
    { name: "Jammu and Kashmir", type: "region" },
    { name: "Puducherry", type: "region", hint: "French quarter & coast" },
    { name: "Andaman and Nicobar Islands", type: "region" },
    { name: "Chandigarh", type: "region" },
    { name: "Bengaluru", type: "city", hint: "Karnataka" },
    { name: "Mumbai", type: "city", hint: "Maharashtra" },
    { name: "Jaipur", type: "city", hint: "Rajasthan" },
    { name: "Udaipur", type: "city", hint: "Rajasthan" },
    { name: "Jodhpur", type: "city", hint: "Rajasthan" },
    { name: "Jaisalmer", type: "city", hint: "Rajasthan" },
    { name: "Kochi", type: "city", hint: "Kerala" },
    { name: "Munnar", type: "city", hint: "Kerala" },
    { name: "Alleppey", type: "city", hint: "Kerala" },
    { name: "Mysuru", type: "city", hint: "Karnataka" },
    { name: "Hampi", type: "city", hint: "Karnataka" },
    { name: "Coorg", type: "city", hint: "Karnataka" },
    { name: "Gokarna", type: "city", hint: "Karnataka" },
    { name: "Ooty", type: "city", hint: "Tamil Nadu" },
    { name: "Chennai", type: "city", hint: "Tamil Nadu" },
    { name: "Madurai", type: "city", hint: "Tamil Nadu" },
    { name: "Hyderabad", type: "city", hint: "Telangana" },
    { name: "Kolkata", type: "city", hint: "West Bengal" },
    { name: "Darjeeling", type: "city", hint: "West Bengal" },
    { name: "Shimla", type: "city", hint: "Himachal Pradesh" },
    { name: "Manali", type: "city", hint: "Himachal Pradesh" },
    { name: "Dharamshala", type: "city", hint: "Himachal Pradesh" },
    { name: "Rishikesh", type: "city", hint: "Uttarakhand" },
    { name: "Nainital", type: "city", hint: "Uttarakhand" },
    { name: "Varanasi", type: "city", hint: "Uttar Pradesh" },
    { name: "Agra", type: "city", hint: "Uttar Pradesh" },
    { name: "Pune", type: "city", hint: "Maharashtra" },
    { name: "Lonavala", type: "city", hint: "Maharashtra" },
    { name: "Shillong", type: "city", hint: "Meghalaya" },
    { name: "Leh", type: "city", hint: "Ladakh" },
    { name: "Srinagar", type: "city", hint: "Jammu and Kashmir" },
  ],
  japan: [
    { name: "Tokyo", type: "state", hint: "City & food" },
    { name: "Kyoto", type: "state", hint: "Temples & gardens" },
    { name: "Osaka", type: "state", hint: "Street food & nightlife" },
    { name: "Hokkaido", type: "state", hint: "Nature & ramen" },
    { name: "Okinawa", type: "state", hint: "Beaches & islands" },
    { name: "Hiroshima", type: "state", hint: "History & Miyajima" },
    { name: "Nara", type: "state", hint: "Shrines & deer park" },
    { name: "Nagano", type: "state", hint: "Alps & onsen" },
    { name: "Fukuoka", type: "state", hint: "Yatai stalls & coast" },
    { name: "Kanagawa", type: "state", hint: "Yokohama & Kamakura" },
    { name: "Hakone", type: "city", hint: "Mt. Fuji views & onsen" },
    { name: "Kanazawa", type: "city", hint: "Ishikawa" },
    { name: "Sapporo", type: "city", hint: "Hokkaido" },
    { name: "Kobe", type: "city", hint: "Hyogo" },
    { name: "Takayama", type: "city", hint: "Gifu" },
    { name: "Nikko", type: "city", hint: "Tochigi" },
    { name: "Kamakura", type: "city", hint: "Kanagawa" },
  ],
  portugal: [
    { name: "Lisbon", type: "region", hint: "Alfama & Belém" },
    { name: "Porto & North", type: "region", hint: "Wine & riverfront" },
    { name: "Porto", type: "city", hint: "Ribeira & wine" },
    { name: "Algarve", type: "region", hint: "Sea caves & beaches" },
    { name: "Sintra & Cascais", type: "region", hint: "Palaces & coast" },
    { name: "Sintra", type: "city" },
    { name: "Alentejo", type: "region", hint: "Vineyards & plains" },
    { name: "Madeira", type: "region", hint: "Volcanic trails" },
    { name: "Azores", type: "region", hint: "Crater lakes" },
    { name: "Coimbra", type: "region", hint: "Historic university" },
    { name: "Faro", type: "city", hint: "Algarve" },
    { name: "Lagos", type: "city", hint: "Algarve" },
    { name: "Évora", type: "city", hint: "Alentejo" },
    { name: "Braga", type: "city", hint: "North" },
    { name: "Aveiro", type: "city", hint: "Canals & tiles" },
  ],
  france: [
    { name: "Île-de-France (Paris)", type: "region", hint: "Museums & bistros" },
    { name: "Paris", type: "city" },
    { name: "Provence-Alpes-Côte d'Azur", type: "region", hint: "Nice & lavender" },
    { name: "Provence", type: "region" },
    { name: "Nice", type: "city", hint: "French Riviera" },
    { name: "Marseille", type: "city", hint: "Provence" },
    { name: "Normandy", type: "region", hint: "Coast & Mont-Saint-Michel" },
    { name: "Loire Valley", type: "region", hint: "Châteaux & wine" },
    { name: "Auvergne-Rhône-Alpes", type: "region", hint: "Lyon & French Alps" },
    { name: "Lyon", type: "city", hint: "Food capital" },
    { name: "Chamonix", type: "city", hint: "French Alps" },
    { name: "Nouvelle-Aquitaine", type: "region", hint: "Bordeaux & coast" },
    { name: "Bordeaux", type: "city", hint: "Wine & architecture" },
    { name: "Alsace (Grand Est)", type: "region", hint: "Storybook towns" },
    { name: "Strasbourg", type: "city", hint: "Alsace" },
    { name: "Colmar", type: "city", hint: "Alsace" },
    { name: "Brittany", type: "region", hint: "Rugged coastline" },
    { name: "Corsica", type: "region", hint: "Mediterranean island" },
  ],
  "united states": [
    { name: "California", type: "state", hint: "SF, LA & Big Sur" },
    { name: "New York", type: "state", hint: "NYC & Hudson Valley" },
    { name: "Florida", type: "state", hint: "Miami & Keys" },
    { name: "Hawaii", type: "state", hint: "Volcanoes & surf" },
    { name: "Colorado", type: "state", hint: "Rockies & Denver" },
    { name: "Utah", type: "state", hint: "National parks" },
    { name: "Massachusetts", type: "state", hint: "Boston & Cape Cod" },
    { name: "Washington", type: "state", hint: "Seattle & Pacific NW" },
    { name: "Texas", type: "state", hint: "Austin & BBQ" },
    { name: "Arizona", type: "state", hint: "Grand Canyon & Sedona" },
    { name: "Oregon", type: "state", hint: "Portland & coast" },
    { name: "Illinois", type: "state", hint: "Chicago" },
    { name: "Nevada", type: "state", hint: "Las Vegas & Tahoe" },
    { name: "Louisiana", type: "state", hint: "New Orleans" },
    { name: "Tennessee", type: "state", hint: "Nashville & Smokies" },
    { name: "Wyoming", type: "state", hint: "Yellowstone" },
    { name: "San Francisco", type: "city", hint: "California" },
    { name: "Los Angeles", type: "city", hint: "California" },
    { name: "Seattle", type: "city", hint: "Washington" },
    { name: "Chicago", type: "city", hint: "Illinois" },
    { name: "Boston", type: "city", hint: "Massachusetts" },
    { name: "Miami", type: "city", hint: "Florida" },
    { name: "Austin", type: "city", hint: "Texas" },
    { name: "New Orleans", type: "city", hint: "Louisiana" },
  ],
  italy: [
    { name: "Lazio (Rome)", type: "region", hint: "Ancient history" },
    { name: "Rome", type: "city" },
    { name: "Tuscany", type: "region", hint: "Florence & vineyards" },
    { name: "Florence", type: "city", hint: "Tuscany" },
    { name: "Veneto", type: "region", hint: "Venice & Verona" },
    { name: "Venice", type: "city", hint: "Veneto" },
    { name: "Lombardy", type: "region", hint: "Milan & Lake Como" },
    { name: "Milan", type: "city", hint: "Lombardy" },
    { name: "Campania", type: "region", hint: "Naples & Amalfi Coast" },
    { name: "Naples", type: "city", hint: "Campania" },
    { name: "Amalfi Coast", type: "region", hint: "Campania" },
    { name: "Sicily", type: "region", hint: "Island food & ruins" },
    { name: "Liguria", type: "region", hint: "Cinque Terre" },
    { name: "Emilia-Romagna", type: "region", hint: "Bologna food capital" },
    { name: "Puglia", type: "region", hint: "Whitewashed towns" },
  ],
  spain: [
    { name: "Catalonia (Barcelona)", type: "region", hint: "Architecture & sea" },
    { name: "Barcelona", type: "city" },
    { name: "Madrid", type: "region", hint: "Museums & nightlife" },
    { name: "Andalusia", type: "region", hint: "Seville & Granada" },
    { name: "Seville", type: "city" },
    { name: "Granada", type: "city" },
    { name: "Basque Country", type: "region", hint: "San Sebastián pintxos" },
    { name: "Valencia", type: "region", hint: "Paella & beaches" },
    { name: "Balearic Islands", type: "region", hint: "Mallorca & Menorca" },
  ],
  thailand: [
    { name: "Bangkok", type: "region", hint: "Street food & temples" },
    { name: "Chiang Mai", type: "region", hint: "Mountains & markets" },
    { name: "Phuket", type: "region", hint: "Island beaches" },
    { name: "Krabi", type: "region", hint: "Limestone cliffs" },
    { name: "Surat Thani", type: "region", hint: "Koh Samui & Tao" },
    { name: "Ayutthaya", type: "region", hint: "Ancient ruins" },
    { name: "Chiang Rai", type: "region" },
  ],
  "united kingdom": [
    { name: "London", type: "region", hint: "Museums & markets" },
    { name: "Scotland", type: "region", hint: "Edinburgh & Highlands" },
    { name: "Edinburgh", type: "city", hint: "Scotland" },
    { name: "England (South West)", type: "region", hint: "Cornwall & Bath" },
    { name: "Cornwall", type: "region" },
    { name: "Bath", type: "city" },
    { name: "Oxford", type: "city" },
    { name: "Cambridge", type: "city" },
    { name: "England (North)", type: "region", hint: "York & Lake District" },
    { name: "Wales", type: "region", hint: "Castles & Snowdonia" },
    { name: "Northern Ireland", type: "region", hint: "Giant's Causeway" },
  ],
};

function normalize(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

export function similarityScore(query, candidate) {
  const q = normalize(query);
  const c = normalize(candidate);
  if (!q || !c) return 0;
  if (q === c) return 1;
  if (c.startsWith(q)) return 0.94;
  if (c.includes(q)) return 0.86;
  const fullDist = editDistance(q, c);
  let best = 1 - fullDist / Math.max(q.length, c.length);
  for (const w of c.split(" ")) {
    if (w.length < 3) continue;
    if (w.startsWith(q)) best = Math.max(best, 0.9);
    else {
      const d = editDistance(q, w);
      best = Math.max(best, (1 - d / Math.max(q.length, w.length)) * 0.95);
    }
  }
  return Math.max(0, Math.min(1, best));
}

export function getCountryCode(country) {
  return COUNTRY_CODES[normalize(country)] ?? null;
}

export function searchLocalRegions(country, query, limit = 6) {
  const list = COUNTRY_REGIONS[normalize(country)] ?? [];
  const q = normalize(query);
  if (!q) {
    return list.slice(0, limit).map((item) => ({
      name: item.name,
      type: item.type,
      hint: item.hint,
      score: 1,
      matchType: "suggested",
      verifiedBy: "catalog",
    }));
  }
  return list
    .map((item) => {
      const score = similarityScore(q, item.name);
      const normName = normalize(item.name);
      return {
        name: item.name,
        type: item.type,
        hint: item.hint,
        score,
        matchType:
          normName === q
            ? "exact"
            : normName.startsWith(q) || normName.includes(q)
            ? "prefix"
            : "fuzzy",
        verifiedBy: "catalog",
      };
    })
    .filter((r) => r.score >= 0.48)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function isKnownInOtherCountry(query, currentCountry) {
  const q = normalize(query);
  const currKey = normalize(currentCountry);
  if (q.length < 3) return null;
  for (const [countryKey, entries] of Object.entries(COUNTRY_REGIONS)) {
    if (countryKey === currKey) continue;
    for (const entry of entries) {
      if (normalize(entry.name) === q) {
        return countryKey.replace(/\b\w/g, (ch) => ch.toUpperCase());
      }
    }
  }
  return null;
}
