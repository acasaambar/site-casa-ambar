import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Sol, IconeWhatsapp } from '../components/Marca.jsx';
import { CONFIG } from '../config.js';
import FichaSaude from './FichaSaude.jsx';
import Contrato from '../components/Contrato.jsx';
import { Carregando } from './Aulas.jsx';

// Link de assinatura que a recepção manda pelo WhatsApp (#/assinar/<id>.<assinatura>), para quem contratou Yoga ou Pilates no balcão.
// Sem senha: a pessoa assina a ficha de saúde e/ou o contrato do plano, como no site (nome completo + desenho no quadro).
const dataBR = (t) => { const [a, m, d] = String(t || '').slice(0, 10).split('-'); return d ? `${d}/${m}/${a}` : ''; };

export default function Assinar() {
  const { t } = useParams();
  const [x, setX] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    api.verAssinatura(t).then(setX).catch((e) => setErro(e.message));
  }, [t]);

  useEffect(() => {
    document.title = 'Assinatura · Casa Âmbar';
    return () => { document.title = 'Casa Âmbar'; };
  }, []);

  const whats = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent('Olá! Recebi o link para assinar a ficha/contrato e preciso de ajuda.')}`;
  const avancou = (r) => { setX(r); window.scrollTo({ top: 0 }); };

  if (erro) {
    return (
      <main className="app">
        <div className="largura app__corpo">
          <div className="ficha-ok">
            <Sol tamanho={46} className="cor-caramelo" />
            <h1 className="display-m">Link indisponível</h1>
            <p>{erro}</p>
            <a className="botao botao--linha com-icone" href={whats} target="_blank" rel="noreferrer"><IconeWhatsapp /> Falar no WhatsApp</a>
          </div>
        </div>
      </main>
    );
  }
  if (!x) return <main className="app"><div className="largura app__corpo"><Carregando /></div></main>;

  if (x.concluido) {
    return (
      <main className="app">
        <div className="largura app__corpo">
          <div className="ficha-ok">
            <Sol tamanho={54} className="cor-caramelo girando-lento" />
            <h1 className="display-m">Tudo assinado</h1>
            <p>Obrigado, {x.primeiroNome}. Recebemos {x.oQue}. Os documentos ficam guardados com cuidado e só a equipe da Casa Âmbar tem acesso.</p>
            {/contrato/.test(x.oQue || '') && <p className="dica-campo">A cópia do contrato assinado vai para o seu e-mail.</p>}
            <a className="botao botao--linha com-icone" href={whats} target="_blank" rel="noreferrer"><IconeWhatsapp /> Dúvidas? Fale com a gente</a>
          </div>
        </div>
      </main>
    );
  }

  const fazFicha = x.ficha && !x.ficha.feita;
  const etapas = [x.ficha && 'Ficha de saúde', x.contrato && 'Contrato'].filter(Boolean);
  const etapa = fazFicha ? 1 : etapas.length;
  const rotulo = etapas.length > 1 ? `Etapa ${etapa} de ${etapas.length}` : 'Assinatura';

  return (
    <main className="app assinar">
      {fazFicha ? (
        <FichaSaude
          embutida
          rotulo={rotulo}
          motivo={`Olá, ${x.primeiroNome}! A Casa Âmbar pediu sua assinatura${x.contrato ? ' na ficha de saúde e, depois, no contrato do plano' : ' na ficha de saúde'}. O link vale até ${dataBR(x.expira)}.`}
          externo={{
            nome: x.nome,
            anterior: x.ficha.anterior,
            salvar: (ficha, assinaturaNome, assinatura) => api.assinarPeloLink(t, 'ficha', { ficha, assinaturaNome, assinatura }),
          }}
          aoConcluir={avancou}
        />
      ) : x.contrato && !x.contrato.feito ? (
        <Contrato
          plano={x.contrato.plano}
          dados={x.contrato}
          salvar={(d) => api.assinarPeloLink(t, 'contrato', { ...d, aceito: true })}
          aoAssinar={avancou}
        />
      ) : <div className="largura app__corpo"><Carregando /></div>}
    </main>
  );
}
