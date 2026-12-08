# Jiti Financeiro

Aplicativo pessoal de finanças para qualquer tipo de trabalhador: quem recebe por diária, salário, entregas, vendas, serviços ou qualquer outra renda. Controla os ganhos (recebidos e a receber), a agenda de diárias, as despesas, a reserva de emergência e os investimentos.

- **Nada vem cadastrado.** Não há profissão, fonte de renda nem categoria de despesa pré-definida: cada pessoa cadastra as suas em **Mais → Minhas configurações**. Na primeira abertura, a tela inicial mostra os primeiros passos.

- Funciona **offline**, sem login, sem nuvem e sem APIs.
- Os dados ficam **só no aparelho** (banco local IndexedDB).
- Não usa nenhuma biblioteca externa: é HTML, CSS e JavaScript puro, por isso é leve e abre rápido.
- É instalável na tela inicial do celular (PWA) e abre em tela cheia, como um app.

## Como usar no celular

O app precisa ser aberto uma vez por um endereço `https://` (ou `localhost`). Depois de instalado, funciona sem internet.

1. Publique a pasta num hospedeiro de arquivos estáticos gratuito, por exemplo o **GitHub Pages** (repositório → Settings → Pages). Esse serviço só entrega os arquivos do app. Seus dados financeiros **não** vão para lá: ficam no celular.
2. No celular, abra o endereço no **Chrome**.
3. No menu ⋮, toque em **Instalar app** (ou **Adicionar à tela inicial**).

## APK para Android

A pasta `android/` gera um APK com o app inteiro dentro. Ele funciona sem servidor e sem internet: nem pede a permissão de internet.

```bash
bash android/compilar.sh             # gera android/build/jiti-financeiro.apk
bash android/compilar.sh --instalar  # gera e instala no celular conectado por USB (adb)
```

- **Requisitos:** JDK 17 e Android SDK (build-tools 34 + platform 34). O script os procura em `JAVA_HOME` e `ANDROID_HOME`; se não achar, usa `E:\Dev`.
- **Chave de assinatura:** a primeira compilação cria `android/jiti.keystore`. **Guarde esse arquivo.** Sem ele não é possível atualizar o app instalado; seria preciso desinstalar, e isso apaga os dados do celular.
- **Atualizar:** é só compilar e instalar de novo. Os dados continuam no celular.
- **Ícone do APK:** fica em `android/res/mipmap-xxxhdpi` (`ic_launcher.png` para Android 7 e `ic_launcher_frente.png`, a frente do ícone adaptável do Android 8+, com fundo `#31302E`).
- **Backup no APK:** Exportar salva em Downloads; Compartilhar abre a janela de envio do Android.
- **Lembretes das diárias:** o APK avisa no celular antes de cada diária confirmada, mesmo com o app fechado. Por padrão o aviso chega 2 horas antes e também na véspera, às 19h. Diárias sem horário são lembradas às 7h do dia. Tocar no aviso abre a diária. Tudo isso se ajusta em **Minhas configurações → Lembretes das diárias**, que também tem um botão para enviar um lembrete de teste.
  - Na primeira vez, o Android 13 ou mais novo pergunta se o app pode mostrar notificações.
  - Os lembretes são refeitos sozinhos quando o celular reinicia ou o app é atualizado.
  - Em alguns celulares, como os Xiaomi, é preciso permitir o **início automático** do app e tirar a economia de bateria dele. Sem isso, o sistema pode segurar os avisos.
  - Permissões usadas: notificações, alarmes exatos e iniciar com o celular. O app continua sem a permissão de internet.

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
                       celular recortar) e jiti-financeiro-favicon.svg, a cara da abelha
                       simplificada para a aba do navegador (legível em 16 px)
css/app.css            tema escuro (preto e branco)
js/app.js              inicialização e navegação entre as telas (#/tela/parâmetro)
js/utilidades.js       dinheiro, datas, períodos e textos
js/cores.js            cores usadas pelo JavaScript (as mesmas do tema)
js/celular.js          ponte com o APK (window.JitiAndroid): envia os lembretes ao Android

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
  previsao.js          valores a receber, avisos e previsão do mês
  metas.js             reserva de emergência e investimentos
  index.js             reúne tudo acima num só import

js/interface/          peças reutilizadas pelas telas
  icones.js            ícones em SVG
  acoes.js             cliques e mudanças (data-acao, data-ao-mudar)
  folhas.js            folhas que sobem de baixo, confirmação e aviso
  componentes.js       campos, cartões, seletor de período
  graficos.js          gráficos em SVG
  index.js             reúne tudo acima num só import

js/telas/              uma tela por arquivo (início, agenda, evento, ganhos, despesas,
                       reserva, investimentos, distribuição, extrato, fontes, categorias,
                       configurações…)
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
| `settings` | saldo inicial, metas, data do último backup, ajustes dos lembretes (`lembretes`) |
| `sources` | fontes de renda cadastradas pelo usuário: nome, cor, ordem; as **por diária** têm diária padrão e aparecem na agenda |
| `categories` | categorias de despesa cadastradas pelo usuário: nome, cor, ordem (banco versão 2) |
| `events` | diárias da agenda: fonte (`sourceId`), data, horário, local, diária, extras, status, previsão de pagamento (`previsto`) |
| `incomes` | ganhos recebidos ou a receber (com `previsto` opcional); os pagamentos de diárias guardam o `eventId` |
| `allocations` | partes separadas de cada recebimento (percentual e destino) |
| `expenses` | cadastro das despesas e da recorrência; `categoriaId` aponta para `categories` |
| `bills` | vencimentos gerados a partir das despesas (pendente ou paga), com o `categoriaId` da despesa |
| `moves` | depósitos, retiradas, aportes, resgates e rendimentos |
| `investments` | investimentos cadastrados |
| `audit` | registro de alterações |

### Regras principais

- **Saldo disponível** = saldo inicial + recebimentos efetivados − valores separados − despesas pagas ± movimentações. Valores previstos e pendentes nunca entram.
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

Aumente `VERSAO` em `sw.js` e, se criar um arquivo novo, inclua-o na lista `ARQUIVOS`. Os celulares baixam a versão nova e o app recarrega sozinho uma vez.
