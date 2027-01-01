// Times for the day plans: how long each place takes, how long the long legs take, when each day starts,
// and the fixed moments (opening, sunset, events). Durations in minutes, door to door, from known schedules (≈).
// Short legs inside a city are estimated from the distance (walk, metro). See schedule() in app.js.
window.TIMING = {
  start: { d1: "17:00", d2: "09:30", d3: "10:30", d4: "10:00", d5: "09:45", d6: "10:30", d7: "10:30", d8: "10:30", d9: "10:00", d10: "10:00", d11: "08:15", d12: "09:30", d12b: "09:30", d13: "09:30", d14: "10:30", d14b: "10:30", d15: "09:00", d16: "10:00", d16n: "10:30", d16b: "13:00", d16c: "10:30", d16d: "12:30", d17: "10:30", d18: "10:30", d18b: "10:30", d18c: "10:30", d18d: "10:30", d19: "07:00" },
  // earliest time for a place (it opens then, or it's the right moment)
  at: { "Shikisai-no-oka, les collines de Biei": "13:00", "Cascade Shirahige": "17:55", "Étang bleu": "17:00", "Musée de la bière Sapporo": "14:00", "Kinkaku-ji": "10:30", "Umeda Sky Building": "16:15", "Imamiya Ebisu": "18:30", "Sanctuaire Yasaka": "18:30", "Pontochō": "20:00", "Shibuya Sky": "16:00", "Omoide Yokochō": "19:00", "Festival de glace": "19:30", "Shirakawa-gō": "16:30", "Ura-Namba": "19:30", "Dōtonbori": "18:30", "Hōzenji Yokochō": "20:30", "Zoo d’Asahiyama": "13:00", "Ryōgoku Kokugikan": "14:00", "Ginzan Onsen": "17:00", "Festival de glace du lac Shikotsu": "17:00", "Les monstres de neige": "16:00", "Akihabara": "16:30", "Gādo-shita d’Yūrakuchō": "19:30", "Marché extérieur de Tsukiji": "10:30", "teamLab Planets": "15:30", "Tsukishima, rue du monja": "19:00", "Tour de Tokyo": "21:00", "Jardin du musée Nezu": "11:00", "Sangenjaya, Sankaku Chitai": "19:30", "Fushimi Inari": "16:00", "Mont Moiwa": "16:30", "Susukino": "19:00", "Kiyamachi": "20:00", "Furarito": "20:00", "Kurama-dera": "13:30", "Canal d’Otaru": "13:30", "Marché Kuromon": "11:00" },
  // a moment of the day: not before
  slots: { "Aube": "06:15", "Matin": "10:00", "Fin de matinée": "10:30", "Midi": "12:00", "Après-midi": "13:30", "Fin de journée": "16:00", "Coucher du soleil": "16:15", "Crépuscule": "16:30", "Soir": "18:30", "Le soir": "18:30", "Un soir": "17:00", "La journée": "10:00", "14 h 30": "14:00" },
  dur: {
    "Odawara": 15, "Hakone-Yumoto": 15,
    "Yubatake, le champ d’eau chaude": 75, "Bain dehors de Sainokawara": 75, "Netsu-no-yu, le yumomi": 30,
    "Shibu Onsen": 75, "Okonomimura": 75, "Kitano, les maisons étrangères": 75,
    "Shikisai-no-oka, les collines de Biei": 75, "Cascade Shirahige": 20, "Étang bleu": 35, "Colline du Bouddha": 45, "Jōzankei Onsen": 150, "Lac Tōya et motoneige": 240, "Otokoyama, musée du saké": 75,
    "Tokyo, avec Alexandre et Ossama": 40, "Gare de Yamagata": 40,
    "Kaminarimon": 15, "Sensō-ji": 40, "Un ramen de quartier": 45, "Sensō-ji au réveil": 45, "Le Fuji, côté E": 0, "Dōtonbori": 120,
    "Château d’Osaka": 90, "Marché Kuromon": 75, "Umeda Sky Building": 75, "Ura-Namba": 120, "Parc aux daims": 60, "Tōdai-ji": 60,
    "Imamiya Ebisu": 60, "Shinsekai": 90, "Marché Nishiki": 90, "Sanctuaire Yasaka": 30, "Hanamikōji": 60, "Fushimi Inari": 120,
    "Kiyomizu-dera": 75, "Sannenzaka": 60, "Pontochō": 120, "Kinkaku-ji": 60, "Bambouseraie": 45, "Pont Togetsukyō": 45,
    "Kurama-dera": 60, "Kibune": 60, "Ginkaku-ji": 60, "Chemin du Philosophe": 45, "Ōwakudani": 60, "Torii du lac Ashi": 80, "Gare de Mishima": 32,
    "Pagode Chūreitō": 60, "Les monstres de neige": 120, "Les pistes": 300, "Marché de Nijō": 60, "Susukino": 120, "Canal d’Otaru": 240,
    "Mont Moiwa": 75, "Zoo d’Asahiyama": 180, "Un ramen d’Asahikawa": 45, "Festival de glace": 90, "Téléphérique du Kurodake": 210,
    "Cascades Ginga et Ryūsei": 60, "Jigokudani": 60, "Pistes de Furano": 300, "Ski à Teine": 300, "Musée de la bière Sapporo": 90, "Meiji-jingū": 60, "Shibuya Sky": 75,
    "Omoide Yokochō": 90, "Golden Gai": 90, "Ōmichō": 75, "Higashi Chaya": 75, "Kenroku-en": 75, "Shirakawa-gō": 180, "Tōshōgū": 120,
    "Cascade de Kegon": 45, "Grand Bouddha de Kamakura": 60, "Ryōgoku Kokugikan": 180, "Château de Himeji": 120, "Ginzan Onsen": 90,
    "Festival de glace du lac Shikotsu": 90, "Mémorial de la paix": 90, "Torii de Miyajima": 120, "Takayama, Sanmachi": 120,
    "Yanaka Ginza": 50, "Kyoto Ebisu-jinja": 20, "Zenkō-ji": 75, "Jigokudani, les singes": 75, "Brise-glace Aurora": 90,
    "Musée de la glace flottante": 60, "Kinosaki Onsen": 150, "Petit-déjeuner dans un kissaten": 45, "Hōzenji Yokochō": 75, "Kiyamachi": 150, "Parc Ōishi": 45, "Furarito": 120, "Tour de Tokyo": 75,
    "Sanctuaire Nezu": 30, "Ameyoko": 75, "Akihabara": 90, "Gādo-shita d’Yūrakuchō": 120, "Marché extérieur de Tsukiji": 90, "Jardin Hama-rikyū": 75,
    "teamLab Planets": 120, "Tsukishima, rue du monja": 120, "Jardin du musée Nezu": 75, "Shimokitazawa": 180, "Sangenjaya, Sankaku Chitai": 150,
    "Hase-dera": 60, "Komachi-dōri": 75
  },
  // trains and buses with a fixed departure (timetables of winter 2026-27; "day|from>to" for one day only): one waits for them
  dep: {
    "Gare de Kyoto>Odawara": "10:33", "Torii du lac Ashi>Gare de Mishima": "12:25", "Gare de Mishima>Ryokan au lac Kawaguchi": "13:50",
    "Gare de Kawaguchiko>Tokyo, avec Alexandre et Ossama": "10:30", "Tokyo, avec Alexandre et Ossama>Gare de Yamagata": "14:00", "Gare de Yamagata>Tokyo": "12:05",
    "Tokyo>Gare de Nagano": "08:11", "Gare de Nagano>Jigokudani, les singes": "10:00", "d14b|Gare de Nagano>Gare de Kanazawa": "14:51",
    "Gare de Kanazawa>Gare de Karuizawa": "09:17", "Gare de Karuizawa>Hôtel à Kusatsu": "13:00",
    "Hôtel à Kusatsu>Gare de Naganohara-Kusatsuguchi": "12:20", "Netsu-no-yu, le yumomi>Gare de Naganohara-Kusatsuguchi": "12:20", "Gare de Naganohara-Kusatsuguchi>Gare d’Ueno": "13:07"
  },
  // long legs, "from>to"
  leg: {
    "Hôtel à Asakusa>Gare de Tokyo": 30, "Yanaka Ginza>Hôtel à Asakusa": 30, "Hôtel à Asakusa>Petit-déjeuner dans un kissaten": 12, "Logement à Namba>Marché Kuromon": 20,
    "Gare d’Ueno>Chez Alexandre": 25,
    "Gare de Naganohara-Kusatsuguchi>Gare d’Ueno": 139,
    "Gare de Kawaguchiko>Tokyo, avec Alexandre et Ossama": 125,
    "Pagode Chūreitō>Gare de Kawaguchiko": 25,
    "Demachiyanagi>Mitsui Garden Shijō": 25,
    "Gare de Kibuneguchi>Demachiyanagi": 28,
    "Kibune>Gare de Kibuneguchi": 12,
    "Demachiyanagi>Kurama-dera": 45,
    "Ginkaku-ji>Demachiyanagi": 20,
    "Gare d’Osaka-Umeda>Gare Karasuma": 45,
    "Logement à Namba>Gare d’Osaka-Umeda": 30,
    "Gare de Tokyo>Shin-Ōsaka": 150,
    "Haneda>Hôtel à Asakusa": 50, "Gare de Tokyo>Le Fuji, côté E": 40, "Le Fuji, côté E>Shin-Ōsaka": 110, "Shin-Ōsaka>Logement à Namba": 35,
    "Logement à Namba>Parc aux daims": 55, "Tōdai-ji>Imamiya Ebisu": 60, "Depuis Logement à Namba>Gare Karasuma": 60,
    "Pont Togetsukyō>Mitsui Garden Shijō": 35, "Mitsui Garden Shijō>Kurama-dera": 55, "Kurama-dera>Kibune": 70, "Kibune>Ginkaku-ji": 60,
    "Gare de Kyoto>Odawara": 125, "Mitsui Garden Shijō>Gare de Kyoto": 20, "Odawara>Hakone-Yumoto": 20, "Hakone-Yumoto>Ryokan à Miyanoshita": 30, "Gare de Kyoto>Kinosaki Onsen": 145,
    "Ryokan de Hakone>Ōwakudani": 40, "Ryokan de Hakone>Torii du lac Ashi": 45, "Ōwakudani>Torii du lac Ashi": 60, "Torii du lac Ashi>Gare de Mishima": 53, "Gare de Mishima>Ryokan au lac Kawaguchi": 100, "Ryokan au lac>Pagode Chūreitō": 20,
    "Pagode Chūreitō>Tokyo, avec Alexandre et Ossama": 180, "Tokyo, avec Alexandre et Ossama>Gare de Yamagata": 169, "Gare de Yamagata>Zaō Onsen": 40,
    "Zaō Onsen>Gare de Yamagata": 40, "Gare de Yamagata>Tokyo": 163, "Tokyo>Haneda": 40, "Haneda>New Chitose": 150, "New Chitose>Sapporo": 40,
    "Cross Hotel Sapporo>Canal d’Otaru": 50, "Marché de Nijō>Canal d’Otaru": 60, "Susukino>Mont Moiwa": 40, "Mont Moiwa>Cross Hotel Sapporo": 35, "Canal d’Otaru>Cross Hotel Sapporo": 50, "Gare de Sapporo>Gare d’Asahikawa": 85,
    "Gare d’Asahikawa>Zoo d’Asahiyama": 40, "Zoo d’Asahiyama>Hôtel près de la gare": 40, "Gare d’Asahikawa>Village de Sōunkyō": 220,
    "Sōunkyō>Sapporo": 225, "Sapporo>Ryokan à Noboribetsu": 90, "Ryokan à Noboribetsu>Sapporo": 90, "Sapporo>New Chitose": 40,
    "Sōunkyō>Furano": 150, "Furano>Sapporo": 120, "Sapporo>Ski à Teine": 40, "Ski à Teine>Sapporo": 40, "Sōunkyō>Hôtel à Abashiri": 180,
    "Hôtel à Abashiri>Aéroport de Memanbetsu": 30, "Tokyo>Gare de Nagano": 87, "Gare de Kanazawa>Gare de Karuizawa": 119, "Jigokudani, les singes>Gare de Nagano": 95, "Hôtel à Kusatsu>Gare de Naganohara-Kusatsuguchi": 30, "Hôtel à Kusatsu>Yubatake, le champ d’eau chaude": 5, "Yubatake, le champ d’eau chaude>Hôtel à Kusatsu": 5, "Netsu-no-yu, le yumomi>Bain dehors de Sainokawara": 15, "Gare de Karuizawa>Hôtel à Kusatsu": 83, "Hôtel à Kusatsu>Bain dehors de Sainokawara": 15, "Bain dehors de Sainokawara>Yubatake, le champ d’eau chaude": 15, "Hôtel à Kusatsu>Netsu-no-yu, le yumomi": 5, "Netsu-no-yu, le yumomi>Gare de Naganohara-Kusatsuguchi": 30, "Gare de Naganohara-Kusatsuguchi>Chez Alexandre": 200, "Zenkō-ji>Ryokan à Yudanaka": 80, "Ryokan à Yudanaka>Jigokudani, les singes": 55, "Jigokudani, les singes>Shibu Onsen": 50, "Shibu Onsen>Ryokan à Yudanaka": 10, "Ryokan à Yudanaka>Gare de Nagano": 60, "Gare de Nagano>Gare de Kanazawa": 86, "Gare de Kanazawa>Chez Alexandre": 175, "Depuis chez Alexandre>Gare de Hiroshima": 255, "Hôtel à Hiroshima>Torii de Miyajima": 70, "Torii de Miyajima>Hôtel à Hiroshima": 70, "Hôtel à Hiroshima>Château de Himeji": 100, "Château de Himeji>Hôtel à Kobe": 65, "Kitano, les maisons étrangères>Hôtel à deux, Ginza (idée)": 205, "Sōunkyō>Gare d’Asahikawa": 115, "Gare d’Asahikawa>Gare de Biei": 55, "Gare de Biei>Shikisai-no-oka, les collines de Biei": 20, "Shikisai-no-oka, les collines de Biei>Gare de Biei": 20, "Gare de Biei>Hôtel à Shirogane Onsen": 80, "Hôtel à Shirogane Onsen>Cascade Shirahige": 5, "Hôtel à Shirogane Onsen>Étang bleu": 5, "Cascade Shirahige>Hôtel à Shirogane Onsen": 5, "Étang bleu>Hôtel à Shirogane Onsen": 12, "Hôtel à Shirogane Onsen>Gare d’Asahikawa": 88, "Gare d’Asahikawa>Aéroport d’Asahikawa": 110, "Gare d’Asahikawa>Hôtel à Asahidake Onsen": 148, "Hôtel à Asahidake Onsen>Téléphérique de l’Asahidake": 10, "Téléphérique de l’Asahidake>Sugatami, les fumerolles": 10, "Sugatami, les fumerolles>Téléphérique de l’Asahidake": 10, "Téléphérique de l’Asahidake>Hôtel à Asahidake Onsen": 10, "Hôtel à Asahidake Onsen>Aéroport d’Asahikawa": 55, "Cross Hotel Sapporo>Colline du Bouddha": 45, "Colline du Bouddha>Lac Tōya et motoneige": 110, "Lac Tōya et motoneige>Cross Hotel Sapporo": 150, "Cross Hotel Sapporo>Jōzankei Onsen": 75, "Jōzankei Onsen>Cross Hotel Sapporo": 75, "Marché de Nijō>Jōzankei Onsen": 75, "Hôtel près de la gare>Otokoyama, musée du saké": 25, "Otokoyama, musée du saké>Furarito": 25, "Cross Hotel Sapporo>Musée de la bière Sapporo": 15, "Musée de la bière Sapporo>Cross Hotel Sapporo": 15, "Hôtel près de la gare>Aéroport d’Asahikawa": 45, "Aéroport d’Asahikawa>Haneda": 185, "Chez Alexandre>Gare de Nagano": 110, "Gare de Nagano>Jigokudani, les singes": 90, "Jigokudani, les singes>Omoide Yokochō": 200, "Depuis Cross Hotel Sapporo>Haneda": 200, "Depuis Hôtel à Abashiri>Haneda": 195, "Cross Hotel Sapporo>Ski à Teine": 45, "Ski à Teine>Cross Hotel Sapporo": 45, "Cross Hotel Sapporo>Festival de glace du lac Shikotsu": 90, "Festival de glace du lac Shikotsu>Cross Hotel Sapporo": 90, "Gare de Kanazawa>Hôtel à deux, Ginza (idée)": 175, "Ryokan à Nikkō>Hôtel à deux, Ginza (idée)": 150, "Shirakawa-gō>Gare de Kanazawa": 80, "Haneda>Chez Alexandre": 40, "Chez Alexandre>Meiji-jingū": 25,
    "Depuis chez Alexandre>Gare de Kanazawa": 165, "Gare de Kanazawa>Shirakawa-gō": 80, "Depuis chez Alexandre>Gare de Nagano": 100,
    "Zenkō-ji>Jigokudani, les singes": 75, "Jigokudani, les singes>Ryokan à Shibu Onsen": 25, "Ryokan à Shibu Onsen>Gare de Kanazawa": 130,
    "Asakusa>Gare de Tōbu-Nikkō": 120, "Ryokan à Nikkō>Cascade de Kegon": 45, "Cascade de Kegon>Ryokan à Nikkō": 45,
    "Chez Alexandre>Grand Bouddha de Kamakura": 75, "Grand Bouddha de Kamakura>Chez Alexandre": 75, "Depuis Shirakawa-gō>Chez Alexandre": 240,
    "Chez Alexandre>Haneda": 40, "Gare de Kanazawa>Takayama, Sanmachi": 140, "Takayama, Sanmachi>Shirakawa-gō": 50,
    "Mitsui Garden Shijō>Gare de Hiroshima": 110, "Mémorial de la paix>Torii de Miyajima": 60, "Torii de Miyajima>Mitsui Garden Shijō": 150,
    "Logement à Namba>Château de Himeji": 60, "Château de Himeji>Marché Kuromon": 60, "Les monstres de neige>Ginzan Onsen": 90,
    "Ginzan Onsen>La pension": 90, "Tokyo>Ryōgoku Kokugikan": 20, "Ryōgoku Kokugikan>Haneda": 45, "Sapporo>Festival de glace du lac Shikotsu": 80,
    "Festival de glace du lac Shikotsu>New Chitose": 45, "Hôtel à deux, Ginza (idée)>Yanaka Ginza": 30, "Akihabara>Gādo-shita d’Yūrakuchō": 15, "Jardin Hama-rikyū>teamLab Planets": 30, "teamLab Planets>Tsukishima, rue du monja": 20, "Hôtel à deux, Ginza (idée)>Jardin du musée Nezu": 25, "Jardin du musée Nezu>Shimokitazawa": 30, "Shimokitazawa>Sangenjaya, Sankaku Chitai": 20, "Sangenjaya, Sankaku Chitai>Hôtel à deux, Ginza (idée)": 35, "Hôtel à deux, Ginza (idée)>Grand Bouddha de Kamakura": 75, "Komachi-dōri>Hôtel à deux, Ginza (idée)": 70, "Petit-déjeuner dans un kissaten>Yanaka Ginza": 20, "Yanaka Ginza>Gare de Tokyo": 20, "Petit-déjeuner dans un kissaten>Gare de Tokyo": 25, "Marché Kuromon>Château d’Osaka": 25, "Château d’Osaka>Umeda Sky Building": 30, "Mitsui Garden Shijō>Kiyomizu-dera": 25, "Sannenzaka>Fushimi Inari": 30, "Fushimi Inari>Pontochō": 25, "Pont Togetsukyō>Kiyamachi": 40, "Mitsui Garden Shijō>Chemin du Philosophe": 30, "Ginkaku-ji>Kurama-dera": 55, "Kibune>Mitsui Garden Shijō": 70, "Torii du lac Ashi>Pagode Chūreitō": 150, "Pagode Chūreitō>Ryokan au lac Kawaguchi": 20, "Ryokan au lac>Parc Ōishi": 15, "Parc Ōishi>Tokyo, avec Alexandre et Ossama": 140, "Cross Hotel Sapporo>Mont Moiwa": 35, "Mont Moiwa>Susukino": 30, "Marché Kuromon>Château de Himeji": 60, "Château de Himeji>Umeda Sky Building": 50, "Tsukishima, rue du monja>Tour de Tokyo": 20, "Tour de Tokyo>Hôtel à deux, Ginza (idée)": 20
  }
};
