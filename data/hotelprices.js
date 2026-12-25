// Hotel price indications: a double room for two, per night, in January (low season), in yen — estimates, not quotes.
// Google's Places API gives no hotel prices, so each hotel is put in a tier from its type and its chain,
// and the tier's range for its city is shown. The real price for the dates: the Booking link.
window.HOTELPRICES = {
	// city (as in CITIES in app.js) → [cheap, standard, expensive] as [min, max] (max null: "and more")
	ranges: {
		Tokyo: [[8000, 14000], [15000, 30000], [40000, null]],
		Osaka: [[7000, 12000], [13000, 25000], [35000, null]],
		Kyoto: [[8000, 14000], [15000, 30000], [45000, null]],
		Nara: [[7000, 12000], [13000, 25000], [35000, null]],
		Hakone: [[15000, 25000], [30000, 60000], [80000, null]], // ryokan prices usually include dinner and breakfast
		Kawaguchiko: [[10000, 18000], [20000, 45000], [60000, null]],
		Fujiyoshida: [[9000, 15000], [16000, 30000], [45000, null]],
		Zaō: [[10000, 16000], [18000, 35000], [45000, null]],
		Sapporo: [[7000, 12000], [12000, 22000], [30000, null]],
		Otaru: [[8000, 14000], [15000, 30000], [40000, null]],
		Asahikawa: [[6000, 10000], [10000, 18000], [25000, null]],
		"Sōunkyō": [[14000, 22000], [24000, 40000], [50000, null]],
		Noboribetsu: [[16000, 26000], [28000, 55000], [70000, null]],
		Furano: [[10000, 18000], [20000, 40000], [50000, null]],
		Abashiri: [[7000, 12000], [12000, 22000], [30000, null]],
		Kanazawa: [[8000, 13000], [14000, 25000], [35000, null]],
		"Shibu Onsen": [[14000, 22000], [24000, 45000], [60000, null]],
		Nagano: [[7000, 12000], [12000, 22000], [30000, null]],
		"Nikkō": [[9000, 15000], [18000, 40000], [55000, null]],
		Kinosaki: [[18000, 28000], [30000, 60000], [80000, null]],
		Himeji: [[7000, 12000], [12000, 22000], [30000, null]],
		Hiroshima: [[7000, 12000], [12000, 22000], [30000, null]],
		_default: [[8000, 14000], [15000, 30000], [40000, null]],
	},
	// cities where a ryokan is usually the expensive tier (dinner and breakfast included)
	onsenTowns: ["Hakone", "Kawaguchiko", "Sōunkyō", "Noboribetsu", "Kinosaki", "Shibu Onsen", "Nikkō", "Zaō", "Ginzan Onsen"],
	// name patterns → tier (0 cheap, 1 standard, 2 expensive); first match wins
	chains: [
		[/hostel|capsule|guest ?house|backpackers|dormitory|ゲストハウス|カプセル|ホステル/i, 0],
		[/toyoko|apa hotel|アパホテル|東横|super hotel|スーパーホテル|route[- ]inn|ルートイン|comfort hotel|sotetsu fresa|相鉄フレッサ|hotel mystays|vessel inn|dormy inn|ドーミーイン|unizo|keio presso|hotel wing|smile hotel|r&b hotel|chisun|tokyu stay|via inn|hotel livemax|livemax|daiwa roynet|ダイワロイネット|business hotel|ビジネスホテル/i, 0],
		[/ritz|four seasons|park hyatt|grand hyatt|andaz|aman|hoshinoya|星のや|mandarin|peninsula|conrad|shangri|imperial hotel|帝国ホテル|okura|オークラ|palace hotel|st\.? regis|bulgari|edition|banyan|six senses|kai |界 |gora kadan|強羅花壇|gajoen|雅叙園|hotel the mitsui|ザ・ミツイ/i, 2],
	],
	// labels
	tiers: ["Pas cher", "Standard", "Cher"],
};
