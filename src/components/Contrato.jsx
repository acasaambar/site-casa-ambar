import { useState } from 'react';
import { apontarCampo } from '../lib/util.js';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import AssinaturaDesenhada from './AssinaturaDesenhada.jsx';
import { rolagemSuave } from '../lib/movimento.js';

// Contrato do plano mensal ou trimestral: a pessoa lê, marca "li e concordo" e digita o nome completo (aceite eletrônico).
// O texto vem do servidor (Contrato.gs), já com os dados dela e do plano: aqui só aparece e é assinado.
// dados = resposta de contratoDoPlano ({ titulo, versao, texto: [linhas], nomeCadastro })
// salvar (opcional): link de assinatura mandado pela recepção (contratação no balcão, sem login). Recebe { nome, imagem, assinatura, dispositivo }.
export default function Contrato({ plano, dados, aoAssinar, aoVoltar, salvar }) {
  const { token } = useAuth();
  const [aceito, setAceito] = useState(false);
  const [nome, setNome] = useState('');
  const [imagem, setImagem] = useState('');
  const [desenho, setDesenho] = useState('');
  const [assinaturaFalta, setAssinaturaFalta] = useState(false);
  const [erro, setErro] = useState('');
  // campo que a mensagem aponta ('' = erro geral, junto do botão): o aviso fica colado no campo, não 700 px abaixo
  const [erroCampo, setErroCampo] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function assinar(e) {
    e.preventDefault();
    // cada problema aponta o campo (marca em vermelho, rola até ele e põe o cursor)
    const form = e.currentTarget;
    const falhar = (msg, campo) => {
      setErro(msg);
      setErroCampo(campo);
      setAssinaturaFalta(campo === 'assinatura');
      apontarCampo(form, campo);
      if (campo === 'assinatura') form.querySelector('.assina')?.scrollIntoView({ behavior: rolagemSuave(), block: 'center' });
    };
    if (!imagem) return falhar('Escolha uma das opções sobre o uso de imagem (cláusula sexta).', 'imagem');
    if (!aceito) return falhar('Marque que leu e concorda com o contrato.', 'aceito');
    if (nome.trim().split(/\s+/).length < 2) return falhar('Digite seu nome completo, como no cadastro.', 'nome');
    if (!desenho) return falhar('Desenhe sua assinatura no quadro (com o dedo, a caneta ou o mouse).', 'assinatura');
    setErro('');
    setErroCampo('');
    setAssinaturaFalta(false);
    setEnviando(true);
    try {
      const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
      const r = salvar ? await salvar({ nome: nome.trim(), imagem, assinatura: desenho, dispositivo: ua }) : await api.assinarContrato(token, plano.id, nome.trim(), true, ua, imagem, desenho);
      aoAssinar(r);
    } catch (err) {
      setErro(err.message);
      setErroCampo('');
      setEnviando(false);
    }
  }

  const aviso = (campo) => (erro && erroCampo === campo ? <p className="erro erro--campo" role="alert">{erro}</p> : null);

  return (
    <div className="contrato">
      <div className="app__topo">
        <div className="largura">
          <span className="rotulo-espacado cor-caramelo">{salvar ? 'Contrato do plano' : 'Antes de pagar'}</span>
          <h1 className="display-m">{dados.titulo || 'Contrato'}</h1>
          <p className="ficha__intro">{salvar ? 'Leia com calma e assine no final' : 'Leia com calma e assine para seguir ao pagamento'}: {plano.nome.replace(/ · trimestral$/, '')} · {plano.tipo === 'trimestral' ? 'trimestral' : 'mensal'}.</p>
        </div>
      </div>
      <div className="largura app__corpo ficha">
        <article className="contrato__texto" tabIndex={0} aria-label={dados.titulo || 'Contrato'}>
          {dados.texto.map((l, i) => (/^#\s/.test(l) ? <h2 key={i} className="display-p">{l.replace(/^#\s+/, '')}</h2> : <p key={i}>{l}</p>))}
        </article>
        <form className="form ficha__form contrato__assinatura" onSubmit={assinar} noValidate>
          <fieldset className="bloco bloco--termos">
            <div className="opcoes-imagem sim-nao" role="radiogroup" aria-label="Uso de imagem">
              <span className="opcoes-imagem__titulo">Uso de imagem (cláusula sexta)</span>
              <label className="termo">
                <input type="radio" name="imagem" value="sim" checked={imagem === 'sim'} onChange={() => setImagem('sim')} />
                <span>Autorizo o uso da minha imagem em redes sociais e materiais da Casa Âmbar.</span>
              </label>
              <label className="termo">
                <input type="radio" name="imagem" value="nao" checked={imagem === 'nao'} onChange={() => setImagem('nao')} />
                <span>Não autorizo.</span>
              </label>
              <span className="dica-campo">Pode mudar de ideia a qualquer momento, avisando por escrito.</span>
            </div>
            {aviso('imagem')}
            <label className="termo">
              <input type="checkbox" name="aceito" checked={aceito} onChange={(e) => setAceito(e.target.checked)} />
              <span>Li o contrato e concordo com todas as cláusulas.</span>
            </label>
            {aviso('aceito')}
            <label>
              Para assinar, digite seu nome completo
              <input type="text" name="nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} placeholder={dados.nomeCadastro} />
              <span className="dica-campo">Igual ao do cadastro.</span>
            </label>
            {aviso('nome')}
            <AssinaturaDesenhada aoMudar={(d) => { setDesenho(d); if (d) setAssinaturaFalta(false); }} desabilitado={enviando} invalida={assinaturaFalta} />
            {aviso('assinatura')}
            <span className="dica-campo">{salvar ? 'A cópia assinada chega no seu e-mail (se o plano ainda não foi pago, assim que o pagamento for confirmado).' : 'A cópia assinada chega no seu e-mail assim que o pagamento do plano for confirmado.'}</span>
          </fieldset>
          {erro && !erroCampo && <p className="erro erro--destaque" role="alert">{erro}</p>}
          <div className="ficha__botoes">
            {aoVoltar && <button type="button" className="botao botao--linha" onClick={aoVoltar} disabled={enviando}>Voltar</button>}
            <button type="submit" className="botao botao--cheio" disabled={enviando}>{enviando ? 'Assinando…' : salvar ? 'Assinar o contrato' : 'Assinar e continuar'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
