import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Logo, Sol, IconeWhatsapp } from '../components/Marca.jsx';
import { CONFIG } from '../config.js';
import '../styles/recibo.css';

// Recibo de compra pelo link enviado por WhatsApp ou e-mail (#/recibo/<nº>.<assinatura>): sem senha, dá para imprimir ou salvar em PDF
const real = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (t) => { const [a, m, d] = String(t || '').slice(0, 10).split('-'); return d ? `${d}/${m}/${a}` : ''; };

export default function Recibo() {
  const { t } = useParams();
  const [r, setR] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    api.verRecibo(t).then(setR).catch((e) => setErro(e.message));
  }, [t]);

  useEffect(() => {
    if (r) document.title = `Recibo nº ${r.numero} · Casa Âmbar`;
    return () => { document.title = 'Casa Âmbar'; };
  }, [r]);

  const whats = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(r ? `Olá! Sobre o recibo nº ${r.numero}.` : 'Olá! Sobre um recibo da Casa Âmbar.')}`;

  return (
    <main className="recibo-pagina">
      <div className="recibo-pagina__largura">
        {!r && !erro && <div className="recibo-pagina__espera" role="status"><Sol tamanho={30} className="girando cor-caramelo" /><p>Um momento…</p></div>}
        {!r && erro && (
          <div className="recibo-pagina__erro">
            <h1 className="display-m">Recibo indisponível</h1>
            <p>{erro}</p>
            <a className="botao botao--linha com-icone" href={whats} target="_blank" rel="noreferrer"><IconeWhatsapp /> Falar no WhatsApp</a>
          </div>
        )}
        {r && (
          <>
            <article className="recibo-folha" aria-label={`Recibo nº ${r.numero}`}>
              <header className="recibo-folha__topo">
                <Logo variante="verde" largura={92} />
                <div className="recibo-folha__titulo">
                  <h1>Recibo</h1>
                  <span>nº {r.numero}</span>
                </div>
              </header>

              <dl className="recibo-folha__dados">
                <div><dt>Cliente</dt><dd>{r.nome}</dd></div>
                <div><dt>Data</dt><dd>{dataBR(r.data)}{String(r.data).length > 15 ? ` às ${String(r.data).slice(11, 16)}` : ''}</dd></div>
              </dl>

              <table className="recibo-folha__itens">
                <thead><tr><th scope="col">Descrição</th><th scope="col">Valor</th></tr></thead>
                <tbody>
                  {r.itens.map((i, k) => (
                    <tr key={k}>
                      <td>
                        {i.nome}{i.qtd > 1 ? ` × ${i.qtd}` : ''}
                        {(i.obs || i.profissional) && <small>{[i.obs, i.profissional && `com ${i.profissional}`].filter(Boolean).join(' · ')}</small>}
                      </td>
                      <td>{i.desconto > 0 && <><s><span className="so-leitor">de </span>{real(i.preco)}</s><span className="so-leitor"> por </span></>}{real(i.total)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  {r.desconto > 0 && <tr><th scope="row">Subtotal</th><td>{real(r.subtotal)}</td></tr>}
                  {r.desconto > 0 && <tr className="recibo-folha__desc"><th scope="row">Descontos</th><td>− {real(r.desconto)}</td></tr>}
                  <tr className="recibo-folha__total"><th scope="row">Total</th><td>{real(r.total)}</td></tr>
                </tfoot>
              </table>

              {r.formas.length > 0 && (
                <div className="recibo-folha__formas">
                  <span className="rotulo">Forma de pagamento</span>
                  <ul>{r.formas.map((f, k) => <li key={k}><span>{f.forma}</span><span>{real(f.valor)}</span></li>)}</ul>
                </div>
              )}

              <p className="recibo-folha__declara">
                Recebemos de {r.nome} a quantia de {real(r.total)} referente {r.itens.length > 1 ? 'aos itens acima' : 'ao item acima'}.
              </p>

              <footer className="recibo-folha__casa">
                <strong>{r.casa.nome}</strong>
                <span>{r.casa.endereco}</span>
                <span>WhatsApp {r.casa.whatsapp} · {r.casa.instagram}</span>
              </footer>
            </article>

            <div className="recibo-pagina__acoes">
              <button type="button" className="botao botao--cheio" onClick={() => window.print()}>Imprimir ou salvar em PDF</button>
              {r.reciboSite && <a className="botao botao--linha" href={r.reciboSite} target="_blank" rel="noreferrer">Comprovante da InfinitePay</a>}
              <a className="botao botao--linha com-icone" href={whats} target="_blank" rel="noreferrer"><IconeWhatsapp /> Dúvidas? Fale com a gente</a>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
