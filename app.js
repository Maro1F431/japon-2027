// Le Japon, sous la neige — carnet de voyage sur une vraie carte Google.
// Données : data/trip.js (window.TRIP). Clé : /config.js (window.CONFIG, depuis .env).
const T = window.TRIP, CFG = window.CONFIG || {};
const D = T.days, ABOUT = T.about, AROUND = T.around, GQ = T.gq, VIDEOS = window.VIDEOS || {}, LOCAL = window.LOCAL || {}, ALTS = window.ALTS || [], ROUTES = window.ROUTES || [];
for (const a of ALTS) { Object.assign(GQ, a.gq || {}); Object.assign(ABOUT, a.about || {}); }
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const YT = (q) => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
const GM = (lat, lng, name, pid) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(name || `${lat},${lng}`) + (pid ? "&query_place_id=" + pid : "");
const GDIR = (lat, lng, pid) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` + (pid ? "&destination_place_id=" + pid : "") + "&travelmode=transit";
const IMG = (k) => `img/${k}.webp`;
const reduced = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const mobile = () => matchMedia("(max-width:900px)").matches;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem("jp27:" + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem("jp27:" + k, JSON.stringify(v)); } catch {} } };
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

const DEF = { onsen: "hakone", neige: "kusatsu", fin: "tokyo" };
let ch = { ...DEF }, favs = {}, hotels = {}, alts = {}, edits = {}; // edits: { dayId: { add: [place], remove: [stop name] } }
const altOn = (a) => a.kind === "add" && alts[a.id] && (!a.only || Object.entries(a.only).every(([k, v]) => ch[k] === v));
function withAlts(d, e) {
	const add = ALTS.filter((a) => a.day === d.id && altOn(a)); if (!add.length) return e;
	let pts = e.pts.slice(), route = (e.route || []).slice(), slots = (e.slots || []).map(([l, st]) => [l, st.slice()]);
	const drop = new Set(add.flatMap((a) => a.drop || []));
	if (drop.size) {
		const map = []; const kept = [];
		pts.forEach((p, i) => { if (drop.has(p[0])) map[i] = -1; else { map[i] = kept.length; kept.push(p); } });
		pts = kept; route = route.map((i) => map[i]).filter((i) => i >= 0).filter((i, k, r) => i !== r[k - 1]);
		slots = slots.map(([l, st]) => [l, st.map(([i, t]) => [i == null ? i : map[i], t]).filter(([i]) => i == null || i >= 0)]).filter(([, st]) => st.length);
	}
	for (const a of add) {
		const base = pts.length; pts.push(...a.pts);
		const ids = a.pts.map((_, k) => base + k);
		const ref = (name) => pts.findIndex((p) => p[0] === name);
		// route: right after / before the named stop (back: return to it afterwards)
		const at = a.at || {};
		let pos = route.length;
		if (at.after != null) { const r = route.indexOf(ref(at.after)); if (r >= 0) pos = r + 1; }
		else if (at.before != null) { const r = route.indexOf(ref(at.before)); if (r >= 0) pos = r; }
		else if (route.length && pts[route[route.length - 1]]?.[3] === "h") pos = route.length - 1;
		const ins = at.back ? [...ids, ref(at.after)] : ids;
		route.splice(pos, 0, ...ins);
		route = route.filter((i, k, r) => i !== r[k - 1]);
		// timeline: next to the step of the named stop, or as its own moment
		const [lab, st] = a.slot; const steps = st.map(([k, t]) => [base + k, t]);
		let done = false;
		if (!a.slotOwn) {
			const name = at.after ?? at.before, ri = ref(name);
			for (const sl of slots) { const k = sl[1].findIndex(([i]) => i === ri); if (k >= 0) { sl[1].splice(at.after != null ? k + 1 : k, 0, ...steps); done = true; break; } }
		}
		if (!done) {
			const same = slots.find(([l]) => l === lab);
			if (same) same[1].unshift(...steps);
			else {
				let k = 0;
				if (a.slotOwn?.before) { k = slots.findIndex(([l]) => l === a.slotOwn.before); if (k < 0) k = slots.length; }
				slots.splice(k, 0, [lab, steps]);
			}
		}
	}
	if (add.some((a) => a.fill)) slots = slots.map(([l, st]) => [l, l === "La journée" ? st.filter(([i]) => i != null) : st]).filter(([, st]) => st.length); // the option takes the free time
	return { ...e, pts, route, slots, start: add.find((a) => a.start)?.start ?? e.start };
}
// Our own changes to a day: places added after a stop (or at the end of the day), stops removed.
function dropStops(pts, route, slots, names) {
	const map = [], kept = [];
	pts.forEach((p, i) => { if (names.has(p[0]) && p[3] === "s") map[i] = -1; else { map[i] = kept.length; kept.push(p); } });
	route = route.map((i) => map[i]).filter((i) => i >= 0).filter((i, k, r) => i !== r[k - 1]);
	slots = slots.map(([l, st]) => [l, st.map(([i, t]) => [i == null ? i : map[i], t]).filter(([i]) => i == null || i >= 0)]).filter(([, st]) => st.length);
	return [kept, route, slots];
}
const editsOf = (d) => edits[d.id] || { add: [], remove: [] };
function withEdits(d, e) {
	const E = edits[d.id]; if (!E || (!E.add?.length && !E.remove?.length)) return e;
	let pts = e.pts.slice(), route = (e.route || []).slice(), slots = (e.slots || []).map(([l, st]) => [l, st.slice()]);
	if (E.remove?.length) [pts, route, slots] = dropStops(pts, route, slots, new Set(E.remove));
	for (const a of E.add || []) {
		if (pts.some((p) => p[0] === a.name)) continue;
		pts.push([a.name, a.lng, a.lat, "s", null]);
		const ni = pts.length - 1, ri = a.after != null ? pts.findIndex((p) => p[0] === a.after) : -1;
		let pos = ri >= 0 ? route.indexOf(ri) + 1 : 0;
		if (pos <= 0) { pos = route.length; if (route.length && pts[route[route.length - 1]]?.[3] === "h") pos = route.length - 1; }
		route.splice(pos, 0, ni);
		const step = [ni, a.note || ""];
		let done = false;
		if (ri >= 0) for (const sl of slots) { const k = sl[1].findIndex(([i]) => i === ri); if (k >= 0) { sl[1].splice(k + 1, 0, step); done = true; break; } }
		if (!done) {
			if (!slots.length) slots.push(["Ajouts", []]);
			const st = slots[slots.length - 1][1], last = st[st.length - 1];
			if (last && pts[last[0]]?.[3] === "h") st.splice(st.length - 1, 0, step); else st.push(step);
		}
	}
	return { ...e, pts, route, slots };
}
const eff0 = (d) => withEdits(d, withAlts(d, d.fork ? { ...d, ...d.opts[ch[d.fork]] } : d));
const effMemo = new Map();
function eff(d) {
	const key = d.id + JSON.stringify(ch) + JSON.stringify(hotels) + JSON.stringify(alts) + JSON.stringify(edits);
	if (effMemo.has(key)) return effMemo.get(key);
	let e = withOrigin(d, eff0(d));
	const st = stayOfDay(d.id), pick = st && hotels[st.key];
	if (pick) {
		const hi = e.pts.findIndex((p) => p[3] === "h");
		const pts = e.pts.slice();
		if (hi >= 0) pts[hi] = [pick.name, pick.lng, pick.lat, "h", null];
		e = { ...e, pts, hotel: { ...e.hotel, name: pick.name, area: (e.hotel.area || "") + " · ✓ choisi" } };
		if (hi < 0) { pts.push([pick.name, pick.lng, pick.lat, "h", null]); e.route = [...(e.route || []), pts.length - 1]; }
	}
	effMemo.set(key, e);
	return e;
}
// A day starting far from where the previous one ended gets its departure leg.
function withOrigin(d, e) {
	const i = D.indexOf(d), prev = i > 1 ? eff0(D[i - 1]) : null;
	if (!prev || !e.route?.length || !prev.route?.length) return e;
	const last = prev.pts[prev.route[prev.route.length - 1]], first = e.pts[e.route[0]];
	if (kmRaw(last, first) <= 4) return e;
	return { ...e, pts: [...e.pts, [`Depuis ${last[0].replace(/^Chez /, "chez ")}`, last[1], last[2], "o", null]], route: [e.pts.length, ...e.route] };
}
function kmRaw(a, b) { const r = Math.PI / 180, dl = (b[2] - a[2]) * r, dg = (b[1] - a[1]) * r; const h = Math.sin(dl / 2) ** 2 + Math.cos(a[2] * r) * Math.cos(b[2] * r) * Math.sin(dg / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
// Stops are numbered in the order the day is lived (timeline first, then the rest), not in the data's order.
const nums = (e) => {
	const order = [];
	for (const [, st] of e.slots || []) for (const [i] of st) if (i != null && e.pts[i]?.[3] === "s" && !order.includes(i)) order.push(i);
	for (const i of e.route || []) if (e.pts[i]?.[3] === "s" && !order.includes(i)) order.push(i);
	e.pts.forEach((p, i) => { if (p[3] === "s" && !order.includes(i)) order.push(i); });
	const n = {}; order.forEach((i, k) => (n[i] = String(k + 1)));
	return e.pts.map((p, i) => (p[3] === "h" ? "⌂" : p[3] === "o" ? "↗" : p[3] === "t" ? "" : n[i]));
};
const gq = (name) => (name in GQ ? GQ[name] : name); // string | {x:query} | null
const slotOf = (e, i) => { for (const [lab, steps] of e.slots || []) for (const [k, txt] of steps) if (k === i) return [lab, txt]; return null; };
const AROUND_C = { food: "var(--food)", temple: "var(--temple)", shop: "var(--shop)", vue: "var(--view)" };

// ---------------------------------------------------------------- journal (left rail)
const feed = $("feed"), strip = $("strip");
const PART = {
	1: ["Partie 1 · à deux", "Mathilde découvre le Japon", "Du 6 au 16 janvier : Tokyo, Osaka, Kyoto, Hakone, le Fuji."],
	2: ["Partie 2 · à quatre", "L’hiver, avec Alexandre et Ossama", "Du 16 au 25 janvier : ski à Zaō, les singes des neiges, Kanazawa."],
	3: ["Partie 3", "Retour à Tokyo, puis à deux", "Du 25 janvier au 2 février : trois jours avec Alexandre et Ossama, puis quatre jours à deux."],
};
const NIGHTS = () => [["Tokyo", 1, 1], ["Osaka", 3, 1], ["Kyoto", 4, 1], [ch.onsen == "kinosaki" ? "Kinosaki" : "Hakone", 1, 1], ["Fuji", 1, 1], ["Zaō", 4, 2], ["Tokyo", 1, 2], ...(ch.neige == "yudanaka" ? [["Yudanaka", 2, 2], ["Kanazawa", 2, 2]] : ch.neige == "shibu" ? [["Shibu Onsen", 1, 2], ["Kanazawa", 2, 2], ["Kusatsu", 1, 2]] : [["Kanazawa", 2, 2], ["Kusatsu", 2, 2]]), ["Tokyo", 4, 3], [ch.fin == "kanazawa" ? "Kanazawa" : ch.fin == "ouest" ? "Hiroshima · Kobe" : ch.fin == "nikko" ? "Nikkō" : "Tokyo à deux", 3, 3], ["Tokyo", 1, 3]];
const COL = { 1: ["#1f5f4e", "#164637"], 2: ["#6fa592", "#4c8a77"], 3: ["#5a5f68", "#1d222a"] };

function intro() {
	const n = NIGHTS(), tk = n.filter((x) => x[0].startsWith("Tokyo")).reduce((a, x) => a + x[1], 0);
	const cur = ROUTES.find(routeIs);
	return `<div class="dside"><figure class="ph hero"><img src="${IMG("kinkaku")}" alt="Le Pavillon d’or sous la neige"><figcaption>Kinkaku-ji, Kyoto, un matin de neige</figcaption><div class="hov"><p class="kick">Vue d’ensemble · 6 janv. → 2 févr. 2027 · 27 nuits</p><h2 class="cities">Trois voyages en un</h2></div></figure>
<p class="lead open">D’abord 10 nuits à deux pour que Mathilde découvre le Japon : une nuit à Tokyo, puis Osaka, Kyoto, un ryokan à Hakone et le Fuji. Ensuite l’hiver avec Alexandre et Ossama : le ski à Zaō, les singes des neiges, puis Kanazawa. Enfin Tokyo dès le 25 : trois jours avec Alexandre et Ossama, puis quatre jours à deux pour vraiment profiter de la ville.</p>
<div class="bar" aria-label="Les nuits">${n.map(([c, k, p], i) => `<span style="flex:${k};background:${COL[p][i % 2]}" title="${esc(c)} · ${k} nuit${k > 1 ? "s" : ""}">${k > 2 ? esc(c) : ""}</span>`).join("")}</div>
<div class="kv"><div><b>27</b>nuits</div><div><b>${tk}</b>nuits à Tokyo</div><div><b>10</b>nuits à deux d’abord</div></div>
<details class="fold"><summary><b>Les parcours</b><span>${cur ? "actuel : " + esc(cur.title) : "parcours sur mesure"}</span></summary><div class="fb">${routesBlock()}</div></details>
<details class="fold"><summary><b>Billets et budget</b><span>≈ ${yenE(allLegs().reduce((s, l) => s + (l.L.price || 0), 0))} par personne</span></summary><div class="fb">${ticketsBlock()}</div></details>
<details class="fold"><summary><b>Comment lire la carte</b><span>étapes, hôtel, options, recherche</span></summary><div class="fb how">
 <div><i>1</i><span>Choisis un jour dans la frise : la carte montre ses étapes numérotées, dans l’ordre où on les vit, et le trajet en pointillés.</span></div>
 <div><i class="h">⌂</i><span>Le carré vert, c’est là où on dort. « Hôtels », en haut de la carte, cherche pour les nuits du jour affiché, aux bonnes dates.</span></div>
 <div><i class="n">✦</i><span>Certains jours ont des options : survole-les pour voir le trajet, clique pour choisir.</span></div>
 <div><i class="n">★</i><span>En haut de la carte : chercher autour (en japonais, affiché en anglais). Clique n’importe quel lieu pour sa fiche.</span></div>
 <div><i class="n">←</i><span>Les flèches du clavier passent d’un jour à l’autre.</span></div>
</div></details></div>
<div class="dmain">${dayIndex()}</div>`;
}
// Every day on one line: date, where we are, where we sleep, grouped by part of the trip.
function dayIndex() {
	let h = "", last = 0;
	D.forEach((d, i) => {
		if (d.id === "intro") return;
		if (d.part !== last) { const [k, t] = PART[d.part]; h += `${last ? "</div>" : ""}<p class="ix-h p${d.part}"><b>${esc(k)}</b>${esc(t)}</p><div class="ix">`; last = d.part; }
		const e = eff(d), cs = dayCities(e), night = cityOf(e.pts.find((p) => p[3] === "h"));
		const where = cs.length ? (cs.length > 3 ? [cs[0], cs[cs.length - 1]] : cs).map((c) => c.name).join(" → ") : e.city || d.city;
		h += `<button type="button" class="ixr" data-go="${i}"><time>${esc(d.date.replace(/^(Lun|Mar|Mer|Jeu|Ven|Sam|Dim)\. /, ""))}</time><span><b>${esc(where)}</b><small>${esc(e.title || d.title)}</small></span>${night ? `<em>${esc(night.name)}</em>` : ""}</button>`;
	});
	return `<h3 class="h3">Jour par jour</h3>${h}</div>`;
}

// ---- cities: which city each place is in (nearest centre within its radius), for the day's header and dividers
const CITIES = [
	["Tokyo", "東京", 35.68, 139.76, 30], ["Osaka", "大阪", 34.69, 135.5, 20], ["Kyoto", "京都", 35.01, 135.76, 15], ["Nara", "奈良", 34.685, 135.83, 10],
	["Hakone", "箱根", 35.233, 139.05, 12], ["Odawara", "小田原", 35.256, 139.155, 5], ["Kawaguchiko", "河口湖", 35.51, 138.76, 8], ["Fujiyoshida", "富士吉田", 35.49, 138.8, 4],
	["Biei", "美瑛", 43.50, 142.58, 14], ["Lac Tōya", "洞爺湖", 42.565, 140.82, 10], ["Yamagata", "山形", 38.2487, 140.3275, 5], ["Zaō", "蔵王", 38.165, 140.41, 15], ["Ginzan Onsen", "銀山温泉", 38.57, 140.53, 8], ["Sapporo", "札幌", 43.06, 141.35, 20], ["Otaru", "小樽", 43.19, 141.0, 10],
	["Chitose", "千歳", 42.78, 141.69, 10], ["Lac Shikotsu", "支笏湖", 42.77, 141.4, 8], ["Asahikawa", "旭川", 43.77, 142.36, 15], ["Sōunkyō", "層雲峡", 43.725, 142.95, 10],
	["Noboribetsu", "登別", 42.495, 141.145, 8], ["Furano", "富良野", 43.34, 142.38, 10], ["Abashiri", "網走", 44.0, 144.25, 20], ["Kanazawa", "金沢", 36.57, 136.65, 10],
	["Shirakawa-gō", "白川郷", 36.257, 136.906, 5], ["Takayama", "高山", 36.14, 137.26, 6], ["Nagano", "長野", 36.65, 138.19, 8], ["Yudanaka", "湯田中", 36.7417, 138.4146, 1.2], ["Shibu Onsen", "渋温泉", 36.7345, 138.4306, 5], ["Kusatsu", "草津", 36.62, 138.597, 6], ["Karuizawa", "軽井沢", 36.343, 138.637, 6], ["Kobe", "神戸", 34.695, 135.19, 8],
	["Nikkō", "日光", 36.75, 139.6, 15], ["Kamakura", "鎌倉", 35.32, 139.55, 6], ["Himeji", "姫路", 34.84, 134.69, 6], ["Hiroshima", "広島", 34.39, 132.46, 8],
	["Miyajima", "宮島", 34.297, 132.32, 5], ["Kinosaki", "城崎", 35.625, 134.81, 5],
];
function cityOf(p) {
	if (!p) return null;
	let best = null, bd = 1e9;
	for (const c of CITIES) { const k = kmRaw([0, c[3], c[2]], p); if (k <= c[4] && k < bd) { bd = k; best = c; } }
	return best ? { name: best[0], jp: best[1] } : null;
}
function dayCities(e) {
	const out = [];
	for (const i of e.route || []) { const c = cityOf(e.pts[i]); if (c && out[out.length - 1]?.name !== c.name) out.push(c); }
	return out;
}
function cityLine(d, e) {
	const cs = dayCities(e), h = e.pts.find((p) => p[3] === "h"), night = cityOf(h);
	if (!cs.length) return "";
	const shown = cs.length > 5 ? [cs[0], { name: "…", jp: "" }, cs[cs.length - 1]] : cs;
	return `<div class="cityline">${shown.map((c) => `<span class="cy"><b>${esc(c.name)}</b><small>${esc(c.jp)}</small></span>`).join('<i class="ar">→</i>')}${night ? `<span class="night">nuit à <b>${esc(night.name)}</b></span>` : ""}</div>`;
}

// ---- schedule: a time for every step of a day (estimated: travel + time on site, fixed moments respected)
const TM = window.TIMING || { start: {}, at: {}, slots: {}, dur: {}, leg: {} };
const hm2m = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const m2hm = (m) => `${Math.floor(m / 60) % 24}:${String(Math.round(m % 60)).padStart(2, "0")}`;
const dayLike = (l) => /^(Lun|Mar|Mer|Jeu|Ven|Sam|Dim)\./.test(l);
function legOf(a, b) { if (!a || !b || a === b) return 0; return TM.leg[a[0] + ">" + b[0]] ?? Math.round(legMin(a, b)); }
function durOf(p, txt) {
	if (!p) return 0;
	if (p[3] === "t" || p[3] === "o") return TM.dur[p[0]] ?? (/Gare|Haneda|Chitose|Aéroport/.test(p[0]) ? 10 : 0);
	if (p[3] === "h") return /dîner|kaiseki|bain|onsen|soirée|izakaya|resto/i.test(txt || "") ? 90 : 20;
	return TM.dur[p[0]] ?? 60;
}
// Steps in order; travel follows the day's route (through stations not listed as steps); a stop seen twice isn't
// counted twice; on a multi-day card each later day starts at the hotel at 9:00; slot floors and fixed moments only
// push activities (never trains), and only after the travel.
function schedule(d, e) {
	const out = {};
	const R = (e.route || []).filter((i, k, r) => i !== r[k - 1]);
	const hotel = e.pts.findIndex((p) => p[3] === "h");
	const firstDay = (d.date.match(/\d+/) || [""])[0];
	let time = hm2m(e.start || TM.start[d.id] || "09:00"), cur = 0, prev = R.length ? R[0] : null;
	const seen = new Map();
	let segs = [];
	const advanceTo = (i) => {
		for (let j = cur; j < R.length; j++) if (R[j] === i) { let t = 0; segs = []; for (let k = cur; k < j; k++) { t += legOf(e.pts[R[k]], e.pts[R[k + 1]]); segs.push([e.pts[R[k]], e.pts[R[k + 1]]]); } cur = j; return t; }
		segs = prev != null ? [[e.pts[prev], e.pts[i]]] : [];
		return legOf(e.pts[prev], e.pts[i]);
	};
	(e.slots || []).forEach(([lab, steps], si) => {
		const newDay = dayLike(lab) && d.date.includes("→") && (lab.match(/\d+/) || [""])[0] !== firstDay;
		if (newDay) {
			time = si === 0 ? hm2m(TM.start[d.id] || "10:00") : hm2m(TM.dayStart?.[d.id] || "10:00");
			if (hotel >= 0) {
				const j = R.indexOf(hotel, cur);
				// the trip that ends the previous day (to the night's hotel) is shown before this day starts
				if (j > cur && si > 0) out["arr:" + si] = R.slice(cur, j).map((x, k) => [e.pts[x], e.pts[R[cur + k + 1]]]);
				prev = hotel; if (j >= 0) cur = j;
			}
		}
		steps.forEach(([i, txt], k) => {
			const p = i != null ? e.pts[i] : null; if (!p) return;
			if (seen.has(i) && p[3] === "s") { out[si + ":" + k] = { ...seen.get(i), again: true }; return; }
			segs = [];
			const dep = time; if (prev !== i) advanceTo(i);
			// each leg with its real times: a train with a fixed departure is waited for
			let clock = time; const segT = segs.map(([a, b]) => { const key = a[0] + ">" + b[0], fx = TM.dep?.[d.id + "|" + key] ?? TM.dep?.[key]; if (fx) clock = Math.max(clock, hm2m(fx)); const s0 = clock; clock += legOf(a, b); return [s0, clock]; });
			const travel = clock - time;
			time = clock;
			const arr = time;
			const activity = (p[3] === "s" && (TM.dur[p[0]] ?? 60) > 0) || (p[3] === "h" && durOf(p, txt) > 20);
			if (activity && k === 0 && si > 0 && TM.slots[lab]) time = Math.max(time, hm2m(TM.slots[lab])); // the first moment starts when the day starts
			if (activity && TM.at[p[0]]) time = Math.max(time, hm2m(TM.at[p[0]]));
			const dur = durOf(p, txt);
			const t = { start: time, end: time + dur, dur, travel, dep, arr, segs, segT, multi: dayLike(lab) && lab.includes("–") };
			out[si + ":" + k] = t; seen.set(i, t);
			time += dur; prev = i;
		});
	});
	// the way back to the hotel at the end of the day
	const back = []; for (let k = cur; k < R.length - 1; k++) back.push([e.pts[R[k]], e.pts[R[k + 1]]]);
	out.back = back.length && e.pts[R[R.length - 1]]?.[3] === "h" ? back : [];
	return out;
}
// ---- how to go from one place to the next (data/transport.js), with the live route in Google Maps
const TRANSPORT = window.TRANSPORT || {}, BUY = window.BUY || {};
const yen = (n) => "¥" + Math.round(n).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ");
// Euros next to yen. One rate for the whole guide (approximate, to update before leaving).
const EUR_RATE = 160; // ¥ for 1 €
const eurN = (n) => { const e = n / EUR_RATE; const v = e < 10 ? Math.round(e * 2) / 2 : e < 100 ? Math.round(e) : Math.round(e / 5) * 5; return v.toLocaleString("fr-FR", { maximumFractionDigits: 1 }).replace(/\u202f|\u00a0/g, " "); };
const eur = (n) => `${eurN(n)} €`;
const yenE = (n) => `${yen(n)} (≈ ${eur(n)})`; // "¥14 720 (≈ 90 €)"
// Adds euros after every yen amount or range written in a text: "~¥2 500 à deux" → "~¥2 500 (≈ 15 €) à deux".
const eurify = (t) => String(t ?? "").replace(/¥\s?(\d[\d  \u202f]*\d|\d)(?:\s?[–-]\s?(\d[\d  \u202f]*\d))?(?!\s*\(≈)/g, (m, a, b) => {
	const n = (x) => +x.replace(/[^\d]/g, "");
	return b ? `${m} (≈ ${eurN(n(a))}–${eur(n(b))})` : `${m} (≈ ${eur(n(a))})`;
});
function buyLink(key) {
	if (!key) return null;
	if (key.startsWith("flights:")) { const [, a, b, dt] = key.split(":"); return { lab: "Google Flights", url: "https://www.google.com/travel/flights?q=" + encodeURIComponent(`Flights from ${a} to ${b} on ${dt}`), key: "flights" }; }
	const B = BUY[key]; return B ? { lab: B[0], url: B[1], note: B[2], key } : null;
}
const MODE = { walk: "🚶", metro: "🚇", train: "🚆", shinkansen: "🚄", bus: "🚌", car: "🚗", plane: "✈️", ropeway: "🚡", boat: "⛴️", taxi: "🚕", tram: "🚋" };
function legInfo(a, b) {
	const k = kmRaw(a, b), T = TRANSPORT[a[0] + ">" + b[0]];
	if (T) return { mode: T[0], how: T[1], min: legOf(a, b), price: T[2], buy: T[3], plab: T[4] };
	if (k < 1.3) return { mode: "walk", how: `À pied, ~${Math.max(3, Math.round((k * 1.25 / 4.5) * 60))} min`, min: Math.round((k * 1.25 / 4.5) * 60) };
	return { mode: "train", how: `Transport en commun ou taxi, ≈ ${fmtMin(legOf(a, b))} : voir l’itinéraire`, min: legOf(a, b) };
}
const MODE_LAB = { walk: "À pied", metro: "Métro", train: "Train", shinkansen: "Shinkansen", bus: "Bus", car: "Voiture", plane: "Avion", ropeway: "Téléphérique", boat: "Bateau", taxi: "Taxi", tram: "Tram" };
// A short name for a leg ("Métro Midōsuji", "Keihan"), else the mode.
function legName(L) {
	if (L.mode === "walk") return "À pied";
	const clean = (c) => c.replace(/\s*\(.*$/, "").replace(/\s+(depuis|jusqu|~|selon|par |n°|direct depuis|\d).*$/, "").replace(/\.$/, "").trim();
	const parts = String(L.how || "").split(/[,;:.]| puis | ou | → |Sinon /).map(clean);
	const ok = parts.filter((x) => x.length >= 2 && x.length <= 30 && !/^(À pied|Avec|Toujours|Transport|Assis|le |la |être|\d)/i.test(x));
	const kind = { shinkansen: /Shinkansen|Nozomi|Hikari/, plane: /^Vol/, bus: /^Bus/, ropeway: /Téléphérique|Ropeway/, train: /JR|^Train|Keihan|Hankyū|Kintetsu|Keikyū|Enoden|Express|Tōbu|Yurikamome|Tozan|Fujikyū|Ligne/, metro: /^Métro/ }[L.mode];
	const c = (kind && ok.find((x) => kind.test(x))) || ok[0]; // the part that names the vehicle of the leg's icon
	return c ? c[0].toUpperCase() + c.slice(1) : MODE_LAB[L.mode] || "Trajet";
}
// A leg of a journey (from or to a station, or far): shown with its times in the plan, and labelled on the map.
const isTrip = (a, b) => { const k = kmRaw(a, b); return k >= 0.12 && a[0] !== b[0] && (/^[to]$/.test(a[3]) || /^[to]$/.test(b[3]) || k >= 12); };
const MCOL = { shinkansen: "#1769b5", train: "#2c7a5b", metro: "#2c7a5b", tram: "#2c7a5b", bus: "#b0660f", car: "#555c66", taxi: "#555c66", plane: "#6a4bb5", ropeway: "#a23a6a", boat: "#16808a", walk: "#7a8089" };
function legPath(a, b) { const V = window.VIA || {}, k = V[a[0] + ">" + b[0]] || (V[b[0] + ">" + a[0]] || []).slice().reverse(); return [[a[1], a[2]], ...k, [b[1], b[2]]]; }
// All the journey legs of a day, in order.
function tripLegs(e, sch) {
	const pos = (k) => k.split(":").map(Number), out = [];
	for (const k of Object.keys(sch).filter((x) => /^\d+:\d+$/.test(x)).sort((x, y) => pos(x)[0] - pos(y)[0] || pos(x)[1] - pos(y)[1])) if (!sch[k].again) for (const [a, b] of sch[k].segs || []) if (isTrip(a, b)) out.push([a, b, legInfo(a, b)]);
	for (const [a, b] of sch.back || []) if (isTrip(a, b)) out.push([a, b, legInfo(a, b)]);
	return out;
}
// A leg between two steps: one line (mode · time · price) that opens on the details, the ticket and Google's route.
function legRow(a, b, dep) {
	if (!a || !b || a[0] === b[0] || kmRaw(a, b) < 0.12) return "";
	const L = legInfo(a, b), tm = L.mode === "car" ? "driving" : L.mode === "walk" ? "walking" : "transit";
	const url = `https://www.google.com/maps/dir/?api=1&origin=${a[2]},${a[1]}&destination=${b[2]},${b[1]}&travelmode=${tm}`;
	const B = buyLink(L.buy);
	const price = L.plab ? eurify(L.plab) : L.price ? `≈ ${yenE(L.price)} par personne` : "";
	const buy = B ? (B.key === "suica" ? `<span class="lbuy">Carte Suica</span>` : `<a class="lbuy" href="${B.url}" target="_blank" rel="noopener">Acheter · ${esc(B.lab)} ↗</a>`) : "";
	const sum = [esc(legName(L)), L.min ? fmtMin(L.min) : "", L.price ? `${yen(L.price)} · ${eur(L.price)}` : ""].filter(Boolean).join(" · ");
	const big = isTrip(a, b);
	const head = big ? `<span><b>${esc(legName(L))}</b><small>${[dep != null ? `${m2hm(dep)} → ${m2hm(dep + (L.min || 0))}` : "", L.min ? fmtMin(L.min) : "", L.price ? `${yen(L.price)} · ${eur(L.price)}` : ""].filter(Boolean).map((x) => `<span class="nw">${x}</span>`).join(" · ")}</small></span>` : `<span>${sum}</span>`;
	return `<details class="leg m-${L.mode}${big ? " big" : ""}" style="--mc:${MCOL[L.mode] || "#7a8089"}"><summary><i>${MODE[L.mode] || "→"}</i>${head}</summary><div class="lgb"><p>${esc(L.how)}</p>${price ? `<p class="lp">${esc(price)}</p>` : ""}<p class="la">${buy}<a href="${url}" target="_blank" rel="noopener">Itinéraire Google Maps ↗</a></p></div></details>`;
}
const tmLabel = (t) => !t ? "" : t.multi ? `≈ ${fmtMin(t.dur)} par jour` : t.dur ? `${m2hm(t.start)} → ${m2hm(t.end)} · ${fmtMin(t.dur)}` : m2hm(t.start);

// One step of the day: time on the left, its number, what we do, a photo.
function stopCard(e, i, N, txt, t, d) {
	const p = e.pts[i], q = gq(p[0]), added = d && inPlan(d, p[0]), opt = d && dayAddAlts(d).some((a) => altOn(a) && a.pts.some((x) => x[0] === p[0]));
	const mark = added ? `<span class="mark">ajouté par nous · <span role="button" tabindex="0" data-unadd="${esc(p[0])}">annuler</span></span>` : opt ? `<span class="mark opt">✦ option choisie</span>` : "";
	const pic = p[4] ? `<img src="${IMG(p[4])}" alt="" loading="lazy">` : `<span class="np" data-g="${i}">${q && typeof q === "object" ? "Autour" : ""}</span>`;
	const x = q && typeof q === "object" ? `<em>Voir les adresses autour →</em>` : "";
	const dur = !t ? "" : t.multi ? `≈ ${fmtMin(t.dur)} par jour` : t.dur ? `${fmtMin(t.dur)} sur place` : "";
	return `<div class="step" data-pi="${i}" data-name="${esc(p[0])}"><time>${t && !t.multi ? m2hm(t.start) : ""}</time><i class="nb">${N[i]}</i><button type="button" class="pc" data-pi="${i}"><span class="tx"><b>${esc(p[0])}</b>${mark}${txt ? `<span>${esc(txt)}</span>` : ""}${dur ? `<small>${dur}</small>` : ""}${x}</span>${pic}</button></div>`;
}
const cleanHotel = (n) => String(n || "").replace(/ \(idée\)/, "");

function timeline(d, e, N, sch) {
	const tl = [], used = new Set(), hnote = [];
	const hotelIdx = e.pts.findIndex((p) => p[3] === "h");
	let hotelAt = null, lastCity = null, lastSta = null, staAt = null; // staAt: the last station and when we got there
	const sta = (p, time, note, i) => `<div class="step sta"${i != null ? ` data-pi="${i}"` : ""}><time>${time != null ? m2hm(time) : ""}</time><i class="nb"></i><p class="mv"><b>${esc(p[0])}</b>${note ? `<span>${esc(note)}</span>` : ""}</p></div>`;
	const multiCity = dayCities(e).length > 1;
	(e.slots || []).forEach(([lab, steps], si) => {
		if (sch["arr:" + si]?.length) for (const [a, b] of sch["arr:" + si]) tl.push(legRow(a, b));
		const h5 = `<h5 class="sec${dayLike(lab) ? " dl" : ""}">${esc(lab)}</h5>`, late = si > 0 && sch[si + ":0"]?.segs?.some(([a, b]) => isTrip(a, b)); // a journey is not cut by the title of the next moment
		if (!late) tl.push(h5);
		steps.forEach(([i, txt], k) => {
			const p = i != null ? e.pts[i] : null, t = sch[si + ":" + k];
			// the journey first: where we leave from, each train with its times, each change; then where we are
			if (t?.segs?.length && !t.again) {
				t.segs.forEach(([a, b], n) => {
					const [clock, end] = t.segT[n];
					if (isTrip(a, b) && lastSta !== a[0] && (a[3] === "t" || a[3] === "o")) tl.push(sta(a, clock, "", null));
					if (isTrip(a, b) && staAt?.[0] === a[0] && clock - staAt[1] >= 12) tl.push(`<p class="wait">${fmtMin(clock - staAt[1])} sur place</p>`);
					tl.push(legRow(a, b, clock)); lastSta = b[0]; staAt = [b[0], end];
					if (n < t.segs.length - 1 && isTrip(a, b) && b[3] === "t") tl.push(sta(b, end, "", null));
				});
			}
			if (late && k === 0) tl.push(h5);
			if (p) { lastSta = p[0]; if (p[3] !== "t") staAt = null; }
			if (multiCity && p && p[3] === "s") {
				const c = cityOf(p), key = c ? c.name : "en route";
				if (key !== lastCity) { tl.push(c ? `<div class="cdiv"><b>${esc(c.name)}</b><small>${esc(c.jp)}</small></div>` : `<div class="cdiv road"><b>En route</b></div>`); lastCity = key; }
			}
			if (p?.[3] === "t") { tl.push(sta(p, t && !t.multi ? t.arr : null, txt, i)); return; }
			if (!p) { tl.push(`<div class="step go"><time>${t && !t.multi ? m2hm(t.start) : ""}</time><i class="nb"></i><p class="mv">${p ? `<b>${esc(p[0])}</b> · ` : ""}${esc(txt)}</p></div>`); return; }
			if (p[3] === "h" && e.hotel) {
				if (t && !t.again && t.segs?.some(([a, b]) => isTrip(a, b))) { tl.push(`<div class="step sta arr" data-pi="${i}"><time>${m2hm(t.arr)}</time><i class="nb">⌂</i><p class="mv"><b>${esc(/idée|réservé/.test(e.hotel.name) ? p[0].replace(/ \(idée\)/, "") : cleanHotel(e.hotel.name))}</b><span>${esc(txt)}</span></p></div>`); hotelAt = hotelAt ?? t.arr; return; }
				hnote.push(txt); if (t && hotelAt == null && !t.multi) hotelAt = t.start; return;
			}
			if (used.has(i)) { tl.push(`<div class="step go again" data-pi="${i}"><time>${t && !t.multi ? m2hm(t.start) : ""}</time><i class="nb">${N[i]}</i><button type="button" class="mv pc2" data-pi="${i}"><b>${esc(p[0])}</b> · ${esc(txt)}</button></div>`); return; }
			used.add(i);
			tl.push(stopCard(e, i, N, txt, t, d));
		});
	});
	const rest = e.pts.map((p, i) => [p, i]).filter(([p, i]) => p[3] === "s" && !used.has(i));
	if (rest.length) { tl.push('<h5 class="sec">Aussi</h5>'); rest.forEach(([, i]) => tl.push(stopCard(e, i, N, "", null, d))); }
	for (let k = tl.length - 1; k >= 0; k--) if (tl[k].startsWith('<h5') && (k == tl.length - 1 || tl[k + 1].startsWith('<h5'))) tl.splice(k, 1);
	if (sch.back?.length) for (const [a, b] of sch.back) tl.push(legRow(a, b));
	if (e.hotel) tl.push(`<h5 class="sec">Ce soir</h5><div class="step h" ${hotelIdx >= 0 ? `data-pi="${hotelIdx}"` : ""}><time>${hotelAt != null ? m2hm(hotelAt) : ""}</time><i class="nb">⌂</i><button type="button" class="stay" ${hotelIdx >= 0 ? `data-pi="${hotelIdx}"` : ""}><span class="tx"><b>${esc(cleanHotel(e.hotel.name))}${/\(idée\)/.test(e.hotel.name) ? ` <em class="idea">idée</em>` : ""}</b><span>${esc(e.hotel.area)}${hnote.length ? " · " + esc(hnote.join(" · ")) : ""}</span></span></button></div>`);
	const st = stayOfDay(d.id);
	if (e.hotel && st && !st.booked && !st.home) tl.push(`<p class="tonight"><span role="button" tabindex="0" data-plan="hotels">${hotels[st.key] ? "Changer d’hôtel" : "Choisir l’hôtel"} →</span></p>`);
	const rm = editsOf(d).remove || [];
	if (rm.length) tl.push(`<p class="removed">Retiré par nous : ${rm.map((n) => `<b>${esc(n)}</b> <span role="button" tabindex="0" data-unrm="${esc(n)}">remettre</span>`).join(" · ")}</p>`);
	return tl.join("");
}

// The essentials of a day, as a short list: where we sleep, how we move, when, daylight.
function facts(d, e, sch) {
	const out = [];
	const hi = e.pts.findIndex((p) => p[3] === "h");
	if (e.hotel) out.push(["Nuit", `<button type="button" class="stay2" ${hi >= 0 ? `data-pi="${hi}"` : ""}><i>⌂</i>${esc(cleanHotel(e.hotel.name))}</button>${/\(idée\)/.test(e.hotel.name) ? ` <em class="idea">idée</em>` : ""}`]);
	const tr = tripLegs(e, sch).filter(([, , L]) => L.mode !== "walk"), trMin = tr.reduce((s, [, , L]) => s + (L.min || 0), 0);
	if (trMin >= 40) out.push(["Trajet", `<span class="trj">${tr.map(([, , L]) => `<span style="--mc:${MCOL[L.mode] || "#7a8089"}">${MODE[L.mode] || ""} ${fmtMin(L.min)}</span>`).join("<i>›</i>")}</span><small>≈ ${fmtMin(trMin)} de transport</small>`]);
	const tms = Object.entries(sch).filter(([k]) => k.includes(":") && !k.startsWith("arr:")).map(([, t]) => t).filter((t) => t && !t.multi && !t.again);
	const stops = e.pts.filter((p) => p[3] === "s").length;
	const span = tms.length ? `${m2hm(Math.min(...tms.map((t) => t.start)))} → ${m2hm(Math.max(...tms.map((t) => t.end)))}` : "";
	if (span || stops) out.push(["Programme", [span, stops ? `${stops} étape${stops > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ")]);
	const sun = sunLine(d, e); if (sun) out.push(["Soleil", sun]);
	return `<dl class="facts">${out.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
}

function body(d) {
	const e = eff(d), N = nums(e), sch = schedule(d, e);
	const vl = dayVideos(e), loc = localsOf(d), arr = AROUND[d.osm] || [];
	const firstS = e.pts.findIndex((p) => p[3] === "s" && typeof gq(p[0]) === "string");
	const heroV = vl[0] ? `<button type="button" class="hplay" data-vid="${vl[0].id}">▶ La journée en vidéo · ${esc(vl[0].dur)}</button>` : "";
	let cs = dayCities(e), loop = false;
	if (cs.length >= 3 && cs[0].name === cs[cs.length - 1].name) { cs = cs.slice(0, -1); loop = true; } // a day out and back: "Sapporo ⇄ Otaru"
	const cities = cs.length ? (cs.length > 4 ? [cs[0], { name: "…", jp: "" }, cs[cs.length - 1]] : cs).map((c) => `<span>${esc(c.name)}${c.jp ? `<small>${esc(c.jp)}</small>` : ""}</span>`).join(loop && cs.length === 2 ? '<i>⇄</i>' : '<i>→</i>') + (loop && cs.length > 2 ? '<i>↩</i>' : "") : esc(e.city || d.city);
	const head = `<div class="hov"><p class="kick"><span class="pt p${d.part}">${esc((PART[d.part] || [""])[0])}</span>${typeof d.n == "number" ? "Jour " + d.n + " · " : /nuit/i.test(d.n || "") ? esc(d.n) + " · " : ""}${esc(d.date)}</p><h2 class="cities">${cities}</h2><p class="ttl">${esc(e.title || d.title)}</p></div>`;
	const hero = e.hero ? `<figure class="ph hero"><img src="${IMG(e.hero)}" alt="${esc(e.cap)}"><figcaption>${esc(e.cap)}</figcaption>${heroV}${head}</figure>`
		: `<figure class="ph hero" ${firstS >= 0 ? `data-gh="${firstS}"` : ""}>${firstS >= 0 ? `<figcaption>${esc(e.pts[firstS][0])}</figcaption>` : ""}${heroV}${head}</figure>`;
	const i = D.indexOf(d), nx = D[i + 1], pv = D[i - 1];
	// what can still be decided for this day, shown on the "plan this day" bar (the suggestions themselves live in the explorer)
	const st = stayOfDay(d.id), nOpt = optionItems(d).filter((x) => x.kind === "alt" || (x.kind === "fork" && !x.on)).length, nAdr = loc.length + arr.length;
	const E = editsOf(d), nEd = (E.add?.length || 0) + (E.remove?.length || 0);
	const chips = [st && !st.booked && !st.home ? `<button type="button" data-plan="hotels">${hotels[st.key] ? "✓ hôtel choisi" : "⌂ hôtel à choisir"}</button>` : "", nOpt ? `<button type="button" data-plan="options">✦ ${nOpt} option${nOpt > 1 ? "s" : ""}</button>` : "", nAdr ? `<button type="button" data-plan="around">${nAdr} adresses autour</button>` : ""].filter(Boolean);
	const planbar = chips.length || nEd ? `<div class="planbar"><span class="pbl">À décider</span>${chips.join("")}${nEd ? `<span class="pbe">${nEd} modification${nEd > 1 ? "s" : ""} de notre part</span>` : ""}</div>` : "";
	return `<div class="dside">${hero}
${facts(d, e, sch)}
<p class="lead">${esc(e.story)}</p>${(e.story || "").length > 200 ? `<button type="button" class="more" data-more>Lire la suite</button>` : ""}
${planbar}</div>
<div class="dmain"><h4 class="ph4">Le programme</h4><div class="tl">${timeline(d, e, N, sch)}</div>${e.tip ? `<p class="tip">${esc(e.tip)}</p>` : ""}
<div class="acts">${e.pts.some((q) => q[3] === "s") ? `<button type="button" class="btn pri" data-tour>▶ Visite guidée</button>` : ""}<a class="btn" href="${routeURL(e)}" target="_blank" rel="noopener">Itinéraire du jour ↗</a></div>
${vl.length ? `<details class="fold vfold"><summary><b>En vidéo</b><span>${vl.length} vidéos de la journée</span></summary><div class="fb"><div class="vids">${vl.map(vidCard).join("")}</div></div></details>` : ""}
<nav class="dnav">${pv ? `<button type="button" data-go="${i - 1}"><small>‹ Avant</small><b>${esc(pv.date || "Vue d’ensemble")}</b></button>` : "<span></span>"}${nx ? `<button type="button" class="nx" data-go="${i + 1}"><small>Ensuite ›</small><b>${esc(nx.date)} · ${esc(eff(nx).city || nx.city)}</b></button>` : ""}</nav></div>`;
}

// Sunrise / sunset (NOAA "sunrise equation"), shown in Japan time.
const MONTHS = { janv: 0, févr: 1 };
function dayDate(d) {
	const m = d.date.match(/(\d+)(?:er)?[^\d]*?(janv|févr)?/); if (!m) return null;
	const mo = d.date.slice(m.index).match(/janv|févr/);
	return mo ? new Date(Date.UTC(2027, MONTHS[mo[0]], +m[1])) : null;
}
function sunTimes(date, lat, lng) {
	const r = Math.PI / 180, n = Math.round((date - Date.UTC(2000, 0, 1, 12)) / 864e5) + 0.0008;
	const J = n - lng / 360, M = (357.5291 + 0.98560028 * J) % 360;
	const C = 1.9148 * Math.sin(M * r) + 0.02 * Math.sin(2 * M * r) + 0.0003 * Math.sin(3 * M * r);
	const lam = (M + C + 180 + 102.9372) % 360;
	const Jt = 2451545 + J + 0.0053 * Math.sin(M * r) - 0.0069 * Math.sin(2 * lam * r);
	const sd = Math.sin(lam * r) * Math.sin(23.4397 * r), cd = Math.cos(Math.asin(sd));
	const w = Math.acos((Math.sin(-0.833 * r) - Math.sin(lat * r) * sd) / (Math.cos(lat * r) * cd)) / r;
	const ms = (j) => (j - 2440587.5) * 864e5;
	return [ms(Jt - w / 360), ms(Jt + w / 360)];
}
const hm = (ms) => new Date(ms).toLocaleTimeString("fr-FR", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit" }).replace(":", " h ");
function sunLine(d, e) {
	const dt = dayDate(d), p = e.pts.find((q) => q[3] === "h") || e.pts.find((q) => q[3] === "s") || e.pts[0];
	if (!dt || !p) return "";
	const [a, b] = sunTimes(dt, p[2], p[1]), len = Math.round((b - a) / 6e4);
	return `lever ${hm(a)} · coucher ${hm(b)} <small>(${Math.floor(len / 60)} h ${String(len % 60).padStart(2, "0")} de jour)</small>`;
}
const km = (a, b) => { const r = Math.PI / 180, dl = (b[2] - a[2]) * r, dg = (b[1] - a[1]) * r; const h = Math.sin(dl / 2) ** 2 + Math.cos(a[2] * r) * Math.cos(b[2] * r) * Math.sin(dg / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };

// ---- videos (real picks, see scripts/fetch-videos.mjs)
const ytThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const ytEmbed = (id, auto = 1) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=${auto}&rel=0&modestbranding=1&playsinline=1`;
const fmtViews = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " M" : Math.round(n / 1e3) + " k") + " vues";
const placeVideos = (name) => VIDEOS["p:" + name] || [];
function dayVideos(e) {
	const seen = new Set(), out = [];
	const add = (v) => { if (v && !seen.has(v.id)) { seen.add(v.id); out.push(v); } };
	(e.vids || []).forEach(([, q]) => (VIDEOS["q:" + q] || []).slice(0, 1).forEach(add));
	e.pts.forEach((p) => p[3] === "s" && placeVideos(p[0]).slice(0, 1).forEach(add));
	(e.vids || []).forEach(([, q]) => (VIDEOS["q:" + q] || []).forEach(add));
	const snow = (v) => (/snow|winter|雪|冬|❄/i.test(v.t) ? 1 : 0);
	return out.map((v, i) => [v, i]).sort((a, b) => snow(b[0]) - snow(a[0]) || a[1] - b[1]).map(([v]) => v).slice(0, 4);
}
const VMAP = new Map();
function vidCard(v) { VMAP.set(v.id, v); return `<button type="button" class="vc" data-vid="${v.id}"><span class="vt"><img src="${ytThumb(v.id)}" alt="" loading="lazy"><i>▶</i><em>${esc(v.dur)}</em></span><b>${esc(v.t)}</b><small>${esc(v.ch)} · ${fmtViews(v.views)}</small></button>`; }
function playVideo(id) {
	const v = VMAP.get(id) || { id, t: "", ch: "" };
	let el = $("player"); if (!el) { el = document.createElement("div"); el.id = "player"; el.className = "player"; document.body.append(el); el.onclick = (ev) => { if (ev.target === el || ev.target.closest(".x")) el.remove(); }; }
	el.innerHTML = `<div class="pbox"><div class="pv"><iframe src="${ytEmbed(id)}" title="${esc(v.t)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div><div class="pm"><div><b>${esc(v.t)}</b><small>${esc(v.ch)}${v.views ? " · " + fmtViews(v.views) : ""}</small></div><a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">YouTube ↗</a><button type="button" class="x" aria-label="Fermer">×</button></div></div>`;
}
// ---- locals' picks (scripts/local-src.mjs → data/local.js, verified on Google)
const KIND = { food: ["食", "Manger", "var(--food)"], drink: ["酒", "Boire", "var(--bar)"], cafe: ["珈", "Café", "var(--cafe)"], sweet: ["甘", "Douceur", "var(--temple)"], bath: ["湯", "Bain", "var(--onsen)"], shop: ["店", "Boutique", "var(--shop)"] };
const LOCAL_OPT = { d9: "hakone", d18: "kanazawa", d18b: "kanazawa" }; // fork days: the picks belong to one option ("d18:tokyo" for another)
const localsOf = (d) => (!d.fork ? LOCAL[d.id] || [] : LOCAL[`${d.id}:${ch[d.fork]}`] || (ch[d.fork] === LOCAL_OPT[d.id] ? LOCAL[d.id] || [] : []));
// ---------------------------------------------------------------- alternatives: branches on the map, a sheet, add/remove, ready-made routes
const altDay = (a) => D.find((d) => d.id === a.day);
const altActive = (a) => (a.kind === "fork" ? ch[a.fork] === a.opt : altOn(a));
const altFits = (a) => !a.only || Object.entries(a.only).every(([k, v]) => ch[k] === v);
function openAlt(a) {
	const d = altDay(a); if (!d) return;
	if (act !== d && act?.view !== "all") activate(d);
	const p = a.kind === "fork" ? d.opts[a.opt].pts.find((x) => x[3] === "s") : a.pts.find((x) => x[3] === "s") || a.pts[0];
	const q = gq(p[0]);
	showSheet({ kind: "alt", alt: a, badge: `<i class="n" style="--c:var(--g)">✦</i>`, kicker: `Variante · ${d.date}`, title: a.title, name: p[0], story: a.gain, storyLab: "Ce qu’on gagne", lat: p[2], lng: p[1], q: typeof q === "string" ? q : null });
}
function setAlt(a, on) {
	if (a.kind === "fork") { const prev = DEF[a.fork]; ch[a.fork] = on ? a.opt : prev; saveState({ choices: { [a.fork]: ch[a.fork] } }); }
	else { if (on) alts[a.id] = true; else delete alts[a.id]; saveState({ alts: { [a.id]: on ? true : null } }); }
	effMemo.clear(); STAYS = null;
	refreshRail();
	toast(on ? `✦ ${a.short} ajouté au voyage` : `${a.short} retiré`);
	if (act) { drawDay(act); }
	if (cur?.alt === a) updAltBtn();
	if (X?.tab === "options") { X.items = optionItems(X.d); renderX(true); }
	pushCtx();
}
function updAltBtn() { const b = $("altb"); if (b && cur?.alt) { const on = altActive(cur.alt); b.textContent = on ? (cur.alt.kind === "fork" ? "✓ Option choisie · revenir au plan" : "✓ Dans le voyage · retirer") : (cur.alt.kind === "fork" ? "Choisir cette option" : "Ajouter au voyage"); b.classList.toggle("on", on); } }
function applyRoute(r) {
	for (const a of ALTS) if (a.kind === "add") { if (r.alts.includes(a.id)) alts[a.id] = true; else delete alts[a.id]; }
	Object.assign(ch, r.ch);
	saveState({ choices: ch, alts: Object.fromEntries(ALTS.filter((a) => a.kind === "add").map((a) => [a.id, alts[a.id] ? true : null])) });
	effMemo.clear(); STAYS = null;
	render(); activate(act || D[0], true);
	toast(`Parcours « ${r.title} »`);
}
const routeIs = (r) => Object.entries(r.ch).every(([k, v]) => ch[k] === v) && ALTS.filter((a) => a.kind === "add").every((a) => !!alts[a.id] === r.alts.includes(a.id));
function routesBlock() {
	return `<div class="routes">${ROUTES.map((r) => `<button type="button" class="rt${routeIs(r) ? " on" : ""}" data-route="${r.id}"><b>${esc(r.title)}</b><span>${esc(r.desc)}</span>${routeIs(r) ? "<em>actuel</em>" : ""}</button>`).join("")}</div>
<p class="rhint">Chaque jour a aussi ses options, sous son histoire : survole-les pour voir le trajet, clique pour choisir.</p>`;
}

// ---------------------------------------------------------------- options of a day: pick a version, see its route and its travel time
// Travel time, estimated from straight-line distances (no transit data for Japan in Google's APIs): walk, local
// train/bus, Shinkansen or plane by distance. Good enough to compare versions, not a timetable.
function legMin(a, b) {
	const k = kmRaw(a, b);
	if (k < 0.15) return 0;
	if (k <= 2.6) return (k * 1.25 / 4.5) * 60;
	if (k <= 60) return 12 + (k * 1.3 / 32) * 60;
	if (k <= 450) return 25 + (k / 170) * 60;
	return 150 + (k / 700) * 60; // plane, airports included
}
function routeStats(e) {
	const r = (e.route || []).filter((i, k, a) => i !== a[k - 1]).map((i) => e.pts[i]).filter(Boolean);
	let min = 0, km = 0;
	for (let i = 1; i < r.length; i++) { min += legMin(r[i - 1], r[i]); km += kmRaw(r[i - 1], r[i]); }
	return { min: Math.round(min), km: Math.round(km) };
}
const fmtMin = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, "0")}`);
// A version: "plan", "alt:<id>" (an addition) or "opt:<key>" (an option of the day's choice).
function dayAddAlts(d) { return ALTS.filter((a) => a.kind === "add" && a.day === d.id && altFits(a)); }
function effVersion(d, v) {
	const saveA = alts, saveC = ch;
	alts = { ...alts }; ch = { ...ch };
	for (const a of dayAddAlts(d)) delete alts[a.id];
	if (v.startsWith("alt:")) alts[v.slice(4)] = true;
	if (v.startsWith("opt:")) { ch[d.fork] = v.slice(4); for (const a of ALTS.filter((x) => x.kind === "add" && x.day === d.id)) if (!altFits(a)) delete alts[a.id]; }
	try { return withOrigin(d, eff0(d)); } finally { alts = saveA; ch = saveC; }
}
function currentAdd(d) { const a = dayAddAlts(d).find((x) => alts[x.id]); return a ? "alt:" + a.id : "plan"; }
// Hover: the version's route as a ghost on the map; click: choose it.
let ghostFor = null;
function previewVersion(d, v) {
	if (!gOK || act !== d || ghostFor === v) return;
	ghostFor = v; clear("alt");
	if (!v) return;
	const e = effVersion(d, v), r = (e.route || []).map((i) => e.pts[i]).filter(Boolean);
	line("alt", r.map((p) => ({ lat: p[2], lng: p[1] })), { color: "#1f5f4e", weight: 4, opacity: 0.9, z: 6 });
	e.pts.forEach((p) => { if (p[3] === "s" && !eff(d).pts.some((q) => q[0] === p[0])) marker("alt", { lat: p[2], lng: p[1], cls: "altp", html: `<b>✦</b><span>${esc(p[0])}</span>`, z: 50, title: p[0] }); });
	const all = [...eff(d).pts, ...e.pts].map((p) => [p[1], p[2]]);
	fly(viewFor(all, 15.3));
	const box = $("vinfo-" + d.id); if (box) box.innerHTML = verInfo(d, v);
}
function endPreview(d) {
	if (ghostFor === null) return;
	ghostFor = null; clear("alt");
	const box = $("vinfo-" + d.id); if (box) box.innerHTML = verInfo(d, d.fork && !dayAddAlts(d).length ? "opt:" + ch[d.fork] : currentAdd(d));
	if (act === d && sheet.hidden) fly(viewForDay(d));
}
function chooseVersion(d, v) {
	ghostFor = null; clear("alt");
	if (v.startsWith("opt:")) { ch[d.fork] = v.slice(4); saveState({ choices: { [d.fork]: ch[d.fork] } }); }
	else { for (const a of dayAddAlts(d)) delete alts[a.id]; if (v.startsWith("alt:")) alts[v.slice(4)] = true; saveState({ alts: Object.fromEntries(ALTS.filter((a) => a.day === d.id && a.kind === "add").map((a) => [a.id, alts[a.id] ? true : null])) }); }
	effMemo.clear(); STAYS = null;
	const a = v.startsWith("alt:") && ALTS.find((x) => x.id === v.slice(4)); if (a) flashName = (a.pts.find((p) => p[3] === "s") || a.pts[0])[0];
	activate(d, true);
	pushCtx();
}

// ---------------------------------------------------------------- hotels: one finder per stay
// Where to sleep and why, per proposed hotel (the plan's idea stays as "proposé").
const STAY_INFO = {
	"OMO3 Asakusa (idée)": { zone: "Asakusa", why: "Le train Keikyū va direct de Haneda à Asakusa (~45 min, sans changement), et le Sensō-ji est à nous au réveil.", r: 700 },
	"Cross Hotel Osaka (idée)": { zone: "Namba – Dōtonbori", why: "On rentre à pied le soir ; le Kintetsu pour Nara part de Namba, le métro Midōsuji file à Umeda et Shin-Ōsaka.", r: 800 },
	"Mitsui Garden Hotel Kyoto Shijō (idée)": { zone: "Shijō – Karasuma", why: "Métro et Hankyū (direct depuis Osaka), Nishiki et Gion à 15 min à pied, bus directs pour Kinkaku-ji et Arashiyama.", r: 900 },
	"Ryokan avec bain, ex. Hakone Ginyu (idée)": { zone: "Miyanoshita – Gōra", why: "Sur la ligne du train de montagne, et le téléphérique pour Ōwakudani part de Gōra le lendemain matin. Prendre un ryokan avec bain.", r: 2600, q: "旅館 温泉" },
	"Ryokan à Kinosaki (idée)": { zone: "Kinosaki Onsen", why: "Dans le village : on fait la tournée des sept bains à pied, en yukata.", r: 900, q: "旅館" },
	"Ryokan face au Fuji, ex. Shuhokaku Kogetsu (idée)": { zone: "Rive est du lac Kawaguchi", why: "Le Fuji en face de la chambre au-dessus du lac, et Chūreitō à 15 min le lendemain à l’aube.", r: 1800, q: "旅館 ホテル 富士山 見える" },
	"Cross Hotel Sapporo (idée)": { zone: "Gare de Sapporo – Susukino", why: "Train direct pour Otaru et pour l’aéroport ; Susukino et Nijō à pied le soir.", r: 900 },
	"Hôtel près de la gare (idée)": { zone: "Gare d’Asahikawa", why: "Bus de Sōunkyō et bus de l’aéroport devant la gare ; ramen d’Asahikawa et Furarito autour.", r: 700 },
	"Hôtel à Kusatsu (idée)": { zone: "Kusatsu, autour du Yubatake", why: "Près du Yubatake pour en profiter le soir, et du terminal de bus le lendemain.", r: 900, q: "旅館 ホテル 温泉" },
	"Ryokan à Yudanaka, ex. Rakki Onsen (idée)": { zone: "Yudanaka – Shibu Onsen", why: "À 10 min en bus du sentier des singes. À Shibu Onsen, les clients ont en plus la clé des neuf bains du village.", r: 2200, q: "旅館 温泉" },
	"Hôtel à Hiroshima (idée)": { zone: "Hiroshima, centre", why: "Entre le mémorial et les restaurants ; tram direct pour la gare.", r: 1000 },
	"Hôtel à Kobe (idée)": { zone: "Kobe Sannomiya", why: "Au milieu des restaurants, à une station de Shin-Kobe et du Shinkansen.", r: 800 },
	"Hôtel à Shirogane Onsen (idée)": { zone: "Shirogane Onsen, Biei", why: "À côté de la cascade Shirahige, à 3 min de bus de l’étang bleu ; le bus direct pour Asahikawa part du village. Prendre le dîner à l’hôtel.", r: 1500, q: "ホテル 温泉" },
	"Hôtel avec onsen à Sōunkyō (idée)": { zone: "Village de Sōunkyō", why: "À pied du festival de glace et du téléphérique ; tous les hôtels du village ont un onsen.", r: 700, q: "ホテル 温泉" },
	"Ryokan avec onsen à Noboribetsu (idée)": { zone: "Noboribetsu Onsen", why: "Dans la rue principale : Jigokudani à pied, l’eau des bains vient du cratère.", r: 800, q: "旅館 ホテル 温泉" },
	"Hôtel au pied des pistes (idée)": { zone: "Furano, au pied des pistes", why: "Skis aux pieds ou presque ; la ville et ses restaurants à quelques minutes.", r: 2000 },
	"Hôtel près de la gare de Kanazawa (idée)": { zone: "Gare de Kanazawa – Ōmichō", why: "Le Shinkansen à la porte, le marché à 10 min, et les bus pour Shirakawa-gō partent de la gare.", r: 900, at: [36.5755, 136.652] },
	"Ryokan avec onsen à Nikkō (idée)": { zone: "Nikkō", why: "Près des sanctuaires et du bus pour la cascade de Kegon.", r: 1500, q: "旅館 ホテル" },
	"Ryokan à Shibu Onsen (idée)": { zone: "Shibu Onsen", why: "Le village des neuf bains, à 15 min en bus des singes de Jigokudani.", r: 700, q: "旅館" },
	"Hôtel à deux, Ginza (idée)": { zone: "Ginza – Higashi-Ginza", why: "Au centre pour les quatre jours : Tsukiji et Yūrakuchō à pied, métro direct pour Ueno et Omotesandō, et la ligne Asakusa va direct à Haneda le 2 au matin. Ou chez Alexandre.", r: 900 },
	"Hôtel à Abashiri (idée)": { zone: "Abashiri", why: "Près de la gare ou du port, d’où part le brise-glace.", r: 1500 },
	"Hôtel près d’une ligne directe pour Haneda (idée)": { zone: "Hamamatsuchō – Shinagawa", why: "Monorail ou Keikyū direct pour Haneda : l’avion décolle à 9 h 50.", r: 1800, at: [35.6405, 139.7462] },
};
const BOOKED = { "L’hôtel réservé à Kyoto": "L’hôtel de Kyoto est déjà réservé.", "L’hôtel réservé à Asakusa": "L’hôtel d’Asakusa est déjà réservé.", "Le logement réservé à Namba": "Le logement d’Osaka est déjà réservé.", "La pension réservée": "La pension de Zaō est déjà réservée.", "Le ryokan réservé": "Le ryokan de Kusatsu est déjà réservé.", "L’hôtel réservé": "L’hôtel de Kanazawa est déjà réservé." };
const ymd = (t) => new Date(t).toISOString().slice(0, 10);
function nightsOf(d) {
	const a = dayDate(d); if (!a) return [];
	const parts = d.date.split("→");
	let b = parts[1] ? dayDate({ date: parts[1] + (/(janv|févr)/.test(parts[1]) ? "" : " " + (d.date.match(/janv|févr/) || [""])[0]) }) : null;
	if (!b) b = new Date(+a + 864e5);
	return [+a, +b];
}
let STAYS = null, STAYS_KEY = "";
function stays() {
	const k = JSON.stringify(ch); if (STAYS && STAYS_KEY === k) return STAYS;
	const out = [];
	for (const d of D) {
		if (d.id === "intro") continue;
		const e = eff0(d); if (!e.hotel) continue;
		const name = e.hotel.name, [a, b] = nightsOf(d);
		const last = out[out.length - 1];
		if (last && last.name === name) { last.days.push(d); last.out = Math.max(last.out, b); continue; }
		const h = e.pts.find((p) => p[3] === "h"), info = STAY_INFO[name] || null;
		out.push({ key: `${name}@${d.id}`, name, days: [d], in: a, out: b, info, booked: BOOKED[name] || null, home: /chez|Tokyo, chez/i.test(name), at: info?.at || (h ? [h[2], h[1]] : null), city: e.city || d.city, part: d.part });
	}
	for (const s of out) { if (s.info?.nights) s.out = s.in + s.info.nights * 864e5; s.n = Math.round((s.out - s.in) / 864e5); }
	STAYS = out; STAYS_KEY = k; return out;
}
const stayOfDay = (id) => stays().find((s) => s.days.some((d) => d.id === id));
const fmtD = (t) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const stayDates = (s) => `${fmtD(s.in)} → ${fmtD(s.out)} · ${s.n} nuit${s.n > 1 ? "s" : ""}`;
const bookingURL = (name, s, adults = 2) => `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(name)}&checkin=${ymd(s.in)}&checkout=${ymd(s.out)}&group_adults=${adults}&no_rooms=1&lang=fr`;
const gHotelsURL = (name) => `https://www.google.com/travel/search?q=${encodeURIComponent(name)}`;
const HFILTERS = [
	{ k: "all", lab: "Tout", q: "ホテル 旅館" },
	{ k: "ryokan", lab: "Ryokan", q: "旅館" },
	{ k: "onsen", lab: "Avec onsen", q: "温泉 宿" },
	{ k: "city", lab: "Hôtel", q: "ホテル" },
];
let finder = null; // { stay, at, r, f, results }
let zoneCircle = null; // one ring at most, whatever happens
function clearZone() { zoneCircle?.setMap(null); zoneCircle = null; }
function drawZone() {
	if (!gOK || !finder) return;
	zoneCircle?.setMap(null);
	zoneCircle = new google.maps.Circle({ map, center: { lat: finder.at[0], lng: finder.at[1] }, radius: finder.r, strokeColor: "#1f5f4e", strokeOpacity: 0.9, strokeWeight: 2, fillColor: "#1f5f4e", fillOpacity: 0.07, clickable: false, zIndex: 2 });
	const dLat = finder.r / 111320, dLng = finder.r / (111320 * Math.cos((finder.at[0] * Math.PI) / 180));
	fly(viewFor([[finder.at[1] - dLng, finder.at[0] - dLat], [finder.at[1] + dLng, finder.at[0] + dLat]], 16.5));
}
async function runHotelSearch() {
	const F = finder; if (!F) return;
	if (!placesOK()) { if (X) { X.loading = false; X.err = "Il faut une clé Google Maps pour chercher les hôtels."; renderX(); } return; }
	const q = F.f === "custom" ? F.stay.info.q : HFILTERS.find((x) => x.k === F.f).q;
	const dLat = F.r / 111320, dLng = F.r / (111320 * Math.cos((F.at[0] * Math.PI) / 180));
	try {
		const { places } = await Place.searchByText({ textQuery: q, includedType: "lodging", fields: ["id", "displayName", "location", "rating", "userRatingCount", "primaryType", "primaryTypeDisplayName", "photos"], locationRestriction: { south: F.at[0] - dLat, north: F.at[0] + dLat, west: F.at[1] - dLng, east: F.at[1] + dLng }, maxResultCount: 20, language: "en", region: "jp" });
		if (finder !== F) return;
		F.results = places.filter((p) => p.location).map((p) => ({ id: p.id, name: p.displayName, lat: p.location.lat(), lng: p.location.lng(), rating: p.rating, n: p.userRatingCount || 0, type: p.primaryTypeDisplayName, ptype: p.primaryType, ph: p.photos?.[0] }))
			.map((r) => ({ ...r, dist: kmRaw([0, F.at[1], F.at[0]], [0, r.lng, r.lat]) * 1000 }))
			.filter((r) => r.dist <= F.r * 1.05);
		const sc = (r) => (Math.min(r.rating || 0, 4.6) * r.n + 3.8 * 80) / (r.n + 80) - (r.dist / F.r) * 0.15;
		F.results.sort((a, b) => sc(b) - sc(a));
	} catch (err) { console.warn(err); F.err = err.message; }
	// the plan's proposal, if it is a real hotel
	const pname = eff0(F.stay.days[0]).pts.find((p) => p[3] === "h")?.[0], pq = pname && gq(pname);
	if (typeof pq === "string" && !F.proposed) { try { const id = await resolveId(pq, F.stay.at[0], F.stay.at[1]); if (id) { const p = await details(id); F.proposed = { id, name: p.displayName, lat: p.location.lat(), lng: p.location.lng(), rating: p.rating, n: p.userRatingCount || 0, type: p.primaryTypeDisplayName, ph: p.photos?.[0], proposed: true, dist: kmRaw([0, F.at[1], F.at[0]], [0, p.location.lng(), p.location.lat()]) * 1000 }; } } catch {} }
	if (finder !== F) return;
	if (X) { X.loading = false; X.err = F.err && !F.results.length ? "Recherche Google impossible : " + F.err : null; renderX(true); drawX(); }
	pushCtx();
}
function hotelRows() { const F = finder; const list = F.results.filter((r) => r.id !== F.proposed?.id); return F.proposed ? [F.proposed, ...list] : list; }
function pickHotel(r) {
	const s = finder?.stay || cur?.stay; if (!s || !r) return;
	const was = hotels[s.key]?.id === r.id;
	if (was) delete hotels[s.key]; else { hotels[s.key] = { id: r.id, name: r.name, lat: r.lat, lng: r.lng }; flashName = "⌂"; }
	saveState({ hotels: { [s.key]: was ? null : hotels[s.key] } });
	effMemo.clear(); toast(was ? "Choix retiré" : `✓ ${r.name} pour ${s.n} nuit${s.n > 1 ? "s" : ""}`);
	refreshRail();
	if (act) { drawDay(act); }
	if (X) { renderX(true); drawX(); }
	if (cur?.placeId === r.id) updPickBtn();
	pushCtx();
}
function updAddBtn() { const b = $("saddb"); if (b && cur && act) { const on = inPlan(act, cur.gname || cur.title); b.textContent = on ? `✓ Dans le plan · retirer` : `＋ Mettre dans le plan du ${act.date}`; b.classList.toggle("on", !!on); } }
function updPickBtn() { const b = $("pickb"); if (b && cur?.stay) { const on = hotels[cur.stay.key]?.id === cur.placeId; b.textContent = on ? "✓ Choisi pour ces nuits" : "Choisir pour ces nuits"; b.classList.toggle("on", on); } }
// All the legs of the trip as chosen (days in order), with their day — for the tickets & budget block.
function allLegs() {
	const out = [];
	for (const d of D) {
		if (d.id === "intro") continue;
		const e = eff(d), sch = schedule(d, e);
		const pos = (k) => (k.startsWith("arr:") ? [+k.slice(4), -1] : k.split(":").map(Number));
		const keys = Object.keys(sch).filter((k) => k.includes(":")).sort((a, b) => { const [x1, y1] = pos(a), [x2, y2] = pos(b); return x1 - x2 || y1 - y2; });
		const segs = [];
		for (const k of keys) {
			const si = pos(k)[0], lab = e.slots?.[si]?.[0] || "", when = dayLike(lab) && !lab.includes("–") ? lab : d.date;
			const list = k.startsWith("arr:") ? sch[k] : sch[k].again ? [] : sch[k].segs || [];
			for (const sg of list) segs.push([...sg, k.startsWith("arr:") ? (e.slots?.[si - 1]?.[0] || d.date) : when]);
		}
		for (const sg of sch.back || []) segs.push([...sg, d.date]);
		for (const [a, b, when] of segs) if (a && b && a[0] !== b[0]) out.push({ d, a, b, when, L: legInfo(a, b) });
	}
	return out;
}
const RESERVE = new Set(["klook", "mishima", "smartex", "jreast", "jrwest", "jrhok", "hakone", "hwbus", "nohi", "tobu", "car", "flights"]);
function ticketsBlock() {
	const legs = allLegs();
	const total = legs.reduce((s, l) => s + (l.L.price || 0), 0);
	const jr = legs.filter((l) => ["smartex", "jreast", "jrwest", "jrhok"].includes((l.L.buy || "").split(":")[0])).reduce((s, l) => s + (l.L.price || 0), 0);
	const book = legs.filter((l) => RESERVE.has((l.L.buy || "").split(":")[0]) && (l.L.price || 0) > 0);
	const seen = new Set(), rows = [];
	for (const l of book) { const k = l.a[0] + ">" + l.b[0]; if (seen.has(k)) continue; seen.add(k); rows.push(l); }
	const B = (k) => buyLink(k);
	return `<div class="tix">
<div class="tx-v"><b>Pas de JR Pass.</b> Tous nos trajets JR du voyage font ≈ ${yenE(jr)} par personne, étalés sur 4 semaines et 3 régions ; le JR Pass coûte ${yenE(84000)} pour 14 jours et ${yenE(105000)} pour 21 jours. Mieux vaut acheter chaque trajet. <a href="https://japanrailpass.net/en/" target="_blank" rel="noopener">JR Pass ↗</a></div>
<div class="tx-v"><b>Une carte Suica chacun,</b> sur le téléphone (Apple Wallet ou Google Wallet) : métro, trains locaux, bus de ville, aéroports, et même les konbini. Pas de billet à acheter pour tous les trajets marqués « carte Suica ».</div>
<div class="tx-h">À réserver à l’avance</div>
<ul class="tx-l">${rows.map((l) => { const b = B(l.L.buy); return `<li><span class="tx-d">${esc(String(l.when).replace(/ janv\.| févr\./, "").replace(/ → .*/, ""))}</span><span class="tx-w"><b>${esc((window.BOOKTITLE || {})[l.a[0] + ">" + l.b[0]] || l.a[0].replace(/^Depuis /, "") + " → " + l.b[0])}</b><small>${esc(l.L.plab ? eurify(l.L.plab) : "≈ " + yenE(l.L.price))}</small></span>${b ? `<a href="${b.url}" target="_blank" rel="noopener">${esc(b.lab.split(" (")[0])} ↗</a>` : ""}</li>`; }).join("")}</ul>
<div class="tx-t"><b>≈ ${yen(total)} · ≈ ${eur(total)}</b> de transports par personne pour tout le voyage, trains et voiture compris (vol aller-retour vers le Japon non compris). Euros à ${EUR_RATE} ¥ pour 1 €. Prix indicatifs, à vérifier.</div>
</div>`;
}


function routeURL(e) {
	const seq = []; (e.route || e.pts.map((_, i) => i)).forEach((i) => { if (seq[seq.length - 1] !== i) seq.push(i); });
	const ll = (i) => e.pts[i][2] + "," + e.pts[i][1];
	const o = seq[0], d = seq[seq.length - 1], w = seq.slice(1, -1).slice(0, 8);
	return "https://www.google.com/maps/dir/?api=1&origin=" + ll(o) + "&destination=" + ll(d) + (w.length ? "&waypoints=" + w.map(ll).join("%7C") : "");
}

// The rail shows one day at a time; the strip moves between days.
function render() {
	let last = 0;
	strip.innerHTML = D.map((d, i) => {
		if (d.id == "intro") return `<button type="button" class="p0" data-day="${i}" title="Vue d’ensemble"><b>★</b><small>Tout</small></button>`;
		const ms = d.date.match(/\d+/g) || [""], rng = d.date.includes("→");
		const lab = rng ? ms[0] + "–" + ms[ms.length - 1] : ms[0];
		const c = eff0(d).city || d.city || "", sub = (c.includes("→") ? "→ " + c.split("→").pop().trim() : c.split("·")[0].split("+")[0].trim()).replace("Zaō Onsen", "Zaō");
		const sep = d.part !== last ? `<span class="sep p${d.part}" aria-hidden="true"></span>` : ""; last = d.part;
		return `${sep}<button type="button" class="p${d.part}" data-day="${i}" title="${esc(d.date + " · " + d.city)}"><b>${lab}</b><small>${esc(sub)}</small></button>`;
	}).join("");
	if (act) { renderDay(); markStrip(); }
}
function renderDay(keepScroll) {
	const d = act; if (!d) return;
	const y = feed.scrollTop;
	feed.innerHTML = `<article class="day p${d.part}" id="${d.id}" data-i="${D.indexOf(d)}">${d.id == "intro" ? intro() : body(d)}</article>`;
	feed.scrollTop = keepScroll ? y : 0;
	if (!keepScroll) delete feed.dataset.y;
	fillGooglePhotos(d); syncMode();
	if (flashName) requestAnimationFrame(showFlash);
}
// After a choice (option, hotel, route): redraw the page in place.
function refreshRail() { if (act) renderDay(true); }

// ---------------------------------------------------------------- Google Maps
const mapEl = $("map");
let map, AME, Place, LatLngBounds, gOK = false;
const placesOK = () => !!(Place && CFG.key);
const L = { trip: [], day: [], around: [], near: [], favs: [], pi: [], loc: [], alt: [] };
function clear(k) { L[k].forEach((o) => (o.setMap ? o.setMap(null) : (o.map = null))); L[k] = []; }

function loadGoogle() {
	// Google's official dynamic loader (bootstrap) — https://developers.google.com/maps/documentation/javascript/load-maps-js-api
	((g) => { var h, a, k, p = "The Google Maps JavaScript API", c = "google", l = "importLibrary", q = "__ib__", m = document, b = window; b = b[c] || (b[c] = {}); var d = b.maps || (b.maps = {}), r = new Set(), e = new URLSearchParams(), u = () => h || (h = new Promise(async (f, n) => { await (a = m.createElement("script")); e.set("libraries", [...r] + ""); for (k in g) e.set(k.replace(/[A-Z]/g, (t) => "_" + t[0].toLowerCase()), g[k]); e.set("callback", c + ".maps." + q); a.src = `https://maps.${c}apis.com/maps/api/js?` + e; d[q] = f; a.onerror = () => (h = n(Error(p + " could not load."))); a.nonce = m.querySelector("script[nonce]")?.nonce || ""; m.head.append(a); })); d[l] ? console.warn(p + " only loads once. Ignoring:", g) : (d[l] = (f, ...n) => r.add(f) && u().then(() => d[l](f, ...n))); })({ key: CFG.key || "", v: "weekly", language: "en", region: "JP" });
}

async function initMap() {
	loadGoogle();
	const { Map, RenderingType } = await google.maps.importLibrary("maps");
	({ AdvancedMarkerElement: AME } = await google.maps.importLibrary("marker"));
	({ LatLngBounds } = await google.maps.importLibrary("core"));
	try { ({ Place } = await google.maps.importLibrary("places")); } catch (e) { console.warn("places", e); }
	map = new Map(mapEl, {
		center: { lat: 37.6, lng: 138.6 }, zoom: 5.4,
		mapId: CFG.mapId || "DEMO_MAP_ID", renderingType: RenderingType.VECTOR, isFractionalZoomEnabled: true,
		disableDefaultUI: true, zoomControl: !mobile(), zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_CENTER },
		gestureHandling: "greedy", clickableIcons: true,
	});
	gOK = true;
	// Any POI of Google's base map (a restaurant, a shrine, a station…) opens our sheet.
	map.addListener("click", (ev) => {
		if (ev.placeId) { ev.stop(); openPlace({ placeId: ev.placeId, lat: ev.latLng.lat(), lng: ev.latLng.lng() }); return; }
		if (finder && X?.tab === "hotels") { finder.at = [ev.latLng.lat(), ev.latLng.lng()]; X.loading = true; renderX(true); drawZone(); runHotelSearch(); }
	});
	map.addListener("idle", declutter);
	map.addListener("idle", () => { pushCtx(); if (X?.tab === "around" && !["ours", "fav"].includes(X.src) && userMoved && moved()) $("here").hidden = false; });
	map.addListener("dragstart", () => { userMoved = true; });
	drawTrip();
	if (act) { drawDay(act); jump(viewForDay(act)); showDay(act); }
	drawFavs();
	drawPi();
}

function declutter() {
	if (!gOK) return;
	const c = camNow(), s = 256 * 2 ** c.z, W = mapEl.clientWidth, H = mapEl.clientHeight;
	const boxes = [];
	// a leg too short on screen for its label: hidden until one zooms in
	const legs = L.day.filter((m) => m.leg);
	for (const m of legs) { const [a, b] = m.leg; m.content.classList.toggle("off", Math.hypot(mx(a[0]) - mx(b[0]), my(a[1]) - my(b[1])) * s < 95); }
	const has = (m, c) => m.content.classList.contains(c);
	const rank = (m) => (has(m, "hl") ? 0 : has(m, "s") || has(m, "h") || has(m, "city") ? 1.5 : has(m, "pi") || has(m, "fav") || has(m, "n") ? 2 : has(m, "a") ? 4 : 3);
	const items = [...L.pi, ...L.favs, ...L.day, ...L.alt, ...L.near, ...L.loc, ...L.around].filter((m) => m.content && m.position).sort((a, b) => rank(a) - rank(b));
	for (const m of items) {
		const sp = m.content.querySelector(":scope>span"); if (!sp) continue;
		const lat = typeof m.position.lat === "function" ? m.position.lat() : m.position.lat, lng = typeof m.position.lng === "function" ? m.position.lng() : m.position.lng;
		const x = W / 2 + (mx(lng) - c.x) * s, y = H / 2 + (my(lat) - c.y) * s, w = sp.offsetWidth || sp.textContent.length * 7 + 18;
		const lf = x < W && x + 24 + w > W - 56; m.content.classList.toggle("lf", lf); // near the right edge the name goes to the left
		const b = lf ? [x - 20 - w, y - 13, x + 16, y + 13] : [x - 16, y - 13, x + 20 + w, y + 13];
		const hit = boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
		m.content.classList.toggle("nolab", hit);
		boxes.push(hit ? [x - 16, y - 16, x + 16, y + 16] : b);
	}
}
function marker(layer, { lat, lng, cls, html, z = 1, title = "", onClick, optional, data }) {
	const el = document.createElement("div");
	el.className = "mk " + cls; el.innerHTML = html;
	if (data) Object.assign(el.dataset, data);
	const m = new AME({ map, position: { lat, lng }, content: el, zIndex: z, title, gmpClickable: !!onClick, collisionBehavior: optional ? google.maps.CollisionBehavior.OPTIONAL_AND_HIDES_LOWER_PRIORITY : google.maps.CollisionBehavior.REQUIRED });
	if (onClick) m.addEventListener("gmp-click", onClick);
	el.addEventListener("pointerenter", () => { m.zIndex = 999; if (layer === "day" && data?.pi != null && sheet.hidden) setHL(+data.pi); });
	el.addEventListener("pointerleave", () => { m.zIndex = z; if (layer === "day" && sheet.hidden) setHL(-1); });
	L[layer].push(m);
	return el;
}
function line(layer, path, { color = getComputedStyle(document.documentElement).getPropertyValue("--route").trim() || "#e0482d", dashed = true, weight = 3.2, opacity = 1, z = 2 } = {}) {
	if (dashed) {
		L[layer].push(new google.maps.Polyline({ map, path, geodesic: true, strokeColor: "#ffffff", strokeOpacity: 0.75, strokeWeight: weight * 2.6, zIndex: z - 1, clickable: false }));
		L[layer].push(new google.maps.Polyline({ map, path, geodesic: true, strokeOpacity: 0, zIndex: z, clickable: false, icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: opacity, strokeColor: color, strokeWeight: weight, scale: weight }, offset: "0", repeat: weight * 4 + "px" }] }));
	} else L[layer].push(new google.maps.Polyline({ map, path, geodesic: true, strokeColor: color, strokeOpacity: opacity, strokeWeight: weight, zIndex: z, clickable: false }));
}

// The whole trip as a faint line, always under everything.
function drawTrip() {
	clear("trip");
	const o = D[0], path = o.route.map((i) => ({ lat: o.pts[i][2], lng: o.pts[i][1] }));
	line("trip", path, { color: "#1d222a", dashed: false, weight: 2.5, opacity: 0.22, z: 0 });
}

function drawDay(d) {
	clear("day"); clear("around"); clear("loc");
	const quiet = focusing; // while searching, only the trip itself is drawn
	if (!gOK) return;
	const e = eff(d), N = nums(e);
	ghostFor = null;
	if (d.view === "all") {
		e.pts.forEach((p) => marker("day", { lat: p[2], lng: p[1], cls: "city", html: `<b></b><span>${esc(p[0])}</span>`, z: 5, title: `Aller au premier jour à ${p[0]}`, onClick: () => { const k = D.findIndex((x) => x.id !== "intro" && (eff0(x).city || x.city || "").includes(p[0])); if (k > 0) goDay(k); } }));
		line("day", e.route.map((i) => ({ lat: e.pts[i][2], lng: e.pts[i][1] })), { weight: 3 });
		return;
	}
	const sch = schedule(d, e), at = {};
	Object.entries(sch).forEach(([k, t]) => { if (!/^\d+:\d+$/.test(k) || t.multi) return; const [a, b] = k.split(":"), i = e.slots[a][1][b][0]; if (at[i] == null) at[i] = t.arr; });
	// journeys: the real line in the colour of the transport, with its mode and time; walks and city hops stay dashed
	const drawn = new Set(), LL = (q) => ({ lat: q[1], lng: q[0] });
	for (let k = 1; k < (e.route || []).length; k++) {
		const a = e.pts[e.route[k - 1]], b = e.pts[e.route[k]], key = [a[0], b[0]].sort().join(">"); if (a === b || drawn.has(key)) continue; drawn.add(key);
		if (!isTrip(a, b)) { line("day", [LL([a[1], a[2]]), LL([b[1], b[2]])]); continue; }
		const G = legInfo(a, b), path = legPath(a, b), c = MCOL[G.mode] || "#7a8089";
		line("day", path.map(LL), { color: "#ffffff", dashed: false, weight: 9, opacity: 0.9, z: 1 }); line("day", path.map(LL), { color: c, dashed: G.mode === "walk", weight: G.mode === "walk" ? 3 : 5, z: 3 });
		if (kmRaw(a, b) < 1.5 || G.mode === "walk") continue;
		const seg = path.slice(1).map((q, n) => kmRaw([0, ...path[n]], [0, ...q])), half = seg.reduce((x, y) => x + y, 0) / 2; let acc = 0, n = 0; while (n < seg.length - 1 && acc + seg[n] < half) acc += seg[n++];
		const f = seg[n] ? (half - acc) / seg[n] : 0, mid = [0, 1].map((x) => path[n][x] + (path[n + 1][x] - path[n][x]) * f);
		const el = marker("day", { lat: mid[1], lng: mid[0], cls: "lg", html: `<b>${MODE[G.mode] || ""} ${fmtMin(G.min)}</b>`, z: 22, title: `${a[0]} → ${b[0]} · ${legName(G)}`, onClick: () => fly(viewFor(path, 13)) }); el.style.setProperty("--c", c); L.day[L.day.length - 1].leg = [path[0], path[path.length - 1]];
	}
	mapView(d);
	e.pts.forEach((p, i) => {
		const t = p[3];
		const lab = t === "h" ? `Ce soir · ${p[0]}` : p[0];
		const ph = p[4] ? `<div class="ph2"><img src="${IMG(p[4])}" alt=""></div>` : `<div class="ph2" data-g="${i}"></div>`;
		if (t === "o") return marker("day", { lat: p[2], lng: p[1], cls: "t o", html: `<b>↗</b><span>${esc(lab)}</span>`, z: 18, title: p[0], onClick: () => fly(viewFor([[p[1], p[2]]], 13)) });
		marker("day", { lat: p[2], lng: p[1], cls: t === "h" ? "h" : t === "t" ? "t" : "s", html: `${t !== "t" ? ph : ""}<b>${t === "h" ? "⌂" : t === "t" ? "" : N[i]}</b><span>${(t === "t" || t === "h") && at[i] != null && isTripDay(e, sch) ? `<em>${m2hm(at[i])}</em> ` : ""}${esc(lab)}</span>`, z: t === "s" ? 30 : t === "h" ? 25 : 20, title: p[0], onClick: () => openStop(d, i), data: { pi: i } });
	});
	requestAnimationFrame(declutter);
}

// ---- camera: our own Web-Mercator maths so we can fit with asymmetric padding and fly smoothly.
const mx = (lng) => (lng + 180) / 360;
const my = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
const ilng = (x) => x * 360 - 180;
const ilat = (y) => (180 / Math.PI) * (2 * Math.atan(Math.exp(Math.PI * (1 - 2 * y))) - Math.PI / 2);
// ---------------------------------------------------------------- layout: the journal's width (resizable), the map's left edge
// The journal holds both modes (the plan, or "Planifier"): its width does not change with the mode. The grip between
// the journal and the map resizes it; the width is remembered; two inner columns only when the journal is really wide.
const LAY = { rail: store.get("railW", null) };
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const railDef = (W) => (W >= 1760 ? Math.min(W * 0.6, 1240) : clampN(W * 0.45, 460, 860));
function layout() {
	const st = document.documentElement.style, W = innerWidth;
	if (mobile()) { for (const k of ["--rail", "--mapl"]) st.removeProperty(k); document.body.classList.remove("two"); return; }
	const rail = Math.round(clampN(LAY.rail ?? railDef(W), 380, Math.max(380, W - 360)));
	st.setProperty("--rail", rail + "px"); st.setProperty("--mapl", rail + "px");
	document.body.classList.toggle("two", rail >= 1060);
	$("grip").setAttribute("aria-valuenow", String(rail));
}
{
	const g = $("grip");
	let drag = null, raf = 0;
	const setW = (x) => { LAY.rail = x; layout(); };
	const done = () => { store.set("railW", LAY.rail); if (act && gOK) { if (X && X.tab !== "options") fitX(); else if (sheet.hidden) fly(viewForDay(act)); } };
	g.addEventListener("pointerdown", (ev) => { drag = { id: ev.pointerId }; g.setPointerCapture(ev.pointerId); document.body.classList.add("resizing"); ev.preventDefault(); });
	g.addEventListener("pointermove", (ev) => { if (!drag) return; cancelAnimationFrame(raf); const x = ev.clientX; raf = requestAnimationFrame(() => setW(x)); });
	const end = () => { if (!drag) return; drag = null; document.body.classList.remove("resizing"); done(); };
	g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
	const reset = () => { LAY.rail = null; layout(); done(); };
	g.addEventListener("dblclick", reset);
	g.addEventListener("keydown", (ev) => {
		const step = ev.shiftKey ? 96 : 32, cur = $("grip").getBoundingClientRect().left + 5;
		if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") { ev.preventDefault(); setW(cur + (ev.key === "ArrowRight" ? step : -step)); done(); }
		else if (ev.key === "Enter" || ev.key === "Home") { ev.preventDefault(); reset(); }
	});
}

// Room to keep free around what we frame: the map sits right of the journal (desktop) or above it (phone);
// the toolbar is on top of it and the results / sheet may cover its right side.
function pads() {
	if (mobile()) return { l: 30, r: 70, t: 100, b: 56 };
	const mr = mapEl.getBoundingClientRect(), tb = $("explore").getBoundingClientRect().bottom - mr.top;
	const pl = !sheet.hidden ? sheet.getBoundingClientRect().left : mr.right; // the sheet covers the map's right side, unless it sits over the explorer
	if (pl < mr.left + 20) return { l: 40, r: 60, t: Math.max(70, tb + 24), b: 40 };
	return { l: 40, r: Math.max(60, mr.right - pl + 40), t: Math.max(70, tb + 24), b: 40 };
}
function viewFor(lls, maxZ = 15.3, minZ = 4.6) {
	const W = mapEl.clientWidth, H = mapEl.clientHeight, p = pads();
	const xs = lls.map((q) => mx(q[0])), ys = lls.map((q) => my(q[1]));
	const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
	const aw = Math.max(120, W - p.l - p.r), ah = Math.max(120, H - p.t - p.b);
	let z = Math.log2(Math.min(aw / (Math.max(x1 - x0, 1e-9) * 256), ah / (Math.max(y1 - y0, 1e-9) * 256))) - 0.18;
	z = Math.min(maxZ, Math.max(minZ, z));
	const s = 256 * 2 ** z;
	return { x: (x0 + x1) / 2 - (p.l + aw / 2 - W / 2) / s, y: (y0 + y1) / 2 - (p.t + ah / 2 - H / 2) / s, z };
}
const viewForDay = (d) => { const e = eff(d); return viewFor(e.pts.map((p) => [p[1], p[2]]), d.view === "all" ? 6.5 : 15.3); };
// Where the day is actually spent: stops + hotel. On travel days the camera shows the whole leg first, then lands here.
function clusterView(d) {
	const e = eff(d); if (d.view === "all") return null;
	let core = e.pts.filter((p) => p[3] === "s" || p[3] === "h"); if (core.length < 1) return null;
	if (core.length === 1) core = e.pts.filter((p) => kmRaw(p, core[0]) < 25); // nothing to visit: the arrival, with its last changes
	const far = e.pts.some((p) => (p[3] === "t" || p[3] === "o") && Math.min(...core.map((c) => kmRaw(c, p))) > 12);
	const spread = Math.max(0, ...core.flatMap((a) => core.map((b) => kmRaw(a, b))));
	return far && spread < 60 ? viewFor(core.map((p) => [p[1], p[2]]), 15.3) : null;
}
let landT = 0;
const tripMin = (e, sch) => tripLegs(e, sch).reduce((s, [, , L]) => s + (L.min || 0), 0);
const isTripDay = (e, sch) => tripMin(e, sch) >= 90;
// "The whole journey" / "on the spot": two framings of a travel day, one tap apart.
function mapView(d, on) {
	let el = $("mapview"); if (!el) { el = document.createElement("div"); el.id = "mapview"; el.innerHTML = `<button type="button" data-mv="trip">Tout le trajet</button><button type="button" data-mv="spot">Sur place</button>`; document.body.append(el); el.onclick = (ev) => { const b = ev.target.closest("[data-mv]"); if (!b || !act) return; clearTimeout(landT); fly(b.dataset.mv === "trip" ? viewForDay(act) : clusterView(act) || viewForDay(act)); mapView(act, b.dataset.mv); }; }
	el.hidden = d.view === "all" || !clusterView(d);
	if (on) el.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.mv === on));
}
function showDay(d) {
	clearTimeout(landT);
	const c = clusterView(d);
	fly(viewForDay(d)); mapView(d, "trip");
	const e = eff(d);
	if (c && !isTripDay(e, schedule(d, e))) landT = setTimeout(() => { if (act === d && sheet.hidden && !tour) { fly(c); mapView(d, "spot"); } }, reduced() ? 0 : 2600);
}
let anim = 0, flyTarget = null;
function camNow() { const c = map.getCenter(); return { x: mx(c.lng()), y: my(c.lat()), z: map.getZoom() }; }
function jump(v) { cancelAnimationFrame(anim); flyTarget = null; map.moveCamera({ center: { lat: ilat(v.y), lng: ilng(v.x) }, zoom: v.z }); }
// Smooth "fly to" (van Wijk & Nuij, the curve Mapbox uses), run on the centre of the *visible* area
// (the map minus the journal and the sheet), so the place you look at stays put while zooming.
function focusOffset() {
	const W = mapEl.clientWidth, H = mapEl.clientHeight, p = pads();
	const aw = Math.max(120, W - p.l - p.r), ah = Math.max(120, H - p.t - p.b);
	return { ox: p.l + aw / 2 - W / 2, oy: p.t + ah / 2 - H / 2, aw };
}
function fly(v) {
	if (!gOK) return;
	if (reduced()) return jump(v);
	cancelAnimationFrame(anim);
	flyTarget = v;
	const a = camNow(), { ox, oy, aw } = focusOffset();
	const sc = (z) => 256 * 2 ** z;
	const f0 = { x: a.x + ox / sc(a.z), y: a.y + oy / sc(a.z) }, f1 = { x: v.x + ox / sc(v.z), y: v.y + oy / sc(v.z) };
	const w0 = aw / sc(a.z), w1 = aw / sc(v.z), dx = f1.x - f0.x, dy = f1.y - f0.y, u1 = Math.hypot(dx, dy);
	const rho = 1.42, rho2 = rho * rho;
	let S, wAt, uAt;
	if (u1 < 1e-12) {
		if (Math.abs(Math.log(w1 / w0)) < 1e-6) return jump(v);
		const k = w1 < w0 ? -1 : 1;
		S = Math.abs(Math.log(w1 / w0)) / rho; wAt = (s) => w0 * Math.exp(k * rho * s); uAt = () => 0;
	} else {
		const b = (i) => { const w = i ? w1 : w0; return (w1 * w1 - w0 * w0 + (i ? -1 : 1) * rho2 * rho2 * u1 * u1) / (2 * w * rho2 * u1); };
		const r = (i) => Math.log(Math.sqrt(b(i) * b(i) + 1) - b(i));
		const r0 = r(0), r1 = r(1);
		S = (r1 - r0) / rho;
		wAt = (s) => (w0 * Math.cosh(r0)) / Math.cosh(rho * s + r0);
		uAt = (s) => ((w0 * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0))) / rho2) / u1;
	}
	if (!isFinite(S) || S <= 0) return jump(v);
	const dur = Math.min(2600, Math.max(600, S * 700));
	const t0 = performance.now();
	const step = (now) => {
		const t = Math.min(1, (now - t0) / dur);
		const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
		const s = e * S, u = t === 1 ? 1 : uAt(s), w = t === 1 ? w1 : wAt(s);
		const z = Math.log2(aw / (256 * w));
		const fx = f0.x + dx * u, fy = f0.y + dy * u;
		const cx = fx - ox / sc(z), cy = fy - oy / sc(z);
		map.moveCamera({ center: { lat: ilat(cy), lng: ilng(cx) }, zoom: z });
		if (t < 1) anim = requestAnimationFrame(step); else flyTarget = null;
	};
	anim = requestAnimationFrame(step);
}
// Put a point in the middle of what is actually visible: right of the journal, left of the sheet,
// under the toolbar (desktop); above the sheet (phone).
function visibleCenter() {
	const mr = mapEl.getBoundingClientRect();
	let l = mr.left, r = mr.right, t = mr.top, b = mr.bottom;
	if (mobile()) { t += 96; if (!sheet.hidden) b = Math.min(b, sheet.getBoundingClientRect().top); }
	else {
		l = Math.max(l, $("rail").getBoundingClientRect().right);
		if (!sheet.hidden && sheet.getBoundingClientRect().left > l + 20) r = Math.min(r, sheet.getBoundingClientRect().left);
		t = Math.max(t, $("explore").getBoundingClientRect().bottom + 8);
	}
	return { x: (l + r) / 2 - mr.left, y: (t + b) / 2 - mr.top, l: l - mr.left, r: r - mr.left, t: t - mr.top, b: b - mr.top };
}
// The part of the map you can see, as lat/lng bounds (what "search here" means).
function visibleBounds(withList) {
	const c = camNow(), s = 256 * 2 ** c.z, W = mapEl.clientWidth, H = mapEl.clientHeight;
	let { l, r, t, b } = visibleCenter();
	const lng = (px) => ilng(c.x + (px - W / 2) / s), lat = (py) => ilat(c.y + (py - H / 2) / s);
	return { west: lng(l + 10), east: lng(r - 10), north: lat(t + 10), south: lat(b - 10) };
}
function centerOn(lat, lng, z) {
	if (!gOK) return;
	const W = mapEl.clientWidth, H = mapEl.clientHeight, vc = visibleCenter();
	z = z ?? (flyTarget || camNow()).z;
	const s = 256 * 2 ** z;
	fly({ x: mx(lng) - (vc.x - W / 2) / s, y: my(lat) - (vc.y - H / 2) / s, z });
}
function ensureVisible(lat, lng) {
	if (!gOK || mobile()) return;
	const c = flyTarget || camNow(), s = 256 * 2 ** c.z, W = mapEl.clientWidth, H = mapEl.clientHeight, p = pads();
	const px = W / 2 + (mx(lng) - c.x) * s, py = H / 2 + (my(lat) - c.y) * s;
	let dx = 0, dy = 0;
	if (px > W - p.r) dx = px - (W - p.r) + 60; else if (px < p.l) dx = px - p.l - 60;
	if (py < p.t) dy = py - p.t - 40; else if (py > H - p.b) dy = py - (H - p.b) + 40;
	if (dx || dy) fly({ x: c.x + dx / s, y: c.y + dy / s, z: c.z });
}

// ---------------------------------------------------------------- active day
let act = null, hl = -1;
function markStrip() {
	strip.querySelectorAll("button").forEach((b) => b.classList.toggle("on", D[+b.dataset.day] === act));
	const on = strip.querySelector(".on");
	if (on) strip.scrollTo({ left: on.offsetLeft - strip.clientWidth / 2 + on.clientWidth / 2, behavior: reduced() ? "auto" : "smooth" });
}
function activate(d, force) {
	if (act === d && !force) return;
	if (tour && tour.d !== d) endTour();
	const changed = act !== d;
	act = d; hl = -1;
	const i = D.indexOf(d);
	if (changed || force) renderDay(!changed);
	markStrip();
	$("prev").disabled = i <= 0; $("next").disabled = i >= D.length - 1;
	if (gOK) { drawDay(d); showDay(d); }
	if (X && X.d !== d) { if (d.view === "all") closeExplorer(); else { X.d = d; setXTab(X.tab); } } // a new day keeps the mode
	pushCtx();
}
function goDay(i) {
	const d = D[Math.max(0, Math.min(D.length - 1, i))];
	if (!d || d === act) return;
	closeSheet();
	activate(d);
}
function setHL(i) {
	if (i === hl) return; hl = i;
	feed.querySelectorAll(".day [data-pi]").forEach((el) => el.classList.toggle("hl", +el.dataset.pi === i));
	L.day.forEach((m) => { if (!m.content) return; const on = m.content.dataset.pi !== undefined && +m.content.dataset.pi === i; m.content.classList.toggle("hl", on); m.zIndex = on ? 999 : m.content.classList.contains("s") ? 30 : 20; });
}

// ---------------------------------------------------------------- Google Places
const FIELDS = ["id", "displayName", "formattedAddress", "location", "rating", "userRatingCount", "priceLevel", "editorialSummary", "regularOpeningHours", "websiteURI", "googleMapsURI", "photos", "reviews", "primaryTypeDisplayName"];
const pid = store.get("pid", {});
const dcache = new Map(), pcache = new Map();
async function resolveId(q, lat, lng) {
	const k = q + "@" + lat.toFixed(2) + "," + lng.toFixed(2);
	if (pid[k] !== undefined) return pid[k];
	const { places } = await Place.searchByText({ textQuery: q, fields: ["id"], locationBias: { center: { lat, lng }, radius: 4000 }, maxResultCount: 1, language: "en", region: "jp" });
	pid[k] = places[0]?.id || null; store.set("pid", pid);
	return pid[k];
}
async function details(id) {
	if (!dcache.has(id)) dcache.set(id, (async () => { const p = new Place({ id, requestedLanguage: "en" }); await p.fetchFields({ fields: FIELDS }); return p; })());
	return dcache.get(id);
}
async function photosOf(id) {
	if (!pcache.has(id)) pcache.set(id, (async () => { const p = new Place({ id }); await p.fetchFields({ fields: ["photos"] }); return p.photos || []; })());
	return pcache.get(id);
}
const purl = (ph, w = 900) => ph.getURI({ maxWidth: w, maxHeight: Math.round(w * 0.75) });
const LANG = { ja: "Japanese", fr: "French", zh: "Chinese", "zh-Hant": "Chinese", ko: "Korean", es: "Spanish", de: "German", it: "Italian", th: "Thai" };
const PRICE = { FREE: "Gratuit", INEXPENSIVE: "¥", MODERATE: "¥¥", EXPENSIVE: "¥¥¥", VERY_EXPENSIVE: "¥¥¥¥" };

// Stops without a winter photo of ours get Google's first photo (card, hero and the marker's preview).
async function fillGooglePhotos(d) {
	if (!placesOK() || d.view === "all") return;
	const e = eff(d), card = $(d.id);
	const want = new Set();
	card?.querySelectorAll("[data-g]").forEach((el) => want.add(+el.dataset.g));
	const gh = card?.querySelector("[data-gh]"); if (gh) want.add(+gh.dataset.gh);
	for (const i of want) {
		const p = e.pts[i], q = gq(p[0]);
		if (!p || typeof q !== "string") continue;
		try {
			const id = inPlan(d, p[0])?.placeId || (await resolveId(q, p[2], p[1])); if (!id) continue;
			const ph = (await photosOf(id))[0]; if (!ph) continue;
			const src = purl(ph, 640);
			card.querySelectorAll(`.np[data-g="${i}"]`).forEach((el) => { el.outerHTML = `<img src="${src}" alt="" loading="lazy">`; });
			if (gh && +gh.dataset.gh === i && !gh.querySelector("img")) gh.insertAdjacentHTML("afterbegin", `<img src="${purl(ph, 900)}" alt="">`);
			if (act === d) L.day.forEach((m) => { const b = m.content?.querySelector(`.ph2[data-g="${i}"]`); if (b && !b.firstChild) b.innerHTML = `<img src="${src}" alt="">`; });
		} catch (err) { console.warn("photo", p[0], err); }
	}
}

// ---------------------------------------------------------------- the sheet (detail of a place)
const sheet = $("sheet");
let cur = null; // what the sheet shows, for the context
function closeSheet(stay) { if (sheet.hidden) return; closeFullSV(); $("lb")?.remove(); sheet.hidden = true; sheet.classList.remove("wide"); if (!stay && cur?.kind === "stop" && act && gOK) fly(viewForDay(act)); cur = null; setHL(-1); [...L.near, ...L.around, ...L.loc].forEach((m) => m.content.classList.remove("hl")); pushCtx(); }
function showSheet(o) {
	// o: { kind, badge, title, kicker, img, imgCap, story, storyLab, when, pinote, lat, lng, q, placeId, x, zoom }
	cur = o; o.vids = o.vids || placeVideos(o.name || o.title); o.vids.forEach((v) => VMAP.set(v.id, v)); o.photos = o.img ? [{ src: IMG(o.img), big: IMG(o.img), cap: o.imgCap || "Photo : Wikimedia Commons" }] : [];
	const back = X && o.kind !== "stop" ? (X.tab === "hotels" ? "Retour aux hôtels" : X.tab === "options" ? "Retour aux options" : "Retour aux adresses") : "";
	const day = act && act.view !== "all" ? act : null, isStop = o.kind === "stop" && day && eff(day).pts[o.i]?.[3] === "s";
	const addB = day && !o.stay && o.kind !== "stop" && o.kind !== "alt" && o.lat != null ? `<button type="button" class="btn pri wide" id="saddb" data-sadd></button>` : "";
	const rmB = isStop ? `<button type="button" class="btn wide quiet" data-srm>${inPlan(day, o.name) ? "Retirer du plan (ajouté par nous)" : "Retirer cette étape du plan"}</button>` : "";
	const pri = o.x ? `<button type="button" class="btn pri wide" data-x="${esc(o.x)}">Voir les « ${esc(o.x)} » autour</button>` : addB ? addB : o.stay ? `<div class="row2"><button type="button" class="btn pri pick" id="pickb">Choisir pour ces nuits</button><a class="btn" href="${bookingURL(o.title, o.stay)}" target="_blank" rel="noopener">Booking ↗</a><a class="btn" href="${gHotelsURL(o.title)}" target="_blank" rel="noopener">Google Hotels ↗</a></div>` : "";
	sheet.innerHTML = `<div class="media"><div class="sp" id="sp">${o.photos[0] ? "" : `<span class="sk2" style="height:100%;margin:0;border-radius:0"></span>`}</div>
<div class="mtabs" role="group" aria-label="Vue"><button type="button" data-m="ph" aria-pressed="true">Photos</button>${o.vids?.length ? `<button type="button" data-m="vd" aria-pressed="false">Vidéo</button>` : ""}<button type="button" data-m="sv" aria-pressed="false">Street View</button></div>
<button class="wbtn" type="button" aria-label="Agrandir" title="Agrandir">⤢</button><button class="sx" type="button" aria-label="Fermer" title="Fermer (Échap)">×</button></div>
<div class="sb">${back ? `<button type="button" class="sback" data-back>‹ ${esc(back)}</button>` : ""}<div class="sk">${o.badge || ""}<span>${esc(o.kicker || "")}</span>${o.kind === "stop" ? stopNav(o) : ""}</div>
<h4>${esc(o.title)}</h4><div class="meta" id="gmeta"></div>
${o.when ? `<p class="when">${esc(o.when)}</p>` : ""}
<div class="sa" id="sa"><button type="button" class="fav" id="favb" aria-pressed="false"><i>♥</i>Envie</button><a href="${GDIR(o.lat, o.lng, o.placeId)}" target="_blank" rel="noopener"><i>➜</i>Y aller</a><a href="${GM(o.lat, o.lng, typeof o.q === "string" ? o.q : o.title, o.placeId)}" target="_blank" rel="noopener" id="gml"><i>⌖</i>Google Maps</a>${!o.stay && o.lat != null && o.kind !== "hotel" ? `<button type="button" data-hnear="1"><i>⌂</i>Hôtels</button>` : ""}</div>
${o.price ? `<p class="sprice"><b>${esc(o.price.lab)}</b> · ${esc(o.price.night)}${o.price.total ? ` · ${esc(o.price.total)}` : ""} <small>(estimation ; le vrai prix aux dates sur Booking)</small></p>` : ""}${pri}
${o.pinote ? `<div class="story pinote"><small>Note de Pi</small>${esc(o.pinote)}</div>` : ""}
${o.story ? `<div class="story"><small>${esc(o.storyLab || "L’histoire")}</small>${esc(o.story)}</div>` : ""}
${o.alt ? `<div class="altinfo"><p><b>Ce que ça coûte</b>${esc(o.alt.cost)}</p>${o.alt.fit ? `<p><b>Les dates</b>${esc(o.alt.fit)}</p>` : ""}${o.alt.drop ? `<p><b>Remplace</b>${esc(o.alt.drop.join(", "))}</p>` : ""}<p><b>Le jour</b>${esc(altDay(o.alt).date)} · ${esc(o.alt.kind === "fork" ? altDay(o.alt).opts[o.alt.opt].title : (eff0(altDay(o.alt)).title || altDay(o.alt).title))}</p><button type="button" class="btn pri altb" id="altb"></button></div>` : ""}
<div class="gal" id="gal"></div>
<div id="gbody">${placesOK() && (o.placeId || typeof o.q === "string") ? `<span class="sk2"></span><span class="sk2" style="width:70%"></span>` : ""}</div>
${o.vids?.length ? `<h5 class="sec2">En vidéo</h5><div class="vids">${o.vids.map(vidCard).join("")}</div>` : ""}
${rmB}<p class="gsrc" id="gsrc"></p></div>`;
	sheet.hidden = false; sheet.scrollTop = 0;
	showPhoto(0); updFavBtn(); updPickBtn(); updAltBtn(); updAddBtn();
	clearTimeout(landT);
	if (o.lat != null) centerOn(o.lat, o.lng, o.zoom ? 16.4 : Math.max((flyTarget || (gOK ? camNow() : { z: 15 })).z, o.kind === "stop" ? 14.5 : 15.5));
	pushCtx();
	if (placesOK()) loadGoogleInto(o).catch((err) => { console.warn(err); const gb = $("gbody"); if (gb && cur === o) gb.innerHTML = `<p class="gload">Fiche Google indisponible (${esc(err.message || err)}).</p>`; if (!o.photos.length) showSV(o); });
	else { $("gbody").innerHTML = CFG.key ? "" : `<p class="gload">Ajoute une clé Google Maps pour voir ici les photos, la note, les horaires et les avis Google.</p>`; }
}
const dayStops = (d) => tourStops(d); // same order as the day: stops as lived, hotel last
function stopNav(o) {
	const d = D.find((x) => x.id === o.day); if (!d) return "";
	const list = dayStops(d), k = list.indexOf(o.i);
	return `<span class="snav"><button type="button" data-sn="${list[k - 1] ?? ""}" ${k <= 0 ? "disabled" : ""} aria-label="Étape précédente">‹</button>${k + 1}/${list.length}<button type="button" data-sn="${list[k + 1] ?? ""}" ${k >= list.length - 1 ? "disabled" : ""} aria-label="Étape suivante">›</button></span>`;
}
function showPhoto(k) {
	const o = cur, a = o?.photos[k]; if (!a) return;
	setTab("ph");
	$("sp").innerHTML = `<img src="${a.big}" alt="${esc(o.title)}" data-lb="${k}"><span class="attr">${a.uri ? `<a href="${a.uri}" target="_blank" rel="noopener">${esc(a.cap)}</a>` : esc(a.cap)}</span>`;
}
function showVid(o, k) {
	const v = o.vids[k]; if (!v) return; setTab("vd");
	$("sp").innerHTML = `<iframe class="spv" src="${ytEmbed(v.id)}" title="${esc(v.t)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
}
function setTab(m) { sheet.querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === m))); }
function renderGallery(o) {
	const g = $("gal"); if (!g) return;
	const max = sheet.classList.contains("wide") ? 12 : 9, list = o.photos.slice(1, 1 + max);
	g.innerHTML = list.map((a, j) => `<button type="button" data-lb="${j + 1}" aria-label="Photo ${j + 2}"><img src="${a.th}" alt="" loading="lazy"></button>`).join("");
}
// Lightbox: the photos, big.
let lbK = 0;
function lightbox(k) {
	const o = cur; if (!o?.photos.length) return;
	lbK = (k + o.photos.length) % o.photos.length; const a = o.photos[lbK];
	let el = $("lb"); if (!el) { el = document.createElement("div"); el.id = "lb"; el.className = "lb"; document.body.append(el); el.onclick = (ev) => { if (ev.target.closest(".p")) lightbox(lbK - 1); else if (ev.target.closest(".n")) lightbox(lbK + 1); else if (!ev.target.closest("img,a")) el.remove(); }; }
	el.innerHTML = `<img src="${a.huge || a.big}" alt=""><p class="cap">${esc(o.gname || o.title)} · ${lbK + 1}/${o.photos.length} · ${a.uri ? `<a href="${a.uri}" target="_blank" rel="noopener">${esc(a.cap)}</a>` : esc(a.cap)}</p><button class="x" aria-label="Fermer">×</button>${o.photos.length > 1 ? `<button class="p" aria-label="Précédente">‹</button><button class="n" aria-label="Suivante">›</button>` : ""}`;
}
// Street View: inline in the sheet, or full screen in place of the map.
async function showSV(o) {
	setTab("sv");
	const sp = $("sp"); sp.innerHTML = `<div class="sv" id="sv">Recherche d’une vue de rue…</div>`;
	if (!gOK) return;
	try {
		const { StreetViewService, StreetViewPanorama, StreetViewSource, StreetViewPreference } = await google.maps.importLibrary("streetView");
		const { spherical } = await google.maps.importLibrary("geometry");
		const svc = new StreetViewService(), ask = (src) => svc.getPanorama({ location: { lat: o.lat, lng: o.lng }, radius: 180, sources: [src], preference: StreetViewPreference.NEAREST });
		// Google's own car/trekker imagery first; people's 360° photos only as a fallback.
		const { data } = await ask(StreetViewSource.GOOGLE || StreetViewSource.OUTDOOR).catch(() => ask(StreetViewSource.OUTDOOR));
		if (cur !== o || !$("sv")) return;
		const pos = data.location.latLng, heading = spherical.computeHeading(pos, new google.maps.LatLng(o.lat, o.lng));
		const el = $("sv"); el.textContent = "";
		new StreetViewPanorama(el, { pano: data.location.pano, pov: { heading, pitch: 4 }, zoom: 0.6, addressControl: false, fullscreenControl: false, motionTracking: false, panControl: false, zoomControl: false, showRoadLabels: false });
		const b = document.createElement("button"); b.type = "button"; b.className = "full"; b.textContent = "Plein écran ⤢"; b.onclick = () => fullSV(data.location.pano, heading); sp.append(b);
	} catch (err) { const el = $("sv"); if (el) el.textContent = "Pas de Street View à moins de 180 m de ce lieu."; }
}
function fullSV(pano, heading) {
	const sv = map.getStreetView();
	sv.setOptions({ pano, pov: { heading, pitch: 4 }, visible: true, addressControl: true, fullscreenControl: false, enableCloseButton: false, zoomControl: false, panControl: false, motionTracking: false });
	document.body.classList.add("svon");
	let b = $("svback"); if (!b) { b = document.createElement("button"); b.id = "svback"; b.className = "svback"; b.type = "button"; b.textContent = "← Retour à la carte"; b.onclick = closeFullSV; document.body.append(b); }
}
function closeFullSV() { map?.getStreetView().setVisible(false); document.body.classList.remove("svon"); $("svback")?.remove(); }

async function loadGoogleInto(o) {
	let id = o.placeId;
	if (!id && typeof o.q === "string") id = await resolveId(o.q, o.lat, o.lng);
	if (cur !== o) return;
	if (!id) { $("gbody").innerHTML = ""; if (!o.photos.length) showSV(o); return; }
	o.placeId = id;
	const p = await details(id);
	if (cur !== o) return;
	o.rating = p.rating; o.gname = p.displayName;
	if (p.location) { const nl = p.location.lat(), ng = p.location.lng(); const moved = kmRaw([0, o.lng, o.lat], [0, ng, nl]) > 0.15; o.lat = nl; o.lng = ng; if (moved && o.kind !== "stop") centerOn(nl, ng); }
	// photos: ours first (winter), then Google's
	for (const x of (p.photos || []).slice(0, 12)) {
		const at = x.authorAttributions?.[0];
		o.photos.push({ ph: x, get big() { return purl(x, 1000); }, get huge() { return purl(x, 1800); }, get th() { return purl(x, 420); }, cap: at ? "Photo : " + at.displayName : "Photo Google", uri: at?.uri });
	}
	if (o.photos.length) showPhoto(0); else showSV(o);
	renderGallery(o);
	const meta = [];
	if (p.primaryTypeDisplayName) meta.push(esc(p.primaryTypeDisplayName));
	if (p.rating) meta.push(`<span class="st">★ ${p.rating.toFixed(1)}</span> (${(p.userRatingCount || 0).toLocaleString("fr-FR")} avis)`);
	if (PRICE[p.priceLevel]) meta.push(PRICE[p.priceLevel]);
	if (p.displayName && p.displayName !== o.title) meta.unshift(`<b>${esc(p.displayName)}</b>`);
	$("gmeta").innerHTML = meta.join(" · ");
	const hrs = p.regularOpeningHours?.weekdayDescriptions;
	// Japanese reviews first (that's where locals speak), all shown in English.
	const revs = (p.reviews || []).filter((r) => r.text).sort((a, b) => (b.originalTextLanguageCode === "ja") - (a.originalTextLanguageCode === "ja")).slice(0, 5);
	$("gbody").innerHTML = `${p.editorialSummary ? `<p class="ed">${esc(p.editorialSummary)}</p>` : ""}
${p.formattedAddress ? `<p class="addr">${esc(p.formattedAddress)}</p>` : ""}
${hrs ? `<details><summary>Horaires</summary><ul>${hrs.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></details>` : ""}
${revs.length ? `<div class="revs">${revs.map((r) => `<div class="rev"><header><b>${esc(r.authorAttribution?.displayName || "")}</b><span>${"★".repeat(Math.round(r.rating || 0))} · ${esc(r.relativePublishTimeDescription || "")}${r.originalTextLanguageCode && r.originalTextLanguageCode !== "en" ? ` · <i class="tr">translated from ${esc(LANG[r.originalTextLanguageCode] || r.originalTextLanguageCode)}</i>` : ""}</span></header>${esc(r.text.length > 360 ? r.text.slice(0, 360) + "…" : r.text)}</div>`).join("")}</div>` : ""}`;
	if (p.googleMapsURI) $("gml").href = p.googleMapsURI;
	if (p.websiteURI) $("sa").insertAdjacentHTML("beforeend", `<a href="${p.websiteURI}" target="_blank" rel="noopener"><i>↗</i>Site</a>`);
	$("gsrc").textContent = "Données Google Maps";
	updFavBtn(); pushCtx();
}

function openStop(d, i, opt = {}) {
	if (act !== d) activate(d);
	const e = eff(d), p = e.pts[i]; if (!p) return;
	const N = nums(e), q = gq(p[0]), sl = slotOf(e, i);
	setHL(i);
	const isH = p[3] === "h";
	showSheet({
		kind: "stop", day: d.id, i,
		badge: `<i class="${isH ? "h" : ""}">${N[i]}</i>`, kicker: `${d.date}${isH ? " · on dort ici" : ""}`,
		title: isH && e.hotel ? e.hotel.name : p[0], name: p[0], img: p[4], story: ABOUT[p[0]] || "",
		when: (() => { const sch = schedule(d, e); let tt = null; (e.slots || []).forEach(([, st], si) => st.forEach(([k], j) => { if (k === i && !tt) tt = sch[si + ":" + j]; })); return (tt ? tmLabel(tt) + " · " : "") + (sl ? `${sl[0]} · ${sl[1]}` : isH && e.hotel ? e.hotel.area : ""); })(),
		lat: p[2], lng: p[1], q: typeof q === "string" ? q : null, x: q && typeof q === "object" ? q.x : null, zoom: opt.zoom, placeId: inPlan(d, p[0])?.placeId || null,
	});
}
function openPlace({ placeId, lat, lng, name, rating, c }) {
	setHL(-1);
	showSheet({ kind: "google", badge: `<i class="n" style="--c:${c || "var(--food)"}">G</i>`, kicker: act && act.view !== "all" ? `Autour · ${act.date}` : "Sur la carte", title: name || "…", lat, lng, placeId, rating });
	if (!name && placesOK()) details(placeId).then((p) => { if (cur?.placeId === placeId) sheet.querySelector("h4").textContent = p.displayName; }).catch(() => {});
}
sheet.addEventListener("click", (ev) => {
	if (ev.target.closest("[data-back]")) return closeSheet();
	if (ev.target.closest(".sx")) return closeSheet();
	const m = ev.target.closest("[data-m]");
	if (m && cur) return m.dataset.m === "sv" ? showSV(cur) : m.dataset.m === "vd" ? showVid(cur, 0) : cur.photos.length ? showPhoto(0) : null;
	if (ev.target.closest(".wbtn")) { sheet.classList.toggle("wide"); if (cur) { renderGallery(cur); if (cur.lat != null) setTimeout(() => centerOn(cur.lat, cur.lng), 320); } return; }
	const lb = ev.target.closest("[data-lb]"); if (lb) return lightbox(+lb.dataset.lb);
	const vb = ev.target.closest("[data-vid]"); if (vb && cur) { const k = cur.vids.findIndex((v) => v.id === vb.dataset.vid); sheet.scrollTo({ top: 0, behavior: "smooth" }); return showVid(cur, Math.max(0, k)); }
	const sn = ev.target.closest("[data-sn]"); if (sn && sn.dataset.sn !== "" && cur) { const d = D.find((x) => x.id === cur.day); return openStop(d, +sn.dataset.sn, { zoom: true }); }
	const x = ev.target.closest("[data-x]");
	if (x && cur) return exploreAt(x.dataset.x, cur.lat, cur.lng);
	if (ev.target.closest("#favb")) toggleFav();
	if (ev.target.closest("#altb") && cur?.alt) { setAlt(cur.alt, !altActive(cur.alt)); return; }
	if (ev.target.closest("#pickb") && cur?.hotelRow) { cur.hotelRow.name = cur.gname || cur.hotelRow.name; pickHotel({ ...cur.hotelRow, lat: cur.lat, lng: cur.lng }); return; }
	if (ev.target.closest("[data-hnear]") && cur) { const o = cur; openExplorer(act, "hotels", null, o.lat != null ? [o.lat, o.lng] : null); return; }
	const xa = ev.target.closest("[data-sadd]"); if (xa && cur && act) { const o = cur; if (inPlan(act, o.gname || o.title)) removeAdded(act, o.gname || o.title); else addToPlan(act, { name: o.gname || o.title, lat: o.lat, lng: o.lng, placeId: o.placeId, kind: o.kind, note: o.item?.type || "" }); updAddBtn(); return; }
	const rs = ev.target.closest("[data-srm]"); if (rs && cur?.kind === "stop") { const d = D.find((x) => x.id === cur.day), name = cur.name; closeSheet(); removeStop(d, name); return; }
});

// ---------------------------------------------------------------- favourites (♥), shared through the local server
const favKey = (o) => o.placeId || o.title;
function updFavBtn() { const b = $("favb"); if (b && cur) b.setAttribute("aria-pressed", String(!!favs[favKey(cur)])); }
function toggleFav() {
	if (!cur) return;
	const k = favKey(cur), on = !favs[k];
	const v = on ? { name: cur.gname || cur.title, lat: cur.lat, lng: cur.lng, placeId: cur.placeId || null, day: act?.date || null } : null;
	if (on) favs[k] = v; else delete favs[k];
	updFavBtn(); drawFavs(); saveState({ favs: { [k]: v } }); pushCtx();
	toast(on ? "Ajouté à nos envies ♥" : "Retiré des envies");
}
function drawFavs() {
	if (!gOK) return; clear("favs"); if (focusing) return;
	for (const [k, f] of Object.entries(favs)) if (f?.lat != null) marker("favs", { lat: f.lat, lng: f.lng, cls: "fav", html: `<b>♥</b><span>${esc(f.name)}</span>`, z: 40, title: f.name, onClick: () => f.placeId ? openPlace({ placeId: f.placeId, lat: f.lat, lng: f.lng, name: f.name, c: "var(--fav)" }) : showSheet({ title: f.name, lat: f.lat, lng: f.lng, q: f.name, kicker: "Nos envies", badge: "<i>♥</i>" }) });
	const c = Object.keys(favs).length, b = document.querySelector('[data-cat="fav"] span');
	if (b) b.textContent = c ? `♥ Nos envies · ${c}` : "♥ Nos envies";
}

// ---------------------------------------------------------------- our edits to the plan (shared in data/state.json)
const inPlan = (d, name) => (editsOf(d).add || []).find((a) => a.name === name);
const copyEdits = (d) => { const E = editsOf(d); return { add: (E.add || []).map((a) => ({ ...a })), remove: [...(E.remove || [])] }; };
function setEdits(d, E, msg, undo) {
	if (!E.add.length && !E.remove.length) delete edits[d.id]; else edits[d.id] = E;
	saveState({ edits: { [d.id]: edits[d.id] || null } });
	effMemo.clear(); refreshRail();
	if (act === d && gOK) drawDay(act);
	if (X) renderX(true);
	if (msg) toast(msg, undo);
	pushCtx();
}
// Where a new place fits best in the day: after the stop that makes the smallest detour, at the right time of day
// for it (a lunch place at lunch, a bar in the evening) when we know it.
const WHEN = { Matin: [420, 690], Midi: [660, 870], "Après-midi": [810, 1080], Soir: [1050, 1380], "Le soir": [1050, 1380] };
function bestSpot(d, ll) {
	const e = eff(d), x = [null, ll.lng, ll.lat], win = WHEN[ll.when], sch = win ? schedule(d, e) : null, endAt = {};
	if (sch) (e.slots || []).forEach(([, st], si) => st.forEach(([i], k) => { const t = sch[si + ":" + k]; if (t && endAt[i] == null && !t.multi) endAt[i] = t.end; }));
	const inSlots = new Set((e.slots || []).flatMap(([, st]) => st.map(([i]) => i)));
	const R = (e.route || []).filter((i, k, r) => i !== r[k - 1]);
	let best = null;
	R.forEach((i, k) => {
		const a = e.pts[i], b = e.pts[R[k + 1]];
		if (!a || !inSlots.has(i) || a[0] === ll.name || (a[3] !== "s" && a[3] !== "h")) return; // after a stop or the hotel, not mid-journey
		let cost = legMin(a, x) + (b ? legMin(x, b) - legMin(a, b) : 0);
		if (win && endAt[i] != null) { const t = endAt[i] + legMin(a, x); cost += t < win[0] ? win[0] - t : t > win[1] ? t - win[1] : 0; }
		if (!best || cost < best.cost) best = { after: a[0], cost };
	});
	let near = null;
	for (const p of e.pts) if ((p[3] === "s" || p[3] === "h") && p[0] !== ll.name) { const k = kmRaw(p, x); if (!near || k < near.km) near = { name: cleanHotel(p[0]), km: k }; }
	const detour = best ? legMin(e.pts.find((p) => p[0] === best.after), x) + 0 : 0;
	return { after: best?.after ?? null, min: Math.max(0, Math.round(best ? Math.min(best.cost, detour * 2) : 0)), near };
}
function addToPlan(d, it, after) {
	if (!d || d.view === "all" || inPlan(d, it.name)) return;
	const E = copyEdits(d);
	if (E.remove.includes(it.name)) { E.remove = E.remove.filter((n) => n !== it.name); return setEdits(d, E, `${it.name} remis dans le plan`); }
	if (after === undefined) after = bestSpot(d, it).after;
	flashName = it.name;
	E.add.push({ id: it.placeId || it.name, name: it.name, lat: it.lat, lng: it.lng, placeId: it.placeId || null, kind: it.kind || "place", after, note: it.note || it.type || "" });
	setEdits(d, E, `${it.name} ajouté${after ? ` après ${after}` : " en fin de journée"}`, () => removeAdded(d, it.name, true));
}
function removeAdded(d, name, quiet) {
	const E = copyEdits(d), a = E.add.find((x) => x.name === name); if (!a) return;
	E.add = E.add.filter((x) => x.name !== name);
	setEdits(d, E, quiet ? "Ajout annulé" : `${name} retiré du plan`, quiet ? null : () => { const E2 = copyEdits(d); E2.add.push(a); setEdits(d, E2, "Remis dans le plan"); });
}
function moveAdded(d, name, after) {
	const E = copyEdits(d), a = E.add.find((x) => x.name === name); if (!a) return;
	flashName = name;
	a.after = after || null; setEdits(d, E, after ? `${name} : après ${after}` : `${name} : en fin de journée`);
}
function removeStop(d, name) {
	if (inPlan(d, name)) return removeAdded(d, name);
	const E = copyEdits(d); if (E.remove.includes(name)) return;
	E.remove.push(name); setEdits(d, E, `${name} retiré du plan`, () => unremoveStop(d, name));
}
function unremoveStop(d, name) { flashName = name; const E = copyEdits(d); E.remove = E.remove.filter((n) => n !== name); setEdits(d, E, `${name} remis dans le plan`); }
// The steps a place can follow, for the "where in the day" picker.
function spots(d, except) {
	const e = eff(d), N = nums(e), out = [], seen = new Set();
	for (const [, st] of e.slots || []) for (const [i] of st) { const p = i != null && e.pts[i]; if (!p || p[0] === except || seen.has(p[0]) || p[3] === "o") continue; seen.add(p[0]); out.push([p[0], p[3] === "h" ? `après l’arrivée à l’hôtel` : `après ${N[i] ? N[i] + ". " : ""}${p[0]}`]); }
	return out;
}

// ---------------------------------------------------------------- hotel prices (estimates: Google gives none)
const HP = window.HOTELPRICES || { ranges: { _default: [[8000, 14000], [15000, 30000], [40000, null]] }, onsenTowns: [], chains: [], tiers: ["Pas cher", "Standard", "Cher"] };
function hotelTier(r) {
	const city = cityOf([0, r.lng, r.lat])?.name;
	for (const [re, t] of HP.chains) if (re.test(r.name || "")) return { t, city };
	if (/hostel/i.test(r.ptype || "") || /hostel|capsule/i.test(r.type || "")) return { t: 0, city };
	if (HP.onsenTowns.includes(city) && (/japanese_inn|ryokan/i.test(r.ptype || "") || /ryokan|旅館|japanese inn/i.test((r.name || "") + " " + (r.type || "")))) return { t: 2, city };
	return { t: 1, city };
}
const yenR = ([a, b]) => (b ? `≈ ${yen(a)}–${yen(b).slice(1)} (≈ ${eurN(a)}–${eur(b)})` : `${yen(a)} et plus (≈ ${eur(a)} et plus)`);
function hotelPrice(r, s) {
	const { t, city } = hotelTier(r), rg = (HP.ranges[city] || HP.ranges._default)[t], n = s?.n || 1;
	return { t, lab: HP.tiers[t], night: `${yenR(rg)} / nuit pour 2`, total: n > 1 ? `${rg[1] ? `≈ ${yen(rg[0] * n)}–${yen(rg[1] * n).slice(1)} (≈ ${eurN(rg[0] * n)}–${eur(rg[1] * n)})` : `${yen(rg[0] * n)} et plus (≈ ${eur(rg[0] * n)} et plus)`} pour ${n} nuits` : "" };
}

// ---------------------------------------------------------------- the explorer: plan a day (hotels, options, around)
// Opens next to the plan (desktop: plan | cards | map; phone: over the journal). Cards and map markers are linked;
// each card has one clear action (choose, put in the plan) and "conseillé" marks our recommendations.
const xEl = $("explorer"), xPh = new Map(); // photos found for cards, by name
const XCATS = [
	{ k: "ours", lab: "Nos adresses" },
	{ k: "fav", lab: "♥ Envies" },
	{ k: "ramen", lab: "Ramen", q: "ラーメン", c: "var(--food)" },
	{ k: "izakaya", lab: "Izakaya", q: "居酒屋", c: "var(--food)" },
	{ k: "food", lab: "Restos", q: "地元 人気 ランチ", c: "var(--food)" },
	{ k: "cafe", lab: "Cafés", q: "喫茶店 カフェ", c: "var(--cafe)" },
	{ k: "bar", lab: "Bars", q: "バー 立ち飲み", c: "var(--bar)" },
	{ k: "temple", lab: "Temples", q: "寺 神社", c: "var(--temple)" },
	{ k: "view", lab: "Points de vue", q: "展望台 絶景", c: "var(--view)" },
	{ k: "onsen", lab: "Onsen", q: "温泉 銭湯", c: "var(--onsen)" },
];
let X = null; // { d, tab, src, q, items, sort, tier, loading, err }
const xDay = () => X?.d;
function openExplorer(d, tab = "around", src, at) {
	if (!d || d.view === "all") { toast("Choisis d’abord un jour dans la frise."); return; }
	if (act !== d) activate(d);
	closeSheet(true);
	const was = !!X;
	X = { d, tab: null, src: src || "ours", items: [], sort: "rec", tier: "all" };
	document.body.classList.add("exploring"); xEl.hidden = false;
	if (!was) { syncMode(); feed.dataset.y = feed.scrollTop; }
	setXTab(tab, src, at);
}
function closeExplorer() {
	if (!X) return;
	closeSheet(true); endXTab(); X = null;
	document.body.classList.remove("exploring"); xEl.hidden = true; xEl.innerHTML = "";
	$("here").hidden = true; setChips(); syncMode();
	if (flashName) refreshRail(); else if (feed.dataset.y) feed.scrollTop = +feed.dataset.y; // back where we were in the plan
	if (act && gOK) { drawDay(act); setTimeout(() => fly(viewForDay(act)), 60); }
	pushCtx();
}
// ---- the mode switch at the top of the journal
const modeEl = $("mode");
function syncMode() {
	const ex = !!X, intro = !act || act.view === "all";
	modeEl.querySelector('[data-mode="plan"]').setAttribute("aria-selected", String(!ex));
	modeEl.querySelector('[data-mode="explore"]').setAttribute("aria-selected", String(ex));
	modeEl.querySelector('[data-mode="explore"]').disabled = intro;
	modeEl.title = intro ? "Choisis un jour pour le planifier" : "";
}
modeEl.addEventListener("click", (ev) => { const b = ev.target.closest("[data-mode]"); if (!b || b.disabled) return; if (b.dataset.mode === "plan") closeExplorer(); else if (!X) openExplorer(act, "around"); });
// ---- what we just changed lights up in the plan (when the plan is in view)
let flashName = null;
function showFlash() {
	if (!flashName || X) return; // shown when the plan is on screen
	const el = flashName === "⌂" ? feed.querySelector(".step.h") : [...feed.querySelectorAll(".step[data-name]")].find((x) => x.dataset.name === flashName);
	flashName = null; if (!el) return;
	el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
	const r = el.getBoundingClientRect(), fr = feed.getBoundingClientRect();
	if (r.top < fr.top + 60 || r.bottom > fr.bottom - 20) el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
}
function endXTab() { clear("near"); clearZone(); finder = null; if (X?.d) endPreview(X.d); setFocus(false); }
function setXTab(tab, src, at) {
	endXTab(); X.tab = tab; X.items = []; X.sort = "rec"; X.tier = "all"; X.err = null;
	if (src) X.src = src;
	if (tab === "hotels") return startHotels(at);
	if (tab === "options") { X.items = optionItems(X.d); renderX(); fitX(); fillXPhotos(); return; }
	return loadAround();
}
const xStay = () => X && stayOfDay(X.d.id);

// ---- hotels: the finder of the night, as a gallery
function startHotels(at) {
	const st = xStay();
	if (!st) { renderX(); return; }
	const center = at || st.at || [eff(X.d).pts[0][2], eff(X.d).pts[0][1]];
	finder = { stay: st, at: center, r: st.info?.r || 1000, f: st.info?.q ? "custom" : "all", results: [], proposed: null };
	if (st.booked || st.home) { renderX(); return; }
	X.loading = true; renderX();
	setFocus(true); drawZone(); runHotelSearch();
}
function hotelItems() {
	const F = finder; if (!F) return [];
	const chosen = hotels[F.stay.key]?.id;
	return hotelRows().map((r) => { const pr = hotelPrice(r, F.stay); return { ...r, kind: "hotel", placeId: r.id, rec: r.proposed, tier: pr.t, price: pr, on: r.id === chosen, why: r.proposed ? F.stay.info?.why || "L’hôtel proposé dans le plan." : "" }; });
}
// ---- options of the day, comparable to the plan
function optionItems(d) {
	const out = [], base = routeStats(effVersion(d, d.fork ? "opt:" + ch[d.fork] : "plan"));
	const firstImg = (pts) => pts.find((p) => p[4])?.[4];
	if (d.fork) {
		for (const [k, o] of Object.entries(d.opts)) {
			const st = routeStats(effVersion(d, "opt:" + k));
			out.push({ kind: "fork", v: "opt:" + k, name: o.lab, sub: o.title, img: o.hero || firstImg(o.pts || []), rec: !!o.rec, on: ch[d.fork] === k, why: o.story, time: `${fmtMin(st.min)} de trajets`, ...(() => { const p = (o.pts || []).find((x) => x[3] === "s" && typeof gq(x[0]) === "string"); return p ? { lat: p[2], lng: p[1], q: gq(p[0]) } : {}; })() });
		}
	}
	const adds = dayAddAlts(d);
	if (adds.length) {
		const cur = currentAdd(d), e0 = eff0(d);
		out.push({ kind: "plan", v: "plan", name: "Le plan", sub: e0.title || d.title, img: e0.hero || d.hero, on: cur === "plan", time: `${fmtMin(base.min)} de trajets`, why: "La journée telle qu’on l’a prévue." });
		for (const a of adds) {
			const st = routeStats(effVersion(d, "alt:" + a.id)), m = a.extra ?? st.min - base.min;
			const p = a.pts.find((x) => x[3] === "s") || a.pts[0];
			out.push({ kind: "alt", v: "alt:" + a.id, alt: a, name: a.short, sub: a.title, img: firstImg(a.pts), on: cur === "alt:" + a.id, why: a.gain, drop: a.drop, cost: a.cost, fit: a.fit, time: Math.abs(m) < 10 ? "≈ même temps de trajet" : `${m > 0 ? "+" : "−"}${fmtMin(Math.abs(m))} de trajets`, lat: p[2], lng: p[1], q: typeof gq(p[0]) === "string" ? gq(p[0]) : p[0] });
		}
	}
	return out;
}
// ---- around: our addresses (locals, nearby sights, favourites, Pi) or a Google search in the zone
function loadAround() {
	const d = X.d, src = X.src;
	if (src === "ours") {
		const items = [];
		localsOf(d).forEach((x) => { const [g, lab, c] = KIND[x.kind] || KIND.food; items.push({ kind: "local", when: x.when, name: x.name, jp: x.jp, lat: x.lat, lng: x.lng, placeId: x.id, rating: x.rating, n: x.n, type: `${lab} · ${x.when}`, why: x.why, rec: true, recLab: x.tag === "locals" ? "trouvé en japonais" : "conseillé", g, c }); });
		(AROUND[d.osm] || []).forEach((a) => items.push({ kind: "around", name: a[0], lat: a[2], lng: a[1], q: a[0], type: { food: "Manger", temple: "Temple", shop: "Boutique", vue: "Point de vue" }[a[3]] || "À voir", why: a[4], rec: true, recLab: "à voir", g: "•", c: AROUND_C[a[3]] || "#5f6862" }));
		(piData.pins || []).filter((p) => !p.day || p.day === d.date).forEach((p) => items.push({ kind: "pi", name: p.name, lat: p.lat, lng: p.lng, placeId: p.placeId || null, q: p.q || p.name, why: p.note, rec: true, recLab: "proposé par Pi", g: "Pi", c: "var(--g)" }));
		X.items = items; afterAround(); return;
	}
	if (src === "fav") {
		X.items = Object.values(favs).filter(Boolean).map((f) => ({ kind: "fav", name: f.name, lat: f.lat, lng: f.lng, placeId: f.placeId, q: f.name, type: f.day || "", g: "♥", c: "var(--fav)" }));
		afterAround(); return;
	}
	runSearch();
}
function afterAround() { X.loading = false; renderX(); drawX(); fitX(); fillXPhotos(); }
async function runSearch() {
	if (!X) return;
	const c = XCATS.find((x) => x.k === X.src) || { k: "q", lab: X.qlab, q: X.q, c: "var(--v)" };
	$("here").hidden = true;
	if (!gOK || !placesOK()) { X.items = []; X.err = "Il faut une clé Google Maps pour chercher autour."; return afterAround(); }
	X.loading = true; renderX();
	// search where the day happens: around its stops (or the map's view if the user moved it)
	let b;
	if (userMoved) b = visibleBounds();
	else { const e = eff(X.d), core = e.pts.filter((p) => p[3] === "s" || p[3] === "h"); const bb = (core.length ? core : e.pts).map((p) => [p[1], p[2]]); const pad = 0.006; b = { west: Math.min(...bb.map((q) => q[0])) - pad, east: Math.max(...bb.map((q) => q[0])) + pad, south: Math.min(...bb.map((q) => q[1])) - pad, north: Math.max(...bb.map((q) => q[1])) + pad }; if (b.east - b.west > 0.12 || b.north - b.south > 0.1) { const h = core.find((p) => p[3] === "h") || core[0], nb = core.filter((p) => kmRaw(p, h) < 4).map((p) => [p[1], p[2]]); b = { west: Math.min(...nb.map((q) => q[0])) - pad, east: Math.max(...nb.map((q) => q[0])) + pad, south: Math.min(...nb.map((q) => q[1])) - pad, north: Math.max(...nb.map((q) => q[1])) + pad }; } } // a spread-out day: search around where we sleep
	const fit = !userMoved; lastSearch = gOK ? camNow() : null; userMoved = false;
	const mine = X;
	try {
		const { places } = await Place.searchByText({ textQuery: c.q, fields: ["id", "displayName", "location", "rating", "userRatingCount", "primaryTypeDisplayName", "priceLevel", "photos"], locationRestriction: b, maxResultCount: 20, language: "en", region: "jp" });
		if (X !== mine) return;
		const when = { izakaya: "Soir", bar: "Soir", food: "Midi" }[c.k];
		const res = places.filter((p) => p.location).map((p) => ({ kind: "google", when, placeId: p.id, name: p.displayName, lat: p.location.lat(), lng: p.location.lng(), rating: p.rating, n: p.userRatingCount || 0, type: p.primaryTypeDisplayName, priceLvl: PRICE[p.priceLevel] || "", ph: p.photos?.[0], c: c.c }));
		// Japanese reviewers are strict: 4.7+ on hundreds of reviews is often boosted. Rank on a damped score.
		for (const r of res) r.sus = (r.rating || 0) > 4.6 && r.n >= 150;
		const sc = (r) => (Math.min(r.rating || 0, 4.5) * r.n + 3.8 * 200) / (r.n + 200) - (r.sus ? 0.5 : 0);
		res.sort((a, b) => sc(b) - sc(a));
		res.slice(0, 3).forEach((r) => { if ((r.rating || 0) >= 4 && !r.sus) { r.rec = true; r.recLab = "bien noté"; } });
		X.items = res;
	} catch (err) { console.warn(err); X.items = []; X.err = "Recherche Google impossible : " + (err.message || err); }
	if (X === mine) { X.loading = false; renderX(); drawX(); fillXPhotos(); if (fit && X.items.length) fitX(); }
	pushCtx();
}
// Photos for our own addresses (Google's first photo), filled as they come.
async function fillXPhotos() {
	const mine = X; if (!placesOK() || !mine) return;
	for (const [k, it] of mine.items.entries()) {
		if (X !== mine) return;
		if (!it.ph && xPh.has(it.name)) it.ph = xPh.get(it.name);
		if (it.ph || it.img || it.noPh || it.lat == null || ["google", "hotel", "plan"].includes(it.kind) || (it.kind === "fork" && !it.q)) continue;
		try {
			const id = it.placeId || (await resolveId(it.q || it.name, it.lat, it.lng)); if (!id) { it.noPh = true; continue; }
			it.placeId = it.placeId || id;
			const ph = (await photosOf(id))[0]; if (!ph) { it.noPh = true; continue; }
			it.ph = ph; xPh.set(it.name, ph);
			const el = xEl.querySelector(`[data-xk="${k}"] .xph`); if (el && !el.querySelector("img")) el.insertAdjacentHTML("afterbegin", `<img src="${purl(ph, 600)}" alt="" loading="lazy">`);
		} catch { it.noPh = true; }
	}
}
// The cards in their shown order (filters and sort), each with its index in X.items.
function xShown() {
	let list = X.items.map((it, k) => [it, k]);
	if (X.tab === "hotels") {
		list = hotelItems().map((it, k) => [it, k]);
		if (X.tier !== "all") list = list.filter(([it]) => it.tier === +X.tier);
		if (X.sort === "price") list.sort((a, b) => a[0].tier - b[0].tier);
		if (X.sort === "rating") list.sort((a, b) => (b[0].rating || 0) - (a[0].rating || 0));
		if (X.sort === "dist") list.sort((a, b) => (a[0].dist || 0) - (b[0].dist || 0));
		return list;
	}
	if (X.tab === "around") {
		const sp = (it) => bestSpot(X.d, it);
		for (const [it] of list) if (it.lat != null && !it.spot) it.spot = sp(it);
		if (X.sort === "rating") list.sort((a, b) => (b[0].rating || 0) - (a[0].rating || 0));
		if (X.sort === "dist") list.sort((a, b) => (a[0].spot?.near?.km ?? 99) - (b[0].spot?.near?.km ?? 99));
		if (X.sort === "detour") list.sort((a, b) => (a[0].spot?.min ?? 999) - (b[0].spot?.min ?? 999));
	}
	return list;
}
const fmtKm = (k) => (k < 1 ? `${Math.max(50, Math.round((k * 1000) / 50) * 50)} m` : `${k.toFixed(1).replace(".", ",")} km`);
function xCard(it, k) {
	if (!it.ph && xPh.has(it.name)) it.ph = xPh.get(it.name);
	const d = X.d, photo = it.ph ? `<img src="${purl(it.ph, 600)}" alt="" loading="lazy">` : it.img ? `<img src="${IMG(it.img)}" alt="" loading="lazy">` : "";
	const rec = it.rec ? `<span class="xrec">${esc(it.recLab || "conseillé")}</span>` : "";
	const stars = it.rating ? `<span class="st">★ ${it.rating.toFixed(1)}</span>${it.n ? ` (${it.n.toLocaleString("fr-FR")})` : ""}` : "";
	let meta = [stars, esc(it.type || ""), it.priceLvl || "", it.sus ? `<span class="sus" title="Note très haute sur beaucoup d’avis : souvent gonflée">trop beau ?</span>` : ""].filter(Boolean).join(" · ");
	let extra = "", acts = "";
	if (it.kind === "hotel") {
		const s = finder.stay;
		extra = `<p class="xprice"><b>${esc(it.price.lab)}</b> ${esc(it.price.night.replace(" pour 2", ""))}<small>chambre pour 2${it.price.total ? ` · ${esc(it.price.total)}` : ""} · estimation</small></p>${it.dist != null ? `<p class="xd">${fmtKm(it.dist / 1000)} du centre de la zone</p>` : ""}`;
		acts = `<button type="button" class="btn ${it.on ? "on" : "pri"}" data-xpick="${k}">${it.on ? "✓ Choisi pour ces nuits" : "Choisir"}</button><a class="btn" href="${bookingURL(it.name, s)}" target="_blank" rel="noopener">Prix sur Booking ↗</a>`;
	} else if (it.kind === "plan" || it.kind === "alt" || it.kind === "fork") {
		meta = `<b class="xt">${esc(it.time)}</b>`;
		extra = `${it.drop ? `<p class="xd"><b class="m">−</b> remplace ${esc(it.drop.join(", "))}</p>` : ""}${it.cost ? `<p class="xd">${esc(it.cost)}${it.fit ? " " + esc(it.fit) : ""}</p>` : ""}`;
		acts = it.on ? `<span class="btn on">✓ Dans le plan</span>${it.kind === "alt" ? `<button type="button" class="btn" data-xver="plan">Revenir au plan</button>` : ""}` : `<button type="button" class="btn pri" data-xver="${it.v}">Choisir</button>`;
		if (it.alt) acts += `<button type="button" class="btn" data-xalt="${it.alt.id}">Photos et détails</button>`;
	} else {
		const sp = it.spot, added = inPlan(d, it.name), inDay = !added && eff(d).pts.some((p) => p[0] === it.name && p[3] === "s");
		if (sp?.near) extra = `<p class="xd">à ${fmtKm(sp.near.km)} de ${esc(sp.near.name)}${sp.after ? (sp.min < 5 ? ` · <b>sur le chemin</b>` : ` · <b>≈ +${fmtMin(sp.min)}</b> de trajet`) : ""}</p>`;
		if (added) {
			const opts = spots(d, it.name).map(([v, lab]) => `<option value="${esc(v)}" ${v === added.after ? "selected" : ""}>${esc(lab)}</option>`).join("");
			acts = `<span class="btn on">✓ Dans le plan</span><select class="xpos" data-xpos="${k}" aria-label="Quand"><option value="" ${!added.after ? "selected" : ""}>en fin de journée</option>${opts}</select><button type="button" class="btn" data-xun="${k}">Retirer</button>`;
		} else if (inDay) acts = `<span class="btn on">✓ Déjà au programme</span>`;
		else acts = `<button type="button" class="btn pri" data-xadd="${k}">＋ Mettre dans le plan</button>${sp?.after ? `<small class="xwhere">après ${esc(sp.after)}</small>` : ""}`;
	}
	return `<article class="xc${it.on || inPlan(d, it.name) ? " on" : ""}" data-xk="${k}" style="--c:${it.c || "var(--g)"}">
<button type="button" class="xph" data-xopen="${k}" aria-label="Voir la fiche : ${esc(it.name)}">${photo}${!photo && it.g ? `<i class="xg">${esc(it.g)}</i>` : ""}${rec}</button>
<div class="xb"><h3><button type="button" data-xopen="${k}">${esc(it.name)}</button>${it.jp && it.jp !== it.name ? `<small>${esc(it.jp)}</small>` : ""}</h3>${it.sub ? `<p class="xs">${esc(it.sub)}</p>` : ""}${meta ? `<p class="xm">${meta}</p>` : ""}${extra}${it.why ? `<p class="xw">${esc(it.why)}</p>` : ""}<div class="xa">${acts}</div></div></article>`;
}
function renderX(keep) {
	if (!X) return;
	const d = X.d, e = eff(d), y = xEl.querySelector(".xbody")?.scrollTop || 0;
	const tabs = [["hotels", "⌂ Hôtels"], ["options", `✦ Options${optionItems(d).length ? ` <small>${optionItems(d).filter((x) => x.kind !== "plan").length}</small>` : ""}`], ["around", "Autour"]];
	let ctl = "", intro = "", grid = "";
	if (X.tab === "hotels") {
		const st = xStay(), F = finder;
		if (!st) intro = `<p class="xintro">Pas de nuit à chercher ce jour-là.</p>`;
		else if (st.booked || st.home) intro = `<p class="xintro"><b>${esc(st.booked ? st.booked : "On dort chez Alexandre (ou tout près).")}</b> ${esc(stayDates(st))}</p><div class="xa"><button type="button" class="btn" data-xhfind>Chercher quand même autour</button></div>`;
		else {
			const chosen = hotels[st.key];
			intro = `<div class="xintro"><p><b>Où dormir · ${esc(st.info?.zone || st.city)}</b> · ${esc(stayDates(st))}${chosen ? ` · <span class="xok">✓ ${esc(chosen.name)}</span>` : ""}</p>${st.info?.why ? `<p>${esc(st.info.why)}</p>` : ""}<p class="xhint">Clique sur la carte pour déplacer la zone. Prix : estimations par ville et par gamme pour une chambre double en janvier ; le vrai prix aux dates est sur Booking.</p></div>`;
			ctl = `<div class="xctl"><div class="seg" role="group" aria-label="Prix">${[["all", "Tous les prix"], ["0", "Pas cher"], ["1", "Standard"], ["2", "Cher"]].map(([v, l]) => `<button type="button" data-xtier="${v}" aria-pressed="${X.tier === v}">${l}</button>`).join("")}</div>
<div class="seg" role="group" aria-label="Type">${st.info?.q ? `<button type="button" data-hf="custom" aria-pressed="${F?.f === "custom"}">Conseillé</button>` : ""}${HFILTERS.map((x) => `<button type="button" data-hf="${x.k}" aria-pressed="${F?.f === x.k}">${x.lab}</button>`).join("")}</div>
<label class="xsort">Trier <select data-xsort><option value="rec">conseillés d’abord</option><option value="price">prix</option><option value="rating">note</option><option value="dist">distance</option></select></label></div>`;
		}
	} else if (X.tab === "options") {
		intro = X.items.length ? `<p class="xintro">Des variantes de cette journée, comparées au plan : ce qu’on gagne, ce que ça remplace, le temps de trajet. Survole une carte pour voir son trajet sur la carte.</p>` : `<p class="xintro">Pas d’option pour ce jour : le plan est le bon. Regarde « Autour » pour l’enrichir.</p>`;
	} else {
		ctl = `<div class="xctl"><form class="xq" data-xq><input type="search" placeholder="Chercher : gyoza, matcha, onsen privé…" value="${esc(X.src === "q" ? X.qlab : "")}" aria-label="Chercher autour"></form><div class="chips2">${XCATS.map((c) => `<button type="button" data-xsrc="${c.k}" aria-pressed="${X.src === c.k}">${esc(c.lab)}</button>`).join("")}</div>
<label class="xsort">Trier <select data-xsort><option value="rec">conseillés d’abord</option><option value="detour">le moins de détour</option><option value="dist">le plus près du plan</option><option value="rating">note</option></select></label></div>`;
		const c = XCATS.find((x) => x.k === X.src);
		intro = X.src === "ours" ? `<p class="xintro">Nos adresses pour ce jour : celles des locaux, et ce qui vaut le détour autour du programme. « Mettre dans le plan » l’ajoute là où ça fait le moins de détour (modifiable).</p>`
			: X.src === "fav" ? `<p class="xintro">Les lieux épinglés avec ♥.</p>`
			: `<p class="xintro">${esc(c?.lab || X.qlab)} autour du programme, les mieux notés d’abord${c?.q || X.q ? ` · <span class="jq">cherché en japonais : ${esc(c?.q || X.q)}</span>` : ""}</p>`;
	}
	const list = xShown();
	grid = X.loading ? `<div class="xgrid">${'<article class="xc sk"><div class="xph"></div><div class="xb"><span class="sk2"></span><span class="sk2" style="width:60%"></span></div></article>'.repeat(4)}</div>`
		: X.err ? `<p class="xempty">${esc(X.err)}</p>`
		: list.length ? `<div class="xgrid">${list.map(([it, k]) => xCard(it, k)).join("")}</div>`
		: X.tab === "options" || (X.tab === "hotels" && (!xStay() || xStay().booked || xStay().home)) ? "" : `<p class="xempty">${X.tab === "hotels" ? "Rien à ce prix dans cette zone. Change de filtre ou déplace la zone sur la carte." : X.src === "fav" ? "Aucune envie : ouvre un lieu et touche « ♥ Envie »." : "Rien ici. Déplace la carte, puis « Rechercher dans cette zone »."}</p>`;
	const N = nums(e), seen = new Set(), steps = [];
	for (const [, st] of e.slots || []) for (const [i] of st) { const p = i != null && e.pts[i]; if (!p || p[3] !== "s" || seen.has(i)) continue; seen.add(i); steps.push([i, p]); }
	const hi = e.pts.findIndex((p) => p[3] === "h");
	const mini = `<div class="xplan" aria-label="Le plan du jour">${steps.map(([i, p]) => `<button type="button" class="${inPlan(d, p[0]) ? "add" : ""}${p[0] === flashName ? " flash" : ""}" data-xstep="${i}" title="${esc(p[0])}"><i>${N[i]}</i>${esc(p[0])}</button>`).join("")}${e.hotel && hi >= 0 ? `<button type="button" class="h${flashName === "⌂" ? " flash" : ""}" data-xstep="${hi}"><i>⌂</i>${esc(cleanHotel(e.hotel.name))}</button>` : ""}</div>`;
	xEl.innerHTML = `<header class="xh"><div class="xt"><small>Le plan du ${esc(d.date)}${(editsOf(d).add?.length || 0) + (editsOf(d).remove?.length || 0) ? ` · <b>modifié par nous</b>` : ""}</small>${mini}</div>
<nav class="xtabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-xtab="${k}" aria-selected="${X.tab === k}">${l}</button>`).join("")}</nav></header>
<div class="xbody">${ctl}${intro}${grid}${X.tab === "hotels" && finder && !finder.stay.booked && !finder.stay.home ? `<p class="xfoot"><a href="${bookingURL((finder.stay.info?.zone || finder.stay.city) + " Japan", finder.stay)}" target="_blank" rel="noopener">Tous les hôtels du quartier sur Booking, à ces dates ↗</a></p>` : ""}</div>`;
	const so = xEl.querySelector("[data-xsort]"); if (so) so.value = X.sort;
	if (keep) xEl.querySelector(".xbody").scrollTop = y;
	pushCtx();
}
// Markers for the cards, numbered like nothing else (a small colored pill), linked both ways.
function drawX() {
	clear("near"); if (!X || !gOK) return;
	const list = xShown();
	list.forEach(([it, k], j) => {
		if (it.lat == null) return;
		const on = it.on || inPlan(X.d, it.name);
		const lab = it.kind === "hotel" ? `${on ? "✓" : "⌂"}${it.rating ? " " + it.rating.toFixed(1) : ""}` : it.rating ? "★ " + it.rating.toFixed(1) : it.g || "•";
		const el = marker("near", { lat: it.lat, lng: it.lng, cls: "n" + (j < 8 || it.rec || on ? " lab" : "") + (it.rec || on ? " top" : "") + (on ? " chosen" : ""), html: `${it.ph ? `<div class="ph2"><img src="${purl(it.ph, 340)}" alt=""></div>` : ""}<b>${esc(lab)}</b><span>${esc(it.name)}</span>`, z: 40 + (30 - j), title: it.name, onClick: () => focusCard(k), data: { nk: k } });
		el.style.setProperty("--c", it.kind === "hotel" ? (on ? "var(--g)" : it.proposed ? "var(--v)" : "#2d6aa6") : it.c || "var(--g)");
	});
	requestAnimationFrame(declutter);
}
function fitX() {
	if (!X || !gOK) return;
	const pts = X.items.filter((it) => it.lat != null).map((it) => [it.lng, it.lat]);
	const e = eff(X.d), core = e.pts.filter((p) => p[3] === "s" || p[3] === "h").map((p) => [p[1], p[2]]);
	if (X.tab === "options") { fly(viewForDay(X.d)); return; }
	if (pts.length) fly(viewFor([...pts, ...core], 15.5));
}
function focusCard(k) {
	const el = xEl.querySelector(`[data-xk="${k}"]`); if (!el) return;
	if (!sheet.hidden) closeSheet(true);
	el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
	xEl.querySelectorAll(".xc.hl").forEach((x) => x.classList.remove("hl")); el.classList.add("hl");
	L.near.forEach((m) => m.content.classList.toggle("hl", +m.content.dataset.nk === k));
}
function xItem(k) { return X.tab === "hotels" ? hotelItems()[k] : X.items[k]; }
function openXItem(k) {
	const it = xItem(k); if (!it) return;
	L.near.forEach((m) => m.content.classList.toggle("hl", +m.content.dataset.nk === k));
	if (it.kind === "hotel") { const s = finder.stay; return showSheet({ kind: "hotel", stay: s, hotelRow: it, badge: `<i class="h">⌂</i>`, kicker: `${s.info?.zone || s.city} · ${stayDates(s)}`, title: it.name, lat: it.lat, lng: it.lng, placeId: it.placeId, story: it.proposed ? "L’hôtel proposé dans le plan, à vérifier : prix et disponibilités." : "", storyLab: "Proposé", price: it.price }); }
	if (it.alt) return openAlt(it.alt);
	if (it.kind === "plan" || it.kind === "fork") return;
	showSheet({ kind: it.kind === "google" ? "google" : it.kind, badge: `<i class="n" style="--c:${it.c || "var(--g)"}">${esc(it.g || "G")}</i>`, kicker: `${it.recLab ? it.recLab[0].toUpperCase() + it.recLab.slice(1) + " · " : ""}${X.d.date}`, title: it.name, story: it.why || "", storyLab: it.kind === "local" ? "Pourquoi on y va" : it.kind === "around" ? "Pourquoi s’arrêter" : it.kind === "pi" ? "Note de Pi" : "", lat: it.lat, lng: it.lng, placeId: it.placeId || null, q: it.placeId ? null : it.q || it.name, item: it });
}
xEl.addEventListener("click", (ev) => {
	const t = ev.target;
	const xs = t.closest("[data-xstep]"); if (xs) return openStop(X.d, +xs.dataset.xstep);
	const tb = t.closest("[data-xtab]"); if (tb) return setXTab(tb.dataset.xtab);
	const sr = t.closest("[data-xsrc]"); if (sr) { X.src = sr.dataset.xsrc; X.sort = "rec"; clear("near"); return loadAround(); }
	const ti = t.closest("[data-xtier]"); if (ti) { X.tier = ti.dataset.xtier; renderX(true); drawX(); return; }
	const hf = t.closest("[data-hf]"); if (hf && finder) { finder.f = hf.dataset.hf; X.loading = true; renderX(true); runHotelSearch(); return; }
	if (t.closest("[data-xhfind]")) { const st = xStay(); if (st) { finder = null; const c0 = gOK ? camNow() : null; const at = c0 ? [ilat(c0.y), ilng(c0.x)] : null; finder = { stay: { ...st, booked: null, home: false }, at: at || st.at, r: 1000, f: "all", results: [], proposed: null }; X.loading = true; renderX(); setFocus(true); drawZone(); runHotelSearch(); } return; }
	const pk = t.closest("[data-xpick]"); if (pk) return pickHotel(hotelItems()[+pk.dataset.xpick]);
	const vr = t.closest("[data-xver]"); if (vr) { chooseVersion(X.d, vr.dataset.xver); X.items = optionItems(X.d); renderX(true); return; }
	const al = t.closest("[data-xalt]"); if (al) return openAlt(ALTS.find((a) => a.id === al.dataset.xalt));
	const ad = t.closest("[data-xadd]"); if (ad) return addToPlan(X.d, X.items[+ad.dataset.xadd]);
	const un = t.closest("[data-xun]"); if (un) return removeAdded(X.d, X.items[+un.dataset.xun].name);
	if (t.closest("a,select")) return;
	const op = t.closest("[data-xopen]"); if (op) return openXItem(+op.dataset.xopen);
});
xEl.addEventListener("change", (ev) => {
	const so = ev.target.closest("[data-xsort]"); if (so) { X.sort = so.value; renderX(true); drawX(); return; }
	const ps = ev.target.closest("[data-xpos]"); if (ps) return moveAdded(X.d, X.items[+ps.dataset.xpos].name, ps.value);
});
xEl.addEventListener("submit", (ev) => {
	ev.preventDefault();
	const v = ev.target.querySelector("input")?.value.trim(); if (!v || !X) return;
	X.src = "q"; X.qlab = v; X.q = toJa(v); runSearch();
});
xEl.addEventListener("pointerover", (ev) => {
	if (!X) return;
	const c = ev.target.closest("[data-xk]"), k = c ? +c.dataset.xk : -1;
	L.near.forEach((m) => m.content.classList.toggle("hl", +m.content.dataset.nk === k));
	if (X.tab === "options" && sheet.hidden) { const it = c && X.items[k]; if (it?.v && !it.on) previewVersion(X.d, it.v); else endPreview(X.d); }
});
xEl.addEventListener("pointerleave", () => { L.near.forEach((m) => m.content.classList.remove("hl")); if (X?.tab === "options") endPreview(X.d); });

// ---------------------------------------------------------------- the map toolbar: shortcuts into the explorer
const CATS = [
	{ k: "hotel", lab: "⌂ Hôtels", c: "var(--g)", alt: 1 },
	{ k: "fav", lab: "♥ Nos envies", c: "var(--fav)", alt: 1 },
	...XCATS.slice(2).map((c, i) => ({ ...c, sep: i === 0 })),
];
let lastSearch = null, userMoved = false;
const explore = $("explore");
explore.innerHTML = `<form class="qf" id="qf" role="search"><span class="qic" aria-hidden="true">⌕</span><input id="qi" type="search" placeholder="Chercher ici : gyoza, matcha, onsen privé…" aria-label="Chercher autour du jour" autocomplete="off"></form><div class="chips">` + CATS.map((c) => `${c.sep ? '<span class="tsep" aria-hidden="true"></span>' : ""}<button type="button" class="chip${c.alt ? " alt" : ""}" data-cat="${c.k}" aria-pressed="false" style="--c:${c.c}"><span>${esc(c.lab)}</span></button>`).join("") + "</div>";
explore.addEventListener("click", (ev) => {
	const b = ev.target.closest("[data-cat]"); if (!b) return;
	const k = b.dataset.cat;
	if (k === "hotel") return openExplorer(act, "hotels");
	openExplorer(act, "around", k);
});
// What you type (FR/EN) → the Japanese words locals search with. Unknown words are searched as typed.
const JA = { ramen: "ラーメン", tsukemen: "つけ麺", gyoza: "餃子", gyozas: "餃子", sushi: "寿司", sashimi: "刺身", kaisendon: "海鮮丼", tempura: "天ぷら", udon: "うどん", soba: "そば", yakitori: "焼き鳥", okonomiyaki: "お好み焼き", takoyaki: "たこ焼き", kushikatsu: "串カツ", tonkatsu: "とんかつ", katsu: "とんかつ", unagi: "うなぎ", anguille: "うなぎ", eel: "うなぎ", curry: "カレー", "soup curry": "スープカレー", wagyu: "和牛", yakiniku: "焼肉", "bœuf": "焼肉", beef: "焼肉", crabe: "カニ", crab: "カニ", oden: "おでん", tofu: "豆腐", yudofu: "湯豆腐", kaiseki: "懐石", izakaya: "居酒屋", sake: "日本酒", "saké": "日本酒", whisky: "ウイスキー バー", bar: "バー", "bar debout": "立ち飲み", cocktail: "カクテル バー", "café": "喫茶店", cafe: "喫茶店", coffee: "珈琲", kissaten: "喫茶店", matcha: "抹茶", "thé": "日本茶", tea: "日本茶", mochi: "餅 和菓子", dango: "団子", "pâtisserie": "和菓子", wagashi: "和菓子", dessert: "甘味処", parfait: "パフェ", pain: "パン屋", "boulangerie": "パン屋", bakery: "パン屋", "petit-déjeuner": "モーニング", breakfast: "モーニング", onsen: "温泉", sento: "銭湯", "sentō": "銭湯", "onsen privé": "貸切風呂", "bain": "温泉", "friperie": "古着", vintage: "古着", "disques": "レコード", records: "レコード", "librairie": "本屋", "couteaux": "包丁", knives: "包丁", "céramique": "器 陶器", "marché": "市場", market: "市場", "vue": "展望台", view: "展望台", temple: "寺", sanctuaire: "神社", shrine: "神社", "jardin": "庭園", garden: "庭園", "musée": "美術館 博物館", museum: "美術館", karaoke: "カラオケ", "jeux": "ゲームセンター", arcade: "ゲームセンター", vegan: "ヴィーガン", "végétarien": "ベジタリアン", vegetarian: "ベジタリアン", halal: "ハラール" };
function toJa(v) {
	const k = v.toLowerCase().trim();
	if (JA[k]) return JA[k];
	return k.split(/\s+/).map((w) => JA[w] || JA[w.replace(/s$/, "")] || w).join(" ");
}
$("qf").addEventListener("submit", (ev) => {
	ev.preventDefault();
	const v = $("qi").value.trim(); if (!v) return;
	$("qi").blur(); $("qi").value = "";
	openExplorer(act, "around", "q"); X.qlab = v; X.q = toJa(v); runSearch();
});
function setChips() { explore.querySelectorAll("[data-cat]").forEach((b) => b.setAttribute("aria-pressed", "false")); }
// Search focus: a light veil over Google's own map (its POIs and labels fade), our extra layers hidden;
// the day's stops, route and hotel stay, and the cards' markers sit on top.
let veil = null, focusing = false;
function setFocus(on) {
	if (!gOK || on === focusing) return;
	focusing = on;
	document.body.classList.toggle("searching", on);
	if (on) {
		veil = new google.maps.Polygon({ map, paths: [{ lat: 85, lng: -180 }, { lat: 85, lng: 0 }, { lat: 85, lng: 180 }, { lat: -85, lng: 180 }, { lat: -85, lng: 0 }, { lat: -85, lng: -180 }], strokeWeight: 0, fillColor: "#ffffff", fillOpacity: 0.38, clickable: false, zIndex: 1 });
		clear("around"); clear("loc"); clear("favs"); clear("pi"); clear("alt");
	} else {
		veil?.setMap(null); veil = null;
		if (act) drawDay(act); drawFavs(); drawPi();
	}
}
function moved() { if (!lastSearch || !gOK) return false; const c = camNow(); return Math.hypot(c.x - lastSearch.x, c.y - lastSearch.y) * 256 * 2 ** c.z > 180 || Math.abs(c.z - lastSearch.z) > 1; }
$("here").onclick = () => { userMoved = true; runSearch(); };
function exploreAt(q, lat, lng) {
	openExplorer(act, "around", "q"); X.qlab = q; X.q = q;
	if (gOK) fly({ x: mx(lng), y: my(lat), z: Math.max(15.2, camNow().z) });
	setTimeout(() => { userMoved = true; runSearch(); }, reduced() ? 0 : 900);
}

// ---------------------------------------------------------------- Pi bridge (context out, pins in)
let piLive = false, piData = { pins: [] }, piSeen = store.get("piSeen", { focus: 0, pins: [] });
const pushCtx = debounce(async () => {
	const e = act ? eff(act) : null, N = e ? nums(e) : [];
	let mapv = null;
	if (gOK && map.getCenter()) { const c = map.getCenter(), b = map.getBounds(); mapv = { lat: c.lat(), lng: c.lng(), zoom: map.getZoom(), bounds: b ? { n: b.getNorthEast().lat(), e: b.getNorthEast().lng(), s: b.getSouthWest().lat(), w: b.getSouthWest().lng() } : null }; }
	const ctx = {
		day: act && act.view !== "all" ? { id: act.id, date: act.date, title: e.title || act.title, city: e.city || act.city, hotel: e.hotel?.name, stops: e.pts.map((p, i) => ({ n: N[i], name: p[0], lat: p[2], lng: p[1], kind: p[3] })) } : { id: "intro", title: "Vue d’ensemble du voyage" },
		place: cur ? { name: cur.gname || cur.title, placeId: cur.placeId || null, lat: cur.lat, lng: cur.lng, rating: cur.rating || null, kind: cur.kind || null } : null,
		map: mapv,
		edits: act && act.view !== "all" ? editsOf(act) : null,
		explorer: X ? { tab: X.tab, source: X.tab === "around" ? (X.src === "q" ? X.qlab : X.src) : X.tab === "hotels" && X.tier !== "all" ? HP.tiers[X.tier] : null, items: (X.tab === "hotels" ? hotelItems() : X.items).slice(0, 15).map((r) => ({ name: r.name, rating: r.rating || null, placeId: r.placeId || null, lat: r.lat ?? null, lng: r.lng ?? null, price: r.price?.night ? `${r.price.lab} ${r.price.night}` : null, inPlan: !!(r.on || inPlan(X.d, r.name)) })) } : null,
		choices: ch, favs: Object.values(favs).filter(Boolean),
		alternatives: ALTS.filter(altFits).map((a) => ({ id: a.id, title: a.title, day: altDay(a)?.date, chosen: altActive(a) })),
		hotels: stays().filter((s) => !s.home).map((s) => ({ stay: s.info?.zone || s.city, dates: stayDates(s), chosen: s.booked ? "réservé" : hotels[s.key]?.name || null })),
		finder: finder ? { stay: finder.stay.info?.zone || finder.stay.city, lat: finder.at[0], lng: finder.at[1] } : null,
	};
	if (STATIC) return;
	try { const r = await fetch("api/context", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ctx) }); setLive(r.ok); } catch { setLive(false); }
	renderPiPanel(ctx);
}, 500);
function setLive(v) { piLive = v; $("pibtn").classList.toggle("live", v); }
async function pollPi() {
	if (STATIC) { $("pibtn").hidden = true; return; }
	try {
		const r = await fetch("api/pi", { cache: "no-store" }); if (!r.ok) throw 0;
		const j = await r.json(); setLive(true);
		if (JSON.stringify(j) !== JSON.stringify(piData)) {
			const fresh = (j.pins || []).filter((p) => !piSeen.pins.includes(p.id));
			piData = j; drawPi();
			if (fresh.length) { toast(`Pi a épinglé ${fresh.length} lieu${fresh.length > 1 ? "x" : ""} sur la carte`); piSeen.pins = (j.pins || []).map((p) => p.id); store.set("piSeen", piSeen); }
			if (j.focus && j.focus.ts && j.focus.ts !== piSeen.focus) { piSeen.focus = j.focus.ts; store.set("piSeen", piSeen); followFocus(j.focus); }
			renderPiPanel();
		}
	} catch { setLive(false); }
	setTimeout(pollPi, 2500);
}
function drawPi() {
	if (!gOK) return; clear("pi"); if (focusing) return;
	(piData.pins || []).forEach((p) => marker("pi", { lat: p.lat, lng: p.lng, cls: "pi", html: `<b>Pi</b><span>${esc(p.name)}</span>`, z: 45, title: p.name, onClick: () => openPin(p) }));
}
function openPin(p) {
	showSheet({ kind: "pi", badge: `<i class="n" style="--c:var(--g)">Pi</i>`, kicker: p.day ? `Proposé par Pi · ${p.day}` : "Proposé par Pi", title: p.name, pinote: p.note, lat: p.lat, lng: p.lng, placeId: p.placeId || null, q: p.placeId ? null : p.q || p.name, img: p.img || null });
}
function followFocus(f) {
	if (f.day) { const i = D.findIndex((d) => d.id === f.day); if (i >= 0) goDay(i); }
	const fp = f.pin && (piData.pins || []).find((x) => x.id === f.pin);
	if (f.lat == null && fp) { f.lat = fp.lat; f.lng = fp.lng; }
	if (f.lat != null && gOK) setTimeout(() => fly({ x: mx(f.lng), y: my(f.lat), z: f.zoom || 15.5 }), f.day ? 900 : 0);
	if (f.pin) { const p = (piData.pins || []).find((x) => x.id === f.pin); if (p) setTimeout(() => openPin(p), 1200); }
	if (f.message) toast(f.message);
}
let lastCtx = null;
function renderPiPanel(ctx) {
	if (ctx) lastCtx = ctx; ctx = lastCtx;
	const pins = piData.pins || [];
	$("pipanel").innerHTML = `<h5>Parle à Pi de ce que tu vois</h5>
<p>${piLive ? "Pi reçoit en direct ce qui est à l’écran. Écris-lui dans la conversation Pi : il sait de quel jour, de quel lieu et de quelle zone de la carte tu parles, et peut épingler des adresses ici." : "Lance le serveur local (npm start) pour que Pi voie la carte."}</p>
${ctx ? `<div class="ctx"><b>Pi voit :</b> ${esc(ctx.day?.date ? ctx.day.date + " · " + ctx.day.title : ctx.day?.title || "")}${ctx.place ? `<br><b>Lieu ouvert :</b> ${esc(ctx.place.name)}` : ""}${ctx.explorer ? `<br><b>Planifie :</b> ${esc(ctx.explorer.tab)}${ctx.explorer.source ? " · " + esc(ctx.explorer.source) : ""} (${ctx.explorer.items.length})` : ""}${ctx.edits && (ctx.edits.add?.length || ctx.edits.remove?.length) ? `<br><b>Modifié :</b> ${ctx.edits.add?.length || 0} ajout(s), ${ctx.edits.remove?.length || 0} retrait(s)` : ""}${ctx.favs?.length ? `<br><b>Envies :</b> ${ctx.favs.length}` : ""}</div>` : ""}
<div class="ex"><span>« On mange où ce soir, près d’ici ? »</span><span>« Ce jour est trop chargé ? »</span><span>« Épingle 3 cafés calmes »</span></div>
${pins.length ? `<ul>${pins.map((p, k) => `<li><button type="button" data-pin="${k}"><b>${esc(p.name)}</b>${p.note ? `<small>${esc(p.note)}</small>` : ""}</button></li>`).join("")}</ul>` : ""}`;
}
$("pibtn").onclick = () => { const p = $("pipanel"); p.hidden = !p.hidden; if (!p.hidden) renderPiPanel(); };
$("pipanel").addEventListener("click", (ev) => { const b = ev.target.closest("[data-pin]"); if (!b) return; const p = piData.pins[+b.dataset.pin]; if (p) { fly(viewFor([[p.lng, p.lat]], 15.5)); openPin(p); } });

// ---------------------------------------------------------------- state (choices, favourites)
// Shared snapshot (scripts/export.mjs): no server; the plan's choices are frozen in config.js, a visitor's changes stay in their browser.
const STATIC = !!CFG.static;
async function loadState() {
	effMemo.clear();
	if (STATIC) {
		const s = store.get("state", null) || CFG.state || {};
		for (const k in DEF) { const d = D.find((x) => x.fork == k); if (s.choices?.[k] && d?.opts[s.choices[k]]) ch[k] = s.choices[k]; }
		favs = s.favs || {}; hotels = s.hotels || {}; alts = s.alts || {}; edits = s.edits || {};
		return;
	}
	try { const r = await fetch("api/state"); if (r.ok) { const s = await r.json(); for (const k in DEF) { const d = D.find((x) => x.fork == k); if (s.choices?.[k] && d?.opts[s.choices[k]]) ch[k] = s.choices[k]; } favs = s.favs || {}; hotels = s.hotels || {}; alts = s.alts || {}; edits = s.edits || {}; return; } } catch {}
	const s = store.get("state", {}); Object.assign(ch, s.choices || {}); favs = s.favs || {}; hotels = s.hotels || {}; alts = s.alts || {}; edits = s.edits || {};
}
async function saveState(patch) {
	store.set("state", { choices: ch, favs, hotels, alts, edits });
	if (STATIC) return;
	try { await fetch("api/state", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }); } catch {}
}

// ---------------------------------------------------------------- guided tour of a day
let tour = null;
function tourStops(d) {
	const e = eff(d), seen = new Set(), out = [];
	(e.slots || []).forEach(([, st]) => st.forEach(([i]) => { const p = i != null && e.pts[i]; if (p && p[3] === "s" && !seen.has(i)) { seen.add(i); out.push(i); } }));
	e.pts.forEach((p, i) => { if (p[3] === "s" && !seen.has(i)) out.push(i); });
	const h = e.pts.findIndex((p) => p[3] === "h"); if (h >= 0) out.push(h);
	return out;
}
function startTour(d) {
	endTour(); if (act !== d) activate(d);
	tour = { d, list: tourStops(d), k: -1, paused: false, t: 0 };
	let bar = document.createElement("div"); bar.className = "tourbar"; bar.id = "tourbar";
	bar.innerHTML = `<span id="tt"></span><i id="tp"></i><button type="button" data-t="pause" aria-label="Pause">❚❚</button><button type="button" data-t="next" aria-label="Suivant">⏭</button><button type="button" data-t="stop" aria-label="Arrêter">✕</button>`;
	bar.onclick = (ev) => { const b = ev.target.closest("[data-t]"); if (!b) return; if (b.dataset.t === "stop") endTour(true); else if (b.dataset.t === "next") tourStep(); else { tour.paused = !tour.paused; b.textContent = tour.paused ? "▶" : "❚❚"; clearTimeout(tour.t); if (!tour.paused) tour.t = setTimeout(tourStep, 4000); } };
	document.body.append(bar);
	tourStep();
}
function tourStep() {
	if (!tour) return; clearTimeout(tour.t);
	tour.k++;
	if (tour.k >= tour.list.length) return endTour(true);
	const i = tour.list[tour.k], p = eff(tour.d).pts[i];
	$("tt").textContent = `${tour.k + 1}/${tour.list.length} · ${p[0]}`;
	$("tp").style.setProperty("--p", ((tour.k + 1) / tour.list.length) * 100 + "%");
	openStop(tour.d, i, { zoom: true });
	if (!tour.paused) tour.t = setTimeout(tourStep, 9000);
}
function endTour(refit) {
	if (!tour) return; clearTimeout(tour.t); const d = tour.d; tour = null; $("tourbar")?.remove();
	if (refit) { closeSheet(); if (act === d && gOK) fly(viewForDay(d)); }
}

// ---------------------------------------------------------------- misc UI
let toastT;
function toast(t, undo) {
	const el = $("toast"); el.innerHTML = `<span>${esc(t)}</span>${undo ? `<button type="button">Annuler</button>` : ""}`; el.hidden = false;
	if (undo) el.querySelector("button").onclick = () => { el.hidden = true; undo(); };
	clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), undo ? 6000 : 3200);
}

feed.addEventListener("click", (ev) => {
	const pl = ev.target.closest("[data-plan]"); if (pl) return X ? setXTab(pl.dataset.plan) : openExplorer(act, pl.dataset.plan);
	const ua = ev.target.closest("[data-unadd]"); if (ua) return removeAdded(act, ua.dataset.unadd, true);
	const ur = ev.target.closest("[data-unrm]"); if (ur) return unremoveStop(act, ur.dataset.unrm);
	const go = ev.target.closest("[data-go]"); if (go) return goDay(+go.dataset.go);
	const vb = ev.target.closest("[data-vid]"); if (vb) return playVideo(vb.dataset.vid);
	const av = ev.target.closest("[data-alt]"); if (av) return openAlt(ALTS.find((a) => a.id === av.dataset.alt));
	const rt = ev.target.closest("[data-route]"); if (rt) { const r = ROUTES.find((x) => x.id === rt.dataset.route); if (r && !routeIs(r)) applyRoute(r); return; }
	const tb = ev.target.closest("[data-tour]"); if (tb) return startTour(D[+tb.closest(".day").dataset.i]);
	const mo = ev.target.closest("[data-more]");
	if (mo) { const l = mo.previousElementSibling; l.classList.toggle("open"); mo.textContent = l.classList.contains("open") ? "Réduire" : "Lire la suite"; return; }
	const pc = ev.target.closest(".pc,.stay,.stay2,.pc2");
	if (pc && pc.dataset.pi != null) { const day = pc.closest(".day"); openStop(D[+day.dataset.i], +pc.dataset.pi); }
});
feed.addEventListener("pointerover", (ev) => {
	if (!sheet.hidden) return;
	const p = ev.target.closest("[data-pi]"), day = ev.target.closest(".day");
	setHL(p && day && act && day.id === act.id ? +p.dataset.pi : -1);
});
feed.addEventListener("pointerleave", () => { if (sheet.hidden) setHL(-1); });
strip.addEventListener("click", (ev) => { const b = ev.target.closest("[data-day]"); if (b) goDay(+b.dataset.day); });
$("prev").onclick = () => goDay(D.indexOf(act) - 1);
$("next").onclick = () => goDay(D.indexOf(act) + 1);
document.addEventListener("keydown", (ev) => {
	if (ev.target.closest?.("input,textarea")) return;
	if ($("player") && ev.key === "Escape") return $("player").remove();
	if ($("lb")) { if (ev.key === "Escape") $("lb").remove(); else if (ev.key === "ArrowRight") lightbox(lbK + 1); else if (ev.key === "ArrowLeft") lightbox(lbK - 1); return; }
	if (ev.key === "Escape" && document.body.classList.contains("svon")) return closeFullSV();
	if (ev.key === "Escape" && tour) return endTour(true);
	if (ev.key === "Escape") { if (!sheet.hidden) closeSheet(); else if (!$("pipanel").hidden) $("pipanel").hidden = true; else if (X) closeExplorer(); }
	if (ev.key === "ArrowRight" || ev.key === "j") goDay(D.indexOf(act) + 1);
	if (ev.key === "ArrowLeft" || ev.key === "k") goDay(D.indexOf(act) - 1);
});
addEventListener("resize", () => layout());
addEventListener("resize", debounce(() => { if (act && gOK) fly(viewForDay(act)); }, 300));

if (!CFG.key) { const k = $("keybar"); k.hidden = false; k.innerHTML = `<button type="button" onclick="this.parentNode.hidden=true" aria-label="Fermer">×</button><b>Mode aperçu</b>Ajoute <code>GOOGLE_MAPS_API_KEY</code> dans <code>.env</code> pour les fiches Google (photos, notes, avis) et la recherche autour.`; }

// ---------------------------------------------------------------- boot
layout();
new ResizeObserver(() => document.documentElement.style.setProperty("--rhh", Math.round(document.querySelector(".rh").getBoundingClientRect().bottom - (mobile() ? $("rail").getBoundingClientRect().top : 0)) + "px")).observe(document.querySelector(".rh"));
await loadState();
setChips();
render();
act = null; activate(D[0], true);
initMap().catch((e) => { console.error(e); toast("Google Maps n’a pas pu se charger."); });
pollPi();
// for checks from the console / tests
window.__trip = { D, ALTS, effVersion, nums, routeStats, fmtMin, schedule, eff, m2hm, cityOf, L, get act() { return act; } };
