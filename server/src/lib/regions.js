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
    { name: "Andhra Pradesh", type: "state", hubCity: "Visakhapatnam", lat: 17.6868, lng: 83.2185 },
    { name: "Arunachal Pradesh", type: "state", hubCity: "Itanagar", lat: 27.0844, lng: 93.6053 },
    { name: "Assam", type: "state", hubCity: "Guwahati", lat: 26.1445, lng: 91.7362 },
    { name: "Bihar", type: "state", hubCity: "Patna", lat: 25.5941, lng: 85.1376 },
    { name: "Chhattisgarh", type: "state", hubCity: "Raipur", lat: 21.2514, lng: 81.6296 },
    { name: "Goa", type: "state", hint: "Beaches & cafes", hubCity: "Panaji", lat: 15.4909, lng: 73.8278 },
    { name: "Gujarat", type: "state", hubCity: "Ahmedabad", lat: 23.0225, lng: 72.5714 },
    { name: "Haryana", type: "state", hubCity: "Gurugram", lat: 28.4595, lng: 77.0266 },
    { name: "Himachal Pradesh", type: "state", hint: "Mountains & trails", hubCity: "Shimla", lat: 31.1048, lng: 77.1734 },
    { name: "Jharkhand", type: "state", hubCity: "Ranchi", lat: 23.3441, lng: 85.3096 },
    { name: "Karnataka", type: "state", hint: "Bengaluru, Coorg & Hampi", hubCity: "Bengaluru", lat: 12.9716, lng: 77.5946 },
    { name: "Kerala", type: "state", hint: "Backwaters & hills", hubCity: "Kochi", lat: 9.9312, lng: 76.2673 },
    { name: "Madhya Pradesh", type: "state", hubCity: "Bhopal", lat: 23.2599, lng: 77.4126 },
    { name: "Maharashtra", type: "state", hint: "Mumbai & Western Ghats", hubCity: "Mumbai", lat: 19.076, lng: 72.8777 },
    { name: "Manipur", type: "state", hubCity: "Imphal", lat: 24.817, lng: 93.9368 },
    { name: "Meghalaya", type: "state", hubCity: "Shillong", lat: 25.5788, lng: 91.8933 },
    { name: "Mizoram", type: "state", hubCity: "Aizawl", lat: 23.7271, lng: 92.7176 },
    { name: "Nagaland", type: "state", hubCity: "Kohima", lat: 25.6751, lng: 94.1086 },
    { name: "Odisha", type: "state", hubCity: "Bhubaneswar", lat: 20.2961, lng: 85.8245 },
    { name: "Punjab", type: "state", hubCity: "Amritsar", lat: 31.634, lng: 74.8723 },
    { name: "Rajasthan", type: "state", hint: "Forts & deserts", hubCity: "Jaipur", lat: 26.9124, lng: 75.7873 },
    { name: "Sikkim", type: "state", hubCity: "Gangtok", lat: 27.3389, lng: 88.6065 },
    { name: "Tamil Nadu", type: "state", hint: "Temples & coast", hubCity: "Chennai", lat: 13.0827, lng: 80.2707 },
    { name: "Telangana", type: "state", hubCity: "Hyderabad", lat: 17.385, lng: 78.4867 },
    { name: "Tripura", type: "state", hubCity: "Agartala", lat: 23.8315, lng: 91.2868 },
    { name: "Uttar Pradesh", type: "state", hint: "Agra & Varanasi", hubCity: "Agra", lat: 27.1767, lng: 78.0081 },
    { name: "Uttarakhand", type: "state", hint: "Rishikesh & peaks", hubCity: "Rishikesh", lat: 30.0869, lng: 78.2676 },
    { name: "West Bengal", type: "state", hint: "Kolkata & Darjeeling", hubCity: "Kolkata", lat: 22.5726, lng: 88.3639 },
    { name: "Delhi", type: "region", hint: "Markets & monuments", hubCity: "New Delhi", lat: 28.6139, lng: 77.209 },
    { name: "Ladakh", type: "region", hint: "High-altitude passes", hubCity: "Leh", lat: 34.1526, lng: 77.5771 },
    { name: "Jammu and Kashmir", type: "region", hubCity: "Srinagar", lat: 34.0837, lng: 74.7973 },
    { name: "Puducherry", type: "region", hint: "French quarter & coast", hubCity: "Puducherry", lat: 11.9416, lng: 79.8083 },
    { name: "Andaman and Nicobar Islands", type: "region", hubCity: "Port Blair", lat: 11.6234, lng: 92.7265 },
    { name: "Chandigarh", type: "region", hubCity: "Chandigarh", lat: 30.7333, lng: 76.7794 },
    { name: "Bengaluru", type: "city", hint: "Karnataka", hubCity: "Bengaluru", lat: 12.9716, lng: 77.5946 },
    { name: "Mumbai", type: "city", hint: "Maharashtra", hubCity: "Mumbai", lat: 19.076, lng: 72.8777 },
    { name: "Jaipur", type: "city", hint: "Rajasthan", hubCity: "Jaipur", lat: 26.9124, lng: 75.7873 },
    { name: "Udaipur", type: "city", hint: "Rajasthan", hubCity: "Udaipur", lat: 24.5854, lng: 73.7125 },
    { name: "Jodhpur", type: "city", hint: "Rajasthan", hubCity: "Jodhpur", lat: 26.2389, lng: 73.0243 },
    { name: "Jaisalmer", type: "city", hint: "Rajasthan", hubCity: "Jaisalmer", lat: 26.9157, lng: 70.9083 },
    { name: "Kochi", type: "city", hint: "Kerala", hubCity: "Kochi", lat: 9.9312, lng: 76.2673 },
    { name: "Munnar", type: "city", hint: "Kerala", hubCity: "Munnar", lat: 10.0889, lng: 77.0595 },
    { name: "Alleppey", type: "city", hint: "Kerala", hubCity: "Alappuzha", lat: 9.4981, lng: 76.3388 },
    { name: "Mysuru", type: "city", hint: "Karnataka", hubCity: "Mysuru", lat: 12.2958, lng: 76.6394 },
    { name: "Hampi", type: "city", hint: "Karnataka", hubCity: "Hampi", lat: 15.335, lng: 76.46 },
    { name: "Coorg", type: "city", hint: "Karnataka", hubCity: "Madikeri", lat: 12.4244, lng: 75.7382 },
    { name: "Gokarna", type: "city", hint: "Karnataka", hubCity: "Gokarna", lat: 14.5479, lng: 74.3188 },
    { name: "Ooty", type: "city", hint: "Tamil Nadu", hubCity: "Ooty", lat: 11.4102, lng: 76.695 },
    { name: "Chennai", type: "city", hint: "Tamil Nadu", hubCity: "Chennai", lat: 13.0827, lng: 80.2707 },
    { name: "Madurai", type: "city", hint: "Tamil Nadu", hubCity: "Madurai", lat: 9.9252, lng: 78.1198 },
    { name: "Hyderabad", type: "city", hint: "Telangana", hubCity: "Hyderabad", lat: 17.385, lng: 78.4867 },
    { name: "Kolkata", type: "city", hint: "West Bengal", hubCity: "Kolkata", lat: 22.5726, lng: 88.3639 },
    { name: "Darjeeling", type: "city", hint: "West Bengal", hubCity: "Darjeeling", lat: 27.041, lng: 88.2663 },
    { name: "Shimla", type: "city", hint: "Himachal Pradesh", hubCity: "Shimla", lat: 31.1048, lng: 77.1734 },
    { name: "Manali", type: "city", hint: "Himachal Pradesh", hubCity: "Manali", lat: 32.2432, lng: 77.1892 },
    { name: "Dharamshala", type: "city", hint: "Himachal Pradesh", hubCity: "Dharamshala", lat: 32.219, lng: 76.3234 },
    { name: "Rishikesh", type: "city", hint: "Uttarakhand", hubCity: "Rishikesh", lat: 30.0869, lng: 78.2676 },
    { name: "Nainital", type: "city", hint: "Uttarakhand", hubCity: "Nainital", lat: 29.3919, lng: 79.4542 },
    { name: "Varanasi", type: "city", hint: "Uttar Pradesh", hubCity: "Varanasi", lat: 25.3176, lng: 82.9739 },
    { name: "Agra", type: "city", hint: "Uttar Pradesh", hubCity: "Agra", lat: 27.1767, lng: 78.0081 },
    { name: "Pune", type: "city", hint: "Maharashtra", hubCity: "Pune", lat: 18.5204, lng: 73.8567 },
    { name: "Lonavala", type: "city", hint: "Maharashtra", hubCity: "Lonavala", lat: 18.7557, lng: 73.4091 },
    { name: "Shillong", type: "city", hint: "Meghalaya", hubCity: "Shillong", lat: 25.5788, lng: 91.8933 },
    { name: "Leh", type: "city", hint: "Ladakh", hubCity: "Leh", lat: 34.1526, lng: 77.5771 },
    { name: "Srinagar", type: "city", hint: "Jammu and Kashmir", hubCity: "Srinagar", lat: 34.0837, lng: 74.7973 },
  ],
  japan: [
    { name: "Tokyo", type: "state", hint: "City & food", hubCity: "Tokyo", lat: 35.6762, lng: 139.6503 },
    { name: "Kyoto", type: "state", hint: "Temples & gardens", hubCity: "Kyoto", lat: 35.0116, lng: 135.7681 },
    { name: "Osaka", type: "state", hint: "Street food & nightlife", hubCity: "Osaka", lat: 34.6937, lng: 135.5023 },
    { name: "Hokkaido", type: "state", hint: "Nature & ramen", hubCity: "Sapporo", lat: 43.0618, lng: 141.3545 },
    { name: "Okinawa", type: "state", hint: "Beaches & islands", hubCity: "Naha", lat: 26.2124, lng: 127.6809 },
    { name: "Hiroshima", type: "state", hint: "History & Miyajima", hubCity: "Hiroshima", lat: 34.3853, lng: 132.4553 },
    { name: "Nara", type: "state", hint: "Shrines & deer park", hubCity: "Nara", lat: 34.6851, lng: 135.8048 },
    { name: "Nagano", type: "state", hint: "Alps & onsen", hubCity: "Nagano", lat: 36.6485, lng: 138.1942 },
    { name: "Fukuoka", type: "state", hint: "Yatai stalls & coast", hubCity: "Fukuoka", lat: 33.5902, lng: 130.4017 },
    { name: "Kanagawa", type: "state", hint: "Yokohama & Kamakura", hubCity: "Yokohama", lat: 35.4437, lng: 139.638 },
    { name: "Hakone", type: "city", hint: "Mt. Fuji views & onsen", hubCity: "Hakone", lat: 35.2324, lng: 139.1069 },
    { name: "Kanazawa", type: "city", hint: "Ishikawa", hubCity: "Kanazawa", lat: 36.5613, lng: 136.6562 },
    { name: "Sapporo", type: "city", hint: "Hokkaido", hubCity: "Sapporo", lat: 43.0618, lng: 141.3545 },
    { name: "Kobe", type: "city", hint: "Hyogo", hubCity: "Kobe", lat: 34.6901, lng: 135.1955 },
    { name: "Takayama", type: "city", hint: "Gifu", hubCity: "Takayama", lat: 36.1461, lng: 137.2522 },
    { name: "Nikko", type: "city", hint: "Tochigi", hubCity: "Nikko", lat: 36.7199, lng: 139.6982 },
    { name: "Kamakura", type: "city", hint: "Kanagawa", hubCity: "Kamakura", lat: 35.3192, lng: 139.5467 },
  ],
  portugal: [
    { name: "Lisbon", type: "region", hint: "Alfama & Belém", hubCity: "Lisbon", lat: 38.7223, lng: -9.1393 },
    { name: "Porto & North", type: "region", hint: "Wine & riverfront", hubCity: "Porto", lat: 41.1579, lng: -8.6291 },
    { name: "Porto", type: "city", hint: "Ribeira & wine", hubCity: "Porto", lat: 41.1579, lng: -8.6291 },
    { name: "Algarve", type: "region", hint: "Sea caves & beaches", hubCity: "Faro", lat: 37.0194, lng: -7.9322 },
    { name: "Sintra & Cascais", type: "region", hint: "Palaces & coast", hubCity: "Sintra", lat: 38.7979, lng: -9.3906 },
    { name: "Sintra", type: "city", hubCity: "Sintra", lat: 38.7979, lng: -9.3906 },
    { name: "Alentejo", type: "region", hint: "Vineyards & plains", hubCity: "Évora", lat: 38.5667, lng: -7.9 },
    { name: "Madeira", type: "region", hint: "Volcanic trails", hubCity: "Funchal", lat: 32.6669, lng: -16.9241 },
    { name: "Azores", type: "region", hint: "Crater lakes", hubCity: "Ponta Delgada", lat: 37.7412, lng: -25.6756 },
    { name: "Coimbra", type: "region", hint: "Historic university", hubCity: "Coimbra", lat: 40.2033, lng: -8.4103 },
    { name: "Faro", type: "city", hint: "Algarve", hubCity: "Faro", lat: 37.0194, lng: -7.9322 },
    { name: "Lagos", type: "city", hint: "Algarve", hubCity: "Lagos", lat: 37.1028, lng: -8.673 },
    { name: "Évora", type: "city", hint: "Alentejo", hubCity: "Évora", lat: 38.5667, lng: -7.9 },
    { name: "Braga", type: "city", hint: "North", hubCity: "Braga", lat: 41.5454, lng: -8.4265 },
    { name: "Aveiro", type: "city", hint: "Canals & tiles", hubCity: "Aveiro", lat: 40.6405, lng: -8.6538 },
  ],
  france: [
    { name: "Île-de-France (Paris)", type: "region", hint: "Museums & bistros", hubCity: "Paris", lat: 48.8566, lng: 2.3522 },
    { name: "Paris", type: "city", hubCity: "Paris", lat: 48.8566, lng: 2.3522 },
    { name: "Provence-Alpes-Côte d'Azur", type: "region", hint: "Nice & lavender", hubCity: "Nice", lat: 43.7102, lng: 7.262 },
    { name: "Provence", type: "region", hubCity: "Aix-en-Provence", lat: 43.5297, lng: 5.4474 },
    { name: "Nice", type: "city", hint: "French Riviera", hubCity: "Nice", lat: 43.7102, lng: 7.262 },
    { name: "Marseille", type: "city", hint: "Provence", hubCity: "Marseille", lat: 43.2965, lng: 5.3698 },
    { name: "Normandy", type: "region", hint: "Coast & Mont-Saint-Michel", hubCity: "Rouen", lat: 49.4432, lng: 1.0999 },
    { name: "Loire Valley", type: "region", hint: "Châteaux & wine", hubCity: "Tours", lat: 47.3941, lng: 0.6848 },
    { name: "Auvergne-Rhône-Alpes", type: "region", hint: "Lyon & French Alps", hubCity: "Lyon", lat: 45.764, lng: 4.8357 },
    { name: "Lyon", type: "city", hint: "Food capital", hubCity: "Lyon", lat: 45.764, lng: 4.8357 },
    { name: "Chamonix", type: "city", hint: "French Alps", hubCity: "Chamonix", lat: 45.9237, lng: 6.8694 },
    { name: "Nouvelle-Aquitaine", type: "region", hint: "Bordeaux & coast", hubCity: "Bordeaux", lat: 44.8378, lng: -0.5792 },
    { name: "Bordeaux", type: "city", hint: "Wine & architecture", hubCity: "Bordeaux", lat: 44.8378, lng: -0.5792 },
    { name: "Alsace (Grand Est)", type: "region", hint: "Storybook towns", hubCity: "Strasbourg", lat: 48.5734, lng: 7.7521 },
    { name: "Strasbourg", type: "city", hint: "Alsace", hubCity: "Strasbourg", lat: 48.5734, lng: 7.7521 },
    { name: "Colmar", type: "city", hint: "Alsace", hubCity: "Colmar", lat: 48.0794, lng: 7.3585 },
    { name: "Brittany", type: "region", hint: "Rugged coastline", hubCity: "Rennes", lat: 48.1173, lng: -1.6778 },
    { name: "Corsica", type: "region", hint: "Mediterranean island", hubCity: "Ajaccio", lat: 41.9192, lng: 8.7386 },
  ],
  "united states": [
    { name: "California", type: "state", hint: "SF, LA & Big Sur", hubCity: "San Francisco", lat: 37.7749, lng: -122.4194 },
    { name: "New York", type: "state", hint: "NYC & Hudson Valley", hubCity: "New York", lat: 40.7128, lng: -74.006 },
    { name: "Florida", type: "state", hint: "Miami & Keys", hubCity: "Miami", lat: 25.7617, lng: -80.1918 },
    { name: "Hawaii", type: "state", hint: "Volcanoes & surf", hubCity: "Honolulu", lat: 21.3069, lng: -157.8583 },
    { name: "Colorado", type: "state", hint: "Rockies & Denver", hubCity: "Denver", lat: 39.7392, lng: -104.9903 },
    { name: "Utah", type: "state", hint: "National parks", hubCity: "Salt Lake City", lat: 40.7608, lng: -111.891 },
    { name: "Massachusetts", type: "state", hint: "Boston & Cape Cod", hubCity: "Boston", lat: 42.3601, lng: -71.0589 },
    { name: "Washington", type: "state", hint: "Seattle & Pacific NW", hubCity: "Seattle", lat: 47.6062, lng: -122.3321 },
    { name: "Texas", type: "state", hint: "Austin & BBQ", hubCity: "Austin", lat: 30.2672, lng: -97.7431 },
    { name: "Arizona", type: "state", hint: "Grand Canyon & Sedona", hubCity: "Phoenix", lat: 33.4484, lng: -112.074 },
    { name: "Oregon", type: "state", hint: "Portland & coast", hubCity: "Portland", lat: 45.5152, lng: -122.6784 },
    { name: "Illinois", type: "state", hint: "Chicago", hubCity: "Chicago", lat: 41.8781, lng: -87.6298 },
    { name: "Nevada", type: "state", hint: "Las Vegas & Tahoe", hubCity: "Las Vegas", lat: 36.1699, lng: -115.1398 },
    { name: "Louisiana", type: "state", hint: "New Orleans", hubCity: "New Orleans", lat: 29.9511, lng: -90.0715 },
    { name: "Tennessee", type: "state", hint: "Nashville & Smokies", hubCity: "Nashville", lat: 36.1627, lng: -86.7816 },
    { name: "Wyoming", type: "state", hint: "Yellowstone", hubCity: "Jackson", lat: 43.4799, lng: -110.7624 },
    { name: "San Francisco", type: "city", hint: "California", hubCity: "San Francisco", lat: 37.7749, lng: -122.4194 },
    { name: "Los Angeles", type: "city", hint: "California", hubCity: "Los Angeles", lat: 34.0522, lng: -118.2437 },
    { name: "Seattle", type: "city", hint: "Washington", hubCity: "Seattle", lat: 47.6062, lng: -122.3321 },
    { name: "Chicago", type: "city", hint: "Illinois", hubCity: "Chicago", lat: 41.8781, lng: -87.6298 },
    { name: "Boston", type: "city", hint: "Massachusetts", hubCity: "Boston", lat: 42.3601, lng: -71.0589 },
    { name: "Miami", type: "city", hint: "Florida", hubCity: "Miami", lat: 25.7617, lng: -80.1918 },
    { name: "Austin", type: "city", hint: "Texas", hubCity: "Austin", lat: 30.2672, lng: -97.7431 },
    { name: "New Orleans", type: "city", hint: "Louisiana", hubCity: "New Orleans", lat: 29.9511, lng: -90.0715 },
  ],
  italy: [
    { name: "Lazio (Rome)", type: "region", hint: "Ancient history", hubCity: "Rome", lat: 41.9028, lng: 12.4964 },
    { name: "Rome", type: "city", hubCity: "Rome", lat: 41.9028, lng: 12.4964 },
    { name: "Tuscany", type: "region", hint: "Florence & vineyards", hubCity: "Florence", lat: 43.7696, lng: 11.2558 },
    { name: "Florence", type: "city", hint: "Tuscany", hubCity: "Florence", lat: 43.7696, lng: 11.2558 },
    { name: "Veneto", type: "region", hint: "Venice & Verona", hubCity: "Venice", lat: 45.4408, lng: 12.3155 },
    { name: "Venice", type: "city", hint: "Veneto", hubCity: "Venice", lat: 45.4408, lng: 12.3155 },
    { name: "Lombardy", type: "region", hint: "Milan & Lake Como", hubCity: "Milan", lat: 45.4642, lng: 9.19 },
    { name: "Milan", type: "city", hint: "Lombardy", hubCity: "Milan", lat: 45.4642, lng: 9.19 },
    { name: "Campania", type: "region", hint: "Naples & Amalfi Coast", hubCity: "Naples", lat: 40.8518, lng: 14.2681 },
    { name: "Naples", type: "city", hint: "Campania", hubCity: "Naples", lat: 40.8518, lng: 14.2681 },
    { name: "Amalfi Coast", type: "region", hint: "Campania", hubCity: "Amalfi", lat: 40.634, lng: 14.6027 },
    { name: "Sicily", type: "region", hint: "Island food & ruins", hubCity: "Palermo", lat: 38.1157, lng: 13.3615 },
    { name: "Liguria", type: "region", hint: "Cinque Terre", hubCity: "Genoa", lat: 44.4056, lng: 8.9463 },
    { name: "Emilia-Romagna", type: "region", hint: "Bologna food capital", hubCity: "Bologna", lat: 44.4949, lng: 11.3426 },
    { name: "Puglia", type: "region", hint: "Whitewashed towns", hubCity: "Bari", lat: 41.1171, lng: 16.8719 },
  ],
  spain: [
    { name: "Catalonia (Barcelona)", type: "region", hint: "Architecture & sea", hubCity: "Barcelona", lat: 41.3874, lng: 2.1686 },
    { name: "Barcelona", type: "city", hubCity: "Barcelona", lat: 41.3874, lng: 2.1686 },
    { name: "Madrid", type: "region", hint: "Museums & nightlife", hubCity: "Madrid", lat: 40.4168, lng: -3.7038 },
    { name: "Andalusia", type: "region", hint: "Seville & Granada", hubCity: "Seville", lat: 37.3891, lng: -5.9845 },
    { name: "Seville", type: "city", hubCity: "Seville", lat: 37.3891, lng: -5.9845 },
    { name: "Granada", type: "city", hubCity: "Granada", lat: 37.1773, lng: -3.5986 },
    { name: "Basque Country", type: "region", hint: "San Sebastián pintxos", hubCity: "San Sebastián", lat: 43.3183, lng: -1.9812 },
    { name: "Valencia", type: "region", hint: "Paella & beaches", hubCity: "Valencia", lat: 39.4699, lng: -0.3763 },
    { name: "Balearic Islands", type: "region", hint: "Mallorca & Menorca", hubCity: "Palma", lat: 39.5696, lng: 2.6502 },
  ],
  thailand: [
    { name: "Bangkok", type: "region", hint: "Street food & temples", hubCity: "Bangkok", lat: 13.7563, lng: 100.5018 },
    { name: "Chiang Mai", type: "region", hint: "Mountains & markets", hubCity: "Chiang Mai", lat: 18.7883, lng: 98.9853 },
    { name: "Phuket", type: "region", hint: "Island beaches", hubCity: "Phuket", lat: 7.8804, lng: 98.3923 },
    { name: "Krabi", type: "region", hint: "Limestone cliffs", hubCity: "Krabi", lat: 8.0863, lng: 98.9063 },
    { name: "Surat Thani", type: "region", hint: "Koh Samui & Tao", hubCity: "Koh Samui", lat: 9.512, lng: 100.0136 },
    { name: "Ayutthaya", type: "region", hint: "Ancient ruins", hubCity: "Ayutthaya", lat: 14.3532, lng: 100.5689 },
    { name: "Chiang Rai", type: "region", hubCity: "Chiang Rai", lat: 19.9105, lng: 99.8406 },
  ],
  "united kingdom": [
    { name: "London", type: "region", hint: "Museums & markets", hubCity: "London", lat: 51.5072, lng: -0.1276 },
    { name: "Scotland", type: "region", hint: "Edinburgh & Highlands", hubCity: "Edinburgh", lat: 55.9533, lng: -3.1883 },
    { name: "Edinburgh", type: "city", hint: "Scotland", hubCity: "Edinburgh", lat: 55.9533, lng: -3.1883 },
    { name: "England (South West)", type: "region", hint: "Cornwall & Bath", hubCity: "Bath", lat: 51.3758, lng: -2.3599 },
    { name: "Cornwall", type: "region", hubCity: "St Ives", lat: 50.2111, lng: -5.4807 },
    { name: "Bath", type: "city", hubCity: "Bath", lat: 51.3758, lng: -2.3599 },
    { name: "Oxford", type: "city", hubCity: "Oxford", lat: 51.752, lng: -1.2577 },
    { name: "Cambridge", type: "city", hubCity: "Cambridge", lat: 52.2053, lng: 0.1218 },
    { name: "England (North)", type: "region", hint: "York & Lake District", hubCity: "York", lat: 53.9591, lng: -1.0815 },
    { name: "Wales", type: "region", hint: "Castles & Snowdonia", hubCity: "Cardiff", lat: 51.4816, lng: -3.1791 },
    { name: "Northern Ireland", type: "region", hint: "Giant's Causeway", hubCity: "Belfast", lat: 54.5973, lng: -5.9301 },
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
      hubCity: item.hubCity ?? item.name,
      lat: item.lat ?? null,
      lng: item.lng ?? null,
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
        hubCity: item.hubCity ?? item.name,
        lat: item.lat ?? null,
        lng: item.lng ?? null,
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

export function findLocalRegionMeta(country, regionName) {
  const q = normalize(regionName);
  if (!q) return null;
  const list = COUNTRY_REGIONS[normalize(country)] ?? [];
  const exact = list.find((item) => normalize(item.name) === q);
  if (exact && exact.lat != null && exact.lng != null) {
    return { name: exact.name, hubCity: exact.hubCity ?? exact.name, lat: exact.lat, lng: exact.lng, type: exact.type };
  }
  // Search across all countries only if country was unknown
  if (list.length === 0) {
    for (const entries of Object.values(COUNTRY_REGIONS)) {
      const hit = entries.find((item) => normalize(item.name) === q && item.lat != null && item.lng != null);
      if (hit) return { name: hit.name, hubCity: hit.hubCity ?? hit.name, lat: hit.lat, lng: hit.lng, type: hit.type };
    }
  }
  const fuzzy = searchLocalRegions(country, regionName, 1)[0];
  if (fuzzy && fuzzy.score >= 0.72 && fuzzy.lat != null && fuzzy.lng != null) {
    return { name: fuzzy.name, hubCity: fuzzy.hubCity ?? fuzzy.name, lat: fuzzy.lat, lng: fuzzy.lng, type: fuzzy.type };
  }
  return null;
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
