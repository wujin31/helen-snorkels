// Snorkel Status SD: yes / maybe / no for La Jolla Cove and Marine Room, from the project's published status.json.
// Dressed in the website's Indigo Ledger: an indigo band holds the answer, verdicts are stamps, spots are a ruled ledger, the tide sits on a mint band.
const URL = "https://wujin31.github.io/helen-snorkels/status.json";
const ZONE = "America/Los_Angeles", STALE_MIN = 150;
const pair = (light, dark) => ({ light, dark });
// Indigo Ledger tokens (web/src/indigo/tokens.css), light / dark.
const C = {
  band: pair("#23395B", "#22406F"), bandInk: pair("#F4F0E6", "#F4F0E6"), bandSoft: pair("#F4F0E6CC", "#F4F0E6CC"), bandMark: pair("#2C456B", "#2B4C80"),
  page: pair("#EDF0EA", "#131B29"), ink: pair("#1B1F24", "#E6EAF0"), muted: pair("#565D64", "#A2ACBA"), hairline: pair("#C9D0C6", "#33425A"), indigo: pair("#23395B", "#8FA9D6"),
  tile: pair("#A9CDBF", "#2A4D45"), tileInk: pair("#13221C", "#E6EAF0"),
};
const VERD = {
  yes: { word: "Yes", bg: pair("#D6E8DD", "#18352F"), ink: pair("#245740", "#8FD3B0") },
  maybe: { word: "Maybe", bg: pair("#F2E3C4", "#372C18"), ink: pair("#734700", "#F0C56E") },
  no: { word: "No", bg: pair("#F6DED8", "#3D2229"), ink: pair("#9A2F1A", "#F7A391") },
  unknown: { word: "Can't tell", bg: pair("#F9FAF7", "#1B2537"), ink: pair("#565D64", "#A2ACBA") },
};
const RANK = { yes: 0, maybe: 1, no: 2, unknown: 3 };
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };

// Formatting: the spots' own zone, units from iOS.
const ms = s => { const v = Date.parse(s); return isNaN(v) ? null : v; };
const hm = (when, ctx) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: ZONE, hour: "numeric", minute: "2-digit", hourCycle: ctx.units.hours === 12 ? "h12" : "h23" }).formatToParts(new Date(when))) p[type] = value; return { t: p.hour + ":" + p.minute, ap: p.dayPeriod ? " " + p.dayPeriod.toLowerCase() : "" }; };
const clock = (when, ctx) => { const a = hm(when, ctx); return a.t + a.ap; };
const span = (s, e, ctx) => { const a = hm(s, ctx), b = hm(e, ctx); return (a.ap === b.ap ? a.t : a.t + a.ap) + "–" + b.t + b.ap; };
const metric = ctx => ctx.units.system === "metric";
const len = (ft, ctx) => (typeof ft !== "number" ? "–" : metric(ctx) ? (ft * 0.3048).toFixed(1) + " m" : ft.toFixed(1) + " ft");
const wind = (kt, ctx) => (typeof kt !== "number" ? "–" : metric(ctx) ? Math.round(kt * 1.852) + " km/h" : Math.round(kt) + " kt");
const temp = (f, ctx) => (typeof f !== "number" ? "–" : ctx.units.temperature === "celsius" ? Math.round((f - 32) * 5 / 9) + "°C" : Math.round(f) + "°F");
const vis = (v, ctx) => (!v ? "–" : metric(ctx) ? Math.round(v[0] * 0.3048) + "–" + Math.round(v[1] * 0.3048) + " m" : v[0] + "–" + v[1] + " ft");
const V = s => VERD[s.v] ?? VERD.unknown;
const windowLine = (s, ctx) => {
  if (!s.win) return null;
  if (ctx.now >= s.win.e) return "Window over";
  if (ctx.now >= s.win.s) return "Now until " + clock(s.win.e, ctx);
  return (s.wday === "tomorrow" ? "Tomorrow " : "") + span(s.win.s, s.win.e, ctx);
};
// A row's second line: the window, else the reason when it is short enough for that row.
const spotLine = (s, ctx, room) => windowLine(s, ctx) ?? (s.note && s.note.length <= room ? s.note : "No window today");

// The page's parts. txt: a line of text. stamp: the verdict as the site's chop, double rule, a tilt that belongs to the word.
const txt = (s, font, weight, color, o = {}) => Text(String(s), { font, weight, color, lineLimit: 1, ...o });
const head = (s, font, color, o = {}) => txt(s, font, "bold", color, { fontWidth: "condensed", ...o });
const tiltFor = word => { let n = 0; for (let i = 0; i < word.length; i++) n = (n * 31 + word.charCodeAt(i)) % 997; return ((n % 7) - 4) * 0.6; };
const stamp = (s, font = 15, tilt = true) => { const v = V(s); return ZStack({ padding: 2, background: v.bg, border: { color: v.ink, width: 1.5 }, cornerRadius: 2, rotation: tilt ? tiltFor(v.word) : 0, fixedSize: true },
  txt(v.word, font, "semibold", v.ink, { fontWidth: "condensed", padding: { horizontal: 6, top: 1, bottom: 2 } })); };
const rule = () => Rectangle({ fill: C.hairline, height: 1, maxWidth: "infinity" });

widget = {
  layout: 2,
  initialState: { doc: null },
  refreshMinutes: 60,
  async load(ctx) {
    const r = await fetch(URL);
    if (!r.ok) throw new Error("HTTP " + r.status + " for status: " + (await r.text()).slice(0, 200));
    const d = await r.json();
    if (!Array.isArray(d?.spots) || !d.spots.length) throw new Error("bad shape: no spots");
    const spots = d.spots.map(s => {
      const c = s.conditions ?? {}, start = ms(s.window?.start), end = ms(s.window?.end);
      return { id: s.id, short: String(s.name ?? s.id ?? "Spot").split(" / ")[0], v: VERD[s.verdict] ? s.verdict : "unknown",
        vis: Array.isArray(s.vis_ft) && s.vis_ft.length === 2 ? s.vis_ft : null, win: start && end ? { s: start, e: end } : null, wday: s.window_day ?? null,
        note: (s.gates ?? [])[0] ?? (s.cautions ?? [])[0] ?? s.reason ?? "",
        c: { hs: c.hs_ft ?? null, wind: c.wind_kt ?? null, tide: c.tide_ft ?? null, trend: c.tide_trend ?? null },
        hours: (s.hourly ?? []).map(h => ({ t: ms(h.time), y: h.score, tide: h.tide_ft })).filter(h => h.t && typeof h.y === "number") };
    });
    const bestId = spots.some(s => s.id === d.best_bet) ? d.best_bet : null;
    spots.sort((a, b) => (b.id === bestId) - (a.id === bestId) || RANK[a.v] - RANK[b.v]);
    ctx.state.doc = { gen: ms(d.generated_at), best: bestId, spots: spots.slice(0, 24), water: d.day?.water_temp_f ?? null, suit: d.day?.wetsuit ?? null,
      turns: (d.day?.tide_turns ?? []).map(x => ({ t: ms(x.time), ft: x.ft, kind: x.kind })).filter(x => x.t && typeof x.ft === "number") };
  },
  render(ctx) {
    const f = ctx.family, H = ctx.height, doc = ctx.state.doc;
    const onBand = f === "small" || f === "medium";
    const ink = onBand ? C.bandInk : C.ink, soft = onBand ? C.bandSoft : C.muted;
    const refresh = Button({ action: "refresh" }, Icon("arrow-clockwise", { label: "Refresh", font: 17, color: soft, width: 32, height: 32, frameAlign: "trailing" }));
    const ground = g => ({ containerBackground: { linear: [g, g] }, tint: C.indigo, color: ink, lineGap: 3, ...FULL });
    if (!doc) return VStack({ ...ground(C.band), color: C.bandInk, padding: 4, align: "leading", spacing: 0 }, ZStack({ align: "topTrailing", ...FULL },
      VStack({ align: "leading", spacing: 6, ...FULL, frameAlign: "bottomLeading" }, head("Snorkel status", f === "small" ? 20 : 28, C.bandInk),
        txt(ctx.loadError ? "No status yet" : "Loading the spots", 15, "regular", C.bandSoft)), f === "small" ? null : refresh));

    const best = doc.spots[0], stale = doc.gen && ctx.now - doc.gen > STALE_MIN * 60000;
    const staleText = stale ? HStack({ spacing: 4, fixedSize: true }, txt("Data", 13, "regular", soft), Text({ date: doc.gen, style: "relative", font: 13, color: soft, fixedSize: true })) : null;
    const size = f === "medium" ? 13 : 15;
    const room = f === "medium" ? H - 36 : f === "extraWide" ? H - 196 : f === "large" ? H - 198 : H - 408;
    const rowH = Math.min(56, Math.floor((room - 32) / 2));
    // Small: 1 spot a page on the indigo band. The others: ledger rows, a rule under each.
    const row = s => f === "small"
      ? VStack({ align: "leading", spacing: 4, height: H - 68, ...LEFT, frameAlign: "topLeading" }, head(s.short, 15, ink, LEFT),
        txt(spotLine(s, ctx, 0), 13, "regular", soft, { lineLimit: 2, ...LEFT }), Spacer({ minLength: 0 }), stamp(s, 17))
      : VStack({ spacing: 0, height: rowH, ...LEFT }, Spacer({ minLength: 0 }),
        HStack({ spacing: 12, ...LEFT }, VStack({ align: "leading", spacing: 6, ...LEFT }, txt(s.short, size, "semibold", ink, LEFT), txt(spotLine(s, ctx, f === "medium" ? 24 : 20), size, "regular", soft, LEFT)), stamp(s, size, f !== "extraLarge")),
        Spacer({ minLength: 0 }), onBand || f === "extraLarge" ? null : rule());
    const list = (title, button = true) => { const l = List({ id: "spots", spacing: 0 }, Header({ height: 32, padding: { trailing: button && f !== "small" ? 40 : 0 } }, head(title, f === "small" ? 17 : 20, ink, { minScale: 0.8, ...LEFT }), staleText), doc.spots.map(row));
      return button && f !== "small" ? ZStack({ align: "topTrailing", ...FULL }, l, VStack({ height: 32 }, refresh)) : l; };
    if (onBand) return VStack({ ...ground(C.band), align: "leading", spacing: 0, padding: { top: 0, bottom: 4, horizontal: 4 } }, list(f === "small" ? "Snorkel" : "Snorkel today"));

    // Large and up: the answer on the indigo band, the readings and the ledger on the sage page.
    const c = best.c, trendIcon = c.trend === "incoming" ? "arrow-up" : c.trend === "outgoing" ? "arrow-down" : null;
    const answer = VStack({ align: "leading", spacing: 2, ...LEFT },
      txt(doc.best ? "Best bet today" : "La Jolla today", 15, "regular", C.bandSoft, LEFT),
      head(best.short, 34, C.bandInk, { accentable: true, ...LEFT }),
      HStack({ spacing: 10, padding: { top: 6 }, ...LEFT }, stamp(best, 17, f !== "extraLarge"), txt(spotLine(best, ctx, 20), 17, "semibold", C.bandInk, { fontWidth: "condensed", ...LEFT })));
    const band = (h, ...kids) => VStack({ align: "leading", spacing: 0, padding: { horizontal: 20, top: 18, bottom: 12 }, background: C.band, maxWidth: "infinity", height: h }, kids);
    const cell = (label, value, color, icon) => VStack({ align: "leading", spacing: 2, fixedSize: true }, txt(label, 13, "regular", color.soft),
      HStack({ spacing: 2 }, txt(value, 15, "semibold", color.ink, { monospacedDigit: true }), icon ? Icon(icon, { font: 17, color: color.soft, label: c.trend === "incoming" ? "Rising" : "Falling" }) : null));
    const readings = (color = { ink: C.ink, soft: C.muted }) => HStack({ spacing: 0, ...LEFT }, cell("Vis", vis(best.vis, ctx), color), Spacer({ minLength: 6 }), cell("Waves", len(c.hs, ctx), color), Spacer({ minLength: 6 }),
      cell("Wind", wind(c.wind, ctx), color), Spacer({ minLength: 6 }), cell("Tide", len(c.tide, ctx), color, trendIcon), Spacer({ minLength: 6 }), cell("Water", temp(doc.water, ctx), color));

    // The tide on its mint band: the curve through the day and the next turns.
    const tides = best.hours.filter(h => h.t >= ctx.now - 1800000 && typeof h.tide === "number").slice(0, 16);
    const turns = doc.turns.filter(x => x.t > ctx.now).slice(0, 2).map(x => (x.kind === "high" ? "High " : "Low ") + clock(x.t, ctx) + ", " + len(x.ft, ctx)).join(" · ");
    const tideBand = (ch, pad) => VStack({ align: "leading", spacing: 6, padding: pad, background: C.tile, ...LEFT },
      head("Tide", 20, C.tileInk, LEFT), txt(turns || "No turns left today", 15, "regular", C.tileInk, LEFT),
      tides.length < 3 ? null : VStack({ spacing: 4, ...LEFT },
        Chart({ type: "area", data: tides.map(h => ({ x: clock(h.t, ctx), y: h.tide })), color: C.tileInk, fill: { from: 0.3, to: 0 }, smooth: true, lineWidth: 2, mark: { at: 0, dot: 8 }, xAxis: false, yAxis: false, height: ch, maxWidth: "infinity" }),
        HStack({ ...LEFT }, txt(clock(tides[0].t, ctx), 13, "regular", C.tileInk), Spacer(), txt(clock(tides[tides.length - 1].t, ctx), 13, "regular", C.tileInk))));
    const page = { ...ground(C.page), fullBleed: true, padding: 0, align: "leading", spacing: 0 };
    const inset = (o, ...kids) => VStack({ align: "leading", spacing: 0, padding: { horizontal: 20 }, ...LEFT, ...o }, kids);

    if (f === "large") return VStack(page, band(132, answer), inset({ padding: { horizontal: 20, top: 12 } }, readings()), inset({ padding: { horizontal: 20, top: 6, bottom: 12 }, ...FULL }, list("Both spots")));
    if (f === "extraLarge") return VStack(page, band(132, answer), inset({ padding: { horizontal: 20, top: 14, bottom: 14 } }, readings()),
      tideBand(80, { horizontal: 20, vertical: 14 }), inset({ padding: { horizontal: 20, top: 10, bottom: 16 }, ...FULL }, list("Both spots")));
    // iPad extra large: the band at the left with the readings; the tide and the ledger at the right.
    return HStack({ ...page, align: "top" }, VStack({ align: "leading", spacing: 0, padding: 20, background: C.band, ...FULL }, answer, Spacer({ minLength: 16 }), readings({ ink: C.bandInk, soft: C.bandSoft })),
      VStack({ align: "leading", spacing: 12, padding: { horizontal: 20, top: 20, bottom: 16 }, ...FULL }, tideBand(56, { horizontal: 12, vertical: 10 }), list("Both spots")));
  },
  timeline(ctx) { const b = ctx.state.doc?.spots?.[0]; return b?.win ? [b.win.s, b.win.e].filter(x => x > ctx.now).map(at => ({ at, state: {} })) : []; },
  relevantNow(ctx) { const b = ctx.state.doc?.spots?.[0]; return !!(b?.win && b.v !== "no" && ctx.now >= b.win.s && ctx.now < b.win.e); },
  actions: {
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["refresh"] },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const b = ctx.state.doc?.spots?.[0]; return VStack({ spacing: 0 }, Icon("waves", { font: 17, label: "Snorkel" }), Text(b ? V(b).word : "–", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => {
      const s = ctx.state.doc?.spots ?? [], b = s[0], o = s[1], line = { font: 15, lineLimit: 1, minScale: 0.6 };
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(b ? "Snorkel · " + b.short : "Snorkel", { ...line, weight: "semibold" }),
        Text(b ? V(b).word + (windowLine(b, ctx) ? ", " + windowLine(b, ctx) : "") : "Status loading", line),
        o ? Text(o.short + ": " + V(o).word, { ...line, color: "secondary" }) : null);
    },
    inline: ctx => { const b = ctx.state.doc?.spots?.[0]; if (!b) return Text("Snorkel status"); const a = "Snorkel " + V(b).word + " · " + b.short; return Text(a.length <= 24 ? a : V(b).word + " · " + b.short); },
  },
};
