# Jiti Financeiro

Aplicativo pessoal de finanças para qualquer tipo de trabalhador: quem recebe por diária, salário, entregas, vendas, serviços ou qualquer outra renda. Controla os ganhos (recebidos e a receber), a agenda de diárias, as despesas, a reserva de emergência e os investimentos. Também controla quem trabalha por dia **para** o usuário (pedreiro, ajudante, pintor, diarista…): os dias de cada um e quanto falta pagar.

- **Feito para ser simples:** botões grandes, palavras do dia a dia e nada de menus complicados, para quem não tem costume com aplicativos.
- **Nada vem cadastrado.** Não há profissão, fonte de renda nem categoria de despesa pré-definida: cada pessoa cadastra as suas em **Mais → Minhas configurações**. Na primeira abertura, a tela inicial mostra os primeiros passos.
- **Recebi e Gastei no início:** logo abaixo do saldo ficam os botões **Recebi** (anota um ganho) e **Gastei** (anota um gasto). Os primeiros passos perguntam primeiro **quanto você tem hoje** (o app acerta o saldo para bater com o dinheiro da carteira e do banco) e depois levam ao primeiro ganho. Fontes de renda e categorias são pedidas só quando fazem falta.
- **Gasto já sai do saldo:** uma despesa nova vem como gasto feito agora (**Já paguei** marcado, não se repete). Conta que volta todo mês, como aluguel ou luz, é escolhida em **Mais detalhes → Essa conta se repete?**. Com a data no futuro, **Já paguei** se desmarca sozinho.

- Funciona **offline**, sem login e sem nuvem. A internet só é usada pelo APK para procurar uma versão nova do app no GitHub.
- Os dados ficam **só no aparelho** (banco local IndexedDB).
- Não usa nenhuma biblioteca externa: é HTML, CSS e JavaScript puro, por isso é leve e abre rápido.
- É instalável na tela inicial do celular (PWA) e abre em tela cheia, como um app.

## Gerenciar Diárias (quem trabalha para você)

A aba **Diaristas** abre a tela **Gerenciar Diárias**:

- **Marcar diária:** escreva o nome da pessoa ou toque nela se já trabalhou antes. Toque no que ela faz (Pedreiro, Ajudante, Pintor, Eletricista, Encanador, Diarista, Empregada doméstica) ou escreva outra função. Informe quanto ela ganha por dia e toque nos dias do calendário; dá para escolher vários dias de uma vez. O total aparece embaixo antes de salvar. Os dias em que a pessoa já está marcada aparecem com um ponto e não são marcados de novo.
- **Diária padrão:** o valor por dia vem preenchido com a diária padrão da pessoa. Para mudar só esses dias, basta trocar o valor. Para passar a usar o valor novo nas próximas vezes, marque **Usar este valor como diária padrão**.
- **Mais detalhes (opcional):** o formulário mostra só o essencial. Um toque em **Mais detalhes** abre os mesmos campos da diária própria: descrição, horário, local, valores extras com o motivo (**+ Hora extra**, **+ Adicional**, **+ Outro valor**), status (Confirmada, Realizada ou Cancelada), previsão de pagamento e observações. **Já paguei** fica sempre à vista.
- **A tela mostra** quem trabalha hoje (com o botão **Paguei**), quem já trabalhou e falta pagar, os próximos dias (Amanhã, Próximos 7 dias, Mais adiante), as pessoas e os últimos pagamentos.
- **Tocar num dia** abre o dia com tudo o que foi informado: descrição, dia e horário, local, status, diária, cada extra com o motivo, total, pagamento e observações. Ali ficam as opções Paguei, Mudar e Apagar dia. **Tocar numa pessoa** mostra todos os dias dela e o botão **Paguei tudo**.
- **Situação de cada dia:** **Agendado** (o dia ainda não chegou), **A pagar** (já trabalhou e não recebeu), **Atrasado** (a previsão de pagamento passou), **Pago** ou **Cancelada** (valor riscado, nada a pagar).
- **Planilha do mês:** mostra quanto deu o mês, quanto já foi pago, quanto falta pagar do trabalho já feito e quanto ainda vai pagar dos dias agendados, por pessoa. **Baixar planilha** salva um arquivo que abre no Excel e no Google Planilhas. **Enviar pelo WhatsApp, e-mail…** abre o compartilhar do celular. A planilha começa com o resumo do mês, depois tem um dia por linha (data, pessoa, o que faz, descrição, horário, local, diária, extras e motivo, total, **Trabalho feito?**, **Pago?**, previsão de pagamento e observações) e termina com o resumo de cada pessoa.
- **Na agenda:** os dias aparecem sozinhos com quem trabalha, a função e o valor a pagar. No calendário, a cor violeta marca os dias com diaristas. O **+ Diária** da agenda pergunta se é um trabalho seu ou alguém que vai trabalhar para você.
- **No início:** o bloco "Trabalham para você hoje" e o aviso **Diária a pagar** para quem já trabalhou e ainda não recebeu.

## Calculadora Financeira

A aba **Calcular** é uma calculadora ligada ao seu dinheiro:

- **Teclado grande** com números, `00`, vírgula, `+ − × ÷`, porcentagem, apagar (⌫) e limpar (C). Dá para fazer várias operações numa conta só. A conta inteira aparece no visor, e o resultado aparece enquanto você digita. Multiplicação e divisão são feitas antes da soma e da subtração (150 + 200 × 3 = 750).
- **Porcentagem** como nas calculadoras de bolso: 200 + 10% = 220, 750 − 10% = 675 e 200 × 15% = 30. Os resultados são em reais, com 2 casas.
- **No computador** também funciona pelo teclado: números, `+ - * /`, `%`, vírgula ou ponto, Enter (igual), Backspace (apagar) e Esc (limpar).
- **Seus números:** saldo disponível (o mesmo do início), a receber (trabalho já feito), futuro (trabalhos agendados) e, no período escolhido (dia, semana, mês ou ano), recebido, gasto e quanto sobrou (recebido − gasto). Eles se atualizam sozinhos quando um ganho, despesa ou diária é criado, mudado ou apagado. **Tocar num número** coloca o valor na conta.
- **Histórico:** todo cálculo com uma operação é guardado ao tocar em **=**, com data e hora, separado por dia, semana ou mês. Tem busca (valor, conta ou anotação) e filtros (Tudo, Hoje, 7 dias, 30 dias). **Usar** coloca o resultado na conta. Tocar num cálculo abre as opções: usar o resultado, refazer a conta, copiar, escrever uma anotação ou apagar (com confirmação).
- **Movimentações:** os ganhos e gastos do período (recebidos, a receber, agendados, pagos e a pagar), com busca e filtros por situação e categoria, separados por dia, semana ou mês, com o total de entradas, saídas e o resultado. Tocar numa linha coloca o valor na conta (gasto entra subtraindo). **Somar na calculadora** monta a conta com todos os valores filtrados.
- **⋮ (opções):** **Limpar cache da calculadora** zera a conta em andamento, a busca e os filtros, sem apagar o histórico nem nenhum dado financeiro. **Apagar todo o histórico** apaga só os cálculos guardados, depois de confirmar; ganhos, despesas e diárias não mudam.
- No celular, a calculadora fica no alto da tela; no computador, fica à esquerda, sempre à vista, com os números, o histórico e as movimentações ao lado.

## Escolher as abas

Em **Minhas configurações → Abas do aplicativo**, cada aba tem um botão para mostrar ou esconder: Agenda, Ganhos, Despesas, Gerenciar Diárias (aba Diaristas), Calculadora Financeira (aba Calcular) e Mais. O Início sempre aparece. Esconder uma aba não apaga nada: ela continua em **Mais → Abas escondidas**.

## Esconder os valores (olhinho)

Como nos apps de banco, o **olhinho** ao lado do "Saldo disponível" (e no alto das abas Agenda, Ganhos, Despesas, Diaristas, Calcular e Mais) esconde todos os valores das telas: saldos, ganhos, despesas, diárias, gráficos. Eles aparecem como **R$ ••••**. Tocar de novo mostra os valores.

- A escolha fica guardada no aparelho e continua valendo quando o app é aberto de novo.
- O que a pessoa abre de propósito (formulários, detalhes, pagamentos) continua mostrando os valores, para conferir e editar.
- Nada muda nos dados: o registro de alterações e o backup guardam os valores reais.
- Na Calculadora Financeira, o visor e o histórico continuam mostrando os números, porque são as contas que a própria pessoa digita. Os cartões de "Seus números" e as movimentações ficam escondidos.

## Como usar no celular

O app precisa ser aberto uma vez por um endereço `https://` (ou `localhost`). Depois de instalado, funciona sem internet.

1. Publique a pasta num hospedeiro de arquivos estáticos gratuito, por exemplo o **GitHub Pages** (repositório → Settings → Pages). Esse serviço só entrega os arquivos do app. Seus dados financeiros **não** vão para lá: ficam no celular.
2. No celular, abra o endereço no **Chrome**.
3. No menu ⋮, toque em **Instalar app** (ou **Adicionar à tela inicial**).

## APK para Android

A pasta `android/` gera um APK com o app inteiro dentro. Ele funciona sem servidor e sem internet; com internet, ele também avisa quando sai uma versão nova (veja **Atualizações**).

```bash
bash android/compilar.sh             # gera android/build/jiti-financeiro.apk
bash android/compilar.sh --instalar  # gera e instala no celular conectado por USB (adb)
```

- **Requisitos:** JDK 17 e Android SDK (build-tools 34 + platform 34). O script os procura em `JAVA_HOME` e `ANDROID_HOME`; se não achar, usa `E:\Dev`.
- **Chave de assinatura:** a primeira compilação cria `android/jiti.keystore`. **Guarde esse arquivo.** Sem ele não é possível atualizar o app instalado; seria preciso desinstalar, e isso apaga os dados do celular.
- **Versão:** o número vem de `js/versao.js` (`VERSAO_DO_APP`). O mesmo número é o que o atualizador compara com o GitHub.
- **Atualizar:** é só compilar e instalar de novo. Os dados continuam no celular.
- **Ícone do APK:** fica em `android/res/mipmap-xxxhdpi` (`ic_launcher.png` para Android 7 e `ic_launcher_frente.png`, a frente do ícone adaptável do Android 8+, com fundo `#31302E`).
- **Backup no APK:** Exportar salva em Downloads; Compartilhar abre a janela de envio do Android.
- **Lembretes das diárias:** o APK avisa no celular antes de cada diária confirmada, mesmo com o app fechado. Por padrão o aviso chega 2 horas antes e também na véspera, às 19h. Diárias sem horário são lembradas às 7h do dia. Tocar no aviso abre a diária. Tudo isso se ajusta em **Minhas configurações → Lembretes das diárias**, que também tem um botão para enviar um lembrete de teste.
  - Na primeira vez, o Android 13 ou mais novo pergunta se o app pode mostrar notificações.
  - Os lembretes são refeitos sozinhos quando o celular reinicia ou o app é atualizado.
  - Em alguns celulares, como os Xiaomi, é preciso permitir o **início automático** do app e tirar a economia de bateria dele. Sem isso, o sistema pode segurar os avisos.
  - Permissões usadas: notificações, alarmes exatos, iniciar com o celular e internet (só para procurar atualizações).

## Atualizações

O APK procura sozinho uma versão nova na última release do GitHub (`elias-henrique/jiti-financeiro`, que precisa continuar **público** para o app conseguir ver as versões sem login):

- Procura ao abrir o app e ao voltar para ele, no máximo a cada 6 horas, e só se houver internet. Sem internet, nada muda.
- Quando a versão publicada é mais nova que a instalada, o início mostra **Nova atualização disponível** com o botão **Atualizar agora**, que baixa o APK novo pelo navegador do celular. A aba Mais ganha um ponto verde.
- Em **Mais → Atualização do app** aparecem a versão instalada, o botão **Procurar atualização**, os 3 passos para instalar e o que mudou (o texto da release).
- O APK novo é assinado com a mesma chave (`android/jiti.keystore`), então a instalação atualiza o app e mantém os dados.
- No navegador (PWA) o atualizador não aparece: lá o service worker já traz a versão nova sozinho.

### Publicar uma versão nova

1. Aumente `VERSAO_DO_APP` em `js/versao.js` (por exemplo, `1.3.0`) e a `VERSAO` do `sw.js`.
2. Gere o APK: `bash android/compilar.sh`.
3. No GitHub, crie uma release com a etiqueta `v1.3.0` e anexe o APK (o nome do arquivo precisa terminar em `.apk`). O texto da release aparece no app como "O que mudou".

Quem tem o app instalado recebe o aviso na próxima vez que abrir com internet. Versões do APK anteriores à 1.2.0 não têm o atualizador: elas precisam receber a 1.2.0 uma vez, à mão.

## Como rodar no computador

```bash
python -m http.server 8080
```

Depois abra http://localhost:8080.

## Backup

Em **Mais → Minhas configurações → Cópia de segurança (backup)**:

- **Exportar** baixa um arquivo `.json` com todos os dados.
- **Compartilhar** envia o arquivo, por exemplo para o Drive ou o WhatsApp.
- **Restaurar** substitui os dados atuais pelos de um arquivo de backup. Backups de versões antigas do app também podem ser restaurados: eles são convertidos ao carregar.

Faça backups com frequência: se você limpar os dados do navegador ou trocar de celular, os dados se perdem sem um backup.

## Estrutura

```
index.html, manifest.webmanifest, sw.js   app, instalação e cache offline
icons/                 logo e ícones da abelha: 192 e 512 px, maskable (fundo cheio, para o
                       celular recortar) e jiti-financeiro-favicon.png, o ícone da aba do
                       navegador
css/app.css            tema escuro (preto e branco)
js/app.js              inicialização e navegação entre as telas (#/tela/parâmetro)
js/utilidades.js       dinheiro, datas, períodos e textos
js/cores.js            cores usadas pelo JavaScript (as mesmas do tema)
js/celular.js          ponte com o APK (window.JitiAndroid): envia os lembretes ao Android
js/versao.js           versão do app (a mesma do APK)
js/atualizacao.js      atualizador do APK: procura a última release no GitHub

js/dados/              guarda e lê os dados
  banco.js             banco local (tabelas no IndexedDB)
  estado.js            dados em memória, gravação em transação e registro de alterações

js/financas/           regras e cálculos, sem nada de tela
  fontes.js            fontes de renda (as "por diária" aparecem na agenda)
  categorias.js        categorias de despesa
  distribuicao.js      divisão de cada recebimento entre as categorias
  saldos.js            saldos das contas, fluxos do período, histórico e extrato
  eventos.js           diárias da agenda e seus pagamentos
  agenda.js            quando cada diária acontece (hoje, em breve, amanhã…) e a lista de lembretes
  despesas.js          recorrência e geração das cobranças
  diaristas.js         quem trabalha para o usuário: pessoas, dias, situação de cada dia, o que falta pagar
  planilhas.js         planilha do mês dos diaristas (arquivo CSV para Excel e Google Planilhas)
  previsao.js          valores a receber, avisos e previsão do mês
  metas.js             reserva de emergência e investimentos
  calculadora.js       motor da calculadora: teclas, conta, porcentagem, resultado em centavos
  lancamentos.js       números e movimentações que a calculadora mostra
  index.js             reúne tudo acima num só import

js/interface/          peças reutilizadas pelas telas
  icones.js            ícones em SVG
  abas.js              abas da barra de baixo e quais estão escondidas
  privacidade.js       olhinho: esconder e mostrar os valores
  acoes.js             cliques e mudanças (data-acao, data-ao-mudar)
  folhas.js            folhas que sobem de baixo, confirmação e aviso
  componentes.js       campos, cartões, valores extras, seletor de período
  arquivos.js          salvar ou compartilhar um arquivo (backup, planilha) no APK e no navegador
  graficos.js          gráficos em SVG
  index.js             reúne tudo acima num só import

js/telas/              uma tela por arquivo (início, agenda, evento, ganhos, despesas,
                       diaristas, reserva, investimentos, distribuição, extrato, fontes,
                       categorias, configurações, atualização, calculadora…)
tests/                 testes automatizados (abrir em um navegador com perfil limpo):
  test.html            regras financeiras
  ui-test.html         interface: clica, preenche e confere o resultado no banco
  atualizacao-test.html  dados de quem já usava a versão anterior continuam intactos
```

### Nomes no código

Funções, variáveis, arquivos, telas e ações estão em português, com nomes por extenso (`saldos`, `previsaoDoMes`, `abrirFormularioDeDespesa`, `data-acao="despesas-nova"`).

A exceção são os **nomes gravados no banco** (tabelas e campos, como `incomes`, `sourceId`, `venc`, `pagoEm`) e o formato do arquivo de backup. Eles continuam como estavam para que os dados já salvos nos celulares e os backups antigos continuem funcionando. Mudar esses nomes exigiria uma migração dos dados.

O banco não usa índices do IndexedDB: tudo é carregado para a memória ao abrir o app. Consultas frequentes usam índices em memória, como os pagamentos agrupados por diária em `financas/eventos.js`, que são refeitos a cada alteração.

### Tabelas

| Tabela | Conteúdo |
|---|---|
| `settings` | saldo inicial, metas, data do último backup, ajustes dos lembretes (`lembretes`), abas escondidas (`abasOcultas`) |
| `sources` | fontes de renda cadastradas pelo usuário: nome, cor, ordem; as **por diária** têm diária padrão e aparecem na agenda |
| `categories` | categorias de despesa cadastradas pelo usuário: nome, cor, ordem (banco versão 2) |
| `events` | diárias da agenda: fonte (`sourceId`), data, horário, local, diária, extras, status, previsão de pagamento (`previsto`) |
| `incomes` | ganhos recebidos ou a receber (com `previsto` opcional); os pagamentos de diárias guardam o `eventId` |
| `allocations` | partes separadas de cada recebimento (percentual e destino) |
| `expenses` | cadastro das despesas e da recorrência; `categoriaId` aponta para `categories` |
| `bills` | vencimentos gerados a partir das despesas (pendente ou paga), com o `categoriaId` da despesa |
| `moves` | depósitos, retiradas, aportes, resgates e rendimentos |
| `investments` | investimentos cadastrados |
| `workers` | pessoas que trabalham por dia para o usuário: nome, função, diária (banco versão 3) |
| `workdays` | dias de trabalho dessas pessoas: `workerId`, data, função, `valor` (o **total** do dia: diária + extras), `status` (`aPagar` ou `pago`), `pagoEm` (banco versão 3). Opcionais: `diaria`, `extras` (`[{ desc, valor }]`, `desc` é o motivo), `descricao`, `hora`, `local`, `andamento` (`confirmado`, `realizado` ou `cancelado`), `previsto` (previsão de pagamento) e `obs`. Dias marcados antes desses campos não os têm: a diária é o próprio valor |
| `calculos` | histórico da Calculadora Financeira: a conta (`pedacos` e `expressao`), o `resultado` em centavos, a anotação (`nota`) e `criadoEm` (banco versão 4) |
| `audit` | registro de alterações |

### Regras principais

- **Saldo disponível** = saldo inicial + recebimentos efetivados − valores separados − despesas pagas − diárias pagas a diaristas ± movimentações. Valores previstos e pendentes nunca entram.
- **Diárias de quem trabalha para o usuário**: só saem do saldo quando o usuário toca em **Paguei** (data do pagamento em `pagoEm`). Entram nas despesas do período pelo dia trabalhado, no extrato como saída, na previsão do mês (as não pagas até o fim do mês; com previsão de pagamento, vale a data prevista) e no aviso **Diária a pagar** (um aviso por pessoa: dias até ontem sem previsão, ou com a previsão vencida; o aviso fica vermelho quando a previsão passou). Um dia **cancelado** e não pago não conta em nada disso; se já tinha sido pago, o pagamento continua nas despesas. Um dia marcado como **realizado** antes da data já entra em "falta pagar". Apagar uma pessoa apaga os dias não pagos; se ela tiver dias pagos, fica marcada como excluída (`excluido: true`) e o histórico continua.
- **Calculadora Financeira**: o histórico fica no banco (tabela `calculos`) e entra no backup. A conta em andamento e os filtros ficam só no aparelho (`localStorage`, chave `jiti-calculadora`): é o "cache da calculadora". Cálculos não mexem em nenhum saldo. Salvar um cálculo não entra no registro de alterações; apagar um cálculo ou o histórico inteiro, sim.
- **Agendada**: diária marcada para depois de hoje que ainda não aconteceu. Ela não entra no **A receber** (no início, em Ganhos e na agenda aparece à parte, como "agendado"), só na previsão do mês. No dia do trabalho, ou se for marcada como realizada, passa a **a receber**. O mesmo vale para os diaristas: um dia futuro fica "Agendado" e só vira "A pagar" quando chega.
- **A receber e atrasado**: dinheiro ainda não recebido fica como **a receber**, nunca atrasado por conta própria. Só fica **atrasado** quando o usuário informou uma previsão de pagamento e essa data já passou. Ao confirmar o recebimento ("Recebi"), passa a **recebido**.
- **Fontes de renda e categorias de despesa**: criadas, editadas, excluídas e ordenadas pelo próprio usuário. Nomes repetidos não são aceitos. Excluir uma fonte ou categoria que já tem lançamentos não apaga nada: ela some das opções (`excluido: true`), mas os lançamentos antigos continuam mostrando o nome. Sem lançamentos, ela é apagada de verdade.
- **Fontes por diária**: cada uma tem diária padrão própria. Uma nova diária na agenda já vem com o valor padrão da fonte escolhida.
- **Agenda em destaque**: o início mostra a próxima diária num cartão com quanto falta, seguida das próximas. Ela fica em âmbar quando falta 3 horas ou menos. A aba Agenda mostra quantas diárias há hoje, ou um ponto se houver amanhã. A lista de próximas é separada em Hoje, Amanhã, Próximos 7 dias e Mais adiante. Diárias que já passaram e continuam "confirmadas" aparecem com a pergunta "Ela aconteceu?" e os botões **Aconteceu** e **Não aconteceu**. As telas com horário são atualizadas a cada minuto.
- **Lembretes no celular** (APK): o app calcula a lista em `financas/agenda.js` e a envia ao Android sempre que algo muda. A lista inclui só as diárias confirmadas dos próximos 45 dias, no máximo 60 avisos. O Android agenda cada aviso como um alarme (`android/src/.../Lembretes.java`).
- **Diárias da agenda**: cada pagamento vira **um** lançamento de ganho ligado à diária. A situação (pendente, parcial ou pago) e o restante são calculados a partir desses lançamentos, então nada é contado duas vezes.
- **Separar parte dos ganhos** (opcional): é calculada uma única vez, quando o dinheiro é recebido, e fica gravada no próprio lançamento. Se você editar um recebimento antigo, ele mantém os percentuais da época. A soma das categorias ativas nunca passa de 100%.
- **Despesas recorrentes**: o app gera as cobranças até o fim do mês seguinte, com uma identificação única por despesa e data. Assim não há duplicatas, e uma cobrança excluída não volta.

### Dados de versões anteriores

Ao abrir, o app converte sozinho os dados antigos, sem apagar nada (`atualizarDadosAntigos` em `js/dados/estado.js`). Isso também vale para backups antigos restaurados:

- As fontes e a separação que a versão antiga criava sozinha continuam para quem já usava o app. A pessoa pode excluí-las se não usar.
- As categorias de despesa, que eram texto livre, viram registros em `categories`. O mesmo nome, sem diferenciar maiúsculas, vira uma única categoria.
- Diárias antigas sem fonte ficam ligadas à fonte por diária em que já apareciam.

### Ao publicar uma atualização

Aumente `VERSAO` em `sw.js` e, se criar um arquivo novo, inclua-o na lista `ARQUIVOS`. No navegador, a versão nova é baixada e o app recarrega sozinho uma vez. Para o APK, veja **Publicar uma versão nova**.
