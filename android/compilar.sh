#!/usr/bin/env bash
# Compila o APK do Jiti Financeiro (sem Gradle): empacota o app web dentro de um app Android.
#
#   bash android/compilar.sh             gera android/build/jiti-financeiro.apk
#   bash android/compilar.sh --instalar  gera e instala no celular conectado por USB (adb)
#
# Precisa de: JDK 17 e Android SDK (build-tools 34 + platform 34).
# Procura em JAVA_HOME / ANDROID_HOME; se não houver, usa E:\Dev\jdk-17* e E:\Dev\android-sdk.
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
AND="$RAIZ/android"
SAIDA="$AND/build"

JAVA_HOME="${JAVA_HOME:-$(ls -d /e/Dev/jdk-17* 2>/dev/null | head -1)}"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/e/Dev/android-sdk}}"
BT="$SDK/build-tools/34.0.0"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"
[ -x "$JAVA_HOME/bin/javac" ] || [ -x "$JAVA_HOME/bin/javac.exe" ] || { echo "JDK 17 não encontrado (defina JAVA_HOME)"; exit 1; }
[ -f "$ANDROID_JAR" ] || { echo "Android SDK não encontrado (defina ANDROID_HOME)"; exit 1; }
export JAVA_HOME PATH="$JAVA_HOME/bin:$PATH"

# Chave que assina o app. Guarde android/jiti.keystore: sem ela não dá para atualizar o app
# instalado (seria preciso desinstalar, e isso apaga os dados do celular).
CHAVE="$AND/jiti.keystore"
SENHA="jiti-financeiro"
if [ ! -f "$CHAVE" ]; then
  echo "Criando chave de assinatura em android/jiti.keystore"
  keytool -genkeypair -keystore "$CHAVE" -storepass "$SENHA" -keypass "$SENHA" -alias jiti \
    -keyalg RSA -keysize 2048 -validity 36500 -dname "CN=Jiti Financeiro" >/dev/null
fi

# Versão: o nome vem de js/versao.js (o mesmo que o atualizador do app compara com o GitHub);
# o código é a data e hora da compilação (sempre maior que o anterior, para o Android aceitar a atualização)
VERSAO_CODIGO="$(date +%y%m%d%H)"
VERSAO_NOME="$(sed -n "s/.*VERSAO_DO_APP = '\([^']*\)'.*/\1/p" "$RAIZ/js/versao.js")"
[ -n "$VERSAO_NOME" ] || { echo "Não achei VERSAO_DO_APP em js/versao.js"; exit 1; }

echo "1/6 Copiando o app web"
rm -rf "$SAIDA"
mkdir -p "$SAIDA/assets/www" "$SAIDA/res" "$SAIDA/classes" "$SAIDA/dex"
cp -r "$RAIZ/index.html" "$RAIZ/manifest.webmanifest" "$RAIZ/css" "$RAIZ/js" "$SAIDA/assets/www/"
# Logo e ícones usados pelo app
mkdir -p "$SAIDA/assets/www/icons"
cp "$RAIZ/icons/jiti-financeiro-logo.png" "$RAIZ/icons/jiti-financeiro-favicon.png" "$RAIZ/icons/jiti-financeiro-icon-192.png"   "$RAIZ/icons/jiti-financeiro-icon-512.png" "$RAIZ/icons/jiti-financeiro-icon-maskable.png" "$SAIDA/assets/www/icons/"

echo "2/6 Recursos (ícones e tema)"
# Inclui os ícones do launcher (res/mipmap-xxxhdpi), feitos a partir do mesmo desenho de icons/
cp -r "$AND/res/." "$SAIDA/res/"
"$BT/aapt2" compile --dir "$SAIDA/res" -o "$SAIDA/recursos.zip"
"$BT/aapt2" link -I "$ANDROID_JAR" --manifest "$AND/AndroidManifest.xml" -A "$SAIDA/assets" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$VERSAO_CODIGO" --version-name "$VERSAO_NOME" \
  -o "$SAIDA/base.apk" "$SAIDA/recursos.zip"

echo "3/6 Compilando o Java"
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$ANDROID_JAR" \
  -d "$SAIDA/classes" $(find "$AND/src" -name '*.java')

echo "4/6 Convertendo para Android (dex)"
"$BT/d8.bat" --release --min-api 24 --lib "$ANDROID_JAR" --output "$SAIDA/dex" $(find "$SAIDA/classes" -name '*.class')

echo "5/6 Montando o APK"
# Junta o classes.dex mantendo a compressão de cada arquivo (resources.arsc precisa ficar sem compressão)
python - "$SAIDA/base.apk" "$SAIDA/dex/classes.dex" "$SAIDA/montado.apk" <<'PY'
import sys, zipfile
base, dex, destino = sys.argv[1:]
with zipfile.ZipFile(base) as origem, zipfile.ZipFile(destino, 'w') as novo:
    for item in origem.infolist():
        novo.writestr(item.filename, origem.read(item), compress_type=item.compress_type)
    novo.write(dex, 'classes.dex', compress_type=zipfile.ZIP_DEFLATED)
PY
"$BT/zipalign" -p -f 4 "$SAIDA/montado.apk" "$SAIDA/alinhado.apk"

echo "6/6 Assinando"
"$BT/apksigner.bat" sign --ks "$CHAVE" --ks-pass "pass:$SENHA" --key-pass "pass:$SENHA" \
  --out "$SAIDA/jiti-financeiro.apk" "$SAIDA/alinhado.apk"
"$BT/apksigner.bat" verify "$SAIDA/jiti-financeiro.apk"
rm -f "$SAIDA/base.apk" "$SAIDA/montado.apk" "$SAIDA/alinhado.apk" "$SAIDA/recursos.zip" "$SAIDA/jiti-financeiro.apk.idsig"
echo "Pronto: android/build/jiti-financeiro.apk ($VERSAO_NOME, $(du -k "$SAIDA/jiti-financeiro.apk" | cut -f1) KB)"

if [ "${1:-}" = "--instalar" ]; then
  ADB="$(command -v adb || ls /e/Programas/scrcpy*/adb.exe 2>/dev/null | head -1 || true)"
  [ -n "$ADB" ] || { echo "adb não encontrado"; exit 1; }
  echo "Instalando no celular…"
  "$ADB" install -r "$SAIDA/jiti-financeiro.apk"
  "$ADB" shell am start -n app.jiti.financeiro/.AtividadePrincipal >/dev/null
  echo "Instalado e aberto no celular."
fi
