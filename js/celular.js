// Integração com o app Android (APK), que expõe window.JitiAndroid. No navegador, nada aqui faz efeito.
// Lembretes: o app calcula a lista (financas/agenda.js) e o Android agenda as notificações, que chegam
// mesmo com o app fechado.
import { configDosLembretes, lembretesDasDiarias } from './financas/index.js';

const android = () => window.JitiAndroid;
/** O app instalado sabe agendar lembretes? (versões antigas do APK não sabiam) */
export const lembretesDisponiveis = () => typeof android()?.agendarLembretes === 'function';

let ultimaListaEnviada = null;
/** Envia ao Android os lembretes atuais. Só envia quando a lista mudou. */
export function sincronizarLembretes() {
  if (!lembretesDisponiveis()) return;
  const config = configDosLembretes();
  const json = JSON.stringify(config.ativo ? lembretesDasDiarias(config) : []);
  if (json === ultimaListaEnviada) return;
  ultimaListaEnviada = json;
  try { android().agendarLembretes(json); } catch (erro) { console.error(erro); }
}

/** As notificações deste app estão liberadas no celular? (sem a informação, considera que sim) */
export function notificacoesLiberadas() {
  try { return android()?.notificacoesPermitidas?.() !== false; } catch { return true; }
}
/** Abre a tela do Android onde a pessoa libera as notificações do app */
export const abrirAjustesDeNotificacao = () => android()?.abrirAjustesDeNotificacao?.();
/** Agenda um lembrete de teste para daqui a alguns segundos */
export const enviarLembreteDeTeste = () => android()?.testarLembrete?.();
