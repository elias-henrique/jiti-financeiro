# Jiti Financeiro

Aplicativo pessoal para controlar trabalhos pagos por diária (garçom, diarista, freelancer… você cadastra), rendas periódicas e outras rendas, a agenda de diárias, as despesas, a reserva de emergência e os investimentos.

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
- **Backup no APK:** Exportar salva em Downloads; Compartilhar abre a janela de envio do Android.

## Como rodar no computador

```bash
python -m http.server 8080
```

Depois abra http://localhost:8080.

## Backup

Em **Mais → Configurações e backup**:

- **Exportar** baixa um arquivo `.json` com todos os dados.
- **Compartilhar** envia o arquivo, por exemplo para o Drive ou o WhatsApp.
- **Restaurar** substitui os dados atuais pelos de um arquivo de backup.

Faça backups com frequência: se você limpar os dados do navegador ou trocar de celular, os dados se perdem sem um backup.

## Estrutura

```
index.html, manifest.webmanifest, sw.js   app, instalação e cache offline
css/app.css            tema escuro (preto e branco)
js/app.js              inicialização e navegação entre as telas (#/tela/parâmetro)
js/utilidades.js       dinheiro, datas, períodos e textos
js/cores.js            cores usadas pelo JavaScript (as mesmas do tema)

js/dados/              guarda e lê os dados
  banco.js             banco local (tabelas no IndexedDB)
  estado.js            dados em memória, gravação em transação e registro de alterações

js/financas/           regras e cálculos, sem nada de tela
  fontes.js            fontes de renda e atividades por diária
  distribuicao.js      divisão de cada recebimento entre as categorias
  saldos.js            saldos das contas, fluxos do período, histórico e extrato
  eventos.js           diárias da agenda e seus pagamentos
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
                       reserva, investimentos, distribuição, extrato, fontes, configurações…)
tests/                 testes automatizados (abrir em um navegador com perfil limpo)
```

### Nomes no código

Funções, variáveis, arquivos, telas e ações estão em português, com nomes por extenso (`saldos`, `previsaoDoMes`, `abrirFormularioDeDespesa`, `data-acao="despesas-nova"`).

A exceção são os **nomes gravados no banco** (tabelas e campos, como `incomes`, `sourceId`, `venc`, `pagoEm`) e o formato do arquivo de backup. Eles continuam como estavam para que os dados já salvos nos celulares e os backups antigos continuem funcionando. Mudar esses nomes exigiria uma migração dos dados.

O banco não usa índices do IndexedDB: tudo é carregado para a memória ao abrir o app. Consultas frequentes usam índices em memória, como os pagamentos agrupados por diária em `financas/eventos.js`, que são refeitos a cada alteração.

### Tabelas

| Tabela | Conteúdo |
|---|---|
| `settings` | saldo inicial, metas, data do último backup |
| `sources` | fontes de renda: atividades **por diária** (nome + diária padrão, aparecem na agenda), periódicas e outras |
| `events` | diárias da agenda: atividade, data, horário, local, diária, extras, status |
| `incomes` | ganhos recebidos ou previstos; os pagamentos de diárias guardam o `eventId` |
| `allocations` | categorias de distribuição (percentual e destino) |
| `expenses` | cadastro das despesas e da recorrência |
| `bills` | vencimentos gerados a partir das despesas (pendente ou paga) |
| `moves` | depósitos, retiradas, aportes, resgates e rendimentos |
| `investments` | investimentos cadastrados |
| `audit` | registro de alterações |

### Regras principais

- **Saldo disponível** = saldo inicial + recebimentos efetivados − valores separados − despesas pagas ± movimentações. Valores previstos e pendentes nunca entram.
- **Atividades por diária**: cada uma tem nome e diária padrão próprios, definidos por quem usa o app. Uma nova diária na agenda já vem com o valor padrão da atividade escolhida.
- **Diárias da agenda**: cada pagamento vira **um** lançamento de ganho ligado à diária. A situação (pendente, parcial ou pago) e o restante são calculados a partir desses lançamentos, então nada é contado duas vezes.
- **Distribuição**: é calculada uma única vez, quando o dinheiro é recebido, e fica gravada no próprio lançamento. Se você editar um recebimento antigo, ele mantém os percentuais da época. A soma das categorias ativas nunca passa de 100%.
- **Despesas recorrentes**: o app gera as cobranças até o fim do mês seguinte, com uma identificação única por despesa e data. Assim não há duplicatas, e uma cobrança excluída não volta.

### Ao publicar uma atualização

Aumente `VERSAO` em `sw.js` e, se criar um arquivo novo, inclua-o na lista `ARQUIVOS`. Os celulares baixam a versão nova e o app recarrega sozinho uma vez.
