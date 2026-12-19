# Gato Atômico — Impressão 3D

Painel estático de custos e produtos para impressão 3D. O site não precisa de build.

## Publicar no GitHub

1. No GitHub, crie um repositório público chamado `gato-atomico-impressao-3d`.
2. Depois de criado, escolha **Add file → Upload files**.
3. Extraia o arquivo ZIP do projeto e arraste `index.html` e `gato-atomico-logo-transparente.png` para a página. Você também pode enviar este README.
4. Clique em **Commit changes** para salvar os arquivos na branch `main`.

## Publicar pelo Vercel

1. Entre em [vercel.com](https://vercel.com) e escolha **Add New → Project**.
2. Conecte sua conta GitHub e autorize o acesso ao repositório `gato-atomico-impressao-3d`.
3. Importe o repositório. Use **Other** como Framework Preset, deixe o Build Command vazio e mantenha a pasta raiz como Output Directory (`.`).
4. Clique em **Deploy**. O Vercel fornecerá o endereço do site.

Depois da conexão, cada novo commit enviado para a branch conectada inicia uma nova publicação no Vercel.

## Dados do site

Filamentos, produtos e configurações ficam no armazenamento local (`localStorage`) do navegador. Eles não são enviados nem sincronizados entre dispositivos. Use os botões de backup do site para exportar ou importar esses dados.
