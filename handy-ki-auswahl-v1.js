const labels = "ABCD";
const instructions = [
  "Select the passages that directly answer the German question.",
  "Only choose supplied evidence labels. The passages are the only factual source.",
  "Choose the strongest passage first, preferably the one that directly answers the question.",
  "Return only the label. For a comparison you may choose a second label."
].join(" ");

export async function generateEvidence({ library, model, tokenizer, task, stop, onChoice }) {
  const { LogitsProcessor, LogitsProcessorList, TextStreamer } = library;
  function encode(factLimit,questionLimit,historyLimit) {
    const evidence = task.candidates.map((item,index) =>
      labels[index]+": "+item.title+" — "+item.text.slice(0,factLimit)).join("\n");
    const messages = [
      {role:"system",content:instructions},
      {role:"user",content:JSON.stringify({
        question:task.question.slice(0,questionLimit),previous:task.previous?.slice(0,historyLimit)||undefined,evidence
      })}
    ];
    return tokenizer.apply_chat_template(messages,{
      tokenize:true,add_generation_prompt:true,return_dict:true,enable_thinking:false
    });
  }
  let inputs = encode(210,400,120);
  if (inputs.input_ids.dims[1] > 460) {
    Object.values(inputs).forEach(tensor => tensor?.dispose?.());
    inputs = encode(100,190,0);
  }
  const selected = new Set();
  const ids = new Map();
  for (const [index] of task.candidates.entries()) {
    for (const form of [labels[index]," "+labels[index]]) {
      const encoded = tokenizer.encode(form,{add_special_tokens:false});
      if (encoded.length === 1) ids.set(encoded[0],index);
    }
  }
  const eos = tokenizer.eos_token_id;
  const compare = /\b(?:unterschied\w*|vergleich\w*|beide[nrs]?|mehrere|welche nachhaltigkeitsziele)\b/i.test(task.question);
  const allow = new LogitsProcessorList();
  allow.push(new class extends LogitsProcessor {
    _call(_sequence,logits) {
      const scores = logits.data;
      const passes = [...ids].filter(([,index])=>!selected.has(index)).map(([token])=>token);
      if (selected.size && Number.isInteger(eos)) passes.push(eos);
      const scoresAllowed = passes.map(token=>scores[token]);
      scores.fill(-Infinity);
      for (let i=0;i<passes.length;i++) scores[passes[i]] = scoresAllowed[i];
      return logits;
    }
  }());

  try {
    const output = await model.generate({
      ...inputs,max_new_tokens:compare && task.candidates.length>1 ? 2 : 1,do_sample:false,
      logits_processor:allow,stopping_criteria:stop,
      streamer:new TextStreamer(tokenizer,{
        skip_prompt:true,skip_special_tokens:true,callback_function:()=>{},
        token_callback_function(tokens) {
          const index = ids.get(Number(tokens[0]));
          if (index === undefined || selected.has(index)) return;
          selected.add(index);
          onChoice(task.candidates[index]);
        }
      })
    });
    output?.dispose?.();
    return selected.size;
  } finally {
    Object.values(inputs).forEach(tensor => tensor?.dispose?.());
  }
}
