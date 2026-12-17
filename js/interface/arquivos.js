// Entregar um arquivo gerado pelo app (backup, planilha): salvar em Downloads ou abrir a janela de compartilhar.
// No APK (window.JitiAndroid) quem salva e compartilha é o próprio Android; no navegador, o arquivo é baixado
// ou enviado pelo compartilhamento do sistema (navigator.share), quando existe.
import { avisar } from './folhas.js';

/**
 * nome: nome do arquivo; conteudo: texto; tipo: tipo MIME (ex.: 'text/csv'); compartilhar: abre a janela de enviar;
 * titulo: título da janela de compartilhar.
 * Devolve { compartilhado: true }, { cancelado: true } (a pessoa fechou a janela) ou { local } (onde salvou; '' se falhou).
 */
export async function entregarArquivo({ nome, conteudo, tipo, compartilhar = false, titulo = nome }) {
  const android = window.JitiAndroid;
  if (android) {
    // Versões antigas da ponte só salvavam JSON; as atuais recebem o tipo do arquivo
    const comTipo = typeof android.salvarArquivoComTipo === 'function';
    if (compartilhar && (comTipo ? android.compartilharArquivoComTipo(nome, conteudo, tipo, titulo) : android.compartilharArquivo(nome, conteudo))) return { compartilhado: true };
    return { local: (comTipo ? android.salvarArquivoComTipo(nome, conteudo, tipo) : android.salvarArquivo(nome, conteudo)) || '' };
  }
  const dados = new Blob([conteudo], { type: tipo });
  if (compartilhar) {
    const arquivo = new File([dados], nome, { type: tipo });
    if (navigator.canShare?.({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], title: titulo }); return { compartilhado: true }; } catch (erro) { if (erro.name === 'AbortError') return { cancelado: true }; }
    }
    avisar('Compartilhamento indisponível; baixando o arquivo');
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(dados);
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  return { local: 'Downloads' };
}
