package app.jiti.financeiro;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Recebe os alarmes dos lembretes (e mostra a notificação) e os avisos do Android de que o celular
 * reiniciou ou o app foi atualizado (e então reagenda os lembretes, que o Android apaga nesses casos).
 */
public class ReceptorDeLembretes extends BroadcastReceiver {
    static final String ACAO_LEMBRETE = "app.jiti.financeiro.LEMBRETE";

    @Override
    public void onReceive(Context contexto, Intent intencao) {
        String acao = intencao.getAction();
        if (ACAO_LEMBRETE.equals(acao)) {
            Lembretes.mostrar(contexto, intencao.getStringExtra(Lembretes.EXTRA_ID), intencao.getStringExtra(Lembretes.EXTRA_TITULO),
                intencao.getStringExtra(Lembretes.EXTRA_TEXTO), intencao.getStringExtra(Lembretes.EXTRA_LINK));
        } else if (Intent.ACTION_BOOT_COMPLETED.equals(acao) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(acao)) {
            Lembretes.reagendar(contexto);
        }
    }
}
