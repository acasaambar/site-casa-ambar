import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import AreaNav from '../components/AreaNav.jsx';
import { useAuth } from '../lib/auth.jsx';
import { Sol, Forma } from '../components/Marca.jsx';
import { DIAS_CURTOS, MESES, apontarCampo, dataDeIso, formatarHora, horaFim, inicioDaAula } from '../lib/util.js';
import { ENDERECO_VAZIO, faltaNoEndereco, campoFaltandoNoEndereco } from '../lib/clientes.js';
import { EnderecoSite } from '../components/EnderecoSite.jsx';
import { CONFIG } from '../config.js';
import { teclasDeAbas } from '../lib/abas.js';

// o servidor diz se a aula está dentro do prazo do site (Ajustes); sem a marca, a tela faz a mesma conta
const foraDoPrazoDe = (aula) => aula.foraDoPrazo ?? (CONFIG.reservarAteHorasAntes > 0 && inicioDaAula(aula).getTime() - Date.now() < CONFIG.reservarAteHorasAntes * 3600e3);
// cartão que pede "Falar com a recepção" por causa do prazo (não reservada, não encerrada, não só da recepção)
const pedeRecepcaoPeloPrazo = (a) => !a.minhaReserva && !a.soRecepcao && inicioDaAula(a) >= new Date() && foraDoPrazoDe(a);

export default function Aulas() {
  const { token, aluno, expirou } = useAuth();
  const nav = useNavigate();
  const [aulas, setAulas] = useState(null);
  const [erro, setErro] = useState('');
  const [dia, setDia] = useState(null);
  const [filtro, setFiltro] = useState('Todas');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    api
      .aulas(token)
      .then((lista) => {
        setAulas(lista);
        const primeiroComAula = lista.find((a) => inicioDaAula(a) > new Date());
        setDia((d) => d || primeiroComAula?.data || lista[0]?.data);
      })
      .catch((e) => {
        if (/sessão/i.test(e.message)) {
          expirou();
          nav('/entrar', { state: { de: '/aulas' } });
        } else setErro(e.message);
      });
  }, [token, expirou, nav, tentativa]);

  const dias = useMemo(() => [...new Set((aulas || []).map((a) => a.data))], [aulas]);
  const doDia = (aulas || []).filter((a) => a.data === dia && (filtro === 'Todas' || a.modalidade === filtro));
  const reservadas = (aulas || []).filter((x) => x.minhaReserva).length;
  // várias aulas do dia dentro do prazo: um aviso só no topo, em vez de repetir em cada cartão
  const noPrazo = doDia.filter(pedeRecepcaoPeloPrazo);
  const avisoAgrupado = noPrazo.length >= 2;
  const prazoHoras = noPrazo[0]?.prazoHoras ?? CONFIG.reservarAteHorasAntes;

  return (
    <main className="app">
      <div className="app__topo">
        <div className="largura">
          <span className="rotulo-espacado cor-caramelo">Área do aluno</span>
          <h1 className="display-m">Olá, {aluno?.nome.split(' ')[0]}. Qual aula hoje?</h1>
          {reservadas > 0 && (
            <Link to="/minhas-reservas" className="atalho-reservas">
              Você tem {reservadas} {reservadas === 1 ? 'aula reservada' : 'aulas reservadas'} · ver minhas reservas →
            </Link>
          )}
        </div>
      </div>

      <AreaNav />
      <AvisoEmail />
      <AvisoEndereco />
      <div className="largura app__corpo">
        {erro && (
          <div className="erro-com-acao">
            <p className="erro" role="alert">{erro}</p>
            <button type="button" className="botao botao--linha botao--pequeno" onClick={() => { setErro(''); setTentativa((n) => n + 1); }}>Tentar de novo</button>
          </div>
        )}
        {!aulas && !erro && <Carregando />}

        {aulas && (
          <>
            <div className="dias" role="tablist" aria-label="Escolha o dia" onKeyDown={teclasDeAbas}>
              {dias.map((d) => {
                const dt = dataDeIso(d);
                return (
                  <button key={d} type="button" role="tab" aria-selected={d === dia} aria-controls="aulas-do-dia" tabIndex={d === dia ? 0 : -1} className="dia" onClick={() => setDia(d)}>
                    <span className="dia__sem">{DIAS_CURTOS[dt.getDay()]}</span>
                    <span className="dia__num">{dt.getDate()}</span>
                    <span className="dia__mes">{MESES[dt.getMonth()]}</span>
                  </button>
                );
              })}
            </div>

            <div className="aulas__ferramentas">
              <div className="filtros" role="group" aria-label="Modalidade">
                {['Todas', 'Yoga', 'Pilates'].map((m) => (
                  <button key={m} type="button" aria-pressed={filtro === m} onClick={() => setFiltro(m)}>{m}</button>
                ))}
              </div>
              {/* explica as bolinhas de vagas do Pilates */}
              {doDia.some((a) => a.modalidade === 'Pilates') && (
                <p className="legenda-vagas">
                  <span><i className="legenda-vagas__livre" aria-hidden="true" />vaga livre</span>
                  <span><i className="legenda-vagas__ocupada" aria-hidden="true" />ocupada</span>
                </p>
              )}
            </div>

            {avisoAgrupado && (
              <p className="aviso aulas__prazo">
                Aulas que começam em menos de {prazoHoras} h só são marcadas pela recepção. Toque em <strong>Falar com a recepção</strong> na aula que você quer.
              </p>
            )}

            <div id="aulas-do-dia" role="tabpanel" aria-label={dia ? `Aulas de ${DIAS_CURTOS[dataDeIso(dia).getDay()]}, ${dataDeIso(dia).getDate()} de ${MESES[dataDeIso(dia).getMonth()]}` : 'Aulas'}>
            {doDia.length === 0 ? (
              <div className="vazio-estado">
                <Forma nome="equilibrio" tamanho={70} cor="var(--caramelo)" />
                <p>Nenhuma aula neste dia. Escolha outra data.</p>
              </div>
            ) : (
              <ul className="lista-aulas">
                {doDia.map((a) => <ItemAula key={a.id} aula={a} token={token} semAvisoDePrazo={avisoAgrupado} aoMudar={(x) => setAulas((l) => l.map((y) => (y.id === a.id ? { ...y, ...x } : y)))} />)}
              </ul>
            )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function ItemAula({ aula, token, aoMudar, semAvisoDePrazo }) {
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  const livres = aula.capacidade - aula.ocupadosQtd;
  const passou = inicioDaAula(aula) < new Date();
  const lotada = livres <= 0;
  const foraDoPrazo = foraDoPrazoDe(aula);
  const yoga = aula.modalidade === 'Yoga';
  const unidade = yoga ? (livres === 1 ? 'tapete livre' : 'tapetes livres') : livres === 1 ? 'vaga' : 'vagas';

  let acao;
  if (aula.minhaReserva) acao = <Link to="/minhas-reservas" className="botao botao--pequeno botao--reservado">{yoga ? `Tapete ${aula.minhaReserva.tapete}` : 'Reservado'}</Link>;
  else if (passou) acao = <span className="selo-estado">Encerrada</span>;
  else if (aula.soRecepcao) {
    // Ajustes → Site: neste dia da semana esta modalidade só é marcada pela recepção
    const texto = `Olá! Quero fazer a aula de ${aula.modalidade} de ${DIAS_CURTOS[dataDeIso(aula.data).getDay()]} às ${formatarHora(aula.hora)}. Tem vaga?`;
    acao = (
      <div className="aula__espera">
        <a className="botao botao--pequeno botao--linha" href={`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">Falar com a recepção</a>
        <span className="aula__espera-aviso">Neste dia, só pela recepção</span>
      </div>
    );
  } else if (foraDoPrazo) {
    // pelo site, só com antecedência: a equipe precisa saber antes e combinar com quem dá a aula
    const texto = `Olá! Quero fazer a aula de ${aula.modalidade} de ${DIAS_CURTOS[dataDeIso(aula.data).getDay()]} às ${formatarHora(aula.hora)}. Tem vaga?`;
    acao = (
      <div className="aula__espera">
        <a className="botao botao--pequeno botao--linha" href={`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer">Falar com a recepção</a>
        {!semAvisoDePrazo && <span className="aula__espera-aviso">Pelo site, só com {aula.prazoHoras ?? CONFIG.reservarAteHorasAntes} h de antecedência</span>}
      </div>
    );
  } else if (lotada) {
    // aula lotada: lista de espera (e-mail na hora em que abrir uma vaga)
    const espera = async () => {
      setOcupado(true);
      setAviso('');
      try {
        const r = aula.naEspera ? await api.sairEspera(token, aula.id) : await api.entrarEspera(token, aula.id);
        aoMudar({ naEspera: r.naEspera });
        setAviso(r.naEspera ? 'Pronto! Se abrir uma vaga, avisamos por e-mail.' : '');
      } catch (e) {
        setAviso(e.message);
      } finally {
        setOcupado(false);
      }
    };
    acao = (
      <div className="aula__espera">
        <button type="button" className={`botao botao--pequeno ${aula.naEspera ? 'botao--reservado' : 'botao--linha'}`} disabled={ocupado} onClick={espera}
          aria-pressed={!!aula.naEspera} title={aula.naEspera ? 'Toque para sair da lista de espera' : undefined}>
          {ocupado ? 'Aguarde…' : aula.naEspera ? 'Na lista de espera ✓' : 'Lista de espera'}
        </button>
        {aviso && <span className="aula__espera-aviso" role="status">{aviso}</span>}
      </div>
    );
  } else acao = <Link to={`/aula/${encodeURIComponent(aula.id)}`} className="botao botao--pequeno botao--cheio">Reservar</Link>;

  return (
    <li className={`aula aula--${yoga ? 'yoga' : 'pilates'} ${passou ? 'aula--apagada' : lotada ? 'aula--lotada' : ''}`}>
      <div className="aula__hora">
        <strong>{formatarHora(aula.hora)}</strong>
        <span>até {formatarHora(horaFim(aula.hora, aula.duracao || 60))}</span>
      </div>
      <div className="aula__info">
        <span className="aula__mod">{aula.modalidade}</span>
        <span className="aula__prof">com {aula.professor}</span>
        <div className="aula__vagas">
          <MiniTapetes total={aula.capacidade} ocupados={aula.ocupadosQtd} yoga={yoga} />
          <span>{lotada ? 'sem vagas' : `${livres} ${unidade}`}</span>
        </div>
      </div>
      <div className="aula__acao">{acao}</div>
    </li>
  );
}

function MiniTapetes({ total, ocupados, yoga }) {
  return (
    <span className={`mini ${yoga ? 'mini--yoga' : ''}`} aria-hidden="true">
      {[...Array(total)].map((_, i) => <i key={i} className={i < ocupados ? 'cheio' : ''} />)}
    </span>
  );
}

export function Carregando() {
  return (
    <div className="carregando" role="status">
      <Sol tamanho={36} className="girando" />
      <span>Carregando…</span>
    </div>
  );
}

// Cadastro antigo sem endereço completo (para os recibos): completa aqui mesmo
function AvisoEndereco() {
  const { token, aluno, atualizarAluno } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [endereco, setEndereco] = useState(ENDERECO_VAZIO);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  if (!aluno || aluno.endereco !== false || aluno.email === '') return null;
  async function salvar(e) {
    e.preventDefault();
    const falta = faltaNoEndereco(endereco);
    apontarCampo(e.currentTarget, falta ? campoFaltandoNoEndereco(endereco) : '');
    if (falta) return setErro(falta);
    setErro('');
    setSalvando(true);
    try {
      const a = await api.salvarEndereco(token, endereco);
      atualizarAluno({ endereco: a.endereco });
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }
  return (
    <div className="largura">
      <form className="aviso-email aviso-email--endereco form" onSubmit={salvar} noValidate>
        <div>
          <strong>Complete seu endereço</strong>
          <p>Precisamos dele para os recibos e para manter seu cadastro em dia.</p>
        </div>
        {!aberto ? (
          <button type="button" className="botao botao--cheio botao--p" onClick={() => setAberto(true)}>Preencher agora</button>
        ) : (
          <>
            <EnderecoSite valor={endereco} aoMudar={setEndereco} />
            <button type="submit" className="botao botao--cheio botao--p" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar endereço'}</button>
          </>
        )}
        {erro && <p className="erro" role="alert">{erro}</p>}
      </form>
    </div>
  );
}

// Aluno antigo sem e-mail: pede o e-mail para poder recuperar a senha
function AvisoEmail() {
  const { token, aluno, atualizarAluno } = useAuth();
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  if (!aluno || aluno.email !== '') return null;
  async function salvar(e) {
    e.preventDefault();
    setErro('');
    setSalvando(true);
    try {
      const a = await api.salvarEmail(token, email.trim());
      atualizarAluno({ email: a.email });
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }
  return (
    <div className="largura">
      <form className="aviso-email" onSubmit={salvar}>
        <div>
          <strong>Cadastre seu e-mail</strong>
          <p>Assim você recupera a senha pelo e-mail, sem precisar chamar a recepção.</p>
        </div>
        <div className="codigo__linha">
          <input type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="E-mail" />
          <button type="submit" className="botao botao--cheio botao--p" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
        {erro && <p className="erro" role="alert">{erro}</p>}
      </form>
    </div>
  );
}
