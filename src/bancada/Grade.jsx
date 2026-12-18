import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useBancada, pode } from './sessao.jsx';
import { useDados, Esqueleto, Erro, Cabecalho, Abas, Modal, BotaoAcao, Vazio, Tag, Secao, Aviso, numBR, real, dataBR, dataCurta, hora, hojeIso, somarDias, linkWhats, primeiro, plural, MESES, DIAS_LONGOS } from './ui.jsx';
import { IconeWhatsapp } from '../components/Marca.jsx';
import { CatalogoServicos, Profissionais } from './Servicos.jsx';
import { GradeSemanal } from './GradeAulas.jsx';
import { Interruptor, BlocoForm, Barra } from './CatalogoPecas.jsx';
import './css/catalogo.css';

export default function Grade() {
  const { membro } = useBancada();
  const admin = pode(membro, 'admin');
  // a administração começa no que mais usa; a recepção só vê feriados e bloqueios
  const local = useLocation();
  const [aba, setAba] = useState(local.state?.aba && (admin || local.state.aba === 'bloqueios') ? local.state.aba : admin ? 'servicos' : 'bloqueios');
  const itens = [['bloqueios', 'Feriados e bloqueios']];
  if (admin) itens.push(['grade', 'Grade de aulas'], ['planos', 'Planos de aula'], ['servicos', 'Serviços e pacotes'], ['profissionais', 'Profissionais']);
  return (
    <>
      <Cabecalho titulo="Catálogo" ajuda="O que mudar aqui vale na hora para o site e para a bancada.">Aulas, serviços, preços e quem atende</Cabecalho>
      <Abas atual={aba} aoMudar={setAba} itens={itens} />
      {aba === 'bloqueios' && <Bloqueios />}
      {aba === 'grade' && admin && <GradeSemanal />}
      {aba === 'planos' && admin && <Planos />}
      {aba === 'servicos' && admin && <CatalogoServicos />}
      {aba === 'profissionais' && admin && <Profissionais />}
    </>
  );
}

// "2026-10-27" -> { dia: '27', mes: 'out' } (cartãozinho de data nas listas)
const diaDaSemana = (iso) => new Date(`${iso}T12:00:00`).getDay();
const diaMes = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(String(iso)) ? { dia: String(iso).slice(8, 10), mes: MESES[Number(String(iso).slice(5, 7)) - 1] } : { dia: '·', mes: '' });

// quem precisa ser avisado do último bloqueio fica guardado na aba (fechar a folha sem querer não perde a lista);
// prefixo ambar_mem| = apagado ao sair da bancada (tem nome e WhatsApp)
const CHAVE_AVISOS = 'ambar_mem|avisos-bloqueio';
const lerAvisos = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_AVISOS)) || null; } catch { return null; } };
const guardarAvisos = (v) => { try { if (v) sessionStorage.setItem(CHAVE_AVISOS, JSON.stringify(v)); else sessionStorage.removeItem(CHAVE_AVISOS); } catch { /* sem armazenamento */ } };

function Bloqueios() {
  const { chamar } = useBancada();
  const { dados, erro, carregando, recarregar } = useDados('bloqueios', {});
  const [f, setF] = useState({ data: hojeIso(), modalidade: '', hora: '', motivo: '', repetir: false, ate: '' });
  // { lista, data, motivo, avisados: [índices] } · aberto = folha à vista
  const [avisos, setAvisosEstado] = useState(lerAvisos);
  const [aberto, setAberto] = useState(false);
  const setAvisos = (v) => { setAvisosEstado(v); guardarAvisos(v && v.lista.length ? v : null); };
  const afetados = avisos?.lista || [];
  const faltam = afetados.filter((_, i) => !avisos?.avisados?.includes(i)).length;
  const fecharAvisos = () => {
    if (faltam > 0 && !window.confirm(`Você já avisou todo mundo? ${faltam === 1 ? 'Falta 1 cliente' : `Faltam ${faltam} clientes`} sem o toque em Avisar. A lista continua em "Avisar clientes" até você dispensar.`)) return;
    setAberto(false);
  };
  const [erroForm, setErroForm] = useState('');
  // repetir toda semana: as datas que serão bloqueadas (no máximo 26 semanas)
  const datasRepetidas = [];
  if (f.repetir && f.ate && f.ate >= f.data) for (let n = 0; n < 27; n++) { const d = somarDias(f.data, 7 * n); if (d > f.ate) break; datasRepetidas.push(d); }
  const qtdSemanas = f.repetir ? datasRepetidas.length : 1;
  return (
    <div className="b-duas b-duas--larga cg-duas">
      <section className="b-cartao">
        <Secao titulo="Bloquear dia ou aula" ajuda="A aula some da agenda do site e da bancada nesse dia. Quem já tinha reservado é cancelado e aparece aqui para você avisar. Para a aula continuar, mas só a recepção marcar, use Ajustes → Site → Reservas pelo site.">
          {avisos && afetados.length > 0 && !aberto && (
            <Aviso tom="aviso" titulo={`Último bloqueio: ${faltam ? `${plural(faltam, 'cliente', 'clientes')} para avisar` : 'todos avisados'}`}
              acao={<>
                <button type="button" className="botao botao--linha botao--p" onClick={() => setAberto(true)}>Avisar clientes</button>
                <button type="button" className="botao botao--fantasma botao--p" onClick={() => { if (faltam === 0 || window.confirm('Dispensar a lista? Ela não volta depois.')) setAvisos(null); }}>Dispensar</button>
              </>} />
          )}
          <div className="b-form">
            <div className="b-linha2">
              <label className="b-campo"><span className="rotulo">Data</span><input type="date" value={f.data} min={hojeIso()} onChange={(e) => setF({ ...f, data: e.target.value || hojeIso() })} /></label>
              <label className="b-campo"><span className="rotulo">Modalidade</span>
                <select value={f.modalidade} onChange={(e) => setF({ ...f, modalidade: e.target.value })}><option value="">Todas (dia inteiro)</option><option>Yoga</option><option>Pilates</option></select></label>
            </div>
            <div className="b-linha2">
              <label className="b-campo"><span className="rotulo">Horário (opcional)</span><input type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} /></label>
              <label className="b-campo"><span className="rotulo">Motivo</span><input value={f.motivo} maxLength={80} onChange={(e) => setF({ ...f, motivo: e.target.value })} placeholder="Ex.: feriado" /></label>
            </div>
            <Interruptor checked={f.repetir} onChange={(e) => setF({ ...f, repetir: e.target.checked, ate: e.target.checked ? f.ate || somarDias(f.data, 28) : '' })}
              detalhe={`Ex.: toda ${DIAS_LONGOS[diaDaSemana(f.data)].toLowerCase()} até uma data`}>Repetir toda semana</Interruptor>
            {f.repetir && (
              <label className="b-campo"><span className="rotulo">Repetir até</span>
                <input type="date" value={f.ate} min={f.data} max={somarDias(f.data, 26 * 7)} onChange={(e) => setF({ ...f, ate: e.target.value })} />
                {qtdSemanas > 0 && <small className="cl-dica">{plural(qtdSemanas, 'dia bloqueado', 'dias bloqueados')}: {datasRepetidas.map(dataCurta).join(', ')}</small>}
              </label>
            )}
            <Erro>{erroForm}</Erro>
            <BotaoAcao className="botao botao--cheio" disabled={f.repetir && !f.ate} confirmar={`Bloquear ${qtdSemanas > 1 ? plural(qtdSemanas, 'dia', 'dias') : 'este dia'}? As reservas desses horários serão canceladas.`} acao={async () => {
              setErroForm('');
              try {
                const r = await chamar('bloquear', { data: f.data, modalidade: f.modalidade, hora: f.hora, motivo: f.motivo, ate: f.repetir ? f.ate : '' });
                setAvisos({ lista: r.afetados || [], data: f.data, motivo: f.motivo, avisados: [] });
                setAberto(true); recarregar();
              } catch (e) { setErroForm(e.message); }
            }}>{qtdSemanas > 1 ? `Bloquear ${plural(qtdSemanas, 'dia', 'dias')}` : 'Bloquear'}</BotaoAcao>
          </div>
        </Secao>
      </section>
      <section className="b-cartao">
        <Secao titulo="Próximos bloqueios" acoes={dados && dados.length > 0 ? <Tag tom="neutro">{dados.length}</Tag> : null}>
          <Erro>{erro}</Erro>
          {carregando && !dados && <Esqueleto linhas={3} altura={48} />}
          {dados && dados.length === 0 && <Vazio titulo="Nenhum bloqueio marcado">Feriados e folgas bloqueados aparecem aqui.</Vazio>}
          {dados && dados.length > 0 && (
            <ul className="cg-lista">
              {dados.map((b) => {
                const d = diaMes(b.data);
                return (
                  <li key={b.linha} className="cg-linha">
                    <span className="cg-data" aria-hidden="true"><strong>{d.dia}</strong><small>{d.mes}</small></span>
                    <div className="cg-linha__corpo">
                      <strong className="cg-linha__titulo">{b.hora ? hora(b.hora) : 'Dia todo'} · {b.modalidade || 'Todas as modalidades'}</strong>
                      <span className="b-meta"><span>{dataBR(b.data)}</span>{b.motivo && <span>{b.motivo}</span>}</span>
                    </div>
                    <BotaoAcao className="botao botao--fantasma botao--p" confirmar="Liberar de novo? As aulas voltam para a agenda (as reservas canceladas não voltam)." acao={async () => { await chamar('desbloquear', { linha: b.linha, data: b.data, hora: b.hora, modalidade: b.modalidade }); recarregar(); }}>Liberar</BotaoAcao>
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>
      </section>
      {avisos && aberto && (
        <Modal rotulo="Bloqueio feito" titulo={afetados.length ? `Avise ${plural(afetados.length, 'cliente', 'clientes')}` : 'Nenhuma reserva afetada'} aoFechar={fecharAvisos}>
          {afetados.length === 0 ? <p>Ninguém tinha reservado nesse período.</p> : (
            <>
              <ul className="cg-lista">
                {afetados.map((a, i) => (
                  <li key={i} className="cg-linha">
                    <div className="cg-linha__corpo"><strong className="cg-linha__titulo">{a.nome}</strong><span className="b-suave">{a.aula}{a.data ? ` · ${dataCurta(a.data)}` : ''}</span></div>
                    {avisos.avisados?.includes(i) && <Tag tom="ok">avisado</Tag>}
                    {a.whatsapp && <a className="botao botao--linha botao--p com-icone" target="_blank" rel="noreferrer"
                      onClick={() => setAvisos({ ...avisos, avisados: [...new Set([...(avisos.avisados || []), i])] })}
                      href={linkWhats(a.whatsapp, `Olá, ${primeiro(a.nome)}! A aula de ${a.aula} do dia ${dataBR(a.data || avisos.data)} na Casa Âmbar foi cancelada${avisos.motivo ? ' (' + avisos.motivo + ')' : ''}. Sua aula não foi descontada. Quer remarcar?`)}>
                      <IconeWhatsapp tamanho={14} /> Avisar<span className="b-so-leitor"> {a.nome}</span></a>}
                  </li>
                ))}
              </ul>
              <div className="b-botoes">
                <button type="button" className="botao botao--cheio" onClick={fecharAvisos}>Pronto</button>
                <button type="button" className="botao botao--fantasma" onClick={() => { if (faltam === 0 || window.confirm('Dispensar a lista? Ela não volta depois.')) { setAvisos(null); setAberto(false); } }}>Dispensar a lista</button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}

function Planos() {
  const { dados, erro, carregando, recarregar } = useDados('planos', {});
  const [editar, setEditar] = useState(null);
  if (carregando && !dados) return <Esqueleto linhas={5} altura={52} />;
  const novo = () => setEditar({ modalidade: 'Yoga', tipo: 'mensal', ativo: true });
  return (
    <>
      <Barra resumo={dados ? plural(dados.length, 'plano', 'planos') : null} titulo="Planos de aula" ajuda="É este catálogo que aparece em Meu plano no site e na venda do balcão.">
        <button type="button" className="botao botao--cheio botao--p" onClick={novo}>+ Novo plano</button>
      </Barra>
      <Erro>{erro}</Erro>
      {dados && dados.length === 0 && <Vazio titulo="Catálogo vazio" acao={<button type="button" className="botao botao--cheio botao--p" onClick={novo}>+ Novo plano</button>} />}
      <div className="cg-planos">
        {['Yoga', 'Pilates'].map((m) => {
          const lista = (dados || []).filter((p) => p.modalidade === m);
          if (!lista.length) return null;
          return (
            <Secao key={m} titulo={m} acoes={<span className="b-suave">{plural(lista.length, 'plano', 'planos')}</span>}>
              <div className="b-itens">
                {lista.map((p) => (
                  <div key={p.id} className={`b-item cg-plano${p.ativo ? '' : ' cg-inativo'}`}>
                    <div className="b-item__corpo">
                      <span className="b-item__titulo">{p.nome}</span>
                      <span className="b-meta">
                        <span>{p.tipo}</span>
                        <span>{p.aulasSemana ? `${p.aulasSemana}x por semana` : plural(p.aulasTotal, 'aula', 'aulas')}</span>
                        <span>{plural(p.validadeDias, 'dia', 'dias')}</span>
                        <span>{p.semJurosAte > 1 ? `até ${p.semJurosAte}x sem juros` : 'sem parcelamento'}</span>
                      </span>
                    </div>
                    <div className="b-item__lado">
                      {!p.ativo && <Tag tom="apagado">fora do site</Tag>}
                      <strong className="cg-preco">{real(p.preco)}</strong>
                      <button type="button" className="botao botao--fantasma botao--p" aria-label={`Editar ${p.nome}`} onClick={() => setEditar(p)}>Editar</button>
                    </div>
                  </div>
                ))}
              </div>
            </Secao>
          );
        })}
      </div>
      {editar && <EditarPlano p={editar} aoFechar={() => setEditar(null)} aoSalvar={() => { setEditar(null); recarregar(); }} />}
    </>
  );
}

function EditarPlano({ p, aoFechar, aoSalvar }) {
  const { chamar } = useBancada();
  const novo = !p.id;
  const [f, setF] = useState({ id: p.id || '', nome: p.nome || '', modalidade: p.modalidade, tipo: p.tipo, aulasSemana: p.aulasSemana || 2, aulasTotal: p.aulasTotal || 1,
    validadeDias: p.validadeDias || 30, preco: p.preco || '', descricao: p.descricao || '', semJurosAte: p.semJurosAte || (p.tipo === 'trimestral' ? 3 : 1), ativo: p.ativo !== false });
  const [erro, setErro] = useState('');
  const campo = (k, num) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: num ? e.target.value.replace(/[^\d,.]/g, '') : e.target.value }) });
  return (
    <Modal rotulo={f.modalidade} titulo={novo ? 'Novo plano' : f.nome} aoFechar={aoFechar} largo>
      <div className="b-form">
        <BlocoForm titulo="Plano">
          <div className="b-linha2">
            <label className="b-campo"><span className="rotulo">Modalidade</span><select {...campo('modalidade')}><option>Yoga</option><option>Pilates</option></select></label>
            <label className="b-campo"><span className="rotulo">Tipo</span><select {...campo('tipo')}><option value="avulsa">Aula avulsa</option><option value="mensal">Mensal</option><option value="trimestral">Trimestral</option></select></label>
          </div>
          <label className="b-campo"><span className="rotulo">Nome que aparece no site</span><input {...campo('nome')} placeholder={`${f.modalidade} · 2x na semana`} /></label>
          {novo && <label className="b-campo"><span className="rotulo">Código interno</span><input {...campo('id')} spellCheck={false} autoComplete="off" autoCapitalize="none" placeholder={`${f.modalidade.toLowerCase()}-${f.tipo}-2x`} /></label>}
          <label className="b-campo"><span className="rotulo">Descrição curta</span><input {...campo('descricao')} /></label>
        </BlocoForm>
        <BlocoForm titulo="Valor e regras">
          <div className="b-linha3">
            <label className="b-campo"><span className="rotulo">Preço (R$)</span><input inputMode="decimal" {...campo('preco', true)} /></label>
            {f.tipo === 'avulsa'
              ? <label className="b-campo"><span className="rotulo">Aulas</span><input type="number" min={1} {...campo('aulasTotal')} /></label>
              : <label className="b-campo"><span className="rotulo">Aulas por semana</span><input type="number" min={1} max={7} {...campo('aulasSemana')} /></label>}
            <label className="b-campo"><span className="rotulo">Validade (dias)</span><input type="number" min={1} {...campo('validadeDias')} /></label>
          </div>
          <label className="b-campo"><span className="rotulo">Parcelas sem juros (site)</span><select {...campo('semJurosAte')}>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}x</option>)}</select></label>
        </BlocoForm>
        <Interruptor checked={f.ativo} onChange={(e) => setF({ ...f, ativo: e.target.checked })}>Mostrar no site</Interruptor>
        <Erro>{erro}</Erro>
        <BotaoAcao className="botao botao--cheio" acao={async () => {
          setErro('');
          try {
            await chamar('salvarPlano', { plano: { ...f, id: f.id || `${f.modalidade}-${f.tipo}-${f.tipo === 'avulsa' ? f.aulasTotal : f.aulasSemana + 'x'}`, preco: numBR(f.preco), aulasSemana: Number(f.aulasSemana), aulasTotal: Number(f.aulasTotal), validadeDias: Number(f.validadeDias), semJurosAte: Number(f.semJurosAte) } });
            aoSalvar();
          } catch (e) { setErro(e.message); }
        }}>Salvar plano</BotaoAcao>
      </div>
    </Modal>
  );
}
