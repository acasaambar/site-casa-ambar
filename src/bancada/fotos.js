// Fotos e rascunhos da bancada (evolução e anamnese)

// fotos já baixadas nesta sessão (não pede de novo ao servidor)
export const cacheFotos = new Map();

// reduz a foto no próprio celular antes de enviar (máx. 1400 px, JPEG)
// várias fotos: use reduzirFotos (uma de cada vez; 30 fotos de 12 MP ao mesmo tempo derrubavam a aba no iPhone)
export function reduzirFoto(arquivo) {
  return new Promise((resolve, reject) => {
    if (!/^image\//.test(arquivo.type)) { reject(new Error('Escolha uma imagem.')); return; }
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const max = 1400;
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não foi possível ler a foto.')); };
    img.src = url;
  });
}

// reduz uma foto de cada vez (memória do celular); devolve na mesma ordem
export async function reduzirFotos(arquivos) {
  const saida = [];
  for (const a of arquivos) saida.push(await reduzirFoto(a));
  return saida;
}

// rascunho do que está sendo escrito (anamnese, evolução): sobrevive à troca de aba ou de tela e é apagado ao salvar.
// fica no sessionStorage com o prefixo da memória da bancada, que é apagado ao sair ou trocar de login
const PREFIXO_RASCUNHO = 'ambar_mem|rascunho|';
export function lerRascunho(chave) {
  try { return JSON.parse(sessionStorage.getItem(PREFIXO_RASCUNHO + chave) || 'null'); } catch { return null; }
}
export function guardarRascunho(chave, valor) {
  try {
    if (valor == null) sessionStorage.removeItem(PREFIXO_RASCUNHO + chave);
    else sessionStorage.setItem(PREFIXO_RASCUNHO + chave, JSON.stringify(valor));
  } catch { /* navegador sem espaço ou em modo privado: segue sem rascunho */ }
}
