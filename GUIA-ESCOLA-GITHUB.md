# Guia do Professor — FaunaLog Escola (Download Público para Alunos)

O **FaunaLog Escola** (`com.faunalog.escola`) é independente do `FaunaLog` original — os dois podem ficar instalados juntos no mesmo celular!

## Como gerar o link público para os alunos baixarem (sem conta no GitHub!)

1. No GitHub, crie um **novo repositório PÚBLICO** chamado **`faunalog-escola`** (precisa ser **Public** para que qualquer aluno possa baixar sem fazer login).
2. Suba todos os arquivos da pasta `C:\Users\tmama\.gemini\antigravity\scratch\faunalog-escola` (*uploading an existing file* → selecione tudo → **Commit changes**).
3. Se a pasta `.github` não subir pelo arrastar, clique em **Add file → Create new file**, digite `.github/workflows/build-android.yml`, cole o conteúdo de `.github/workflows/build-android.yml` e dê **Commit changes**.
4. Aguarde ~1m30s na aba **Actions** ficar verde (✅).
5. Pronto! O link público de download para seus alunos fica automaticamente disponível em:
   ```text
   https://github.com/SEU-USUARIO/faunalog-escola/releases/latest
   ```
   Basta gerar um QR Code desse link e projetar na lousa — cada aluno aponta a câmera e baixa **`FaunaLog-Escola.apk`** direto!

## Como usar o Mapa Coletivo com várias escolas e turmas
1. Peça para cada aluno tocar na barra **🎓 Identifique-se** no topo do app e preencher **Escola**, **Turma** e **Nome**.
2. Ao final da atividade, o aluno toca em **⬇️ → Exportar JSON** e envia no Google Classroom, Drive ou WhatsApp da turma.
3. No seu próprio FaunaLog Escola (no celular ou no computador), toque em **⬇️ → Escolher JSON** e importe os arquivos dos alunos — eles se juntam automaticamente com filtros por **Escola** e **Turma** no **Mapa Coletivo**, nas **Estatísticas** e no **Relatório Escolar**!
