// Abas da barra de baixo e quais o usuário escolheu mostrar (Minhas configurações → Abas do aplicativo).
// As escondidas ficam gravadas em settings.abasOcultas; abas novas aparecem para todos até serem escondidas.
// Esconder uma aba não apaga nada: a tela continua existindo e os dados continuam nos cálculos.
import { configuracoes } from '../dados/estado.js';

/** tela: nome no endereço (#/tela); fixa: não pode ser escondida */
export const ABAS = [
  { tela: 'inicio', icone: 'inicio', rotulo: 'Início', descricao: 'Resumo do seu dinheiro', fixa: true },
  { tela: 'agenda', icone: 'calendario', rotulo: 'Agenda', descricao: 'Seus dias de trabalho e os de quem trabalha para você' },
  { tela: 'ganhos', icone: 'entrada', rotulo: 'Ganhos', descricao: 'O que você recebeu e ainda vai receber' },
  { tela: 'despesas', icone: 'saida', rotulo: 'Despesas', descricao: 'Contas e gastos' },
  { tela: 'diaristas', icone: 'pessoas', rotulo: 'Diaristas', descricao: 'Gerenciar Diárias: quem trabalha para você por dia' },
  { tela: 'calculadora', icone: 'calculadora', rotulo: 'Calcular', descricao: 'Calculadora Financeira: contas, histórico e seus números' },
  { tela: 'mais', icone: 'mais', rotulo: 'Mais', descricao: 'Previsão, reserva, investimentos e extrato' },
];

export const abasOcultas = () => configuracoes()?.abasOcultas || [];
/** A aba aparece na barra de baixo? (telas que não são abas contam como visíveis) */
export const abaVisivel = tela => ABAS.find(aba => aba.tela === tela)?.fixa || !abasOcultas().includes(tela);
export const abasVisiveis = () => ABAS.filter(aba => abaVisivel(aba.tela));
