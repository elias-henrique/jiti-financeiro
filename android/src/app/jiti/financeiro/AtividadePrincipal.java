package app.jiti.financeiro;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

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
    private static final int PEDIDO_ARQUIVO = 1;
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
        if (estado != null) navegador.restoreState(estado);
        else navegador.loadUrl("https://" + ENDERECO + "/index.html#/inicio");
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

    /** Funções chamadas pelo JavaScript (window.JitiAndroid) para salvar e compartilhar o backup. */
    private class PonteAndroid {
        /** Salva o backup na pasta Downloads. Devolve onde salvou, ou "" se falhar. */
        @JavascriptInterface
        public String salvarArquivo(String nome, String conteudo) {
            byte[] bytes = conteudo.getBytes(StandardCharsets.UTF_8);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues valores = new ContentValues();
                    valores.put(MediaStore.Downloads.DISPLAY_NAME, nome);
                    valores.put(MediaStore.Downloads.MIME_TYPE, "application/json");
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
            try {
                File arquivo = ProvedorDeBackup.gravar(AtividadePrincipal.this, nome, conteudo);
                Uri uri = ProvedorDeBackup.endereco(arquivo);
                Intent enviar = new Intent(Intent.ACTION_SEND);
                enviar.setType("application/json");
                enviar.putExtra(Intent.EXTRA_STREAM, uri);
                enviar.putExtra(Intent.EXTRA_SUBJECT, "Backup Jiti Financeiro");
                enviar.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent janela = Intent.createChooser(enviar, "Enviar backup");
                janela.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                startActivity(janela);
                return true;
            } catch (Exception erro) {
                return false;
            }
        }
    }
}
