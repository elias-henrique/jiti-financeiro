package app.jiti.financeiro;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Entrega, somente para leitura, o arquivo que está sendo compartilhado (backup ou planilha).
 * Só expõe arquivos da pasta interna "compartilhar" do app, e só para o app escolhido pelo usuário.
 */
public class ProvedorDeBackup extends ContentProvider {
    static final String AUTORIDADE = "app.jiti.financeiro.backup";

    private static File pasta(Context contexto) {
        File pasta = new File(contexto.getCacheDir(), "compartilhar");
        pasta.mkdirs();
        return pasta;
    }

    /** Grava o conteúdo num arquivo temporário (apaga os anteriores). */
    static File gravar(Context contexto, String nome, String conteudo) throws IOException {
        File pasta = pasta(contexto);
        File[] antigos = pasta.listFiles();
        if (antigos != null) for (File f : antigos) f.delete();
        File arquivo = new File(pasta, new File(nome).getName());
        try (OutputStream saida = new FileOutputStream(arquivo)) { saida.write(conteudo.getBytes(StandardCharsets.UTF_8)); }
        return arquivo;
    }

    static Uri endereco(File arquivo) {
        return new Uri.Builder().scheme("content").authority(AUTORIDADE).appendPath(arquivo.getName()).build();
    }

    private File arquivoDe(Uri uri) throws FileNotFoundException {
        String nome = uri.getLastPathSegment();
        if (nome == null || nome.contains("/") || nome.contains("..")) throw new FileNotFoundException();
        File arquivo = new File(pasta(getContext()), nome);
        if (!arquivo.isFile()) throw new FileNotFoundException();
        return arquivo;
    }

    @Override public boolean onCreate() { return true; }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String modo) throws FileNotFoundException {
        return ParcelFileDescriptor.open(arquivoDe(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Cursor query(Uri uri, String[] colunas, String selecao, String[] argumentos, String ordem) {
        try {
            File arquivo = arquivoDe(uri);
            MatrixCursor cursor = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
            cursor.addRow(new Object[]{arquivo.getName(), arquivo.length()});
            return cursor;
        } catch (FileNotFoundException naoExiste) {
            return null;
        }
    }

    /** Tipo pelo nome do arquivo: planilha (.csv) ou backup (.json) */
    @Override public String getType(Uri uri) {
        String nome = uri.getLastPathSegment();
        return nome != null && nome.endsWith(".csv") ? "text/csv" : "application/json";
    }
    @Override public Uri insert(Uri uri, ContentValues valores) { throw new UnsupportedOperationException(); }
    @Override public int delete(Uri uri, String selecao, String[] argumentos) { throw new UnsupportedOperationException(); }
    @Override public int update(Uri uri, ContentValues valores, String selecao, String[] argumentos) { throw new UnsupportedOperationException(); }
}
