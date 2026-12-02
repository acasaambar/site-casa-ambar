import { useCallback, useEffect, useRef, useState } from 'react';
import { EXTERNOS } from '../externos.js';

// ============================================================
//  "NÃO SOU ROBÔ" (Cloudflare Turnstile)
//  Quase sempre invisível: só aparece uma caixinha para marcar quando a Cloudflare desconfia.
//  A confirmação vale uma vez só (e por 5 minutos): depois de cada envio ao servidor, chame renovar().
//  O botão de enviar não trava esperando a Cloudflare (dez/2026: em alguns aparelhos ela demorava muito e a pessoa
//  ficava parada em "Aguarde um instante"): esperar() aguarda a confirmação por até 20 s e o envio segue sozinho.
// ============================================================
export const VERIFICACAO_LIGADA = Boolean(EXTERNOS.turnstileSiteKey);
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let carregando = null;
function carregarTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!carregando) {
    carregando = new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = SCRIPT;
      s.async = true;
      s.onload = () => (window.turnstile ? ok(window.turnstile) : falha(new Error('sem turnstile')));
      s.onerror = () => { carregando = null; s.remove(); falha(new Error('não carregou')); };
      document.head.appendChild(s);
    });
  }
  return carregando;
}

// ativo = o formulário que precisa da verificação está na tela
export function useVerificacao(ativo = true) {
  const caixa = useRef(null);
  const id = useRef(null);
  const [token, setToken] = useState('');
  const [falhou, setFalhou] = useState(false);
  const [pedeClique, setPedeClique] = useState(false); // a Cloudflare quer que a pessoa marque a caixinha
  const atual = useRef('');
  const quemEspera = useRef([]);
  const guardar = useCallback((tk) => {
    atual.current = tk;
    setToken(tk);
    if (tk) { const fila = quemEspera.current; quemEspera.current = []; fila.forEach((f) => f(tk)); }
  }, []);
  const ligada = VERIFICACAO_LIGADA && ativo;

  useEffect(() => {
    if (!ligada) return undefined;
    let vivo = true;
    carregarTurnstile()
      .then((t) => {
        if (!vivo || !caixa.current) return;
        id.current = t.render(caixa.current, {
          sitekey: EXTERNOS.turnstileSiteKey,
          language: 'pt-br',
          theme: 'light',
          size: 'flexible',
          appearance: 'interaction-only',
          callback: (tk) => { guardar(tk); setFalhou(false); setPedeClique(false); },
          'expired-callback': () => guardar(''),
          'timeout-callback': () => guardar(''),
          'error-callback': () => { guardar(''); setFalhou(true); },
          'before-interactive-callback': () => setPedeClique(true),
          'after-interactive-callback': () => setPedeClique(false),
        });
      })
      .catch(() => { if (vivo) setFalhou(true); });
    return () => {
      vivo = false;
      if (id.current != null && window.turnstile) { try { window.turnstile.remove(id.current); } catch { /* já saiu */ } }
      id.current = null;
      guardar('');
    };
  }, [ligada, guardar]);

  // depois de cada envio: a confirmação usada não vale de novo
  const renovar = useCallback(() => {
    guardar('');
    if (id.current != null && window.turnstile) { try { window.turnstile.reset(id.current); } catch { /* ignora */ } }
  }, [guardar]);

  // espera a confirmação (até `ms`); devolve o token ou '' (o servidor decide: sem a chave secreta configurada, segue)
  const esperar = useCallback((ms = 20000) => {
    if (!ligada || atual.current) return Promise.resolve(atual.current);
    return new Promise((ok) => {
      const t = setTimeout(() => { quemEspera.current = quemEspera.current.filter((f) => f !== fim); ok(''); }, ms);
      const fim = (tk) => { clearTimeout(t); ok(tk); };
      quemEspera.current.push(fim);
    });
  }, [ligada]);

  // mensagem para mostrar quando ainda não dá para enviar ('' = pode enviar)
  const falta = !ligada || token ? ''
    : falhou ? 'Não conseguimos confirmar que você não é um robô. Recarregue a página e tente de novo (se continuar, fale com a gente no WhatsApp).'
      : 'Aguarde um instante: estamos confirmando que você não é um robô.';

  const aviso = ligada && !token && pedeClique ? 'Marque a caixinha abaixo para confirmar que você não é um robô.' : '';
  return { ligada, token, falta, falhou, aviso, esperar, renovar, caixa: ligada ? <div ref={caixa} className="verificacao" /> : null };
}
