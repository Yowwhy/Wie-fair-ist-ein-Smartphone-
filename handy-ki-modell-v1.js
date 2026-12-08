export const model = Object.freeze({
  id: "onnx-community/Qwen3-0.6B-ONNX",
  revision: "79346d370dfae34801d26993fda9ae2372900fd0",
  runtime: "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/",
  runtimeBytes: 22528676,
  files: Object.freeze({
    "config.json": 912,
    "generation_config.json": 219,
    "tokenizer_config.json": 10369,
    "tokenizer.json": 9117040
  })
});
export const variants = Object.freeze({q4f16:569789750,q4:919096585});
export function modelFiles(dtype) {
  return {...model.files,["onnx/model_"+dtype+".onnx"]:variants[dtype]};
}
export const modelBytes = dtype => Object.values(modelFiles(dtype)).reduce((total,size)=>total+size,0);
