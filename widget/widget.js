// Snorkel Status SD: yes / maybe / no for La Jolla Cove and Marine Room, from the project's published status.json.
const URL = "https://wujin31.github.io/helen-snorkels/status.json";
const ZONE = "America/Los_Angeles", STALE_MIN = 150;
const VERD = {
  yes: { word: "Yes", icon: "check-circle", color: { light: "#1E7B34", dark: "#4CD964" } },
  maybe: { word: "Maybe", icon: "warning-circle", color: { light: "#9A5B00", dark: "#FFB340" } },
  no: { word: "No", icon: "x-circle", color: { light: "#B3261E", dark: "#FF6B60" } },
  unknown: { word: "No call", icon: "question", color: { light: "#5A5A5E", dark: "#AEAEB2" } },
};
const RANK = { yes: 0, maybe: 1, no: 2, unknown: 3 };
const FOAM = { light: "#BFE6EA", dark: "#1E4E55" };

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const L = system({ ground: { light: "#FFFFFF", dark: "#1C1C1E" }, well: { light: "#F2F4F5", dark: "#2C2C2E" }, ink: { light: "#1C1C1E", dark: "#F2F2F7" },
  gray: { light: "#1C1C1EB3", dark: "#F2F2F7B3" }, accent: { light: "#0B6E77", dark: "#4FC7D1" }, muted: { light: "#1C1C1E9E", dark: "#F2F2F78C" } });

// Formatting: the spots' own zone, units from iOS.
const ms = s => { const v = Date.parse(s); return isNaN(v) ? null : v; };
const hm = (when, ctx) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: ZONE, hour: "numeric", minute: "2-digit", hourCycle: ctx.units.hours === 12 ? "h12" : "h23" }).formatToParts(new Date(when))) p[type] = value; return { t: p.hour + ":" + p.minute, ap: p.dayPeriod ? " " + p.dayPeriod.toLowerCase() : "" }; };
const clock = (when, ctx) => { const a = hm(when, ctx); return a.t + a.ap; };
const span = (s, e, ctx) => { const a = hm(s, ctx), b = hm(e, ctx); return (a.ap === b.ap ? a.t : a.t + a.ap) + "–" + b.t + b.ap; };
const metric = ctx => ctx.units.system === "metric";
const len = (ft, ctx) => (typeof ft !== "number" ? "–" : metric(ctx) ? (ft * 0.3048).toFixed(1) + " m" : ft.toFixed(1) + " ft");
const wind = (kt, ctx) => (typeof kt !== "number" ? "–" : metric(ctx) ? Math.round(kt * 1.852) + " km/h" : Math.round(kt) + " kt");
const temp = (f, ctx) => (typeof f !== "number" ? "–" : ctx.units.temperature === "celsius" ? Math.round((f - 32) * 5 / 9) + "°C" : Math.round(f) + "°F");
const vis = (v, ctx) => (metric(ctx) ? Math.round(v[0] * 0.3048) + "–" + Math.round(v[1] * 0.3048) + " m vis" : v[0] + "–" + v[1] + " ft vis");
const V = s => VERD[s.v] ?? VERD.unknown;
const windowLine = (s, ctx) => {
  if (!s.win) return null;
  if (ctx.now >= s.win.e) return "Window over";
  if (ctx.now >= s.win.s) return "Now until " + clock(s.win.e, ctx);
  return (s.wday === "tomorrow" ? "Tomorrow " : "") + span(s.win.s, s.win.e, ctx);
};
// A row's second line: the window, else the reason when it is short enough for that row.
const spotLine = (s, ctx, room) => windowLine(s, ctx) ?? (s.note && s.note.length <= room ? s.note : "No window today");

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
        hours: (s.hourly ?? []).map(h => ({ t: ms(h.time), y: h.score })).filter(h => h.t && typeof h.y === "number") };
    });
    const bestId = spots.some(s => s.id === d.best_bet) ? d.best_bet : null;
    spots.sort((a, b) => (b.id === bestId) - (a.id === bestId) || RANK[a.v] - RANK[b.v]);
    ctx.state.doc = { gen: ms(d.generated_at), best: bestId, spots: spots.slice(0, 24), water: d.day?.water_temp_f ?? null, suit: d.day?.wetsuit ?? null,
      turns: (d.day?.tide_turns ?? []).map(x => ({ t: ms(x.time), ft: x.ft, kind: x.kind })).filter(x => x.t && typeof x.ft === "number") };
  },
  render(ctx) {
    const f = ctx.family, H = ctx.height, doc = ctx.state.doc, { t, second } = L;
    const head = f === "small" || f === "medium";
    const root = { ...L.root, align: "leading", spacing: 0, padding: head ? { top: 0, bottom: 4, horizontal: 4 } : 4 };
    const refresh = L.round("arrow-clockwise", "Refresh", "refresh", {}, { frameAlign: "trailing" });
    if (!doc) return VStack({ ...root, padding: 4 }, ZStack({ align: "topTrailing", ...FULL },
      VStack({ align: "leading", spacing: 8, ...FULL, frameAlign: "leading" }, Icon("waves", { font: f === "small" ? 44 : 56, style: "duotone", color: L.accent, fill: FOAM, label: "Ocean" }),
        t("Snorkel status", 17, "semibold"), second(ctx.loadError ? "No status yet" : "Loading the spots", 15)), f === "small" ? null : refresh));

    const best = doc.spots[0], stale = doc.gen && ctx.now - doc.gen > STALE_MIN * 60000;
    const staleText = stale ? HStack({ spacing: 4, fixedSize: true }, second("Data", 13), Text({ date: doc.gen, style: "relative", font: 13, color: L.gray, fixedSize: true })) : null;
    const size = f === "medium" ? 13 : 15;
    // Room for the list: medium is all header and rows; the others have the hero and conditions above it.
    const room = f === "medium" ? H - 36 : f === "large" || f === "extraWide" ? H - 195 : H - 410;
    const rowH = Math.min(56, Math.floor((room - 32) / 2));
    const mark = s => HStack({ spacing: 4, fixedSize: true }, t(V(s).word, size, "semibold", { color: V(s).color }), Icon(V(s).icon, { font: 17, color: V(s).color, style: "fill" }));
    const row = s => f === "small"
      ? VStack({ align: "leading", spacing: 4, height: H - 68, ...LEFT, frameAlign: "topLeading" }, t(s.short, 15, "semibold", LEFT),
        second(spotLine(s, ctx, 0), 13, { lineLimit: 2, ...LEFT }), Spacer({ minLength: 0 }),
        t(V(s).word, 28, "bold", { color: V(s).color, accentable: true, ...LEFT }))
      : HStack({ spacing: 12, height: rowH, ...LEFT }, L.pair(s.short, spotLine(s, ctx, f === "medium" ? 24 : 20), size), mark(s));
    const list = title => List({ id: "spots", spacing: 0 }, Header({ height: 32, padding: { trailing: f === "small" ? 0 : 40 } }, t(title, f === "small" ? 17 : 17, "semibold", { minScale: 0.8, ...LEFT }), staleText), doc.spots.map(row));
    const withRefresh = (title, button = true) => button ? ZStack({ align: "topTrailing", ...FULL }, list(title), VStack({ height: 32 }, refresh)) : list(title);
    if (f === "small") return VStack(root, list("Snorkel"));
    if (f === "medium") return VStack(root, withRefresh("Snorkel today"));

    // Large and up: the best bet as the hero, its conditions, then both spots.
    const c = best.c, trendIcon = c.trend === "incoming" ? "arrow-up" : c.trend === "outgoing" ? "arrow-down" : null;
    const cell = (label, value, icon, iconLabel) => VStack({ align: "leading", spacing: 4, fixedSize: true }, second(label, 13),
      HStack({ spacing: 2 }, t(value, 15, "semibold", { monospacedDigit: true }), icon ? Icon(icon, { font: 17, color: L.gray, label: iconLabel }) : null));
    const cond = HStack({ spacing: 0, ...LEFT }, cell("Visibility", best.vis ? vis(best.vis, ctx).replace(" vis", "") : "–"), Spacer({ minLength: 8 }), cell("Waves", len(c.hs, ctx)), Spacer({ minLength: 8 }),
      cell("Tide", len(c.tide, ctx), trendIcon, c.trend === "incoming" ? "Rising" : "Falling"), Spacer({ minLength: 8 }), cell("Water", temp(doc.water, ctx)));
    const hero = HStack({ spacing: 12, ...LEFT },
      VStack({ align: "leading", spacing: 2, ...LEFT }, second(best.short + (doc.best ? " · best bet" : ""), 15, LEFT),
        t(V(best).word, 34, "bold", { color: V(best).color, accentable: true, contentTransition: "numericText" }),
        second(spotLine(best, ctx, 22) + (c.wind != null ? " · wind " + wind(c.wind, ctx) : ""), 15, { padding: { top: 4 }, lineLimit: 2, ...LEFT })),
      Icon("waves", { font: 56, style: "duotone", color: L.accent, fill: FOAM, label: "Ocean" }));
    const top = VStack({ align: "leading", spacing: 16, ...LEFT }, hero, cond);

    // Hour by hour for the best spot; the window's bars stand out.
    const hrs = best.hours.filter(h => h.t >= ctx.now - 1800000).slice(0, 16);
    const lit = hrs.map((h, i) => (best.win && h.t >= best.win.s && h.t < best.win.e ? i : -1)).filter(i => i >= 0);
    const turns = doc.turns.filter(x => x.t > ctx.now).slice(0, 2).map(x => (x.kind === "high" ? "High " : "Low ") + clock(x.t, ctx) + ", " + len(x.ft, ctx)).join(" · ");
    const chart = (ch, corner) => VStack({ align: "leading", spacing: 6, ...LEFT }, HStack({ height: 32, ...LEFT }, second("Hour by hour at " + best.short, 15, LEFT), corner),
      hrs.length < 3 ? second("Comes with the next update", 13, { color: L.muted, height: ch + 22, frameAlign: "topLeading", ...LEFT })
        : VStack({ spacing: 6, ...LEFT }, Chart({ type: "bar", data: hrs.map(h => ({ x: clock(h.t, ctx), y: h.y })), color: L.accent, ...(lit.length ? { highlight: lit } : {}), barRadius: 3, xAxis: false, yAxis: false, height: ch, maxWidth: "infinity" }),
          HStack({ ...LEFT }, second(clock(hrs[0].t, ctx), 13, { color: L.muted }), Spacer(), second(clock(hrs[hrs.length - 1].t, ctx), 13, { color: L.muted }))),
      turns ? second("Tide: " + turns, 13, { padding: { top: 4 }, ...LEFT }) : null);
    const note = second((doc.suit ? "Wetsuit: " + doc.suit + ". " : "") + "Check with the lifeguards on site.", 13, { lineLimit: 2, ...LEFT });

    if (f === "large") return VStack({ ...root, spacing: 16 }, top, withRefresh("Both spots"));
    if (f === "extraLarge") return VStack({ ...root, spacing: 16 }, top, chart(72), withRefresh("Both spots"));
    // iPad extra large: hero, conditions and spots at the left; the day at the right, with Refresh in its corner.
    return HStack({ ...root, spacing: 32, align: "top" }, VStack({ align: "leading", spacing: 16, ...FULL }, top, withRefresh("Both spots", false)),
      VStack({ align: "leading", spacing: 16, ...FULL }, chart(H - 230, refresh), Spacer({ minLength: 0 }), note));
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
