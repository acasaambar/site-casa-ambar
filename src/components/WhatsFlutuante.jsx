import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CONFIG } from '../config.js';
import { IconeWhatsapp } from './Marca.jsx';

// Botão do WhatsApp fixo no canto inferior direito
export default function WhatsFlutuante() {
  const { pathname } = useLocation();
  const [visivel, setVisivel] = useState(false);

  // aparece com um leve atraso, para não competir com a abertura do site
  useEffect(() => {
    const t = setTimeout(() => setVisivel(true), 900);
    return () => clearTimeout(t);
  }, []);

  // rodapé na tela: o botão some (o rodapé já tem o WhatsApp, e o botão cobria os links e a assinatura)
  const [noRodape, setNoRodape] = useState(false);
  useEffect(() => {
    const rodape = document.querySelector('footer.rodape');
    if (!rodape || typeof IntersectionObserver === 'undefined') return undefined;
    const obs = new IntersectionObserver(([e]) => setNoRodape(e.isIntersecting), { threshold: 0.05 });
    obs.observe(rodape);
    return () => obs.disconnect();
  }, [pathname]);

  // na tela de reserva existe a barra de confirmar embaixo: o botão sobe
  const elevado = pathname.startsWith('/aula/');
  // área do aluno: no tablet e no celular o botão some (cobria tapetes, botões e campos);
  // o WhatsApp continua no rodapé, em Meu plano e em Minha conta
  const naArea = elevado || ['/aulas', '/minhas-reservas', '/ficha-saude', '/meu-plano', '/minha-conta'].includes(pathname);
  // telas de entrar e de senha: no celular ele cobria a mensagem de erro
  const noFormulario = ['/entrar', '/esqueci-senha', '/nova-senha', '/descadastrar'].includes(pathname) || pathname.startsWith('/confirmar');
  const texto = encodeURIComponent('Olá, Casa Âmbar! Vim pelo site e gostaria de mais informações.');

  return (
    <aside aria-label="Atendimento por WhatsApp">
      <a
        className={`whats ${visivel ? 'whats--visivel' : ''} ${elevado ? 'whats--elevado' : ''} ${naArea ? 'whats--area' : ''} ${noFormulario ? 'whats--form' : ''} ${noRodape ? 'whats--rodape' : ''}`}
        href={`https://wa.me/${CONFIG.whatsapp}?text=${texto}`}
        target="_blank"
        rel="noreferrer"
        aria-label={`Conversar no WhatsApp ${CONFIG.telefone}`}
        tabIndex={noRodape ? -1 : undefined}
      >
        <span className="whats__rotulo">Fale com a gente</span>
        <span className="whats__botao">
          <span className="whats__onda" aria-hidden="true" />
          <IconeWhatsapp tamanho={28} />
        </span>
      </a>
    </aside>
  );
}
