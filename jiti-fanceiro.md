# Aplicativo Mobile — Controle de Diárias e Finanças Pessoais

Desenvolva um aplicativo mobile completo para gerenciar minhas diárias, rendimentos, despesas, agenda de trabalhos e planejamento financeiro pessoal.

O objetivo é ter controle total sobre meu dinheiro, mesmo tendo renda variável, organizar os pagamentos, construir uma reserva de emergência e investir regularmente.

## 1. Interface e design

Use o **Pierre Finance** como referência visual.

- Interface moderna, minimalista e premium.
- Tema escuro, com predominância de preto.
- Detalhes em cores discretas e boa hierarquia visual.
- Cards financeiros, gráficos e indicadores objetivos.
- Navegação simples e intuitiva.
- Experiência otimizada para telas de celulares.
- Evite excesso de elementos, animações e informações desnecessárias.

## 2. Controle de ganhos

Permita cadastrar diferentes fontes de renda:

- **Garçom:** trabalho por diária, somente quando tenho festas e eventos.
- **Entregas:** recebimento semanal.
- **Outras rendas:** possibilidade de cadastrar qualquer atividade.

Cada recebimento deve permitir informar:
- Valor.
- Data.
- Fonte de renda.
- Descrição.
- Status: recebido ou pendente.

Permita adicionar, editar e excluir lançamentos.

Diferencie dinheiro previsto de dinheiro efetivamente recebido.

## 3. Agenda de festas e trabalhos

Crie uma agenda integrada ao controle financeiro para organizar minhas festas e compromissos profissionais.

### Cadastro de eventos

Permita cadastrar:
- Nome ou descrição da festa.
- Data e horário.
- Local.
- Valor da diária.
- Observações.
- Status do evento: confirmado, realizado ou cancelado.

### Diária padrão do garçom

Deixe uma diária previamente cadastrada de **R$ 150,00**.

Regras:
- Ao cadastrar uma festa, preencher automaticamente a diária de R$ 150,00.
- Permitir alterar o valor padrão quando desejar.
- Permitir modificar o valor individual de cada festa sem alterar a configuração padrão.
- Permitir adicionar extras, como gorjetas, horas extras e outros adicionais.
- Calcular automaticamente o total da diária + extras.

Exemplo:
- Diária: R$ 150,00.
- Hora extra: R$ 30,00.
- Gorjeta: R$ 20,00.
- Total: R$ 200,00.

### Controle de pagamentos

Cada festa deve ter seu próprio controle de recebimento:

- Pendente: ainda não recebi.
- Parcial: recebi apenas uma parte.
- Pago: recebi o valor completo.

Permita registrar:
- Valor recebido.
- Data do recebimento.
- Valor restante.
- Histórico de pagamentos parciais.

### Calendário e acompanhamento

- Calendário mensal com os dias de trabalho.
- Lista de próximas festas.
- Histórico de festas realizadas.
- Identificação visual dos eventos pagos e pendentes.
- Avisos de trabalhos próximos e pagamentos atrasados.

### Integração financeira

Quando registrar um pagamento de uma festa, o sistema deve lançar automaticamente o valor recebido no controle de ganhos.

**Importante:** Não duplicar lançamentos. Pagamentos parciais devem registrar somente o valor efetivamente recebido, mantendo o restante pendente.

## 4. Controle de entregas e outras rendas

Como recebo pelas entregas semanalmente, crie uma área específica para esses ganhos.

Permita:
- Registrar valores recebidos por semana.
- Informar o período trabalhado.
- Registrar previsão de pagamento.
- Marcar como recebido ou pendente.
- Consultar histórico semanal e mensal.

As outras fontes de renda devem seguir o mesmo sistema, com categorias personalizadas.

## 5. Despesas fixas e variáveis

Permita cadastrar minhas despesas, como:

- Academia.
- Casa.
- Dinheiro destinado à minha mãe.
- Dízimo.
- Outras despesas personalizadas.

Cada despesa deve ter:
- Nome.
- Valor.
- Categoria.
- Vencimento.
- Frequência (mensal, semanal, anual ou única).
- Status: paga ou pendente.

Permita editar valores, excluir despesas e acompanhar os próximos vencimentos.

Despesas recorrentes devem gerar os próximos vencimentos automaticamente, sem duplicar cobranças.

## 6. Distribuição automática dos ganhos

Quero que o aplicativo me ajude a distribuir cada recebimento de maneira organizada.

Crie um sistema de separação por percentuais personalizáveis.

Exemplos:
- 10% para dízimo.
- 15% para outra finalidade.
- Percentual para reserva de emergência.
- Percentual para investimentos.

Requisitos:
- Permitir criar quantas categorias forem necessárias.
- Definir e alterar os percentuais individualmente.
- Ativar ou desativar cada categoria.
- Calcular automaticamente os valores de cada recebimento.
- Mostrar quanto separar e quanto sobra para utilização.

A distribuição deve acontecer quando um dinheiro for efetivamente recebido, nunca quando for apenas previsto.

Evite calcular duas vezes a separação de um mesmo recebimento.

## 7. Caixa de emergência

Crie uma área dedicada à construção da minha reserva financeira.

O aplicativo deve me incentivar a guardar dinheiro constantemente.

Funcionalidades:
- Definir uma meta de reserva.
- Sugerir uma meta baseada nas minhas despesas mensais.
- Recomendar uma reserva equivalente a 3 a 6 meses de despesas essenciais.
- Mostrar quanto já tenho guardado.
- Mostrar quanto falta para atingir a meta.
- Exibir uma barra de progresso.
- Sugerir quanto guardar de cada recebimento.
- Permitir depósitos e retiradas manuais.
- Manter histórico de movimentações.

**Prioridade:** Enquanto minha reserva não atingir a meta definida, o aplicativo deve sugerir priorizar a reserva de emergência antes de aumentar os aportes em investimentos.

## 8. Investimentos

Crie uma área para organizar meu dinheiro destinado a investimentos.

Funcionalidades:
- Definir uma meta mensal de investimentos.
- Configurar percentual automático dos recebimentos.
- Registrar aportes e retiradas.
- Cadastrar diferentes investimentos manualmente.
- Consultar total investido.
- Visualizar histórico de aportes.
- Acompanhar a evolução do patrimônio.

Não precisa conectar a corretoras, utilizar APIs externas ou executar operações financeiras. O objetivo é apenas organizar e acompanhar meus investimentos.

## 9. Dashboard financeiro

Crie uma tela inicial com visão geral da minha situação financeira.

Exiba:

- Saldo disponível.
- Total recebido no mês.
- Total de despesas.
- Total de pagamentos pendentes a receber.
- Total reservado.
- Valor acumulado na reserva de emergência.
- Total destinado a investimentos.
- Próximas festas e trabalhos.
- Próximas despesas.
- Contas atrasadas.

Inclua gráficos de:
- Ganhos e despesas.
- Evolução do saldo.
- Distribuição dos recebimentos.
- Evolução da reserva de emergência.
- Evolução dos investimentos.

Permita visualizar os dados semanalmente, mensalmente e anualmente.

## 10. Previsão financeira

Crie um sistema de previsão para estimar quanto terei disponível no final do mês.

Considere:
- Festas confirmadas e suas diárias.
- Entregas previstas.
- Outras rendas previstas.
- Despesas programadas.
- Percentuais de separação.
- Reserva de emergência.
- Investimentos.

Mostre separadamente:
- Saldo atual.
- Dinheiro previsto para receber.
- Despesas futuras.
- Valor previsto para reservas.
- Saldo estimado no final do mês.

Não contabilize valores previstos como dinheiro disponível.

## 11. Requisitos técnicos e desempenho

O aplicativo deve funcionar **localmente no dispositivo**, sem depender de servidores externos.

Requisitos:
- Banco de dados local para armazenar todas as informações.
- Funcionamento offline.
- Não exigir login ou cadastro em serviços externos.
- Não utilizar serviços em nuvem.
- Não utilizar APIs pagas.
- Baixo consumo de RAM, CPU e bateria.
- Evitar processos em segundo plano desnecessários.
- Evitar dependências e bibliotecas pesadas sem necessidade.
- Inicialização rápida e navegação fluida.
- Dados persistentes mesmo após fechar ou reiniciar o aplicativo.

Implemente backup e restauração local dos dados, preferencialmente por arquivo exportável.

## 12. Requisitos gerais

- Cadastro, edição e exclusão de registros.
- Filtros por período e categoria.
- Resumos semanais, mensais e anuais.
- Histórico completo de movimentações.
- Confirmação antes de excluir registros importantes.
- Formatação monetária em Real (R$).
- Datas no padrão brasileiro (DD/MM/AAAA).
- Interface responsiva e otimizada para celular.
- Código organizado, simples e de fácil manutenção.

## 13. Regras importantes de funcionamento

1. Nunca confundir dinheiro previsto com dinheiro recebido.
2. Não considerar pagamentos pendentes como saldo disponível.
3. Não duplicar ganhos ao registrar pagamentos de festas.
4. Pagamentos parciais devem atualizar somente o valor efetivamente recebido.
5. Percentuais devem ser calculados somente sobre recebimentos efetivados.
6. Não permitir que a distribuição automática ultrapasse 100% dos recebimentos.
7. Manter o histórico das alterações e movimentações financeiras.
8. Toda movimentação deve atualizar corretamente o dashboard.
9. Edições e exclusões devem atualizar os cálculos sem corromper o histórico.
10. A diária padrão de R$ 150,00 deve ser editável.

## 14. Orientações para desenvolvimento

Antes de começar:

1. Analise a estrutura do projeto e as tecnologias disponíveis.
2. Escolha uma arquitetura leve, adequada para aplicativo mobile e funcionamento offline.
3. Defina o banco de dados local e a estrutura das tabelas.
4. Organize as funcionalidades em módulos.
5. Implemente primeiro as funcionalidades essenciais e depois os gráficos e recursos complementares.

Não crie apenas telas demonstrativas ou dados fictícios. Todos os botões, formulários, cálculos, filtros e funcionalidades devem funcionar de verdade.

Evite refatorações desnecessárias, dependências pesadas e funcionalidades fora do escopo.

**Objetivo final:** Ter um aplicativo financeiro pessoal, rápido e leve, que me ajude a controlar minhas diárias de garçom, entregas e outras rendas, organizar minha agenda de festas, acompanhar pagamentos, pagar minhas despesas, construir uma reserva de emergência e investir meu dinheiro de maneira consistente.
