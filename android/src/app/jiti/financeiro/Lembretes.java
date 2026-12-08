package app.jiti.financeiro;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Lembretes das diárias. O app web calcula a lista (js/financas/agenda.js) e a manda para cá em JSON:
 * [{ id, quando (milissegundos), titulo, texto, link }]. Cada lembrete vira um alarme do Android, que mostra a
 * notificação na hora certa, mesmo com o app fechado. A lista fica guardada para reagendar tudo quando o
 * celular reinicia ou o app é atualizado (os alarmes do Android se perdem nesses casos).
 */
final class Lembretes {
    static final String EXTRA_ID = "id", EXTRA_TITULO = "titulo", EXTRA_TEXTO = "texto", EXTRA_LINK = "link";
    private static final String CANAL = "lembretes-diarias";
    private static final String PREFERENCIAS = "lembretes", CHAVE_LISTA = "lista", CHAVE_AGENDADOS = "agendados";
    /** Códigos dos alarmes: um por lembrete, a partir de 1000; o lembrete de teste tem um código próprio */
    private static final int PRIMEIRO_CODIGO = 1000, CODIGO_DE_TESTE = 999;
    private static final long SEGUNDOS_ATE_O_TESTE = 5;

    private Lembretes() { }

    /** Guarda a lista nova e reagenda tudo */
    static void agendar(Context contexto, String json) {
        preferencias(contexto).edit().putString(CHAVE_LISTA, json).apply();
        reagendar(contexto);
    }

    /** Cancela os alarmes anteriores e agenda os lembretes guardados que ainda não passaram */
    static void reagendar(Context contexto) {
        SharedPreferences guardado = preferencias(contexto);
        AlarmManager alarmes = (AlarmManager) contexto.getSystemService(Context.ALARM_SERVICE);
        int anteriores = guardado.getInt(CHAVE_AGENDADOS, 0);
        for (int i = 0; i < anteriores; i++) {
            PendingIntent antigo = PendingIntent.getBroadcast(contexto, PRIMEIRO_CODIGO + i, intencaoBase(contexto),
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (antigo != null) { alarmes.cancel(antigo); antigo.cancel(); }
        }
        int agendados = 0;
        try {
            JSONArray lista = new JSONArray(guardado.getString(CHAVE_LISTA, "[]"));
            long agora = System.currentTimeMillis();
            for (int i = 0; i < lista.length(); i++) {
                JSONObject lembrete = lista.getJSONObject(i);
                long quando = lembrete.getLong("quando");
                if (quando <= agora) continue;
                programar(alarmes, quando, intencao(contexto, PRIMEIRO_CODIGO + agendados, lembrete.optString("id", "lembrete"),
                    lembrete.optString("titulo"), lembrete.optString("texto"), lembrete.optString("link")));
                agendados++;
            }
        } catch (Exception listaInvalida) {
            // Lista corrompida: fica sem lembretes até o app mandar uma lista nova
        }
        guardado.edit().putInt(CHAVE_AGENDADOS, agendados).apply();
    }

    /** Agenda um lembrete de teste para daqui a alguns segundos (para a pessoa ver como chega) */
    static void testar(Context contexto) {
        AlarmManager alarmes = (AlarmManager) contexto.getSystemService(Context.ALARM_SERVICE);
        programar(alarmes, System.currentTimeMillis() + SEGUNDOS_ATE_O_TESTE * 1000, intencao(contexto, CODIGO_DE_TESTE, "teste",
            "Lembrete de teste", "Assim vão chegar os avisos das suas diárias. Toque para abrir o app.", "#/configuracoes"));
    }

    /** Alarme exato quando o Android permite; senão, um alarme que pode atrasar alguns minutos */
    private static void programar(AlarmManager alarmes, long quando, PendingIntent aoTocar) {
        if (Build.VERSION.SDK_INT >= 31 && !alarmes.canScheduleExactAlarms()) alarmes.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, aoTocar);
        else alarmes.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, aoTocar);
    }

    private static Intent intencaoBase(Context contexto) {
        return new Intent(contexto, ReceptorDeLembretes.class).setAction(ReceptorDeLembretes.ACAO_LEMBRETE);
    }

    private static PendingIntent intencao(Context contexto, int codigo, String id, String titulo, String texto, String link) {
        Intent intencao = intencaoBase(contexto).putExtra(EXTRA_ID, id).putExtra(EXTRA_TITULO, titulo).putExtra(EXTRA_TEXTO, texto).putExtra(EXTRA_LINK, link);
        return PendingIntent.getBroadcast(contexto, codigo, intencao, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Mostra a notificação. Tocar nela abre o app direto na diária. */
    static void mostrar(Context contexto, String id, String titulo, String texto, String link) {
        NotificationManager notificacoes = (NotificationManager) contexto.getSystemService(Context.NOTIFICATION_SERVICE);
        if (id == null) id = "lembrete";
        Intent abrir = new Intent(contexto, AtividadePrincipal.class).putExtra(EXTRA_LINK, link)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent aoTocar = PendingIntent.getActivity(contexto, id.hashCode(), abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder aviso;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel canal = new NotificationChannel(CANAL, "Lembretes das diárias", NotificationManager.IMPORTANCE_HIGH);
            canal.setDescription("Avisos antes das diárias marcadas na agenda");
            canal.enableVibration(true);
            notificacoes.createNotificationChannel(canal);
            aviso = new Notification.Builder(contexto, CANAL);
        } else {
            aviso = new Notification.Builder(contexto).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        }
        aviso.setSmallIcon(icone(contexto)).setColor(0xFFF5C451).setContentTitle(titulo).setContentText(texto)
            .setStyle(new Notification.BigTextStyle().bigText(texto)).setContentIntent(aoTocar).setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER).setShowWhen(true);
        notificacoes.notify(id.hashCode(), aviso.build());
    }

    /** Ícone pequeno da notificação (calendário); se faltar, o ícone do app */
    private static int icone(Context contexto) {
        int desenho = contexto.getResources().getIdentifier("ic_notificacao", "drawable", contexto.getPackageName());
        return desenho != 0 ? desenho : contexto.getApplicationInfo().icon;
    }

    private static SharedPreferences preferencias(Context contexto) {
        return contexto.getSharedPreferences(PREFERENCIAS, Context.MODE_PRIVATE);
    }
}
