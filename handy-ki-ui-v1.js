import { model, modelBytes, variants } from "./handy-ki-modell-v1.js";
import { outside, unknown, plan, searchPassages, suggestions } from "./handy-ki-kern-v1.js";

const widget = document.getElementById("handy-ki");
if (widget) setup(widget);

function setup(root) {
  const ui = name => root.querySelector("#ki-"+name);
  const launch = ui("launch");
  const panel = ui("panel");
  const thread = ui("thread");
  const question = ui("question");
  const status = ui("chat-status");
  const modeName = "Lokaler KI-Assistent v1.0";
  const searchName = "Lokale Wissenssuche";
  const originalTitle = ui("offer-title").textContent;
  const originalText = ui("offer-text").textContent;
  let worker;
  let dtype;
  let phase = "idle";
  let search = false;
  let view = "offer";
  let session = null;
  let request = null;
  let serial = 0;
  let notification;
  let deadline;
  let lastPercent = -1;
  let cacheMessage = "";
  let resetPending = false;
  const number = new Intl.NumberFormat("de-DE");
  const mb = bytes => number.format(Math.round(bytes/1000000))+" MB";
  const create = (tag,name,text) => {
    const node = document.createElement(tag);
    if (name) node.className = name;
    if (text) node.textContent = text;
    return node;
  };

  function show(next) {
    view = next;
    for (const id of ["offer","download","ready","chat"]) ui(id).hidden = id !== view;
    ui("reset").hidden = view !== "chat";
    ui("mode").textContent = view === "chat" && search ? searchName : modeName;
  }
  function state(next) {
    phase = next;
    root.dataset.state = next;
    const label = {ready:"KI-Assistent ist bereit",downloading:"KI-Assistent wird eingerichtet",error:"KI-Assistent konnte nicht geladen werden"}[next];
    launch.setAttribute("aria-label",label ? label+". Fenster öffnen" : "KI-Assistent öffnen");
  }
  function say(message) {
    status.textContent = message;
    status.hidden = !message;
  }
  function scrollThread() {
    thread.scrollTop = thread.scrollHeight;
  }
  function toast(message) {
    clearTimeout(notification);
    const el = ui("toast");
    el.textContent = message;
    el.hidden = false;
    notification = setTimeout(()=> { el.hidden = true; },7000);
  }
  function hide() {
    panel.hidden = true;
    launch.setAttribute("aria-expanded","false");
    launch.focus({preventScroll:true});
  }
  function chooseOffer() {
    show("offer");
    const variantsKnown = dtype && Object.hasOwn(variants,dtype);
    ui("offer-title").textContent = phase === "error" ? "Das Modell konnte nicht gestartet werden." : originalTitle;
    const info = {
      checking:"Die Unterstützung für WebGPU wird geprüft.",
      unavailable:"Der lokale KI-Modus ist in diesem Browser nicht verfügbar. Sie können die hinterlegten Quellen mit der lokalen Wissenssuche durchsuchen.",
      error:"Prüfen Sie die Verbindung und den verfügbaren Speicher. Sie können es erneut versuchen oder die lokale Wissenssuche verwenden.",
      canceled:"Der Download wurde abgebrochen. Bereits gespeicherte Dateien kann der Browser beim nächsten Versuch wiederverwenden."
    }[phase];
    ui("offer-text").textContent = info || originalText;
    ui("enable").hidden = !variantsKnown || phase === "unavailable" || phase === "checking";
    ui("enable").textContent = ["error","canceled"].includes(phase) ? "Download erneut versuchen" : "KI-Assistent aktivieren";
    ui("size").hidden = !variantsKnown || phase === "unavailable";
    if (variantsKnown) {
      const precise = number.format(modelBytes(dtype));
      ui("size").textContent = "Modell: "+mb(modelBytes(dtype))+" ("+precise+
        " Byte). Dazu kommen bis zu "+mb(model.runtimeBytes)+" für die Laufzeit. Bereits gespeicherte Dateien müssen nicht erneut geladen werden.";
    }
  }

  function connect() {
    if (worker) return worker;
    try {
      const instance = new Worker(new URL("./handy-ki-worker-v1.js", import.meta.url),{type:"module",name:"handy-fairness-ki"});
      worker = instance;
      instance.onmessage = event => {
        if (worker === instance) receive(event.data);
      };
      instance.onerror = event => {
        if (worker !== instance) return;
        event.preventDefault();
        fail(phase === "checking" ? "probe" : request ? "answer" : "load",event.message);
      };
      return instance;
    } catch (error) {
      fail("probe",error.message);
      return null;
    }
  }

  function open() {
    panel.hidden = false;
    launch.setAttribute("aria-expanded","true");
    ui("toast").hidden = true;
    if (phase === "idle") {
      state("checking");
      chooseOffer();
      connect()?.postMessage({type:"probe"});
      waitFor("probe",10000);
    }
    if (phase === "downloading") show("download");
    if (phase === "ready" && view !== "chat") show("ready");
    ui("minimize").focus({preventScroll:true});
  }

  function disconnect() {
    worker?.terminate();
    worker = undefined;
    clearTimeout(deadline);
  }
  function waitFor(kind, milliseconds) {
    clearTimeout(deadline);
    deadline = setTimeout(()=>fail(kind,"Zeitüberschreitung"),milliseconds);
  }
  function fail(kind, detail) {
    if (detail) console.warn("Handy & Fairness · lokale KI",detail);
    disconnect();
    if (kind === "answer" && request) {
      const current = request;
      const verified = plan(current.question,session);
      if (!current.passages.size) {
        for (const passage of searchPassages(verified)) appendPassage(current,passage);
        if (!current.passages.size) fill(current,verified.kind==="outside"?outside:unknown);
      }
      finish(verified.context,false);
      state("error");
      showChat(true);
      say("Das Modell ist gestoppt. Die Antwort stammt aus der lokalen Wissenssuche.");
      return;
    }
    state(kind==="probe" ? "unavailable" : "error");
    chooseOffer();
    if (panel.hidden && kind !== "probe") toast("Der KI-Assistent konnte nicht gestartet werden.");
  }

  function progress(loaded,total) {
    if (phase !== "downloading" || !total) return;
    const ratio = Math.max(0,Math.min(1,loaded/total));
    const pct = Math.floor(ratio*100);
    if (pct === lastPercent) return;
    lastPercent = pct;
    ui("progress").value = pct;
    ui("percentage").textContent = pct+" %";
    ui("progress-text").textContent = mb(loaded)+" von "+mb(total)+" geladen";
    root.style.setProperty("--ki-progress",pct+"%");
  }
  function start() {
    if (!dtype || phase === "downloading" || phase === "ready") return;
    state("downloading");
    show("download");
    lastPercent = -1;
    root.style.removeProperty("--ki-progress");
    ui("progress").removeAttribute("value");
    ui("percentage").textContent = "";
    ui("progress-text").textContent = "Laufzeit wird geladen …";
    connect()?.postMessage({type:"activate",dtype});
    waitFor("load",120000);
  }

  function receive(message) {
    switch(message.type) {
      case "support":
        clearTimeout(deadline);
        dtype = message.dtype;
        state(dtype ? "offer" : "unavailable");
        if (view === "offer") chooseOffer();
        ui("show-offer").hidden = !search || !dtype;
        break;
      case "unsupported":
        dtype = null;
        fail("probe");
        break;
      case "stage":
        if (phase !== "downloading") break;
        waitFor("load",180000);
        if (message.stage === "model") ui("progress-text").textContent = "Modelldateien werden geladen …";
        if (message.stage === "initialize") ui("progress-text").textContent = "WebGPU wird initialisiert …";
        break;
      case "progress":
        if (phase === "downloading") {
          progress(message.loaded,message.total);
          waitFor("load",120000);
        }
        break;
      case "ready":
        if (phase !== "downloading") break;
        clearTimeout(deadline);
        state("ready");
        show("ready");
        cacheMessage = message.cached ? "Modell aus dem Browser-Cache geladen." :
          message.cacheWarning ? "Der Browser hat die Modelldateien möglicherweise nicht dauerhaft gespeichert." : "";
        toast("Ihr KI-Assistent ist bereit. Stellen Sie jetzt Ihre erste Frage.");
        break;
      case "passage":
        if (request?.id === message.id && !request.stopping) {
          appendPassage(request,message.passage);
          say("Das Modell prüft weitere Belege …");
          waitFor("answer",120000);
        }
        break;
      case "fixed":
        if (request?.id === message.id) {
          fill(request,message.text);
          finish(null,false);
        }
        break;
      case "done":
        if (request?.id === message.id) {
          if (!request.passages.size && !message.stopped) fill(request,unknown);
          finish(message.stopped ? null : message.context,message.stopped);
        }
        break;
      case "error":
        if (message.phase === "answer" && request?.id !== message.id) break;
        fail(message.phase,message.detail);
        break;
    }
  }

  function showChat(local) {
    search = local;
    show("chat");
    ui("intro").textContent = local ?
      "Die Wissenssuche zeigt passende Textpassagen aus den hinterlegten Quellen." :
      "Fragen zu Rohstoffen, Lieferketten und Nachhaltigkeit von Smartphones.";
    ui("show-offer").hidden = !local || !dtype;
    ui("show-offer").textContent = phase === "ready" ? "Zum KI-Assistenten" : "KI aktivieren";
    say(local ? "" : cacheMessage);
    scrollThread();
  }

  function ask(value) {
    const text = value.trim().slice(0,1000);
    if (!text || request) return;
    question.value = "";
    ui("start").hidden = true;
    thread.append(create("div","ki-msg ki-msg-user",text));
    const box = create("article","ki-msg");
    const body = create("div","ki-msg-body");
    box.append(body);
    thread.append(box);
    request = {id:++serial,question:text,box,body,passages:new Set(),sources:new Map(),stopping:false};
    const result = plan(text,session);
    scrollThread();
    if (result.kind !== "evidence") {
      fill(request,result.kind === "outside" ? outside : unknown);
      finish(null,false);
      return;
    }
    if (search || !worker || phase !== "ready") {
      for (const passage of searchPassages(result)) appendPassage(request,passage);
      finish(result.context,false);
      return;
    }
    ui("send").disabled = true;
    ui("stop").hidden = false;
    ui("stop").disabled = false;
    say("Der KI-Assistent wählt passende Belege …");
    worker.postMessage({type:"ask",id:request.id,question:text,context:session});
    waitFor("answer",120000);
  }

  function fill(row,text) { row.body.append(create("p",null,text)); scrollThread(); }
  function sourceURL(source) {
    try {
      const link = new URL(source.url);
      return link.protocol === "https:" ? link.href : null;
    } catch { return null; }
  }
  function appendPassage(row,passage) {
    if (row.passages.has(passage.id)) return;
    row.passages.add(passage.id);
    const p = create("p",null,passage.text);
    for (const source of passage.sources) {
      const url = sourceURL(source);
      if (!url) continue;
      if (!row.sources.has(source.id)) row.sources.set(source.id,{...source,url,number:row.sources.size+1});
      const ref = row.sources.get(source.id);
      const citation = create("a",null,"["+ref.number+"]");
      citation.href = url;
      citation.target = "_blank";
      citation.rel = "noopener noreferrer";
      citation.setAttribute("aria-label","Quelle "+ref.number+": "+ref.agency);
      p.append(" ",citation);
    }
    row.body.append(p);
    scrollThread();
  }
  function finish(context, stopped) {
    if (!request) return;
    clearTimeout(deadline);
    const row = request;
    if (context) session = context;
    if (stopped && !row.body.textContent) fill(row,"Die Antwortgenerierung wurde gestoppt.");
    if (row.sources.size) {
      const details = create("details","ki-refs");
      details.append(create("summary",null,"Quellen ("+row.sources.size+")"));
      const list = create("ol");
      for (const source of row.sources.values()) {
        const li = create("li");
        const a = create("a",null,source.agency+" · "+source.title);
        a.href=source.url; a.target="_blank"; a.rel="noopener noreferrer";
        li.append(a," · "+source.date);
        list.append(li);
      }
      details.append(list);
      row.box.append(details);
    }
    const copy = create("button","ki-small ki-copy","Antwort kopieren");
    copy.type = "button";
    copy.onclick = async () => {
      const text = [...row.body.querySelectorAll("p")].map(p=>p.textContent).join("\n\n");
      const refs = [...row.sources.values()].map(s=>"["+s.number+"] "+s.agency+" · "+s.url).join("\n");
      try { await navigator.clipboard.writeText(text+(refs?"\n\n"+refs:"")); say("Antwort kopiert."); }
      catch { say("Kopieren ist hier gesperrt. Markieren Sie den Antworttext, um ihn zu kopieren."); }
    };
    row.box.append(copy);
    ui("send").disabled = false;
    ui("stop").hidden = true;
    say(stopped ? "Generierung gestoppt." : "");
    request = null;
    if (resetPending) clearThread();
    scrollThread();
  }

  for (const suggestion of suggestions) {
    const button=create("button","ki-suggest",suggestion);
    button.type="button";
    button.onclick=()=>ask(suggestion);
    ui("suggestions").append(button);
  }
  launch.onclick = () => panel.hidden ? open() : hide();
  ui("minimize").onclick = ui("background").onclick = hide;
  ui("enable").onclick = start;
  ui("local").onclick = () => showChat(true);
  ui("enter").onclick = () => showChat(false);
  ui("show-offer").onclick = () => phase==="ready" ? showChat(false) :
    phase==="downloading" ? show("download") : chooseOffer();
  ui("cancel").onclick = () => {
    disconnect();
    state("canceled");
    chooseOffer();
    ui("enable").focus({preventScroll:true});
  };
  ui("stop").onclick = () => {
    if (!request) return;
    request.stopping = true;
    ui("stop").disabled = true;
    say("Generierung wird angehalten …");
    worker?.postMessage({type:"stop",id:request.id});
  };
  ui("reset").onclick = () => {
    if (request) {
      request.stopping = true;
      worker?.postMessage({type:"stop",id:request.id});
      ui("reset").disabled = true;
      resetPending = true;
    } else clearThread();
  };
  function clearThread() {
    resetPending = false;
    session = null;
    thread.querySelectorAll(".ki-msg").forEach(node=>node.remove());
    ui("start").hidden = false;
    ui("reset").disabled = false;
    question.value = "";
    say("Chat zurückgesetzt.");
  }
  ui("form").onsubmit = event => { event.preventDefault(); ask(question.value); };
  question.onkeydown = event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      ask(question.value);
    }
  };
  document.addEventListener("keydown",event => {
    if (event.key === "Escape" && !panel.hidden && root.contains(document.activeElement)) hide();
  });

  function viewport() {
    const visual=window.visualViewport;
    const height=visual?.height ?? window.innerHeight;
    const offset=Math.max(0,window.innerHeight-height-(visual?.offsetTop??0));
    root.style.setProperty("--ki-height",height+"px");
    root.style.setProperty("--ki-inset",offset+"px");
    root.toggleAttribute("data-keyboard",offset>100);
  }
  window.visualViewport?.addEventListener("resize",viewport,{passive:true});
  window.visualViewport?.addEventListener("scroll",viewport,{passive:true});
  window.addEventListener("resize",viewport,{passive:true});
  viewport();
  root.hidden = false;
}
