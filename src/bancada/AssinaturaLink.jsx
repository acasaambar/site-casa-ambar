import { useState } from 'react';
import { useBancada } from './sessao.jsx';
import { Modal, Erro, Aviso, BotaoAcao, Secao, Tag, Vazio, useDados, dataBR, linkWhats, primeiro } from './ui.jsx';
import { mascaraTelefone, soDigitos } from '../lib/util.js';
import { IconeWhatsapp } from '../components/Marca.jsx';
import './css/recibo.css';

// Assinatura pelo link (dez/2026): quem contratou Yoga ou Pilates no balcão recebe no WhatsApp um link para assinar
// a ficha de saúde e/ou o contrato do plano, como no site. Fica na ficha do cliente → aba Saúde.
const SITUACAO = {
  aberto: ['aguardando', 'aviso'],
  assinado: ['assinado', 'ok'],
  vencido: ['venceu', 'apagado'],
  cancelado: ['cancelado', 'apagado'],
  trocado: ['trocado por um novo', 'apagado'],
};
const quando = (t) => `${dataBR(String(t).slice(0, 10))} ${String(t).slice(11, 16)}`.trim();
const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const oQue = (p) => [p.ficha && 'ficha de saúde', p.plano && `contrato · ${p.plano}`].filter(Boolean).join(' + ');
const planoComContrato = (p) => p.ativo !== false && (p.tipo === 'mensal' || p.tipo === 'trimestral') && (p.modalidade === 'Yoga' || p.modalidade === 'Pilates');

export function AssinaturaPeloLink({ a, aoMudar }) {
  const { chamar } = useBancada();
  const [folha, setFolha] = useState(null); // { pedido? } — sem pedido = criar um novo
  const pedidos = a.assinaturasLink || [];
  const aberto = pedidos.find((p) => p.situacao === 'aberto');
  const pendente = a.contratoPendente;
  return (
    <section className="b-cartao cl-cartao" aria-label="Assinatura pelo WhatsApp">
      <Secao titulo="Assinatura pelo WhatsApp" ajuda="Para quem contratou Yoga ou Pilates no balcão: o link abre no celular da pessoa, sem senha, e ela assina a ficha de saúde e/ou o contrato do plano com o dedo, como no site. Fica guardado aqui (ficha e contratos) e no Drive. O link vale 7 dias; pedir de novo troca o anterior."
        acoes={<button type="button" className="botao botao--cheio botao--p com-icone" onClick={() => setFolha({})}><IconeWhatsapp tamanho={15} /> Pedir assinatura</button>}>
        {pendente && !aberto && (
          <Aviso tom="aviso" titulo="Plano sem contrato assinado"
            acao={<button type="button" className="botao botao--linha botao--p" onClick={() => setFolha({})}>Mandar o contrato</button>}>
            {pendente.plano} · pago em {dataBR(pendente.pagoEm)}.
          </Aviso>
        )}
        {!pedidos.length ? (
          !pendente && <Vazio titulo="Nenhum link enviado">Contratou no balcão? Mande o link para a pessoa assinar a ficha de saúde e o contrato pelo celular.</Vazio>
        ) : (
          <ul className="as-lista">
            {pedidos.map((p) => {
              const [rotulo, tom] = SITUACAO[p.situacao] || [p.situacao, 'neutro'];
              return (
                <li key={p.id}>
                  <div className="as-lista__corpo">
                    <strong>{oQue(p)}</strong>
                    <span className="b-meta">
                      <span>enviado em {quando(p.criadoEm)}</span>
                      {p.situacao === 'assinado' ? <span>assinado em {quando(p.assinadoEm)}</span>
                        : p.situacao === 'aberto' ? <span>{p.vistoEm ? `aberto pela pessoa em ${quando(p.vistoEm)}` : 'ainda não aberto'} · vale até {dataBR(p.expira.slice(0, 10))}</span> : null}
                      {p.situacao === 'aberto' && p.ficha && p.plano && p.fichaEm && <span>ficha já assinada</span>}
                    </span>
                    <span><Tag tom={tom}>{rotulo}</Tag></span>
                  </div>
                  {p.situacao === 'aberto' && (
                    <div className="as-lista__acoes">
                      <button type="button" className="botao botao--linha botao--p" onClick={() => setFolha({ pedido: p })}>Enviar de novo</button>
                      <BotaoAcao className="botao botao--fantasma botao--p botao--perigo"
                        acao={async () => { if (!window.confirm('Cancelar este link? Ele deixa de abrir.')) return; await chamar('cancelarAssinatura', { id: p.id }); aoMudar(); }}>
                        Cancelar
                      </BotaoAcao>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Secao>
      {folha && <FolhaAssinatura a={a} pedido={folha.pedido} aoFechar={() => setFolha(null)} aoMudar={aoMudar} />}
    </section>
  );
}

function FolhaAssinatura({ a, pedido: inicial, aoFechar, aoMudar }) {
  const { chamar } = useBancada();
  const { dados: planos } = useDados('planos', {});
  const fichaOk = !!a.ficha?.assinada_em;
  const [ficha, setFicha] = useState(!fichaOk);
  const [planoId, setPlanoId] = useState(a.contratoPendente?.planoId || '');
  const [pedido, setPedido] = useState(inicial || null);
  const [tel, setTel] = useState(mascaraTelefone(a.whatsapp || ''));
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);
  const opcoes = (Array.isArray(planos) ? planos : []).filter(planoComContrato);
  if (planoId && !opcoes.some((p) => p.id === planoId) && a.contratoPendente?.planoId === planoId) opcoes.unshift({ id: planoId, nome: a.contratoPendente.plano });
  const vaiFicha = ficha || (!!planoId && !fichaOk);
  const telOk = soDigitos(tel).length >= 10;

  async function gerar() {
    setErro('');
    if (!vaiFicha && !planoId) { setErro('Escolha o que a pessoa vai assinar.'); return; }
    try {
      const r = await chamar('pedirAssinatura', { cpf: a.cpf, ficha, planoId });
      setPedido(r.pedido);
      if (r.whatsapp && !soDigitos(tel)) setTel(mascaraTelefone(r.whatsapp));
      aoMudar();
    } catch (e) { setErro(e.message); }
  }
  const copiar = async () => {
    try { await navigator.clipboard.writeText(pedido.link); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch { window.prompt('Copie o link:', pedido.link); }
  };

  return (
    <Modal titulo="Assinatura pelo WhatsApp" rotulo={a.nome} aoFechar={aoFechar}>
      <div className="b-form as-folha">
        {!pedido ? (
          <>
            <p className="as-folha__intro">{primeiro(a.nome)} recebe um link no WhatsApp, abre no celular e assina com o dedo, como no site.</p>
            <fieldset className="as-opcoes">
              <legend className="rotulo">O que assinar</legend>
              <label className="b-check">
                <input type="checkbox" checked={vaiFicha} disabled={!!planoId && !fichaOk} onChange={(e) => setFicha(e.target.checked)} />
                <span>Ficha de saúde {fichaOk ? <small>(já assinada; marque para pedir de novo)</small> : <small>(ainda sem assinatura)</small>}</span>
              </label>
              <label className="b-campo">
                <span className="rotulo">Contrato do plano</span>
                <select value={planoId} onChange={(e) => setPlanoId(e.target.value)}>
                  <option value="">Sem contrato</option>
                  {opcoes.map((p) => <option key={p.id} value={p.id}>{p.nome}{a.contratoPendente?.planoId === p.id ? ' · pago sem contrato' : ''}</option>)}
                </select>
                <span className="as-dica">Só plano mensal ou trimestral de Yoga ou Pilates tem contrato.{planoId && !fichaOk ? ' Sem ficha assinada, o link pede as duas.' : ''}</span>
              </label>
            </fieldset>
            {!a.email && planoId && <Aviso tom="aviso">Sem e-mail no cadastro: a cópia do contrato não tem para onde ir. Dá para completar o e-mail em Dados.</Aviso>}
            <Erro>{erro}</Erro>
            <div className="b-botoes">
              <BotaoAcao className="botao botao--cheio" acao={gerar}>Gerar o link</BotaoAcao>
            </div>
          </>
        ) : (
          <>
            <Aviso tom="ok" titulo="Link pronto">{maiuscula(oQue(pedido))} · vale até {dataBR(pedido.expira.slice(0, 10))}.</Aviso>
            <blockquote className="as-folha__msg">{pedido.textoWhats}</blockquote>
            <section className="rc-envio" aria-label="Enviar o link">
              <div className="rc-envio__linha">
                <label className="b-campo rc-envio__campo"><span className="rotulo">WhatsApp</span>
                  <input inputMode="tel" autoComplete="off" value={tel} placeholder="(85) 99999-9999" onChange={(e) => setTel(mascaraTelefone(e.target.value))} />
                </label>
                <a className={`botao botao--cheio com-icone${telOk ? '' : ' is-desligado'}`} href={telOk ? linkWhats(tel, pedido.textoWhats) : undefined}
                  target="_blank" rel="noreferrer" aria-disabled={!telOk || undefined} onClick={(e) => { if (!telOk) e.preventDefault(); }}>
                  <IconeWhatsapp tamanho={16} /> Enviar por WhatsApp
                </a>
              </div>
              <div className="rc-envio__links">
                <button type="button" className="botao botao--fantasma botao--p" onClick={copiar}>{copiado ? 'Link copiado' : 'Copiar link'}</button>
                <button type="button" className="botao botao--fantasma botao--p" onClick={aoFechar}>Fechar</button>
              </div>
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}
