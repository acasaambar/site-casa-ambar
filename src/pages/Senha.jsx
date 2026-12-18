import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Logo, Forma, Sol, IconeWhatsapp, img } from '../components/Marca.jsx';
import { apontarCampo, mascaraCPF, cpfValido, soDigitos } from '../lib/util.js';
import { CONFIG } from '../config.js';
import { problemaSenha } from './Entrar.jsx';
import { CampoSenha, ConfereSenha } from '../components/CampoSenha.jsx';
import { useVerificacao } from '../components/Verificacao.jsx';

function Moldura({ children }) {
  return (
    <main className="entrar">
      <div className="entrar__arte" aria-hidden="true">
        <img className="entrar__foto" src={img('yoga.jpg')} alt="" aria-hidden="true" />
        <div className="entrar__veu" />
        <div className="entrar__arte-conteudo">
          <Logo variante="creme" largura={150} />
          <p className="script">harmonia em estado natural</p>
        </div>
      </div>
      <section className="entrar__painel">
        <div className="entrar__caixa">{children}</div>
      </section>
    </main>
  );
}

// ---------- Esqueci minha senha (aluno, pelo CPF) ----------
export function EsqueciSenha() {
  const [cpf, setCpf] = useState('');
  const [erro, setErro] = useState(null);
  const [enviado, setEnviado] = useState('');
  const [enviando, setEnviando] = useState(false);
  const verif = useVerificacao(!enviado);

  async function enviar(e) {
    e.preventDefault();
    setErro(null);
    if (!cpfValido(cpf)) return setErro({ msg: 'Confira o CPF digitado.' });
    if (verif.falhou) return setErro({ msg: verif.falta });
    setEnviando(true);
    try {
      // o envio espera a confirmação da Cloudflare (até 20 s) em vez de travar o botão
      await api.esqueciSenha(soDigitos(cpf), await verif.esperar());
      setEnviado(true);
    } catch (err) {
      setErro({ msg: err.message, codigo: err.codigo });
      verif.renovar(); // a confirmação de "não sou robô" vale uma vez só
    } finally {
      setEnviando(false);
    }
  }

  const whats = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent('Olá! Preciso recuperar o acesso à área do aluno. Meu CPF é ' + cpf + '.')}`;

  return (
    <Moldura>
      {enviado ? (
        <div className="senha-ok" role="status">
          <Sol tamanho={48} className="cor-caramelo" />
          <h1 className="display-m">Confira seu e-mail</h1>
          <p className="entrar__sub">
            Se este CPF tiver cadastro com e-mail, o link para criar a nova senha chega em alguns minutos. Ele vale por 1 hora. Olhe também a caixa de spam.
          </p>
          <a className="botao botao--linha com-icone" href={whats} target="_blank" rel="noreferrer"><IconeWhatsapp /> Não recebeu? Fale com a recepção</a>
          <Link className="link-acao" to="/entrar">Voltar para entrar</Link>
        </div>
      ) : (
        <>
          <span className="rotulo-espacado cor-terracota">Área do aluno</span>
          <h1 className="display-m">Esqueci minha senha</h1>
          <p className="entrar__sub">Digite seu CPF. Vamos enviar um link para o e-mail do seu cadastro para você criar uma senha nova.</p>
          <form onSubmit={enviar} noValidate className="form">
            <label>
              CPF
              <input type="text" name="cpf" inputMode="numeric" autoComplete="username" placeholder="000.000.000-00" value={cpf}
                onChange={(e) => setCpf(mascaraCPF(e.target.value))} />
            </label>
            {verif.aviso && <p className="aviso-verificacao" role="status">{verif.aviso}</p>}
            {verif.caixa}
            {erro && <p className="erro" role="alert">{erro.msg}</p>}
            <button type="submit" className="botao botao--cheio" disabled={enviando}>{enviando ? (verif.ligada && !verif.token ? 'Confirmando que você não é um robô…' : 'Enviando…') : 'Enviar link'}</button>
          </form>
          <p className="entrar__ajuda"><Link to="/entrar">Lembrei a senha</Link></p>
        </>
      )}
    </Moldura>
  );
}

// ---------- Nova senha (link do e-mail: aluno ou equipe) ----------
export function NovaSenha() {
  const [params] = useSearchParams();
  const t = params.get('t') || '';
  const [info, setInfo] = useState(null);
  const [erroLink, setErroLink] = useState('');
  const [s1, setS1] = useState('');
  const [s2, setS2] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState(null);

  useEffect(() => {
    if (!t) {
      setErroLink('Link incompleto. Abra o link do e-mail de novo.');
      return;
    }
    api.verLinkSenha(t).then(setInfo).catch((e) => setErroLink(e.message));
  }, [t]);

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    const p = problemaSenha(s1);
    // o aviso marca o campo e leva até ele
    const falhar = (msg, nome) => { setErro(msg); apontarCampo(e.currentTarget, nome); };
    apontarCampo(e.currentTarget, '');
    if (p) return falhar(p, 'nova');
    if (s1 !== s2) return falhar('As senhas não conferem.', 'nova2');
    setEnviando(true);
    try {
      const r = await api.novaSenha(t, s1);
      setPronto(r.tipo);
    } catch (err) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const regras = [
    ['8 caracteres ou mais', s1.length >= 8],
    ['letras', /[A-Za-z]/.test(s1)],
    ['números', /\d/.test(s1)],
  ];

  return (
    <Moldura>
      {pronto ? (
        <div className="senha-ok" role="status">
          <Sol tamanho={48} className="cor-caramelo" />
          <h1 className="display-m">Senha criada</h1>
          <p className="entrar__sub">Tudo certo. Agora é só entrar com a senha nova.</p>
          <Link className="botao botao--cheio" to={pronto === 'equipe' ? '/bancada' : '/entrar'}>{pronto === 'equipe' ? 'Entrar na bancada' : 'Entrar'}</Link>
        </div>
      ) : erroLink ? (
        <div className="senha-ok">
          <Forma nome="sutileza" tamanho={56} cor="var(--terracota)" />
          <h1 className="display-m">{/incompleto/i.test(erroLink) ? 'Link incompleto' : /venc|expir/i.test(erroLink) ? 'Link expirado' : 'Link indisponível'}</h1>
          <p className="entrar__sub">{erroLink}</p>
          <Link className="botao botao--linha" to="/esqueci-senha">Pedir um novo link</Link>
          {/* o link vencido não diz de quem era: a equipe pede o novo pela tela de entrada da bancada (pelo e-mail, não pelo CPF) */}
          <Link className="link-acao" to="/bancada">É da equipe? Peça o link novo na bancada, em "Esqueci minha senha"</Link>
        </div>
      ) : !info ? (
        <div className="senha-ok" role="status">
          <Sol tamanho={30} className="girando cor-caramelo" />
          <p className="entrar__sub">Conferindo o link…</p>
        </div>
      ) : (
        <>
          <span className="rotulo-espacado cor-terracota">{info.tipo === 'equipe' ? 'Bancada Casa Âmbar' : 'Área do aluno'}</span>
          <h1 className="display-m">{info.convite ? 'Crie sua senha' : 'Nova senha'}</h1>
          <p className="entrar__sub">{info.nome ? `Olá, ${info.nome}. ` : ''}Escolha uma senha que você não usa em outros sites.</p>
          <form onSubmit={enviar} noValidate className="form">
            <label>
              Nova senha
              <CampoSenha name="nova" autoComplete="new-password" value={s1} onChange={(e) => setS1(e.target.value)} />
            </label>
            <ul className="regras-senha" aria-label="Requisitos da senha">
              {regras.map(([r, ok]) => <li key={r} className={ok ? 'ok' : ''}>{ok ? '✓' : '·'} {r}</li>)}
            </ul>
            <label>
              Repita a senha
              <CampoSenha name="nova2" autoComplete="new-password" value={s2} onChange={(e) => setS2(e.target.value)} />
              <ConfereSenha senha={s1} confirmacao={s2} regras={false} />
            </label>
            {erro && <p className="erro" role="alert">{erro}</p>}
            <button type="submit" className="botao botao--cheio" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar senha'}</button>
          </form>
        </>
      )}
    </Moldura>
  );
}

// ---------- Sair da lista de e-mails de campanha (link no rodapé do e-mail) ----------
export function Descadastrar() {
  const [params] = useSearchParams();
  const t = params.get('t') || '';
  const [estado, setEstado] = useState({ carregando: true });
  useEffect(() => {
    if (!/^[a-f0-9]{32}$/.test(t)) { setEstado({ erro: 'Este link não é válido.' }); return; }
    api.sairLista(t).then((r) => setEstado({ nome: r.nome })).catch((e) => setEstado({ erro: e.message }));
  }, [t]);
  return (
    <Moldura>
      <Sol tamanho={30} className={`cor-caramelo ${estado.carregando ? 'girando' : ''}`} />
      <h1 className="display-m">{estado.carregando ? 'Um momento…' : estado.erro ? 'Não deu certo' : 'Pronto'}</h1>
      {estado.erro && <p className="entrar__sub">{estado.erro} Se quiser, fale com a gente pelo WhatsApp.</p>}
      {estado.nome !== undefined && !estado.erro && (
        <p className="entrar__sub" role="status">{estado.nome ? `${estado.nome}, você` : 'Você'} não vai mais receber e-mails de campanhas da Casa Âmbar. Lembretes dos seus horários e avisos da sua conta continuam chegando.</p>
      )}
      <Link to="/" className="botao botao--linha">Voltar ao site</Link>
    </Moldura>
  );
}
