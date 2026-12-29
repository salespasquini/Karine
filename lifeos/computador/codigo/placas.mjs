// Diz quais placas de vídeo o motor consegue usar. Precisa ser um arquivo: o motor se testa em um processo filho, e embutido em `node -e` esse teste falha.
import { getLlama } from 'node-llama-cpp';
const l = await getLlama({ gpu: 'vulkan', build: 'never', progressLogs: false });
process.stdout.write(`PLACAS${JSON.stringify(await l.getGpuDeviceNames())}\n`, () => process.exit(0));
