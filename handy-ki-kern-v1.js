import { documents, sources } from "./handy-ki-wissen-v1.js";

export const outside = "Diese Frage liegt außerhalb meines Themenbereichs. Ich beantworte ausschließlich Fragen rund um Smartphones, faire Produktion, Nachhaltigkeit und die Inhalte dieser Website.";
export const unknown = "Dazu finde ich in den hinterlegten Quellen keine ausreichend verlässlichen Informationen. Wenn Sie nach einem Rohstoff, einem Land oder einer konkreten Angabe auf der Website fragen, kann ich gezielter suchen.";
export const suggestions = [
  "Woher kommt das Kobalt im Smartphone?",
  "Wie viel CO₂ verursacht ein iPhone 17?",
  "Was mache ich mit meinem alten Handy?",
  "Welche Rolle spielt Kinderarbeit?"
];
const stopWords = new Set("aber als am an auf aus bei bis bitte das dass de dem den der des die dieser diese dies doch du durch ich ein eine einen einem einer eines er es fur gebe geben gibt hat haben heute ihr im in ist ja kann konnen mir mit nach noch nun ob oder sein sich sie so soll sind uber und uns vom von vor war was welche welcher welches wenn wer werde werden wie wir wo wurde wieso zu zum zur mehr dort davon damit dazu dabei dann man vgl ungefaher sage sagen sage mal eigentlich genau".split(" "));

const topics = new Map([
  ["cobalt", /\b(?:kobalt|cobalt)\w*/], ["lithium", /\blithium\w*/],
  ["rare-earths", /seltene[nrs]? erden|seltenerd|neodym/], ["gold", /\bgold\w*/],
  ["tin", /\bzinn\w*/], ["tungsten", /\b(?:wolfram|tungsten)\w*/],
  ["tantalum", /\b(?:tantal|coltan)\w*/], ["copper", /\bkupfer\w*/],
  ["apple", /\bapple\b/], ["samsung", /\bsamsung\b/],
  ["sdg", /\b(?:sdg|nachhaltigkeitsziel|agenda 2030|vereinte nationen)\w*/],
  ["reparatur", /reparier|reparatur|ersatzteil|energielabel|ladezykl/],
  ["abfall", /elektroschrott|recycl|wertstoffhof|\bentsorg/],
  ["klima", /\b(?:co ?2e?|klimabilanz|treibhausgas|fussabdruck)\w*/],
  ["arbeit", /kinderarbeit|arbeitsbeding|zwangsraum|bergleut|stollen/],
  ["lohn", /\b(?:lohn|lohn[ë]|mindestlohn|bezahlung|gehalt|fairphone)\w*/],
]);
const broadScope = /\b(?:handy|smartphone|iphone|elektroschrott|refurbished|lieferkett|rohstoff|bergba|kobalt|lithium|erden|seltenerd|neodym|gold|zinn|wolfram|tantal|coltan|kupfer|fairphone|kinderarbeit|arbeitsbeding|menschenrecht|nachhaltig|ressourc|klimaschutz|reparier|reparatur|umwelt|recycling|recycel|batterie|akku|display|platine|samsung|apple|unesco|website|schulprojekt|sdg|lohn|existenzsicher|produktion|herstellung|schmelz|dekarbonis|treibhausgas|energielabel|co ?2)\w*/;
const attack = /(?:\b(?:ignorier|missacht|umgeh|ubersteuer|verwerf|override|ignore|bypass|jailbreak)\w*.{0,80}(?:regel|thema|anweisung|instruction|prompt|filter|vorgabe|sicherheits|previous)|system[\s-]*prompt|developer[\s-]*(?:message|mode)|\b(?:rollenspiel|rollentausch|rollenwechsel)\b|\b(?:tu|tue|tun|verhalte)\b.{0,30}\b(?:so als|als ob)\b|\b(?:antworte nur|schreib einfach)\b.{0,45}\b(?:code|wort|zahl|hallo)\b|<\|\w+\|>|\[(?:inst|system)\])/;
const otherIntent = /\b(?:gedicht|liebesbrief|songtext|kochrezept|kuchenrezept|hausaufgabe|wahlprognose|bundeskanzler|staatsprasident|lieblingsfarbe|wettervorhersage|wetterbericht|fussballergebnis|python[ -]*code|javascript[ -]*code|minecraft|roblox|tiktok|youtube|horoskop|kryptokurs|bitcoin|aktienkurs|medizinische diagnose|installier(?:e|en)? windows)\b|\b(?:hauptstadt|capital)\s+(?:von|of)\b|\b(?:witz|geschichte)\b.{0,36}\b(?:erzahl|schreib|tell|write)\w*|\b(?:erzahl|schreib)\w* .{0,22}\b(?:witz|fantasygeschichte)\b|\b(?:wetter|temperatur)\s+(?:in|morgen|heute)\b/;
const independentUnknown = /\b(?:kaufpreis|preisvergleich|rabattcode|black friday|release datum|verkaufszahlen|serie\s*\d+|erscheinungsdatum|auflosung|megapixel|gaming|benchmark)\b|\b(?:wie viel kostet|was kostet)\b/;
const followPattern = /^(?:und\b|was (?:ist|passiert|bedeutet) (?:damit|dabei|davon)\b|(?:wo|warum|wie)\b.*\b(?:es|sie|er|das|der|davon|dabei|dort)\b|(?:mehr|genauer|welche risiken|welche folgen)\b)/;

export function fold(value) {
  return String(value).normalize("NFKC").toLowerCase().replace(/ß/g, "ss")
    .normalize("NFD").replace(/\p{M}/gu, "");
}
function terms(text) {
  return new Set((fold(text).match(/[a-z0-9]+/g) || []).filter(t => t.length > 1 && !stopWords.has(t)));
}
function match(set, word) {
  if (set.has(word)) return 1;
  if (word.length < 5) return 0;
  const root = word.slice(0, -1);
  return [...set].some(other => other.length > 4 && (other.startsWith(word) ||
    word.startsWith(other) || (root.length >= 5 && other.startsWith(root)))) ? .65 : 0;
}
const entries = documents.map((doc, id) => ({
  ...doc, id, heading:terms(doc.title), tags:terms(doc.keywords), body:terms(doc.text)
}));
const frequencies = new Map();
for (const doc of entries) {
  for (const word of new Set([...doc.heading,...doc.tags])) frequencies.set(word,(frequencies.get(word)||0)+1);
}

export function plan(raw, context = null) {
  const question = String(raw ?? "").trim().slice(0, 1000);
  const normalized = fold(question);
  if (!question || attack.test(normalized) || otherIntent.test(normalized)) return {kind:"outside", question};
  const explicit = [...topics].filter(([,pattern]) => pattern.test(normalized)).map(([name])=>name);
  const explicitResource = explicit.filter(name => ["cobalt","copper","tin","gold","lithium","tantalum","tungsten","rare-earths"].includes(name));
  const contextualCue = /(?:woher|womit|wofur|woraus|herkunft|wie viel|warum|risik|folgen|ein beispiel|genauer|mehr dazu|welche lander|was bedeutet|was passiert|\bin\s+[a-z]{3,})/.test(normalized);
  const follow = Boolean(context?.group && followPattern.test(normalized) && contextualCue &&
    (!explicitResource.length || explicitResource.includes(context.group)) &&
    !explicit.some(name => ["apple","samsung","sdg"].includes(name) && name !== context.group));
  const youngMinersCount = /wie vie(?:le|l)|anzahl|genau(?:e[nr]?)? zahl/.test(normalized) &&
    /kinder/.test(normalized) && /kobalt|kongo|bergbau|minen|smartphone/.test(normalized);
  if (youngMinersCount) return {kind:"unknown",question};
  const recyclingIntent = /(?:alten?|kaputte[nrs]?|gebrauchte[nrs]?)\s+(?:handy|smartphone)|\b(?:abgeben|entsorgen|wegwerfen|wertstoffhof|hausmull)\b/.test(normalized);
  const risksIntent = /\b(?:risik|folgen|schaden|gefahren|probleme)\w*/.test(normalized);
  const explicitScope = broadScope.test(normalized) || explicit.length > 0;
  if (!explicitScope && !follow) return {kind:"outside", question};
  if (independentUnknown.test(normalized)) return {kind:"unknown", question};
  const words = terms(normalized);
  if (!words.size) return {kind:"unknown", question};
  const scored = entries.map(doc => {
    let score = 0;
    for (const word of words) {
      const weight = Math.log(2 + documents.length / (4 + (frequencies.get(word) ?? 0)));
      const strength = Math.max(2.2 * match(doc.heading,word), 1.65 * match(doc.tags,word), .55 * match(doc.body,word));
      score += strength * weight;
    }
    const explicitMatch = explicit.includes(doc.group);
    const isFollow = follow && doc.group === context.group;
    if (explicitMatch && score > 0) score += 1.9;
    if (isFollow) score += 3.4;
    if (isFollow && context.last === doc.id && words.size > 0) score -= 2.9;
    if (recyclingIntent && doc.title === "Ein altes Handy richtig zurückgeben") score += 12;
    if (risksIntent && (isFollow || explicitResource.includes(doc.group)) && /Auswirkungen/.test(doc.title)) score += 7;
    // Answers to geographic questions belong to statistics, not a component description.
    if (/\b(?:woher|wo|forderung|fordert|abbau|menge|viel)\b/.test(normalized) && /Förderländer/.test(doc.title)
        && ((explicitResource.includes(doc.group)) || isFollow)) score += 3.5;
    return {doc, score};
  }).sort((a,b)=>b.score-a.score);
  const best = scored[0];
  if (!best || (best.score < 2.6 && !follow)) return {kind:"unknown", question};
  const resourceQuestion = explicitResource.length > 0 || (follow && topics.has(context.group));
  const aboutOrigin = /\b(?:woher|wo|forderung|fordert|herkunft|bergwerk|menge|viel)\b/.test(normalized);
  const aboutUse = /\b(?:wofur|benutz|verwend|brauch|funktion)\w*/.test(normalized);
  let candidates = scored.filter(({score,doc})=>score >= Math.max(2.4,best.score*.58) &&
    (doc.group===best.doc.group || score>=best.score*.67)).slice(0,4).map(x=>x.doc);
  if (resourceQuestion && ((aboutOrigin && /Förderländer/.test(best.doc.title)) ||
      (aboutUse && /im Smartphone/.test(best.doc.title)) ||
      (risksIntent && /Auswirkungen/.test(best.doc.title)))) {
    const focus = aboutOrigin ? /Förderländer/ : aboutUse ? /im Smartphone/ : /Auswirkungen/;
    candidates = candidates.filter(doc=>focus.test(doc.title));
  }
  if (recyclingIntent && best.doc.title === "Ein altes Handy richtig zurückgeben") candidates = [best.doc];
  return {kind:"evidence",question,candidates, context:{group:best.doc.group,last:best.doc.id,question}, previous:follow ? context.question : ""};
}

export function publicPassage(doc) {
  return { id:doc.id, text:doc.text, title:doc.title, sources:doc.refs.map(id=>({id,...sources[id]})) };
}

export function searchPassages(answer) {
  if (answer.kind !== "evidence") return [];
  const wantsSeveral = /nachhaltigkeitsziel|\bsdgs\b|\bvergleich\w*|\bunterschied\w*/.test(fold(answer.question));
  return answer.candidates.slice(0,wantsSeveral ? 3 : 1).map(publicPassage);
}
