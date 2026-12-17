package app.jiti.financeiro;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Única tela do app: mostra o Jiti Financeiro (HTML/CSS/JS) que vai dentro do APK, em assets/www.
 * Os arquivos são servidos num endereço https local (appassets.androidplatform.net, reservado pelo
 * Android para isso), o que permite módulos JavaScript e o banco IndexedDB. Nada é baixado da internet.
 */
public class AtividadePrincipal extends Activity {
    private static final String ENDERECO = "appassets.androidplatform.net";
    private static final int PEDIDO_ARQUIVO = 1, PEDIDO_NOTIFICACOES = 2;
    private static final Map<String, String> TIPOS = new HashMap<>();
    static {
        TIPOS.put("html", "text/html");
        TIPOS.put("js", "text/javascript");
        TIPOS.put("css", "text/css");
        TIPOS.put("json", "application/json");
        TIPOS.put("webmanifest", "application/manifest+json");
        TIPOS.put("svg", "image/svg+xml");
        TIPOS.put("png", "image/png");
    }

    private WebView navegador;
    private ValueCallback<Uri[]> aoEscolherArquivo;
    /** A permissão de notificação (Android 13+) é pedida no máximo uma vez por abertura do app */
    private boolean pediuNotificacoes;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        navegador = new WebView(this);
        navegador.setBackgroundColor(0xFF000000);
        navegador.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        setContentView(navegador);

        WebSettings ajustes = navegador.getSettings();
        ajustes.setJavaScriptEnabled(true);
        ajustes.setDomStorageEnabled(true);
        ajustes.setDatabaseEnabled(true);
        ajustes.setAllowFileAccess(false);
        ajustes.setTextZoom(100); // mantém o layout igual mesmo com a fonte do sistema aumentada
        ajustes.setMediaPlaybackRequiresUserGesture(true);

        navegador.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest pedido) {
                Uri uri = pedido.getUrl();
                if (!ENDERECO.equals(uri.getHost())) return null;
                return arquivoDoApp(uri.getPath());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest pedido) {
                // Links externos abrem no navegador do celular; os do app ficam aqui
                if (ENDERECO.equals(pedido.getUrl().getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, pedido.getUrl())); } catch (Exception ignorado) { }
                return true;
            }
        });

        navegador.setWebChromeClient(new WebChromeClient() {
            // "Restaurar backup": abre o seletor de arquivos do Android
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> retorno, FileChooserParams parametros) {
                if (aoEscolherArquivo != null) aoEscolherArquivo.onReceiveValue(null);
                aoEscolherArquivo = retorno;
                Intent escolher = new Intent(Intent.ACTION_GET_CONTENT);
                escolher.addCategory(Intent.CATEGORY_OPENABLE);
                escolher.setType("*/*"); // muitos celulares marcam .json como "arquivo desconhecido"
                try {
                    startActivityForResult(Intent.createChooser(escolher, "Escolha o arquivo de backup"), PEDIDO_ARQUIVO);
                } catch (Exception erro) {
                    aoEscolherArquivo = null;
                    return false;
                }
                return true;
            }
        });

        navegador.addJavascriptInterface(new PonteAndroid(), "JitiAndroid");
        String link = linkDoLembrete(getIntent());
        if (estado != null && link == null) navegador.restoreState(estado);
        else navegador.loadUrl("https://" + ENDERECO + "/index.html" + (link != null ? link : "#/inicio"));
    }

    /** Tocou num lembrete com o app já aberto: vai direto para a diária */
    @Override
    protected void onNewIntent(Intent intencao) {
        super.onNewIntent(intencao);
        setIntent(intencao);
        String link = linkDoLembrete(intencao);
        if (link != null && navegador != null) navegador.evaluateJavascript("location.hash = " + JSONObject.quote(link), null);
    }

    /** Endereço interno (#/evento/…) que veio de um lembrete, se for válido */
    private static String linkDoLembrete(Intent intencao) {
        String link = intencao != null ? intencao.getStringExtra(Lembretes.EXTRA_LINK) : null;
        return link != null && link.matches("#/[A-Za-z0-9/_-]*") ? link : null;
    }

    @Override
    public void onRequestPermissionsResult(int pedido, String[] permissoes, int[] resultados) {
        super.onRequestPermissionsResult(pedido, permissoes, resultados);
        // Avisa o app para redesenhar (por exemplo, sumir o aviso de "notificações desligadas")
        if (pedido == PEDIDO_NOTIFICACOES && navegador != null) navegador.evaluateJavascript("document.dispatchEvent(new Event('visibilitychange'))", null);
    }

    private boolean precisaPedirNotificacoes() {
        return Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED;
    }

    /** Lê um arquivo de assets/www e devolve como resposta HTTP. */
    private WebResourceResponse arquivoDoApp(String caminho) {
        if (caminho == null || caminho.equals("/") || caminho.isEmpty()) caminho = "/index.html";
        if (caminho.contains("..")) return erro(403);
        int ponto = caminho.lastIndexOf('.');
        String tipo = TIPOS.get(ponto >= 0 ? caminho.substring(ponto + 1).toLowerCase() : "");
        if (tipo == null) tipo = "application/octet-stream";
        try {
            InputStream conteudo = getAssets().open("www" + caminho);
            Map<String, String> cabecalhos = new HashMap<>();
            cabecalhos.put("Cache-Control", "no-cache");
            return new WebResourceResponse(tipo, tipo.startsWith("text/") || tipo.contains("json") ? "utf-8" : null, 200, "OK", cabecalhos, conteudo);
        } catch (IOException naoExiste) {
            return erro(404);
        }
    }

    private static WebResourceResponse erro(int codigo) {
        return new WebResourceResponse("text/plain", "utf-8", codigo, codigo == 404 ? "Not Found" : "Forbidden", new HashMap<>(),
            new java.io.ByteArrayInputStream(new byte[0]));
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent dados) {
        if (pedido == PEDIDO_ARQUIVO && aoEscolherArquivo != null) {
            Uri uri = (resultado == RESULT_OK && dados != null) ? dados.getData() : null;
            aoEscolherArquivo.onReceiveValue(uri != null ? new Uri[]{uri} : null);
            aoEscolherArquivo = null;
            return;
        }
        super.onActivityResult(pedido, resultado, dados);
    }

    /** Voltar: fecha a folha aberta ou volta à tela anterior; na tela inicial, sai do app. */
    @Override
    public void onBackPressed() {
        if (navegador != null && navegador.canGoBack()) navegador.goBack();
        else moveTaskToBack(true);
    }

    @Override
    protected void onSaveInstanceState(Bundle estado) {
        super.onSaveInstanceState(estado);
        navegador.saveState(estado);
    }

    @Override
    protected void onDestroy() {
        if (navegador != null) navegador.destroy();
        super.onDestroy();
    }

    /** Funções chamadas pelo JavaScript (window.JitiAndroid): backup e lembretes das diárias. */
    private class PonteAndroid {
        /** Recebe a lista de lembretes (JSON) e agenda as notificações. Na primeira vez, pede a permissão (Android 13+). */
        @JavascriptInterface
        public void agendarLembretes(String json) {
            Lembretes.agendar(AtividadePrincipal.this, json);
            if (json != null && json.length() > 2 && !pediuNotificacoes && precisaPedirNotificacoes()) {
                pediuNotificacoes = true;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() { requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PEDIDO_NOTIFICACOES); }
                });
            }
        }

        /** As notificações do app estão liberadas? */
        @JavascriptInterface
        public boolean notificacoesPermitidas() {
            NotificationManager notificacoes = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            return notificacoes.areNotificationsEnabled() && !precisaPedirNotificacoes();
        }

        /** Abre os ajustes de notificação do app (para liberar os lembretes) */
        @JavascriptInterface
        public void abrirAjustesDeNotificacao() {
            Intent ajustes;
            if (Build.VERSION.SDK_INT >= 26) {
                ajustes = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
            } else {
                ajustes = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
            }
            try { startActivity(ajustes); } catch (Exception semTela) {
                try { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } catch (Exception ignorado) { }
            }
        }

        /** Agenda um lembrete de teste para daqui a alguns segundos */
        @JavascriptInterface
        public void testarLembrete() {
            Lembretes.testar(AtividadePrincipal.this);
        }

        /** Salva o backup na pasta Downloads. Devolve onde salvou, ou "" se falhar. */
        @JavascriptInterface
        public String salvarArquivo(String nome, String conteudo) {
            return salvarArquivoComTipo(nome, conteudo, "application/json");
        }

        /** Salva um arquivo (backup, planilha CSV) na pasta Downloads. Devolve onde salvou, ou "" se falhar. */
        @JavascriptInterface
        public String salvarArquivoComTipo(String nome, String conteudo, String tipo) {
            byte[] bytes = conteudo.getBytes(StandardCharsets.UTF_8);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues valores = new ContentValues();
                    valores.put(MediaStore.Downloads.DISPLAY_NAME, nome);
                    valores.put(MediaStore.Downloads.MIME_TYPE, tipo);
                    valores.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri destino = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, valores);
                    if (destino == null) return "";
                    try (OutputStream saida = getContentResolver().openOutputStream(destino)) { saida.write(bytes); }
                    return "Downloads/" + nome;
                }
                // Android 9 ou anterior: pasta do app (não pede permissão)
                File pasta = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                File arquivo = new File(pasta, nome);
                try (OutputStream saida = new FileOutputStream(arquivo)) { saida.write(bytes); }
                return arquivo.getAbsolutePath();
            } catch (Exception erro) {
                return "";
            }
        }

        /** Abre a janela "Compartilhar" do Android com o arquivo de backup. */
        @JavascriptInterface
        public boolean compartilharArquivo(String nome, String conteudo) {
            return compartilharArquivoComTipo(nome, conteudo, "application/json", "Backup Jiti Financeiro");
        }

        /** Abre a janela "Compartilhar" do Android com um arquivo (backup, planilha CSV). */
        @JavascriptInterface
        public boolean compartilharArquivoComTipo(String nome, String conteudo, String tipo, String titulo) {
            try {
                File arquivo = ProvedorDeBackup.gravar(AtividadePrincipal.this, nome, conteudo);
                Uri uri = ProvedorDeBackup.endereco(arquivo);
                Intent enviar = new Intent(Intent.ACTION_SEND);
                enviar.setType(tipo);
                enviar.putExtra(Intent.EXTRA_STREAM, uri);
                enviar.putExtra(Intent.EXTRA_SUBJECT, titulo);
                enviar.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent janela = Intent.createChooser(enviar, "Enviar " + nome);
                janela.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(janela);
                return true;
            } catch (Exception erro) {
                return false;
            }
        }
    }
}
