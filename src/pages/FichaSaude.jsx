import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import AreaNav from '../components/AreaNav.jsx';
import { useAuth } from '../lib/auth.jsx';
import { Forma, Sol } from '../components/Marca.jsx';
import { PARQ, COMORBIDADES, PARENTESCO, FICHA_VAZIA } from '../anamnese.js';
import { apontarCampo, mascaraTelefone, soDigitos } from '../lib/util.js';
import { Carregando } from './Aulas.jsx';
import { CONFIG } from '../config.js';
import { rolagemSuave } from '../lib/movimento.js';
import AssinaturaDesenhada from '../components/AssinaturaDesenhada.jsx';

const ETAPAS = [
  { titulo: 'Contato de emergência', forma: 'presenca' },
  { titulo: 'Prontidão para a prática', forma: 'equilibrio' },
  { titulo: 'Histórico de saúde', forma: 'sutileza' },
];

// embutida: a ficha aparece dentro de outra tela (primeira reserva, primeiro plano). Sem cabeçalho da área do aluno e sem tela de "salva":
// ao concluir chama aoConcluir e quem a abriu continua o que a pessoa estava fazendo. rotulo/motivo explicam por que ela aparece agora.
// externo: link de assinatura mandado pela recepção (sem login): { nome, anterior (respostas já enviadas ou null), salvar(f, nome, desenho) }
export default function FichaSaude({ embutida = false, aoConcluir, rotulo = '', motivo = '', aoVoltar, externo = null }) {
  const { token, aluno, atualizarAluno, expirou } = useAuth();
  const nav = useNavigate();
  const local = useLocation();
  const destino = local.state?.de || '/aulas';
  const [etapa, setEtapa] = useState(0);
  // link de assinatura (externo): a ficha que a pessoa já tinha chega junto e abre preenchida
  const [f, setF] = useState(() => (externo?.anterior ? fichaDoServidor(externo.anterior) : FICHA_VAZIA));
  const [erro, setErro] = useState('');
  // campo a que a mensagem se refere ('' = erro geral, junto dos botões): o aviso fica colado no campo, não no fim de uma página comprida
  const [erroNome, setErroNome] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState(null);
  // assinatura da ficha (como no contrato): nome completo igual ao do cadastro + desenho no quadro
  const [nomeAssinado, setNomeAssinado] = useState('');
  const [desenho, setDesenho] = useState('');
  const formRef = useRef(null);
  const erroRef = useRef(null);

  // ficha já preenchida: abre com as respostas para revisar e atualizar
  const [anterior, setAnterior] = useState(() => (externo?.anterior ? externo.anterior.preenchida_em || 'sim' : null));
  // ficha antiga (sem assinatura): também abre com as respostas, para conferir e assinar
  const temFicha = externo ? false : !!(aluno?.anamnese || aluno?.fichaPreenchida);
  const faltaAssinar = externo ? true : !aluno?.anamnese && !!aluno?.fichaPreenchida;
  const nomeCadastro = externo ? externo.nome : aluno?.nome || '';
  const [carregandoFicha, setCarregandoFicha] = useState(temFicha);
  const preencher = (r) => {
    setF(fichaDoServidor(r));
    setAnterior(r.preenchida_em || 'sim');
  };
  useEffect(() => {
    if (!temFicha) return;
    let vivo = true;
    api.minhaFicha(token)
      .then((r) => { if (vivo && r) preencher(r); })
      .catch(() => {})
      .finally(() => vivo && setCarregandoFicha(false));
    return () => { vivo = false; };
  }, [token, temFicha]);

  const aviso = (...nomes) => (erro && nomes.includes(erroNome) ? <p className="erro erro--campo" role="alert">{erro}</p> : null);
  const set = (k, v) => { setMexeu(true); setF((x) => ({ ...x, [k]: v })); };
  const campo = (k, mascara) => ({
    name: k,
    value: f[k],
    onChange: (e) => set(k, mascara ? mascara(e.target.value) : e.target.value),
  });

  // devolve [mensagem, nome do campo]; vazio quando está tudo certo
  function validar(n) {
    if (n === 0) {
      if (!f.data_nascimento) return ['Informe sua data de nascimento.', 'data_nascimento'];
      if (f.emergencia_nome.trim().length < 3) return ['Informe o nome do contato de emergência.', 'emergencia_nome'];
      if (!f.emergencia_parentesco) return ['Informe o parentesco do contato de emergência.', 'emergencia_parentesco'];
      if (soDigitos(f.emergencia_telefone).length < 10) return ['Informe o telefone do contato de emergência, com DDD.', 'emergencia_telefone'];
    }
    if (n === 1) {
      const faltando = PARQ.findIndex((q) => !f[q.id]);
      if (faltando >= 0) return [`Responda a pergunta ${faltando + 1}.`, PARQ[faltando].id];
    }
    if (n === 2) {
      if (!f.gestante) return ['Responda se está gestante.', 'gestante'];
      if (!f.atividade_regular) return ['Responda se pratica atividade física regularmente.', 'atividade'];
      if (!f.declaracao) return ['Marque a declaração e o consentimento para concluir.', 'declaracao'];
      if (!f.consentimento) return ['Marque a declaração e o consentimento para concluir.', 'consentimento'];
      if (nomeAssinado.trim().split(/\s+/).length < 2) return ['Para assinar, digite seu nome completo, como no cadastro.', 'assinatura_nome'];
      if (!desenho) return ['Desenhe sua assinatura no quadro (com o dedo, a caneta ou o mouse).', 'assinatura'];
    }
    return [];
  }

  // erro do servidor (sem campo marcado): leva até a mensagem, uma vez por erro
  useEffect(() => {
    if (erro && !formRef.current?.querySelector('[aria-invalid="true"]')) erroRef.current?.scrollIntoView({ behavior: rolagemSuave(), block: 'center' });
  }, [erro]);

  // nova etapa começa do topo. Antes de contratar plano a ficha fica numa janela com rolagem própria
  // (.passos-previos): rolar a página de trás deixava a etapa seguinte aberta no fim
  const legendaRef = useRef(null);
  const trocouEtapa = useRef(false);
  function irAoTopo() {
    const caixa = formRef.current?.closest('.passos-previos');
    if (caixa) caixa.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0 });
    trocouEtapa.current = true;
  }
  // e o foco vai para "Etapa 2 de 3 · …" (o leitor de tela anuncia a etapa nova)
  useEffect(() => {
    if (!trocouEtapa.current) return;
    trocouEtapa.current = false;
    legendaRef.current?.focus({ preventScroll: true });
  }, [etapa]);

  // ficha começada e ainda não enviada: avisa antes de fechar ou recarregar a página
  const [mexeu, setMexeu] = useState(false);
  useEffect(() => {
    if (!mexeu || feito) return undefined;
    const avisar = (ev) => { ev.preventDefault(); ev.returnValue = ''; };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [mexeu, feito]);

  async function avancar(e) {
    e.preventDefault();
    const [msg = '', nome = ''] = validar(etapa);
    setErro(msg);
    setErroNome(nome);
    apontarCampo(formRef.current, nome);
    if (nome === 'assinatura') formRef.current?.querySelector('.assina')?.scrollIntoView({ behavior: rolagemSuave(), block: 'center' });
    if (msg) return;
    if (etapa < ETAPAS.length - 1) {
      setEtapa(etapa + 1);
      irAoTopo();
      return;
    }
    setEnviando(true);
    try {
      const r = externo ? await externo.salvar(f, nomeAssinado.trim(), desenho) : await api.salvarAnamnese(token, f, nomeAssinado.trim(), desenho);
      if (!externo) atualizarAluno({ anamnese: true, fichaPreenchida: true });
      if (embutida) { aoConcluir?.(r); return; }
      setFeito(r);
      window.scrollTo({ top: 0 });
    } catch (err) {
      if (!externo && /sessão/i.test(err.message)) {
        expirou();
        nav('/entrar', { state: { de: '/ficha-saude' } });
      } else { setErro(err.message); setErroNome(''); }
    } finally {
      setEnviando(false);
    }
  }

  const algumSim = PARQ.some((q) => f[q.id] === 'sim');

  if (feito && !embutida) {
    return (
      <main className="app">
        <div className="largura app__corpo">
          <div className="ficha-ok">
            <Sol tamanho={54} className="cor-caramelo girando-lento" />
            <h1 className="display-m">Ficha de saúde salva</h1>
            <p>Tudo certo, {aluno?.nome.split(' ')[0]}. Suas informações ficam guardadas com cuidado e só a equipe da Casa Âmbar tem acesso.</p>
            {feito.alerta && (
              <p className="aviso">
                Você respondeu “sim” a alguma pergunta do questionário. Recomendamos conversar com seu médico e trazer uma
                liberação para a prática. Quem dá a aula também vai conversar com você na primeira prática.
              </p>
            )}
            <Link to={destino} className="botao botao--cheio">{destino === '/aulas' ? 'Ver aulas e reservar' : 'Continuar'}</Link>
          </div>
        </div>
      </main>
    );
  }

  const topo = (
    <div className="app__topo">
      <div className="largura">
        <span className="rotulo-espacado cor-caramelo">{embutida ? rotulo || 'Ficha de saúde' : 'Ficha de saúde'}</span>
        <h1 className="display-m">{anterior || carregandoFicha ? 'Sua ficha de saúde' : embutida ? 'Ficha de saúde' : 'Antes de começar, queremos te conhecer'}</h1>
        {!carregandoFicha && (
          <p className="ficha__intro">
            {anterior && faltaAssinar
              ? 'Falta só assinar sua ficha. Confira as respostas que você enviou e assine no final.'
              : anterior
              ? 'Estas são as respostas que você enviou. Mudou alguma coisa? Atualize e salve de novo.'
              : `${motivo ? motivo + ' ' : ''}Leva uns 2 minutos. Assim quem dá a aula sabe como cuidar de você durante a prática.`}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <Envoltorio embutida={embutida}>
      {topo}
      {!embutida && <AreaNav />}
      <div className="largura app__corpo ficha">
        {/* ficha já enviada: espera as respostas chegarem antes de mostrar o formulário */}
        {carregandoFicha ? <Carregando /> : (
        <>
        <ol className="passos" aria-label="Etapas">
          {ETAPAS.map((e, i) => (
            <li key={e.titulo} className={i === etapa ? 'atual' : i < etapa ? 'feito' : ''} aria-current={i === etapa ? 'step' : undefined}>
              <Forma nome={e.forma} tamanho={28} cor="currentColor" />
              <span>{e.titulo}</span>
            </li>
          ))}
        </ol>
        <p className="passos__legenda" ref={legendaRef} tabIndex={-1}>Etapa {etapa + 1} de {ETAPAS.length} · {ETAPAS[etapa].titulo}</p>
        {anterior && (
          <p className="ficha__anterior">
            <Sol tamanho={14} />
            <span>Ficha preenchida{anterior !== 'sim' && /^\d{4}-\d{2}-\d{2}/.test(anterior) ? ` em ${anterior.slice(0, 10).split('-').reverse().join('/')}` : ''}.
            Para salvar, marque de novo a declaração e assine no final.</span>
          </p>
        )}

        <form ref={formRef} className="form ficha__form" onSubmit={avancar} noValidate>
          {etapa === 0 && (
            <fieldset className="bloco">
              <legend className="display-p">Contato de emergência</legend>
              <p className="bloco__ajuda">Quem devemos chamar se você passar mal durante a aula?</p>
              <label>
                Sua data de nascimento
                <input type="date" name="data_nascimento" max={new Date().toISOString().slice(0, 10)} {...campo('data_nascimento')} />
              </label>
              {aviso('data_nascimento')}
              <label>
                Nome do contato
                <input type="text" name="emergencia_nome" autoComplete="off" {...campo('emergencia_nome')} />
              </label>
              {aviso('emergencia_nome')}
              <div className="duas-colunas">
                <label>
                  Parentesco
                  <select name="emergencia_parentesco" {...campo('emergencia_parentesco')}>
                    <option value="">Escolha</option>
                    {PARENTESCO.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </label>
                <label>
                  Telefone
                  <input type="tel" name="emergencia_telefone" autoComplete="off" inputMode="numeric" placeholder="(85) 90000-0000" {...campo('emergencia_telefone', mascaraTelefone)} />
                </label>
              </div>
              {aviso('emergencia_parentesco', 'emergencia_telefone')}
              <label>
                Plano de saúde <span className="opcional">opcional</span>
                <input type="text" placeholder="Nome do plano" {...campo('plano_saude')} />
              </label>
            </fieldset>
          )}

          {etapa === 1 && (
            <fieldset className="bloco">
              <legend className="display-p">Prontidão para a prática</legend>
              <p className="bloco__ajuda">Questionário PAR-Q, usado em academias e estúdios. Responda com sinceridade.</p>
              <ul className="perguntas">
                {PARQ.map((q, i) => (
                  <li key={q.id} className="pergunta">
                    <span className="pergunta__num">{i + 1}</span>
                    <p id={`${q.id}-t`}>{q.texto}</p>
                    <div className="sim-nao" role="radiogroup" aria-labelledby={`${q.id}-t`}>
                      {[['sim', 'Sim'], ['nao', 'Não']].map(([v, t]) => (
                        <label key={v} className={`escolha ${f[q.id] === v ? 'marcada' : ''} ${v === 'sim' ? 'escolha--sim' : ''}`}>
                          <input type="radio" name={q.id} value={v} checked={f[q.id] === v} onChange={() => set(q.id, v)} />
                          {t}
                        </label>
                      ))}
                    </div>
                    {aviso(q.id)}
                  </li>
                ))}
              </ul>
              {algumSim && (
                <p className="aviso">Tudo bem responder “sim”. Vamos te orientar e pode ser pedida uma liberação médica antes de começar.</p>
              )}
            </fieldset>
          )}

          {etapa === 2 && (
            <>
              <fieldset className="bloco">
                <legend className="display-p">Histórico de saúde</legend>
                <p className="bloco__ajuda">Marque o que se aplica a você.</p>
                <div className="marcas">
                  {COMORBIDADES.map((c) => {
                    const ok = f.comorbidades.includes(c);
                    return (
                      <label key={c} className={`marca ${ok ? 'marcada' : ''}`}>
                        <input
                          type="checkbox"
                          name="comorbidades"
                          value={c}
                          checked={ok}
                          onChange={() => set('comorbidades', ok ? f.comorbidades.filter((x) => x !== c) : [...f.comorbidades, c])}
                        />
                        {c}
                      </label>
                    );
                  })}
                </div>
                <label>
                  Outra condição <span className="opcional">opcional</span>
                  <input type="text" {...campo('comorbidade_outra')} />
                </label>

                <div className="duas-colunas">
                  <div className="grupo">
                    <span className="grupo__titulo" id="gestante-t">Está gestante?</span>
                    <div className="sim-nao" role="radiogroup" aria-labelledby="gestante-t">
                      {[['sim', 'Sim'], ['nao', 'Não'], ['nao se aplica', 'Não se aplica']].map(([v, t]) => (
                        <label key={v} className={`escolha ${f.gestante === v ? 'marcada' : ''}`}>
                          <input type="radio" name="gestante" value={v} checked={f.gestante === v} onChange={() => set('gestante', v)} />
                          {t}
                        </label>
                      ))}
                    </div>
                    {aviso('gestante')}
                    {f.gestante === 'sim' && (
                      <label>
                        Quantas semanas?
                        <input type="number" min="1" max="42" inputMode="numeric" {...campo('gestante_semanas')} />
                      </label>
                    )}
                  </div>
                  <div className="grupo">
                    <span className="grupo__titulo" id="atividade-t">Pratica atividade física regularmente?</span>
                    <div className="sim-nao" role="radiogroup" aria-labelledby="atividade-t">
                      {[['sim', 'Sim'], ['nao', 'Não']].map(([v, t]) => (
                        <label key={v} className={`escolha ${f.atividade_regular === v ? 'marcada' : ''}`}>
                          <input type="radio" name="atividade" value={v} checked={f.atividade_regular === v} onChange={() => set('atividade_regular', v)} />
                          {t}
                        </label>
                      ))}
                    </div>
                    {aviso('atividade')}
                  </div>
                </div>

                <label>
                  Medicamentos de uso contínuo <span className="opcional">nome e para quê</span>
                  <textarea rows="2" {...campo('medicamentos')} />
                </label>
                <label>
                  Cirurgias nos últimos 12 meses <span className="opcional">opcional</span>
                  <textarea rows="2" {...campo('cirurgias')} />
                </label>
                <label>
                  Lesões ou dores atuais <span className="opcional">joelho, ombro, coluna…</span>
                  <textarea rows="2" {...campo('lesoes')} />
                </label>
                <label>
                  Alergias <span className="opcional">opcional</span>
                  <input type="text" {...campo('alergias')} />
                </label>
                <label>
                  Algo mais que a equipe deva saber? <span className="opcional">opcional</span>
                  <textarea rows="3" {...campo('observacoes')} />
                </label>
              </fieldset>

              <fieldset className="bloco bloco--termos">
                <label className="termo">
                  <input type="checkbox" name="declaracao" checked={f.declaracao} onChange={(e) => set('declaracao', e.target.checked)} />
                  <span>Declaro que as informações acima são verdadeiras e que avisarei a Casa Âmbar se meu estado de saúde mudar.</span>
                </label>
                {aviso('declaracao')}
                <label className="termo">
                  <input type="checkbox" name="consentimento" checked={f.consentimento} onChange={(e) => set('consentimento', e.target.checked)} />
                  <span>
                    Autorizo a Casa Âmbar a guardar estes dados de saúde apenas para a minha segurança durante as práticas, conforme a
                    Lei Geral de Proteção de Dados (LGPD). Posso pedir a exclusão a qualquer momento pelo WhatsApp {CONFIG.telefone}.
                  </span>
                </label>
                {aviso('consentimento')}
                <label>
                  Para assinar, digite seu nome completo
                  <input type="text" name="assinatura_nome" autoComplete="name" value={nomeAssinado} onChange={(e) => setNomeAssinado(e.target.value)} placeholder={nomeCadastro} />
                  <span className="dica-campo">Igual ao do cadastro.</span>
                </label>
                {aviso('assinatura_nome')}
                <AssinaturaDesenhada aoMudar={(d) => { setDesenho(d); if (d && erroNome === 'assinatura') { setErro(''); setErroNome(''); } }} desabilitado={enviando} invalida={erroNome === 'assinatura'} />
                {aviso('assinatura')}
              </fieldset>
            </>
          )}

          {erro && !erroNome && <p className="erro erro--destaque" role="alert" ref={erroRef}>{erro}</p>}

          <div className="ficha__botoes">
            {etapa > 0 ? (
              <button type="button" className="botao botao--linha" onClick={() => { setErro(''); setErroNome(''); setEtapa(etapa - 1); }}>Voltar</button>
            ) : aoVoltar ? (
              <button type="button" className="botao botao--linha" onClick={aoVoltar}>Voltar</button>
            ) : null}
            <button type="submit" className="botao botao--cheio" disabled={enviando}>
              {enviando ? 'Salvando…' : etapa < ETAPAS.length - 1 ? 'Continuar' : embutida ? 'Assinar e continuar' : 'Assinar e concluir'}
            </button>
          </div>
        </form>
        </>
        )}
      </div>
    </Envoltorio>
  );
}

// respostas guardadas → formulário (declaração e consentimento são marcados de novo a cada assinatura)
function fichaDoServidor(r) {
  const { preenchida_em: _quando, ...resto } = r;
  return { ...FICHA_VAZIA, ...resto, emergencia_telefone: mascaraTelefone(resto.emergencia_telefone || ''), declaracao: false, consentimento: false };
}

function Envoltorio({ embutida, children }) {
  return embutida ? <div className="ficha-embutida">{children}</div> : <main className="app">{children}</main>;
}
