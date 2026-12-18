import { useEffect, useId, useState } from 'react';
import { useBancada } from './sessao.jsx';
import { Modal, Erro, Esqueleto, Aviso, BotaoAcao, real, dataBR, linkWhats } from './ui.jsx';
import { mascaraTelefone, soDigitos } from '../lib/util.js';
import { IconeWhatsapp } from '../components/Marca.jsx';
import './css/recibo.css';

// ============================================================
//  RECIBO DE COMPRA (dez/2026): comanda fechada ou venda fora de comanda (balcão, agenda, site)
//  A folha mostra o recibo e envia por WhatsApp (texto + link do recibo) ou por e-mail (b_enviarRecibo).
//  O link (#/recibo/<nº>.<assinatura>) abre a página pública, que dá para imprimir ou salvar em PDF.
// ============================================================
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e || '').trim());

// "Enviar por WhatsApp" (recibo, link de assinatura, vale): sem número válido vira um botão desligado de verdade
// (antes era um link sem destino) e a dica diz o que falta. ok = número com DDD; href = link do wa.me
export function BotaoWhats({ ok, href, aoEnviar, className = 'botao botao--cheio com-icone', icone = 16, children = 'Enviar por WhatsApp' }) {
  const idDica = useId();
  if (!ok) {
    return (
      <span className="rc-whats">
        <button type="button" className={className} disabled aria-describedby={idDica}><IconeWhatsapp tamanho={icone} /> {children}</button>
        <small id={idDica} className="rc-dica">Digite o WhatsApp com DDD</small>
      </span>
    );
  }
  return <a className={className} href={href} target="_blank" rel="noreferrer" onClick={aoEnviar}><IconeWhatsapp tamanho={icone} /> {children}</a>;
}

// "Link copiado" também anunciado ao leitor de tela (a região existe antes de mudar)
export function AvisoCopiado({ copiado, texto = 'Link copiado' }) {
  return <span className="b-so-leitor" role="status">{copiado ? texto : ''}</span>;
}

// botão que abre a folha; refRecibo = nº da comanda ou da venda
export function BotaoRecibo({ refRecibo, rotulo = 'Recibo', className = 'botao botao--fantasma botao--p', icone = false }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button type="button" className={`${className}${icone ? ' com-icone' : ''}`} onClick={() => setAberto(true)}>
        {icone && <IconeWhatsapp tamanho={15} />}{rotulo}
      </button>
      {aberto && <FolhaRecibo refRecibo={refRecibo} aoFechar={() => setAberto(false)} />}
    </>
  );
}

export function FolhaRecibo({ refRecibo, aoFechar }) {
  const { chamar } = useBancada();
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState('');
  const [tel, setTel] = useState('');
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState('');
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let vivo = true;
    chamar('recibo', { ref: refRecibo })
      .then((r) => {
        if (!vivo) return;
        setDados(r);
        setTel(mascaraTelefone(r.whatsapp || ''));
        setEmail(r.email || '');
      })
      .catch((e) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [chamar, refRecibo]);

  const r = dados?.recibo;
  const telOk = soDigitos(tel).length >= 10;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(dados.link); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch { window.prompt('Copie o link do recibo:', dados.link); }
  };

  return (
    <Modal titulo="Recibo" rotulo={r ? `${r.nome} · ${dataBR(r.data)}` : 'Recibo de compra'} aoFechar={aoFechar}>
      <div className="b-form rc">
        <Erro>{erro}</Erro>
        {!dados && !erro && <Esqueleto linhas={6} />}
        {r && (
          <>
            <ReciboPapel r={r} />

            <section className="rc-envio" aria-label="Enviar o recibo">
              <div className="rc-envio__linha">
                <label className="b-campo rc-envio__campo"><span className="rotulo">WhatsApp</span>
                  <input type="tel" inputMode="tel" autoComplete="off" value={tel} placeholder="(85) 99999-9999" onChange={(e) => setTel(mascaraTelefone(e.target.value))} />
                </label>
                <BotaoWhats ok={telOk} href={telOk ? linkWhats(tel, dados.textoWhats) : undefined} />
              </div>
              <div className="rc-envio__linha">
                <label className="b-campo rc-envio__campo"><span className="rotulo">E-mail</span>
                  <input type="email" inputMode="email" autoComplete="off" value={email} placeholder="nome@email.com" onChange={(e) => { setEmail(e.target.value); setEnviado(''); }} />
                </label>
                <BotaoAcao className="botao botao--linha" disabled={!emailOk(email)}
                  acao={async () => { const x = await chamar('enviarRecibo', { ref: dados.ref, email: email.trim() }); setEnviado(x.email); }}>
                  Enviar por e-mail
                </BotaoAcao>
              </div>
              {enviado && <Aviso tom="ok">Recibo enviado para {enviado}.</Aviso>}
              <div className="rc-envio__links">
                <a className="botao botao--fantasma botao--p" href={dados.link} target="_blank" rel="noreferrer">Abrir, imprimir ou salvar em PDF</a>
                <button type="button" className="botao botao--fantasma botao--p" onClick={copiar}>{copiado ? 'Link copiado' : 'Copiar link'}</button>
                <AvisoCopiado copiado={copiado} />
                {r.reciboSite && <a className="botao botao--fantasma botao--p" href={r.reciboSite} target="_blank" rel="noreferrer">Comprovante da InfinitePay</a>}
              </div>
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}

// o recibo no formato da casa (nota de papel), igual ao que a pessoa vê pelo link
export function ReciboPapel({ r }) {
  return (
    <article className="rc-papel" aria-label="Recibo">
      <header className="rc-papel__topo">
        <span className="rc-papel__marca">Casa Âmbar</span>
        <span className="rc-papel__num">Recibo nº {r.numero}</span>
      </header>
      <div className="rc-papel__quem">
        <strong>{r.nome}</strong>
        <span>{dataBR(r.data)}{String(r.data).length > 15 ? ` · ${String(r.data).slice(11, 16)}` : ''}</span>
      </div>
      <ul className="rc-papel__itens">
        {r.itens.map((i, k) => (
          <li key={k}>
            <span className="rc-papel__item">
              <span>{i.nome}{i.qtd > 1 ? ` × ${i.qtd}` : ''}</span>
              {(i.obs || i.profissional) && <small>{[i.obs, i.profissional && `com ${i.profissional}`].filter(Boolean).join(' · ')}</small>}
            </span>
            <span className="rc-papel__valor">
              {i.desconto > 0 && <s>{real(i.preco)}</s>}
              <strong>{real(i.total)}</strong>
            </span>
          </li>
        ))}
      </ul>
      <dl className="rc-papel__totais">
        {r.desconto > 0 && <><div><dt>Subtotal</dt><dd>{real(r.subtotal)}</dd></div><div className="rc-papel__desc"><dt>Descontos</dt><dd>− {real(r.desconto)}</dd></div></>}
        <div className="rc-papel__total"><dt>Total</dt><dd>{real(r.total)}</dd></div>
      </dl>
      {r.formas.length > 0 && (
        <p className="rc-papel__formas"><span>Pago com</span> {r.formas.map((f) => `${f.forma} ${real(f.valor)}`).join(' + ')}</p>
      )}
    </article>
  );
}
