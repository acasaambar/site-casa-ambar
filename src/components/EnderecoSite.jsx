import { useLayoutEffect, useRef, useState } from 'react';
import { UFS, buscarCep, mascaraCep } from '../lib/clientes.js';

// Endereço no site (cadastro e "Complete seu endereço"): o CEP preenche rua, bairro e cidade
export function EnderecoSite({ valor, aoMudar }) {
  const [aviso, setAviso] = useState('');
  const [buscando, setBuscando] = useState(false);
  // o endereço mais novo (a busca do CEP volta depois: não pode apagar o que a pessoa digitou enquanto isso)
  const atual = useRef(valor);
  useLayoutEffect(() => { atual.current = valor; }, [valor]);
  const mudar = (k) => (e) => aoMudar({ ...atual.current, [k]: e.target.value });
  async function cep(e) {
    const novo = { ...atual.current, cep: mascaraCep(e.target.value) };
    aoMudar(novo);
    setAviso('');
    if (novo.cep.length !== 9) return;
    setBuscando(true);
    const r = await buscarCep(novo.cep);
    // a pessoa trocou o CEP enquanto buscava: esta resposta é de um CEP antigo
    if (atual.current.cep !== novo.cep) return;
    setBuscando(false);
    if (r?.erro === 'cep') setAviso('CEP não encontrado. Confira os números ou preencha à mão.');
    else if (r?.erro) setAviso('Não deu para buscar o CEP agora. Preencha o endereço à mão.');
    else if (r) {
      // preenche só o que a pessoa não mexeu durante a busca
      const agora = atual.current;
      const vindos = Object.entries(r).filter(([k, x]) => x && agora[k] === novo[k]);
      aoMudar({ ...agora, ...Object.fromEntries(vindos) });
    }
  }
  return (
    <fieldset className="end-site">
      <legend className="display-p">Endereço</legend>
      <div className="end-site__grade">
        <label className="end-site__cep">
          CEP
          <input name="cep" inputMode="numeric" autoComplete="postal-code"  placeholder="Ex.: 60150-160" required value={valor.cep} onChange={cep} />
          <span className="dica-campo" aria-live="polite">{buscando ? 'Buscando o endereço…' : ''}</span>
        </label>
        <label className="end-site__rua">
          Rua / avenida
          <input name="endereco" autoComplete="address-line1" required value={valor.endereco} onChange={mudar('endereco')} />
        </label>
        <label className="end-site__num">
          Número
          <input name="numero" autoComplete="off" required value={valor.numero} onChange={mudar('numero')} />
        </label>
        <label className="end-site__comp">
          Complemento
          <input name="complemento" autoComplete="address-line2" placeholder="Opcional" value={valor.complemento} onChange={mudar('complemento')} />
        </label>
        <label className="end-site__bairro">
          Bairro
          <input name="bairro" autoComplete="address-level3" required value={valor.bairro} onChange={mudar('bairro')} />
        </label>
        <label className="end-site__cidade">
          Cidade
          <input name="cidade" autoComplete="address-level2" required value={valor.cidade} onChange={mudar('cidade')} />
        </label>
        <label className="end-site__uf">
          UF
          <select name="uf" autoComplete="address-level1" required value={valor.uf} onChange={mudar('uf')}>
            <option value="">—</option>
            {UFS.map((u) => <option key={u}>{u}</option>)}
          </select>
        </label>
      </div>
      {aviso && <p className="end-site__aviso" role="status">{aviso}</p>}
    </fieldset>
  );
}
