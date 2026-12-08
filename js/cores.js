// Cores usadas pelo JavaScript (gráficos, bolinhas, barras). As mesmas do tema em css/app.css (:root).

export const COR = {
  verde: '#5ee49a',         // = --green: recebido, positivo, reserva
  vermelho: '#ff7a7a',      // = --red: despesas, atrasos
  azul: '#6aa8ff',          // = --blue: investimentos
  ambar: '#f5c451',         // = --amber
  violeta: '#b18cff',       // = --violet
  turquesa: '#4fd1c5',
  laranja: '#ff9f6b',
  rosa: '#ff7ab6',
  cinza: '#a1a1aa',         // itens sem cor própria e transferências
  cinzaEscuro: '#52525b',   // "livre para uso" e investimento geral
  cinzaApagado: '#3f3f46',  // diária cancelada no calendário
  trilho: '#27272a',        // fundo vazio da barra de distribuição
  branco: '#e4e4e7',        // linha do saldo disponível
};

/** Cores que podem ser escolhidas para fontes de renda e categorias de distribuição */
export const PALETA = [COR.violeta, COR.azul, COR.verde, COR.ambar, COR.turquesa, COR.laranja, COR.rosa, COR.cinza];

/** Primeira cor da paleta que ainda não está em uso (ou a cor padrão, se todas estiverem) */
export const primeiraCorLivre = (coresEmUso, padrao) => PALETA.find(cor => !coresEmUso.includes(cor)) || padrao;
