import { model, modelBytes, modelFiles } from "./handy-ki-modell-v1.js";
import {generateEvidence} from "./handy-ki-auswahl-v1.js";
import { outside, plan, publicPassage, unknown } from "./handy-ki-kern-v1.js";

let tokenizer;
let network;
let library;
let active;
let gpu;
let initializing = false;
const send = (type, payload = {}) => self.postMessage({type, ...payload});

const bindingSize = {q4f16:320000000,q4:640000000};

async function gpuCapabilities() {
  if (!self.isSecureContext || !self.navigator.gpu) return null;
  try {
    const adapter = await self.navigator.gpu.requestAdapter({powerPreference:"high-performance"});
    if (!adapter) return null;
    const dtype = adapter.features.has("shader-f16") ? "q4f16" : "q4";
    const requiredSize = bindingSize[dtype];
    if (adapter.limits.maxStorageBufferBindingSize < requiredSize || adapter.limits.maxBufferSize < requiredSize) return null;
    return {adapter,dtype,requiredSize};
  } catch {
    return null;
  }
}

async function checked(device, callback) {
  device.pushErrorScope("out-of-memory");
  device.pushErrorScope("validation");
  try {
    return await callback();
  } finally {
    const validation = await device.popErrorScope();
    const memory = await device.popErrorScope();
    if (validation || memory) throw new Error((validation ?? memory).message);
  }
}

async function start(approvedVariant) {
  if (network || initializing) return;
  initializing = true;
  try {
    const capabilities = await gpuCapabilities();
    if (!capabilities || approvedVariant !== capabilities.dtype) return send("unsupported");
    const {adapter,dtype,requiredSize} = capabilities;
    gpu = await adapter.requestDevice({
      requiredFeatures:dtype === "q4f16" ? ["shader-f16"] : [],
      requiredLimits:{maxStorageBufferBindingSize:requiredSize,maxBufferSize:requiredSize}
    });
    const files = modelFiles(dtype);
    const byteCount = modelBytes(dtype);
    const weightPath = "onnx/model_"+dtype+".onnx";
    send("stage", {stage:"runtime"});
    library = await import(model.runtime + "transformers.min.js");
    const { env, AutoTokenizer, AutoModelForCausalLM } = library;
    env.allowLocalModels = false;
    env.allowRemoteModels = true;
    env.useBrowserCache = false;
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.proxy = false;
    env.backends.onnx.wasm.wasmPaths = model.runtime;

    const storageName = "handy-fairness-qwen-v1-"+model.revision;
    let cache;
    let weightStore;
    try {
      cache = await self.caches.open(storageName);
    } catch { /* Private sessions can deny storage. */ }
    try {
      const storage = await self.navigator.storage.getDirectory();
      weightStore = await storage.getDirectoryHandle(storageName,{create:true});
    } catch { /* Cache Storage can still be available. */ }
    const graphURL = "https://huggingface.co/"+model.id+"/resolve/"+model.revision+"/"+weightPath;
    const graphName = "model_"+dtype+".onnx";
    const graphHeaders = {"Content-Length":String(files[weightPath])};
    let graph;

    const read = new Map();
    const cacheReads = new Set();
    let cacheWarning = false;
    let last = -1;
    let totalRead = 0;
    function report(file, amount) {
      if (!(file in files) || !Number.isFinite(amount)) return;
      const size = files[file];
      const before = read.get(file) ?? 0;
      const after = Math.max(before, Math.min(size, amount));
      totalRead += after - before;
      read.set(file,after);
      const percent = Math.floor(totalRead / byteCount * 100);
      if (percent !== last) {
        last = percent;
        send("progress", {loaded:totalRead,total:byteCount});
      }
    }
    {
      const fileOf = key => Object.keys(files).find(file =>
        String(key?.url ?? key).endsWith("/"+file));
      env.useCustomCache = true;
      env.customCache = {
        async match(key) {
          if (String(key?.url ?? key) === graphURL && graph) {
            const response = graph;
            graph = undefined;
            return response;
          }
          try {
            const response = await cache?.match(key);
            const file = fileOf(key);
            if (response && file) {
              cacheReads.add(file);
              report(file,files[file]);
            }
            return response;
          } catch { return undefined; }
        },
        async put(key,response) {
          try { await cache?.put(key,response); }
          catch { cacheWarning = true; }
        }
      };
    }

    async function openGraph() {
      if (weightStore) {
        try {
          const handle = await weightStore.getFileHandle(graphName);
          const file = await handle.getFile();
          if (file.size === files[weightPath]) return existing(new Response(file,{headers:graphHeaders}));
        } catch { /* Missing or inaccessible cached weights. */ }
      }
      try {
        const response = await cache?.match(graphURL);
        if (response) return existing(response);
      } catch { /* Proceed to the public download. */ }

      const {usage,quota} = await self.navigator.storage?.estimate?.().catch(()=>({})) ?? {};
      if (Number.isFinite(usage) && Number.isFinite(quota) && quota-usage < files[weightPath]) {
        cacheWarning = true;
        return await downloadGraph();
      }

      if (weightStore) {
        try {
          const handle = await weightStore.getFileHandle(graphName,{create:true});
          const stream = await handle.createWritable();
          try {
            const response = await downloadGraph();
            await response.body.pipeTo(stream);
            const file = await handle.getFile();
            if (file.size !== files[weightPath]) throw new Error("Unvollständige Modelldatei");
            return new Response(file,{headers:graphHeaders});
          } catch (error) {
            await stream.abort().catch(()=>{});
            throw error;
          }
        } catch (error) {
          if (error?.name !== "NoModificationAllowedError" && error?.name !== "NotSupportedError") {
            console.info("Handy & Fairness · Dateispeicher",error?.message);
          }
        }
      }
      if (cache) {
        const response = await downloadGraph();
        try {
          await cache.put(graphURL,response);
          const saved = await cache.match(graphURL);
          if (saved) return saved;
        } catch (error) {
          console.info("Handy & Fairness · Browser-Cache",error?.message);
        }
      }
      cacheWarning = true;
      return await downloadGraph();

      function existing(cached) {
        cacheReads.add(weightPath);
        report(weightPath,files[weightPath]);
        return cached;
      }
    }

    async function downloadGraph() {
      const response = await fetch(graphURL,{credentials:"omit",referrerPolicy:"no-referrer"});
      if (!response.ok || !response.body) throw new Error("Hugging Face HTTP "+response.status);
      let loaded = 0;
      const monitored = response.body.pipeThrough(new TransformStream({
        transform(chunk,controller) {
          loaded += chunk.byteLength;
          report(weightPath,loaded);
          controller.enqueue(chunk);
        },
        flush() {
          if (loaded !== files[weightPath]) throw new Error("Unvollständige Modelldatei");
        }
      }));
      return new Response(monitored,{headers:graphHeaders});
    }

    send("stage", {stage:"model"});
    const options = {
      revision:model.revision,
      progress_callback(event) {
        if (event.status === "progress") report(event.file,event.loaded);
        if (event.status === "done") report(event.file,files[event.file]);
        if (totalRead === byteCount) send("stage",{stage:"initialize"});
      }
    };

    tokenizer = await AutoTokenizer.from_pretrained(model.id, options);
    graph = await openGraph();
    network = await AutoModelForCausalLM.from_pretrained(model.id, {
      ...options, device:"webgpu",dtype,use_external_data_format:false,
      session_options:{executionProviders:[{name:"webgpu",device:gpu}]}
    });
    send("stage", {stage:"initialize"});
    const probe = tokenizer("Hallo", {return_tensor:true});
    const result = await checked(gpu,()=>network.generate({...probe,max_new_tokens:1,do_sample:false}));
    result?.dispose?.();
    Object.values(probe).forEach(tensor => tensor?.dispose?.());
    send("ready", {cached:cacheReads.has(weightPath), cacheWarning:(!cache && !weightStore) || cacheWarning});
  } catch (error) {
    await network?.dispose?.().catch(()=>{});
    network = undefined;
    gpu?.destroy();
    gpu = undefined;
    send("error",{phase:"load",detail:String(error?.message ?? error).slice(0,400)});
  } finally { initializing = false; }
}

async function answer({id,question,context}) {
  if (!network || active) return send("error",{phase:"answer",id});
  const task = plan(question,context);
  if (task.kind !== "evidence") {
    return send("fixed",{id,text:task.kind==="outside"?outside:unknown});
  }
  const stop = new library.InterruptableStoppingCriteria();
  active = {id,stop,stopped:false};
  try {
    const count = await checked(gpu,()=>generateEvidence({
      library,model:network,tokenizer,task,stop,
      onChoice(doc) {
        if (!active.stopped) send("passage",{id,passage:publicPassage(doc)});
      }
    }));
    if (!active.stopped && !count) send("passage",{id,passage:publicPassage(task.candidates[0])});
    send("done",{id,stopped:active.stopped,context:task.context,modelUsed:count>0});
  } catch (error) {
    send("error",{phase:"answer",id,detail:String(error?.message ?? error).slice(0,400)});
  } finally {
    active = undefined;
  }
}

self.onmessage = async ({data}) => {
  if (data.type === "probe") send("support",{dtype:(await gpuCapabilities())?.dtype ?? null});
  if (data.type === "activate") await start(data.dtype);
  if (data.type === "ask") await answer(data);
  if (data.type === "stop" && active?.id === data.id) {
    active.stopped = true;
    active.stop.interrupt();
  }
};
