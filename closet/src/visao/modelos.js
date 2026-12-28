// Modelos de visão, gratuitos, baixados uma vez e guardados no aparelho. As fotos não saem do celular para isto.
const HF = 'https://huggingface.co';
export const MODELOS = {
  recorte: { url: `${HF}/onnx-community/ISNet-ONNX/resolve/3fe6e3db3e32c69aadde61fe388ddb1a0574440c/onnx/model_quantized.onnx`, bytes: 44348381, nome: 'recorte de alta definição' },
  reconhecimento: { url: `${HF}/Marqo/marqo-fashionSigLIP/resolve/c56244cc94f92419e8369fa71efdaf403b124ce8/onnx/vision_model_quantized.onnx`, bytes: 93973443, nome: 'reconhecimento de moda' },
  corpo: { url: `${HF}/Xenova/segformer_b2_clothes/resolve/cb6ac44e641faa309f29561c1afe08d87ef52631/onnx/model_quantized.onnx`, bytes: 28837959, nome: 'separação de roupa e pessoa' },
  leve: { url: 'u2netp.onnx', bytes: 4574861, nome: 'recorte leve' },
};
